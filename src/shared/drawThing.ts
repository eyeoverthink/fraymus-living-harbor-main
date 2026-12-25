// Draws the solids from things.ts. Everything with the same surface becomes one mesh, so a building is a few draws, not hundreds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Solid } from './things.ts';

const RAD = Math.PI / 180;
const tri = (points: number[][]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.computeVertexNormals();
  return g;
};
const quad = (a: number[], b: number[], c: number[], d: number[]) => [a, b, c, a, c, d];

// Each is 1 by 1 by 1, standing on y = 0
function unit(s: Solid): THREE.BufferGeometry {
  const h = 0.5;
  switch (s.make) {
    case 'post': return new THREE.CylinderGeometry(h * (s.top ?? 1), h, 1, 24).translate(0, h, 0);
    case 'ball': return new THREE.SphereGeometry(h, 20, 14).translate(0, h, 0);
    case 'dome': return new THREE.SphereGeometry(h, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1);
    case 'gable': return tri([...quad([-h, 0, h], [h, 0, h], [h, 1, 0], [-h, 1, 0]), ...quad([h, 0, -h], [-h, 0, -h], [-h, 1, 0], [h, 1, 0]), [h, 0, h], [h, 0, -h], [h, 1, 0], [-h, 0, -h], [-h, 0, h], [-h, 1, 0], ...quad([-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h])]);
    case 'hip': return tri([...quad([-h, 0, h], [h, 0, h], [h / 2, 1, 0], [-h / 2, 1, 0]), ...quad([h, 0, -h], [-h, 0, -h], [-h / 2, 1, 0], [h / 2, 1, 0]), [h, 0, h], [h, 0, -h], [h / 2, 1, 0], [-h, 0, -h], [-h, 0, h], [-h / 2, 1, 0], ...quad([-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h])]);
    case 'ramp': return tri([...quad([-h, 0, -h], [-h, 1, h], [h, 1, h], [h, 0, -h]), ...quad([-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]), [h, 0, h], [h, 0, -h], [h, 1, h], [-h, 0, -h], [-h, 0, h], [-h, 1, h], ...quad([-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h])]);
    default: return new THREE.BoxGeometry(1, 1, 1).translate(0, h, 0);
  }
}

function shapeOf(s: Solid): THREE.BufferGeometry {
  const [w, h, d] = s.size;
  let g: THREE.BufferGeometry;
  if (s.make === 'poly') {
    const c = s.corners ?? [], fan: number[][] = [];
    for (let i = 1; i < c.length - 1; i += 1) fan.push(c[0], c[i], c[i + 1]);
    return tri(fan);
  }
  if (s.make === 'ring') {
    const tube = Math.min(d / 2, h / 4);
    g = new THREE.TorusGeometry(h / 2 - tube, tube, 10, 36).scale(w / h, 1, 1).translate(0, h / 2, 0);
  } else g = unit(s).scale(w, h, d);
  const centred = s.make === 'ring' || s.make === 'sign'; // their "at" is the middle, not the foot
  const [rx, ry, rz] = s.turn ?? [0, 0, 0];
  g.translate(0, -h / 2, 0);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD, 'YXZ')));
  return g.translate(s.at[0], s.at[1] + (centred ? 0 : h / 2), s.at[2]);
}

function signPicture(s: Solid): THREE.CanvasTexture {
  const c = document.createElement('canvas'), k = Math.min(160, 1024 / s.size[0]);
  c.width = Math.max(64, Math.round(s.size[0] * k)); c.height = Math.max(32, Math.round(s.size[1] * k));
  const x = c.getContext('2d')!;
  x.fillStyle = s.color; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = s.ink ?? '#fff1d6'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = c.height * 0.66;
  do x.font = `800 ${size}px system-ui, sans-serif`; while (x.measureText(s.words ?? '').width > c.width * 0.9 && (size -= 2) > 8);
  x.fillText(s.words ?? '', c.width / 2, c.height * 0.53);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const MATERIALS: Record<string, () => THREE.Material> = {
  plain: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }),
  metal: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide }),
  glow: () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  glass: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }),
};

export interface DrawnThing { group: THREE.Group; triangles: number; dispose(): void }

export function drawThing(solids: Solid[]): DrawnThing {
  const bins = new Map<string, THREE.BufferGeometry[]>(), group = new THREE.Group(), owned: Array<{ dispose(): void }> = [];
  let triangles = 0;
  for (const s of solids) {
    let g = shapeOf(s);
    if (s.make === 'sign' && s.words) {
      const map = signPicture(s), face = new THREE.PlaneGeometry(s.size[0], s.size[1]).translate(0, 0, s.size[2] / 2 + 0.01);
      const [rx, ry, rz] = s.turn ?? [0, 0, 0];
      face.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD, 'YXZ'))).translate(...s.at);
      const m = new THREE.MeshBasicMaterial({ map });
      group.add(new THREE.Mesh(face, m)); owned.push(map, face, m); triangles += 2;
    }
    if (g.index) g = g.toNonIndexed();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const n = g.attributes.position.count, c = new THREE.Color(s.color), rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) rgb.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    const bin = s.look ?? 'plain';
    bins.set(bin, [...(bins.get(bin) ?? []), g]);
    triangles += n / 3;
  }
  for (const [bin, list] of bins) {
    const g = mergeGeometries(list), m = MATERIALS[bin]();
    list.forEach((x) => x.dispose());
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = bin === 'plain' || bin === 'metal';
    group.add(mesh); owned.push(g, m);
  }
  return { group, triangles, dispose: () => { owned.forEach((x) => x.dispose()); group.removeFromParent(); } };
}
