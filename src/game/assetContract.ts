// Tandem Asset / System Contract, GLB2 Binary Preflight, SHA-256 Digest Verification,
// Role Fit Normalization, Ref-Counted GPU Resource Pool, and Versioned SceneManifest Store.
// Pure deterministic TypeScript (zero Three.js / DOM dependencies) for native Node 22 `node --test`.

export type AssetRole = 'prop' | 'lighthouse' | 'boat' | 'tree';
export type SlotRole = Exclude<AssetRole, 'prop'>;
export type AssetStatus = 'staged' | 'verified' | 'approved' | 'retired';

export interface AssetFit {
  mode: 'height' | 'max-dimension';
  target: number;
}

export interface AssetRef {
  assetId: string;
  sha256: string;
  version: string;
  role: AssetRole;
  bytes: number;
  triangles: number;
  sourceTaskId: string;
  status: AssetStatus;
  fit: AssetFit;
  anchors?: Record<string, [number, number, number]>;
  name?: string;
  provenance?: string;
  license?: string;
  reviewNotes?: string;
}

export interface ScenePlacement {
  id: string;
  assetDigest: string;
  x: number;
  y: number;
  z: number;
  rotation: number;
  scale: number;
}

export interface SceneManifest {
  revision: number;
  slots: Partial<Record<SlotRole, string>>;
  placements: ScenePlacement[];
}

export interface SceneManifestStoreState {
  current: SceneManifest;
  history: SceneManifest[];
  catalog: Record<string, AssetRef>;
}

export interface GlbPreflightLimits {
  maxBytes: number;
  maxTriangles: number;
  maxNodes: number;
  maxMeshes: number;
  maxMaterials: number;
  maxTextures: number;
}

export interface GlbPreflightReport {
  ok: boolean;
  error?: string;
  bytes: number;
  jsonChunkBytes: number;
  binChunkBytes: number;
  nodeCount: number;
  meshCount: number;
  materialCount: number;
  textureCount: number;
  estimatedTriangles: number;
  extensionsUsed: string[];
  extensionsRequired: string[];
}

export const SCENE_MANIFEST_STORAGE_KEY = 'harborblock_scene_manifest_v1';

export const DEFAULT_GLB_PREFLIGHT_LIMITS: GlbPreflightLimits = {
  maxBytes: 12 * 1024 * 1024,
  maxTriangles: 100_000,
  maxNodes: 512,
  maxMeshes: 128,
  maxMaterials: 64,
  maxTextures: 16,
};

export const DEFAULT_FIT_BY_ROLE: Record<AssetRole, AssetFit> = {
  lighthouse: { mode: 'height', target: 10.5 },
  boat: { mode: 'max-dimension', target: 3.4 },
  tree: { mode: 'height', target: 4.2 },
  prop: { mode: 'max-dimension', target: 4.0 },
};

const ALLOWED_GLTF_REQUIRED_EXTENSIONS = new Set([
  'KHR_materials_unlit',
  'KHR_materials_ior',
  'KHR_materials_specular',
  'KHR_materials_clearcoat',
  'KHR_texture_transform',
  'KHR_materials_emissive_strength',
]);

const GLB_MAGIC = 0x46546c67; // 'glTF'
const GLB_CHUNK_JSON = 0x4e4f534a; // 'JSON'
const GLB_CHUNK_BIN = 0x004e4942; // 'BIN\0'

/**
 * Promotes an approved slot asset into the accepted SceneManifest using optimistic concurrency revision checking.
 * Rejects stale revisions (`STALE_SCENE`) and unapproved/prop/invalid-digest assets (`NOT_APPROVED`).
 */
export function promote(m: SceneManifest, a: AssetRef, rev: number): SceneManifest {
  if (m.revision !== rev) {
    throw new Error('STALE_SCENE');
  }
  if (a.status !== 'approved' || a.role === 'prop' || !/^[a-f0-9]{64}$/.test(a.sha256)) {
    throw new Error('NOT_APPROVED');
  }
  return {
    ...m,
    revision: m.revision + 1,
    slots: {
      ...m.slots,
      [a.role]: a.sha256,
    },
    placements: m.placements.map((p) => ({ ...p })),
  };
}

export function createInitialSceneManifestStore(): SceneManifestStoreState {
  return {
    current: { revision: 0, slots: {}, placements: [] },
    history: [],
    catalog: {},
  };
}

export function promoteInManifestStore(
  store: SceneManifestStoreState,
  asset: AssetRef,
  expectedRevision: number,
): SceneManifestStoreState {
  const next = promote(store.current, asset, expectedRevision);
  return {
    current: next,
    history: [...store.history.slice(-15), cloneManifest(store.current)],
    catalog: {
      ...store.catalog,
      [asset.sha256]: { ...asset },
    },
  };
}

export function rollbackManifestStore(
  store: SceneManifestStoreState,
): { ok: boolean; store: SceneManifestStoreState; error?: string } {
  if (store.history.length === 0) {
    return { ok: false, store, error: 'No previous accepted manifest revision available for rollback.' };
  }
  const previous = store.history[store.history.length - 1];
  const nextHistory = store.history.slice(0, -1);
  return {
    ok: true,
    store: {
      ...store,
      current: cloneManifest(previous),
      history: nextHistory,
    },
  };
}

export function clearSlotInManifestStore(
  store: SceneManifestStoreState,
  role: SlotRole,
): SceneManifestStoreState {
  if (!store.current.slots[role]) return store;
  const nextSlots = { ...store.current.slots };
  delete nextSlots[role];
  const next: SceneManifest = {
    ...cloneManifest(store.current),
    revision: store.current.revision + 1,
    slots: nextSlots,
  };
  return {
    ...store,
    current: next,
    history: [...store.history.slice(-15), cloneManifest(store.current)],
  };
}

function cloneManifest(m: SceneManifest): SceneManifest {
  return {
    revision: m.revision,
    slots: { ...m.slots },
    placements: m.placements.map((p) => ({ ...p })),
  };
}

/**
 * Serializes the accepted SceneManifest store separately from the fictional Harborblock world save.
 */
export function serializeSceneManifestStore(store: SceneManifestStoreState): string {
  return JSON.stringify(store);
}

/**
 * Deserializes a persisted SceneManifest store safely; returns clean empty manifest on malformed data.
 */
export function deserializeSceneManifestStore(raw: string | null | undefined): SceneManifestStoreState {
  if (!raw || typeof raw !== 'string') return createInitialSceneManifestStore();
  try {
    const parsed = JSON.parse(raw) as Partial<SceneManifestStoreState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.current || typeof parsed.current.revision !== 'number') {
      return createInitialSceneManifestStore();
    }
    const validateManifest = (m: unknown): SceneManifest | null => {
      if (!m || typeof m !== 'object') return null;
      const obj = m as Record<string, unknown>;
      if (typeof obj.revision !== 'number' || !Number.isInteger(obj.revision) || obj.revision < 0) {
        return null;
      }
      const rawSlots = (obj.slots && typeof obj.slots === 'object' ? obj.slots : {}) as Record<string, unknown>;
      const slots: Partial<Record<SlotRole, string>> = {};
      for (const role of ['lighthouse', 'boat', 'tree'] as const) {
        const val = rawSlots[role];
        if (typeof val === 'string' && /^[a-f0-9]{64}$/.test(val)) {
          slots[role] = val;
        }
      }
      const rawPlacements = Array.isArray(obj.placements) ? obj.placements : [];
      const placements: ScenePlacement[] = [];
      for (const p of rawPlacements) {
        if (!p || typeof p !== 'object') continue;
        const po = p as Record<string, unknown>;
        if (
          typeof po.id === 'string' &&
          typeof po.assetDigest === 'string' &&
          /^[a-f0-9]{64}$/.test(po.assetDigest) &&
          typeof po.x === 'number' &&
          Number.isFinite(po.x) &&
          typeof po.y === 'number' &&
          Number.isFinite(po.y) &&
          typeof po.z === 'number' &&
          Number.isFinite(po.z) &&
          typeof po.rotation === 'number' &&
          Number.isFinite(po.rotation) &&
          typeof po.scale === 'number' &&
          Number.isFinite(po.scale) &&
          po.scale > 0
        ) {
          placements.push({
            id: po.id,
            assetDigest: po.assetDigest,
            x: po.x,
            y: po.y,
            z: po.z,
            rotation: po.rotation,
            scale: po.scale,
          });
        }
      }
      return { revision: obj.revision, slots, placements };
    };

    const current = validateManifest(parsed.current);
    if (!current) return createInitialSceneManifestStore();
    const history = Array.isArray(parsed.history)
      ? parsed.history.map(validateManifest).filter((m): m is SceneManifest => m !== null)
      : [];
    const catalog: Record<string, AssetRef> = {};
    if (parsed.catalog && typeof parsed.catalog === 'object') {
      for (const [k, v] of Object.entries(parsed.catalog)) {
        if (/^[a-f0-9]{64}$/.test(k) && v && typeof v === 'object' && typeof (v as AssetRef).assetId === 'string') {
          catalog[k] = v as AssetRef;
        }
      }
    }
    return { current, history, catalog };
  } catch {
    return createInitialSceneManifestStore();
  }
}

/**
 * Computes uniform scale factor from role fit contract (`height` scales by `size.y`, `max-dimension` scales by max axis).
 * Rejects non-finite, zero, or degenerate bounds.
 */
export function computeFitScale(
  size: { x: number; y: number; z: number },
  fit: AssetFit,
): { ok: true; scale: number; finalSize: { x: number; y: number; z: number } } | { ok: false; error: string } {
  if (
    !Number.isFinite(size.x) ||
    !Number.isFinite(size.y) ||
    !Number.isFinite(size.z) ||
    size.x <= 1e-5 ||
    size.y <= 1e-5 ||
    size.z <= 1e-5
  ) {
    return { ok: false, error: 'Non-finite or empty mesh bounding box.' };
  }
  if (!Number.isFinite(fit.target) || fit.target <= 0) {
    return { ok: false, error: 'Invalid fit target dimension.' };
  }
  const referenceDim =
    fit.mode === 'height' ? size.y : Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(referenceDim) || referenceDim <= 1e-5) {
    return { ok: false, error: 'Degenerate reference dimension for fit calculation.' };
  }
  const scale = fit.target / referenceDim;
  if (!Number.isFinite(scale) || scale <= 0) {
    return { ok: false, error: 'Computed scale factor is non-finite.' };
  }
  return {
    ok: true,
    scale,
    finalSize: {
      x: size.x * scale,
      y: size.y * scale,
      z: size.z * scale,
    },
  };
}

/**
 * Computes lowercase 64-hex SHA-256 digest of exact bytes using Web Crypto (Node 22+ and all modern browsers).
 */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digestBuf = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  const out = new Uint8Array(digestBuf);
  let hex = '';
  for (let i = 0; i < out.length; i += 1) {
    hex += out[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Strict binary GLB2 preflight validator.
 * Rejects:
 * - oversized files
 * - non-GLB2 magic/version, truncated or unaligned chunks, trailing bytes
 * - invalid UTF-8 JSON or malformed structural glTF 2.0 fields
 * - external URIs on buffers or images (must be self-contained GLB binary bufferView)
 * - unsupported `extensionsRequired`
 * - non-finite accessor bounds or out-of-range bufferViews
 * - resource-budget violations (nodes, meshes, materials, textures, triangles)
 */
export function preflightGlbBytes(
  bytes: Uint8Array,
  limits: GlbPreflightLimits = DEFAULT_GLB_PREFLIGHT_LIMITS,
): GlbPreflightReport {
  const fail = (error: string): GlbPreflightReport => ({
    ok: false,
    error,
    bytes: bytes.byteLength,
    jsonChunkBytes: 0,
    binChunkBytes: 0,
    nodeCount: 0,
    meshCount: 0,
    materialCount: 0,
    textureCount: 0,
    estimatedTriangles: 0,
    extensionsUsed: [],
    extensionsRequired: [],
  });

  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 20) {
    return fail('Malformed GLB: file is truncated (fewer than 20 bytes).');
  }
  if (bytes.byteLength > limits.maxBytes) {
    return fail(`Oversized GLB: ${bytes.byteLength} bytes exceeds ${limits.maxBytes}-byte budget.`);
  }
  if (bytes.byteLength % 4 !== 0) {
    return fail('Malformed GLB: total byte length is not 4-byte aligned.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);

  if (magic !== GLB_MAGIC) {
    return fail('Malformed GLB: invalid magic header (expected binary glTF 2.0).');
  }
  if (version !== 2) {
    return fail(`Unsupported GLB version ${version} (only GLB version 2 is accepted).`);
  }
  if (declaredLength !== bytes.byteLength) {
    return fail(
      `Malformed GLB: header length (${declaredLength}) does not match actual byteLength (${bytes.byteLength}).`,
    );
  }

  let offset = 12;
  let jsonBytes: Uint8Array | null = null;
  let binChunkBytes = 0;
  let chunkIndex = 0;

  while (offset < bytes.byteLength) {
    if (offset + 8 > bytes.byteLength) {
      return fail('Malformed GLB: truncated chunk header.');
    }
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    offset += 8;

    if (chunkLen % 4 !== 0) {
      return fail(`Malformed GLB: chunk ${chunkIndex} length (${chunkLen}) is not 4-byte aligned.`);
    }
    if (offset + chunkLen > bytes.byteLength) {
      return fail(`Malformed GLB: chunk ${chunkIndex} is truncated past end of file.`);
    }

    if (chunkIndex === 0) {
      if (chunkType !== GLB_CHUNK_JSON) {
        return fail('Malformed GLB: first chunk must be JSON.');
      }
      jsonBytes = bytes.subarray(offset, offset + chunkLen);
    } else if (chunkType === GLB_CHUNK_BIN) {
      if (binChunkBytes > 0) {
        return fail('Malformed GLB: multiple BIN chunks are not supported.');
      }
      binChunkBytes = chunkLen;
    } else if (chunkType === GLB_CHUNK_JSON) {
      return fail('Malformed GLB: duplicate JSON chunk.');
    } else {
      return fail(`Malformed GLB: unsupported unknown chunk type 0x${chunkType.toString(16)}.`);
    }

    offset += chunkLen;
    chunkIndex += 1;
  }

  if (!jsonBytes || jsonBytes.byteLength === 0) {
    return fail('Malformed GLB: missing JSON chunk.');
  }

  let gltf: Record<string, unknown>;
  try {
    const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(jsonBytes);
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fail('Malformed glTF JSON: root must be a JSON object.');
    }
    gltf = parsed as Record<string, unknown>;
  } catch {
    return fail('Malformed glTF JSON: invalid UTF-8 or JSON syntax in JSON chunk.');
  }

  // Structural glTF 2.0 validation
  const assetObj = gltf.asset as Record<string, unknown> | undefined;
  if (!assetObj || typeof assetObj.version !== 'string' || !assetObj.version.startsWith('2.')) {
    return fail('Malformed glTF: missing or unsupported asset.version (expected 2.x).');
  }

  const extensionsUsed = Array.isArray(gltf.extensionsUsed) ? gltf.extensionsUsed.map(String) : [];
  const extensionsRequired = Array.isArray(gltf.extensionsRequired)
    ? gltf.extensionsRequired.map(String)
    : [];

  for (const ext of extensionsRequired) {
    if (!ALLOWED_GLTF_REQUIRED_EXTENSIONS.has(ext)) {
      return fail(`Unsupported glTF required extension: ${ext}.`);
    }
  }

  // Reject any external URIs in buffers or images (must be self-contained GLB2 binary bufferView)
  const buffers = Array.isArray(gltf.buffers) ? (gltf.buffers as Array<Record<string, unknown>>) : [];
  for (let i = 0; i < buffers.length; i += 1) {
    const buf = buffers[i];
    if (typeof buf.uri === 'string' && buf.uri.trim().length > 0) {
      return fail(`Rejected external or embedded URI on buffers[${i}] — self-contained GLB2 BIN chunk required.`);
    }
    if (typeof buf.byteLength !== 'number' || !Number.isFinite(buf.byteLength) || buf.byteLength < 0) {
      return fail(`Malformed glTF: buffers[${i}].byteLength is invalid.`);
    }
    if (i === 0 && binChunkBytes > 0 && buf.byteLength > binChunkBytes) {
      return fail(`Malformed glTF: buffers[0].byteLength (${buf.byteLength}) exceeds BIN chunk (${binChunkBytes}).`);
    }
  }

  const images = Array.isArray(gltf.images) ? (gltf.images as Array<Record<string, unknown>>) : [];
  for (let i = 0; i < images.length; i += 1) {
    const img = images[i];
    if (typeof img.uri === 'string' && img.uri.trim().length > 0) {
      return fail(`Rejected external URI on images[${i}] — images must reference internal bufferView.`);
    }
  }

  // Validate bufferViews stay inside BIN chunk
  const bufferViews = Array.isArray(gltf.bufferViews)
    ? (gltf.bufferViews as Array<Record<string, unknown>>)
    : [];
  for (let i = 0; i < bufferViews.length; i += 1) {
    const bv = bufferViews[i];
    const bOffset = typeof bv.byteOffset === 'number' ? bv.byteOffset : 0;
    const bLen = typeof bv.byteLength === 'number' ? bv.byteLength : -1;
    if (!Number.isFinite(bOffset) || !Number.isFinite(bLen) || bOffset < 0 || bLen < 0) {
      return fail(`Malformed glTF: bufferViews[${i}] has invalid byteOffset/byteLength.`);
    }
    if (binChunkBytes > 0 && bOffset + bLen > binChunkBytes) {
      return fail(`Malformed glTF: bufferViews[${i}] exceeds BIN chunk bounds.`);
    }
  }

  const nodes = Array.isArray(gltf.nodes) ? (gltf.nodes as Array<Record<string, unknown>>) : [];
  const meshes = Array.isArray(gltf.meshes) ? (gltf.meshes as Array<Record<string, unknown>>) : [];
  const materials = Array.isArray(gltf.materials) ? gltf.materials : [];
  const textures = Array.isArray(gltf.textures) ? gltf.textures : [];
  const accessors = Array.isArray(gltf.accessors)
    ? (gltf.accessors as Array<Record<string, unknown>>)
    : [];

  if (meshes.length === 0) {
    return fail('Empty GLB: contains zero meshes.');
  }
  if (nodes.length > limits.maxNodes) {
    return fail(`Resource budget exceeded: ${nodes.length} nodes > max ${limits.maxNodes}.`);
  }
  if (meshes.length > limits.maxMeshes) {
    return fail(`Resource budget exceeded: ${meshes.length} meshes > max ${limits.maxMeshes}.`);
  }
  if (materials.length > limits.maxMaterials) {
    return fail(`Resource budget exceeded: ${materials.length} materials > max ${limits.maxMaterials}.`);
  }
  if (textures.length > limits.maxTextures) {
    return fail(`Resource budget exceeded: ${textures.length} textures > max ${limits.maxTextures}.`);
  }

  // Validate accessor min/max are finite when present
  for (let i = 0; i < accessors.length; i += 1) {
    const acc = accessors[i];
    for (const boundKey of ['min', 'max'] as const) {
      if (Array.isArray(acc[boundKey])) {
        for (const v of acc[boundKey] as unknown[]) {
          if (typeof v !== 'number' || !Number.isFinite(v)) {
            return fail(`Malformed glTF: accessors[${i}].${boundKey} contains non-finite bounds.`);
          }
        }
      }
    }
  }

  // Estimate triangle count from primitives
  let estimatedTriangles = 0;
  for (const mesh of meshes) {
    const prims = Array.isArray(mesh.primitives)
      ? (mesh.primitives as Array<Record<string, unknown>>)
      : [];
    for (const prim of prims) {
      const mode = typeof prim.mode === 'number' ? prim.mode : 4; // 4 = TRIANGLES
      const idxAccIdx = typeof prim.indices === 'number' ? prim.indices : null;
      const attrs = (prim.attributes && typeof prim.attributes === 'object'
        ? prim.attributes
        : {}) as Record<string, unknown>;
      const posAccIdx = typeof attrs.POSITION === 'number' ? attrs.POSITION : null;

      let count = 0;
      if (idxAccIdx !== null && accessors[idxAccIdx] && typeof accessors[idxAccIdx].count === 'number') {
        count = accessors[idxAccIdx].count as number;
      } else if (posAccIdx !== null && accessors[posAccIdx] && typeof accessors[posAccIdx].count === 'number') {
        count = accessors[posAccIdx].count as number;
      }

      if (mode === 4) estimatedTriangles += Math.floor(count / 3);
      else if (mode === 5 || mode === 6) estimatedTriangles += Math.max(0, count - 2);
    }
  }

  if (estimatedTriangles === 0) {
    return fail('Empty GLB: meshes contain zero renderable triangles.');
  }
  if (estimatedTriangles > limits.maxTriangles) {
    return fail(
      `Resource budget exceeded: ${estimatedTriangles.toLocaleString()} triangles > max ${limits.maxTriangles.toLocaleString()}.`,
    );
  }

  return {
    ok: true,
    bytes: bytes.byteLength,
    jsonChunkBytes: jsonBytes.byteLength,
    binChunkBytes,
    nodeCount: nodes.length,
    meshCount: meshes.length,
    materialCount: materials.length,
    textureCount: textures.length,
    estimatedTriangles,
    extensionsUsed,
    extensionsRequired,
  };
}

export interface DisposableGpuResource {
  dispose: () => void;
}

interface RefTrackedEntry {
  refCount: number;
  resources: Set<DisposableGpuResource>;
  disposed: boolean;
}

/**
 * Deterministic ref-counted GPU resource pool.
 * Shared geometries, materials, and textures across cloned GLB instances are acquired per mount
 * and disposed ONLY when the last active reference is released (`refCount === 0`).
 */
export class GpuResourceRefPool {
  private entries = new Map<string, RefTrackedEntry>();
  private totalAcquires = 0;
  private totalReleases = 0;
  private totalDisposals = 0;

  public acquire(key: string, resources?: Iterable<DisposableGpuResource>): number {
    let entry = this.entries.get(key);
    if (!entry) {
      entry = { refCount: 0, resources: new Set(), disposed: false };
      this.entries.set(key, entry);
    }
    if (resources) {
      for (const r of resources) {
        if (r && typeof r.dispose === 'function') {
          entry.resources.add(r);
        }
      }
    }
    entry.refCount += 1;
    entry.disposed = false;
    this.totalAcquires += 1;
    return entry.refCount;
  }

  public release(key: string): { remainingRefs: number; disposedCount: number } {
    const entry = this.entries.get(key);
    if (!entry) return { remainingRefs: 0, disposedCount: 0 };

    entry.refCount = Math.max(0, entry.refCount - 1);
    this.totalReleases += 1;

    if (entry.refCount === 0 && !entry.disposed) {
      let disposedCount = 0;
      for (const res of entry.resources) {
        try {
          res.dispose();
          disposedCount += 1;
        } catch {
          // ignore double-dispose errors
        }
      }
      entry.disposed = true;
      entry.resources.clear();
      this.entries.delete(key);
      this.totalDisposals += disposedCount;
      return { remainingRefs: 0, disposedCount };
    }

    return { remainingRefs: entry.refCount, disposedCount: 0 };
  }

  public getRefCount(key: string): number {
    return this.entries.get(key)?.refCount ?? 0;
  }

  public getStats(): {
    activeKeys: number;
    totalAcquires: number;
    totalReleases: number;
    totalDisposals: number;
  } {
    return {
      activeKeys: this.entries.size,
      totalAcquires: this.totalAcquires,
      totalReleases: this.totalReleases,
      totalDisposals: this.totalDisposals,
    };
  }
}

/**
 * Helper to synthesize a minimal valid binary GLB2 buffer (single triangle mesh) for pure deterministic tests.
 */
export function buildMinimalValidGlb2Bytes(options?: {
  externalUri?: string;
  requiredExtension?: string;
  triangleCount?: number;
}): Uint8Array {
  const triCount = Math.max(1, options?.triangleCount ?? 1);
  // 3 vertices per triangle * 3 floats * 4 bytes = 36 bytes per triangle
  const posFloatCount = triCount * 9;
  const binRawLen = posFloatCount * 4;
  const binPaddedLen = Math.ceil(binRawLen / 4) * 4;
  const binBuf = new Uint8Array(binPaddedLen);
  const binView = new DataView(binBuf.buffer);
  for (let t = 0; t < triCount; t += 1) {
    const base = t * 9;
    // Triangle spanning x: [0, 12], y: [0, 2], z: [0, 4] for deterministic height-fit testing
    const coords = [0, 0, 0, 12, 0, 4, 6, 2, 2];
    for (let j = 0; j < 9; j += 1) {
      binView.setFloat32((base + j) * 4, coords[j], true);
    }
  }

  const gltf: Record<string, unknown> = {
    asset: { version: '2.0', generator: 'harborblock-test-synth' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, mode: 4 }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: triCount * 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [12, 2, 4],
      },
    ],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: binRawLen }],
    buffers: [
      options?.externalUri
        ? { byteLength: binRawLen, uri: options.externalUri }
        : { byteLength: binRawLen },
    ],
  };

  if (options?.requiredExtension) {
    gltf.extensionsUsed = [options.requiredExtension];
    gltf.extensionsRequired = [options.requiredExtension];
  }

  const jsonBytesRaw = new TextEncoder().encode(JSON.stringify(gltf));
  const jsonPaddedLen = Math.ceil(jsonBytesRaw.byteLength / 4) * 4;
  const jsonChunk = new Uint8Array(jsonPaddedLen);
  jsonChunk.fill(0x20); // space padding per GLB2 spec
  jsonChunk.set(jsonBytesRaw);

  const totalLen = 12 + 8 + jsonPaddedLen + 8 + binPaddedLen;
  const out = new Uint8Array(totalLen);
  const view = new DataView(out.buffer);
  view.setUint32(0, GLB_MAGIC, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);

  // JSON chunk
  view.setUint32(12, jsonPaddedLen, true);
  view.setUint32(16, GLB_CHUNK_JSON, true);
  out.set(jsonChunk, 20);

  // BIN chunk
  const binHeaderOffset = 20 + jsonPaddedLen;
  view.setUint32(binHeaderOffset, binPaddedLen, true);
  view.setUint32(binHeaderOffset + 4, GLB_CHUNK_BIN, true);
  out.set(binBuf, binHeaderOffset + 8);

  return out;
}
