// CH 08's fjord: snowy peaks, still water, red cabins on stilts, and the places the Ferry Desk stamps.
// The fjord itself never changes; showOutposts() draws what the saved blueprints say, each on its own lot.
import * as THREE from 'three';
import { FJORD, FJORD_SHORE, fjordLot, type FjordOutpost } from '../shared/fjordPlace.ts';

export interface FjordHandle {
  group: THREE.Group;
  showOutposts: (list: readonly FjordOutpost[]) => void;
  outpostGroups: ReadonlyMap<string, THREE.Group>;
}

const WATER_Y = -0.35;
const LAND_Y = 0.32;

// Small, steady "random" numbers, so the fjord looks the same on every visit.
function steady(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}

const paint = (color: THREE.ColorRepresentation, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.86, ...extra });

/** A rugged peak: rock below the snow line, snow above it, one mesh. */
function peak(radius: number, height: number, rock: THREE.ColorRepresentation, snowline01: number, seed: number): THREE.Mesh {
  const rand = steady(seed);
  const rings = 9;
  const sides = 13;
  const at: THREE.Vector3[][] = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const row: THREE.Vector3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const ridge = 1 + 0.22 * Math.sin(a * 3 + seed) + 0.16 * (rand() - 0.5);
      const w = radius * (1 - t) ** 1.18 * ridge;
      row.push(new THREE.Vector3(Math.cos(a) * w, height * t * (r === rings ? 1 : 1 + 0.1 * (rand() - 0.5)), Math.sin(a) * w));
    }
    at.push(row);
  }
  const pos: number[] = [];
  const col: number[] = [];
  const rockColor = new THREE.Color(rock);
  const darkRock = rockColor.clone().multiplyScalar(0.72);
  const snow = new THREE.Color(0xf4f8fc);
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const mid = (a.y + b.y + c.y) / 3 / height;
    const color = mid > snowline01 + (rand() - 0.5) * 0.1 ? snow : rand() > 0.5 ? rockColor : darkRock;
    for (const v of [a, b, c]) {
      pos.push(v.x, v.y, v.z);
      col.push(color.r, color.g, color.b);
    }
  };
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      face(at[r][i], at[r + 1][i], at[r][j]);
      if (r < rings - 1) face(at[r][j], at[r + 1][i], at[r + 1][j]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
}

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/** A fisherman's cabin on stilts, gable to the water. */
function cabin(wall: THREE.ColorRepresentation, snowRoof: boolean, size = 1): THREE.Group {
  const g = new THREE.Group();
  const wood = paint(wall);
  const trim = paint(0xf7f2e8);
  const stilt = paint(0x4a3a2c);
  const lit = paint(0xffd58a, { emissive: new THREE.Color(0xffb347), emissiveIntensity: 0.55 });
  for (const x of [-0.75, 0.75]) for (const z of [-0.8, 0.8]) g.add(box(0.12, 1, 0.12, stilt, x, 0.3, z));
  g.add(box(1.8, 1.3, 2, wood, 0, 1.4, 0), box(1.96, 0.1, 2.3, stilt, 0, 0.76, 0));
  const gable = new THREE.Shape([new THREE.Vector2(-0.9, 0), new THREE.Vector2(0.9, 0), new THREE.Vector2(0, 0.85)]);
  const top = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 2, bevelEnabled: false }), wood);
  top.position.set(0, 2.05, -1);
  g.add(top);
  const roof = paint(snowRoof ? 0xf1f6fb : 0x2f3640);
  for (const s of [-1, 1]) {
    const half = box(1.42, 0.1, 2.3, roof, s * 0.5, 2.51, 0);
    half.rotation.z = -s * Math.atan2(0.85, 0.9);
    g.add(half);
  }
  g.add(box(0.42, 0.8, 0.06, trim, -0.42, 1.2, 1.02), box(0.5, 0.46, 0.05, trim, 0.38, 1.5, 1.01), box(0.38, 0.34, 0.06, lit, 0.38, 1.5, 1.02));
  g.scale.setScalar(size);
  return g;
}

function pine(h: number): THREE.Group {
  const g = new THREE.Group();
  const green = paint(0x2c5a45);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, h * 0.3, 6), paint(0x4a3728));
  trunk.position.y = h * 0.15;
  g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(h * (0.3 - i * 0.065), h * 0.42, 7), green);
    c.position.y = h * (0.38 + i * 0.22);
    g.add(c);
  }
  return g;
}

function pier(length: number): THREE.Group {
  const g = new THREE.Group();
  const deck = paint(0x8a6a4a);
  const post = paint(0x4a3a2c);
  g.add(box(1, 0.1, length, deck, 0, 0.36, length / 2));
  for (let z = 0.4; z <= length; z += 1.3) for (const x of [-0.44, 0.44]) g.add(box(0.1, 1.3, 0.1, post, x, -0.1, Math.min(z, length - 0.1)));
  return g;
}

function rowboat(hull: THREE.ColorRepresentation): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), paint(hull, { side: THREE.DoubleSide }));
  body.scale.set(0.8, 0.7, 2.1);
  body.position.y = 0.3;
  const seat = paint(0xc89b5a);
  g.add(body, box(0.5, 0.05, 0.14, seat, 0, 0.24, 0.1), box(0.44, 0.05, 0.14, seat, 0, 0.24, -0.35));
  return g;
}

function lighthouse(): THREE.Group {
  const g = new THREE.Group();
  const white = paint(0xf8f5ee);
  const red = paint(0xb8362c);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42 - i * 0.05, 0.47 - i * 0.05, 0.8, 12), i % 2 ? red : white);
    m.position.y = 0.4 + i * 0.8;
    g.add(m);
  }
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 10), paint(0xfff2b0, { emissive: new THREE.Color(0xffd866), emissiveIntensity: 1.4 }));
  lamp.position.y = 3.4;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.34, 10), red);
  cap.position.y = 3.75;
  g.add(lamp, cap);
  return g;
}

function outpost(o: FjordOutpost): THREE.Group {
  const g = new THREE.Group();
  const lot = fjordLot(o.lot);
  g.position.set(lot.x, 0, lot.z);
  // The photo's skyline: a taller mountain in the picture is a taller mountain here, in its own land color.
  const height = 4 + (Math.max(35, Math.min(180, o.mountainHeightM)) - 35) * 0.055;
  const hill = peak(height * 0.62, height, o.palette.land, o.snowline01, o.lot * 17 + 5);
  hill.position.set(0.6, LAND_Y - 0.1, -9.4);
  g.add(hill);
  const length = 2.4 + Math.max(8, Math.min(50, o.pierLengthM)) * 0.09;
  const shoreZ = 4.6;
  const p = pier(length);
  p.position.z = shoreZ;
  g.add(p);
  const cabins = Math.max(1, Math.min(7, o.cabins));
  for (let i = 0; i < cabins; i++) {
    const side = i % 2 ? 1 : -1;
    const c = cabin(o.palette.cabin, o.snowRoofs, 0.82);
    c.position.set(side * (1.75 + Math.floor(i / 2) * 1.75), LAND_Y - 0.25, shoreZ - 0.6 - (i >> 1) * 0.35);
    g.add(c);
  }
  for (let i = 0; i < Math.min(5, o.boats); i++) {
    const b = rowboat(i % 2 ? 0xe8e2d0 : o.palette.cabin);
    b.position.set((i % 2 ? 1 : -1) * (1.35 + (i >> 1) * 1.3), WATER_Y + 0.15, shoreZ + length - 0.6 - (i >> 1) * 0.5);
    b.rotation.y = (i - 2) * 0.35;
    g.add(b);
  }
  if (o.lighthouse) {
    const l = lighthouse();
    l.position.set(3.9, LAND_Y, 1.6);
    g.add(l);
  }
  return g;
}

function freeAll(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });
}

export function buildFjord(): FjordHandle {
  const group = new THREE.Group();
  group.name = 'ch08-fjord';
  const rand = steady(8);

  const shoreShape = new THREE.Shape();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = 1.03 + 0.05 * Math.sin(a * 5) + 0.03 * Math.cos(a * 9);
    const x = Math.cos(a) * FJORD_SHORE.rx * r;
    const y = Math.sin(a) * FJORD_SHORE.rz * r;
    if (i) shoreShape.lineTo(x, y);
    else shoreShape.moveTo(x, y);
  }
  const shore = new THREE.Mesh(new THREE.ExtrudeGeometry(shoreShape, { depth: 1.1, bevelEnabled: false }), [paint(0x6f8a6a), paint(0x6b6f74)]);
  shore.rotation.x = -Math.PI / 2;
  shore.position.set(FJORD.x, LAND_Y - 1.1, FJORD.z);
  shore.receiveShadow = true;
  group.add(shore);

  // The wall of peaks behind the shore, tallest left of the middle, and two arms that close the fjord.
  const range: Array<[number, number, number, number]> = [
    [-27, -13, 9, 13], [-16, -17, 11, 21], [-4, -20, 11, 17], [8, -18, 10, 19], [19, -15, 9, 14], [28, -10, 7, 9], [-32, -4, 7, 9],
  ];
  range.forEach(([x, z, r, h], i) => {
    const m = peak(r, h, i % 2 ? 0x5c6672 : 0x4e5965, 0.5, i * 31 + 7);
    m.position.set(FJORD.x + x, WATER_Y - 0.6, FJORD.z + z);
    group.add(m);
  });

  // The village that was here before anybody stamped anything: red cabins at both ends, the middle left open.
  for (const [x, z, s] of [[-20.2, 1.2, 1], [-17.6, 2.6, 0.95], [-14.9, 3.6, 0.9], [4.6, 4.9, 0.9], [13.1, 4.2, 0.95], [21.2, 0.6, 0.9]] as const) {
    const c = cabin(0xa8322a, true, s);
    c.position.set(FJORD.x + x, LAND_Y - 0.25, FJORD.z + z);
    group.add(c);
  }
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + (i / 25) * Math.PI;
    const p = pine(1.6 + rand() * 1.5);
    p.position.set(FJORD.x + Math.cos(a) * FJORD_SHORE.rx * (0.9 + rand() * 0.06), LAND_Y, FJORD.z + Math.sin(a) * FJORD_SHORE.rz * (0.72 + rand() * 0.2));
    group.add(p);
  }
  const still = rowboat(0xe8e2d0);
  still.position.set(FJORD.x - 5.2, WATER_Y + 0.15, FJORD.z + 10.2);
  still.rotation.y = 0.7;
  group.add(still);

  const outpostGroups = new Map<string, THREE.Group>();
  let shown = '';
  return {
    group,
    outpostGroups,
    showOutposts(list) {
      const key = JSON.stringify(list);
      if (key === shown) return;
      shown = key;
      for (const g of outpostGroups.values()) {
        group.remove(g);
        freeAll(g);
      }
      outpostGroups.clear();
      const byLot = new Map<number, FjordOutpost>();
      for (const o of list) byLot.set(((o.lot % 4) + 4) % 4, o);
      for (const o of byLot.values()) {
        const g = outpost(o);
        outpostGroups.set(o.id, g);
        group.add(g);
      }
    },
  };
}
