import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type { ProceduralTexturePack } from './textures';
import { createContactShadow } from './models';
import {
  DEFAULT_FIT_BY_ROLE,
  DEFAULT_GLB_PREFLIGHT_LIMITS,
  computeFitScale,
  preflightGlbBytes,
  sha256Hex,
  type AssetFit,
  type AssetRef,
  type AssetRole,
  type DisposableGpuResource,
  type GlbPreflightReport,
} from './assetContract';

export type GlbOverrideSlot = AssetRole;

export interface LoadedGlbAsset {
  id: string;
  sha256: string;
  name: string;
  slot: GlbOverrideSlot;
  tripoOrientationFix: boolean;
  template: THREE.Group;
  triangleCount: number;
  bytes: number;
  fit: AssetFit;
  finalDimensions: { x: number; y: number; z: number };
  assetRef: AssetRef;
  preflight: GlbPreflightReport;
  gpuResources: DisposableGpuResource[];
}

export interface ExportedGlbPropArtifact {
  fileName: string;
  bytes: Uint8Array;
  sha256: string;
  provenance: string;
  license: string;
  approved: false;
  reviewRequired: true;
  exportedAtIso: string;
}

/**
 * Collects all unique GPU resources (BufferGeometry, Material, Texture) from a Three.js Object3D subtree
 * so cloned templates can be ref-counted and disposed cleanly on the last release.
 */
export function collectGpuResources(root: THREE.Object3D): DisposableGpuResource[] {
  const resources = new Set<DisposableGpuResource>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      resources.add(mesh.geometry);
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const mat of mats) {
      if (!mat || typeof mat.dispose !== 'function') continue;
      resources.add(mat);
      const record = mat as unknown as Record<string, unknown>;
      for (const val of Object.values(record)) {
        if (val && typeof val === 'object' && 'isTexture' in val && typeof (val as THREE.Texture).dispose === 'function') {
          resources.add(val as THREE.Texture);
        }
      }
    }
  });
  return Array.from(resources);
}

/**
 * Parses a self-contained binary GLB2 buffer using exact single-byte hashing + preflight + quarantine parse:
 * 1. Runs strict GLB2 binary & structural preflight on the exact bytes (rejects malformed/truncated/unaligned,
 *    oversized, external URIs, unsupported extensionsRequired, non-finite bounds, and resource-budget violations).
 * 2. Computes SHA-256 over the exact same bytes (and verifies expectedSha256 if provided).
 * 3. Parses the exact same bytes (no second fetch!) with GLTFLoader.
 * 4. Applies role-based fit scaling (`lighthouse` uses `height: 10.5`, NOT max-dimension!) and grounds bottom-center at y = 0.
 * 5. Returns a `staged` AssetRef (never auto-approved) plus ref-countable GPU resources.
 */
export async function parseGlbArrayBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  slot: GlbOverrideSlot,
  tripoOrientationFix: boolean,
  textures: ProceduralTexturePack,
  options?: {
    expectedSha256?: string;
    sourceTaskId?: string;
    fitOverride?: AssetFit;
  },
): Promise<LoadedGlbAsset> {
  const exactBytes = new Uint8Array(buffer);

  // 1. Binary & structural preflight before touching Three.js
  const preflight = preflightGlbBytes(exactBytes, DEFAULT_GLB_PREFLIGHT_LIMITS);
  if (!preflight.ok) {
    throw new Error(preflight.error ?? 'GLB2 preflight validation failed.');
  }

  // 2. Hash exact fetched/uploaded bytes (no second read!)
  const digest = await sha256Hex(exactBytes);
  if (options?.expectedSha256 && options.expectedSha256.toLowerCase() !== digest) {
    throw new Error(
      `SHA-256 digest mismatch: expected ${options.expectedSha256.slice(0, 12)}…, got ${digest.slice(0, 12)}….`,
    );
  }

  // 3. Parse the EXACT same byte buffer (isolated slice copy for GLTFLoader without re-fetching)
  const loader = new GLTFLoader();
  const parseBuffer = exactBytes.slice().buffer;
  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    loader.parse(
      parseBuffer,
      '',
      (result) => resolve(result as unknown as { scene: THREE.Group }),
      (err) => reject(err instanceof Error ? err : new Error('Failed to parse GLB2 payload.')),
    );
  });

  const rawScene = gltf.scene;
  const wrapper = new THREE.Group();
  wrapper.name = `glb_wrapper_${slot}`;
  const inner = new THREE.Group();
  inner.name = 'glb_normalized_inner';
  inner.add(rawScene);

  if (tripoOrientationFix) {
    inner.rotation.x = -Math.PI / 2;
  }

  let triangleCount = 0;
  let meshCount = 0;
  rawScene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const geo = mesh.geometry as THREE.BufferGeometry | undefined;
    if (geo) {
      if (geo.index) triangleCount += Math.round(geo.index.count / 3);
      else if (geo.attributes.position) triangleCount += Math.round(geo.attributes.position.count / 3);

      // Validate vertex positions are finite
      const posAttr = geo.attributes.position;
      if (posAttr) {
        for (let i = 0; i < Math.min(posAttr.count, 50_000); i += 1) {
          if (
            !Number.isFinite(posAttr.getX(i)) ||
            !Number.isFinite(posAttr.getY(i)) ||
            !Number.isFinite(posAttr.getZ(i))
          ) {
            throw new Error('GLB mesh contains non-finite vertex positions.');
          }
        }
      }

      if (geo.attributes.color && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if ('vertexColors' in m) {
            (m as THREE.MeshStandardMaterial).vertexColors = true;
            m.needsUpdate = true;
          }
        });
      }
    }
  });

  if (meshCount === 0 || triangleCount === 0) {
    throw new Error('Parsed GLB scene contains zero renderable mesh geometry.');
  }
  if (triangleCount > DEFAULT_GLB_PREFLIGHT_LIMITS.maxTriangles) {
    throw new Error(
      `Parsed GLB exceeds triangle budget (${triangleCount.toLocaleString()} > ${DEFAULT_GLB_PREFLIGHT_LIMITS.maxTriangles.toLocaleString()}).`,
    );
  }

  // 4. Compute bounds after orientation fix and apply role-based fit contract
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const fit = options?.fitOverride ?? DEFAULT_FIT_BY_ROLE[slot];
  const fitResult = computeFitScale({ x: size.x, y: size.y, z: size.z }, fit);
  if (!fitResult.ok) {
    throw new Error(fitResult.error);
  }

  inner.scale.setScalar(fitResult.scale);
  inner.position.set(
    -center.x * fitResult.scale,
    -box.min.y * fitResult.scale,
    -center.z * fitResult.scale,
  );
  wrapper.add(inner);

  if (slot !== 'boat' && slot !== 'lighthouse') {
    const shadowRadius = Math.max(
      1.1,
      Math.min(3.0, Math.max(fitResult.finalSize.x, fitResult.finalSize.z) * 0.55),
    );
    wrapper.add(createContactShadow(shadowRadius, textures));
  }

  const cleanName =
    fileName.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Custom 3D Model';
  const id = `glb-${digest.slice(0, 10)}`;
  const anchors: Record<string, [number, number, number]> | undefined =
    slot === 'lighthouse'
      ? { beacon: [0, Math.max(2.0, fitResult.finalSize.y * 0.916), 0] }
      : undefined;

  const assetRef: AssetRef = {
    assetId: id,
    sha256: digest,
    version: '1.0.0',
    role: slot,
    bytes: exactBytes.byteLength,
    triangles: triangleCount,
    sourceTaskId: options?.sourceTaskId ?? 'local-staged-import',
    status: 'staged', // Staging/verification is NEVER auto-approval
    fit,
    anchors,
    name: cleanName,
    provenance: `Local GLB2 staged import (${fileName})`,
    license: 'User-provided / unverified license',
  };

  const gpuResources = collectGpuResources(wrapper);

  return {
    id,
    sha256: digest,
    name: cleanName,
    slot,
    tripoOrientationFix,
    template: wrapper,
    triangleCount,
    bytes: exactBytes.byteLength,
    fit,
    finalDimensions: fitResult.finalSize,
    assetRef,
    preflight,
    gpuResources,
  };
}

/**
 * Exports a selected original procedural prop or landmark as a self-contained binary GLB2
 * in y-up meters with bottom-center normalized pivot and sanitized metadata.
 * Records SHA-256 digest and provenance/license; explicitly marks `approved: false` (export is NOT approval).
 */
export async function exportSelectedPropToGlb(
  sourceObject: THREE.Object3D,
  label: string,
  options?: {
    provenance?: string;
    license?: string;
  },
): Promise<ExportedGlbPropArtifact> {
  const clone = sourceObject.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);

  // Strip engine runtime/beacon/contact-shadow userData so exported GLB has sanitized metadata only
  clone.traverse((child) => {
    child.userData = {};
  });

  // Normalize pivot to bottom-center (x=0, minY=0, z=0) in y-up meters
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  if (!box.isEmpty()) {
    const center = new THREE.Vector3();
    box.getCenter(center);
    clone.position.set(-center.x, -box.min.y, -center.z);
  }

  const exportedAtIso = new Date().toISOString();
  const provenance = options?.provenance ?? `Harborblock City procedural export (${label})`;
  const license = options?.license ?? 'CC0-1.0 / Owner Original Procedural Asset';

  const exportRoot = new THREE.Group();
  exportRoot.name = label.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'harborblock_prop';
  exportRoot.userData = {
    generator: 'Harborblock GLTFExporter',
    units: 'meters',
    upAxis: 'Y',
    provenance,
    license,
    exportedAtIso,
    approved: false,
    reviewRequired: true,
  };
  exportRoot.add(clone);

  const exporter = new GLTFExporter();
  const glbArrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      exportRoot,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error('GLTFExporter did not return binary GLB ArrayBuffer.'));
        }
      },
      (err) => reject(err instanceof Error ? err : new Error('GLTFExporter failed.')),
      { binary: true, onlyVisible: true },
    );
  });

  const bytes = new Uint8Array(glbArrayBuffer);
  const sha256 = await sha256Hex(bytes);
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'harborblock-prop';
  const fileName = `${slug}-${sha256.slice(0, 8)}.glb`;

  return {
    fileName,
    bytes,
    sha256,
    provenance,
    license,
    approved: false,
    reviewRequired: true,
    exportedAtIso,
  };
}
