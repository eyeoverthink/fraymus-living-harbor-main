// Working-harbor props for the plaza and the waterfront: crab pots with their buoys, and a brass lantern on
// old pilings. They stand on the ground, and walking up to one opens it: the pot gives up its shells, the
// lantern lights. The save keeps the kind name 'question_block' so older cities still load.
import * as THREE from 'three';

export type HarborPropLook = 'crab-pots' | 'lantern-pilings';

/** Odd ids are crab pots, even ids a lantern, so a pair always shows both. */
export function harborPropLook(id: string): HarborPropLook {
  const n = Number(/(\d+)$/.exec(id)?.[1] ?? 1);
  return n % 2 ? 'crab-pots' : 'lantern-pilings';
}

const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...extra });

function add(group: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** One trap: a wooden frame with netting you can see through. */
function crabPot(wood: THREE.Material, net: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const w = 1.15;
  const h = 0.56;
  const d = 0.78;
  for (const x of [-w / 2, 0, w / 2]) {
    for (const z of [-d / 2, d / 2]) add(g, new THREE.BoxGeometry(0.06, h, 0.06), wood, x, h / 2, z);
    for (const y of [0.03, h]) add(g, new THREE.BoxGeometry(0.06, 0.06, d), wood, x, y, 0);
  }
  for (const y of [0.03, h]) for (const z of [-d / 2, d / 2]) add(g, new THREE.BoxGeometry(w + 0.08, 0.06, 0.06), wood, 0, y, z);
  // Netting: thin bars, so the pot reads as a cage from every side.
  for (let i = 1; i < 8; i++) {
    const x = -w / 2 + (w * i) / 8;
    for (const z of [-d / 2, d / 2]) add(g, new THREE.BoxGeometry(0.018, h, 0.018), net, x, h / 2, z);
    add(g, new THREE.BoxGeometry(0.018, 0.018, d), net, x, h + 0.02, 0);
  }
  for (let i = 1; i < 4; i++) {
    const y = (h * i) / 4;
    for (const z of [-d / 2, d / 2]) add(g, new THREE.BoxGeometry(w, 0.018, 0.018), net, 0, y, z);
    for (const x of [-w / 2, w / 2]) add(g, new THREE.BoxGeometry(0.018, 0.018, d), net, x, y, 0);
  }
  return g;
}

export function buildHarborProp(id: string, used: boolean): THREE.Group {
  const group = new THREE.Group();
  if (harborPropLook(id) === 'crab-pots') {
    const wood = mat(0x9a7446);
    const net = mat(0x3f6f64);
    const low = crabPot(wood, net);
    const low2 = crabPot(wood, net);
    low2.position.set(0.1, 0, -0.92);
    low2.rotation.y = 0.12;
    const top = crabPot(wood, net);
    top.position.set(0.05, 0.6, -0.42);
    top.rotation.y = -0.18;
    group.add(low, low2, top);
    const rope = add(group, new THREE.TorusGeometry(0.24, 0.05, 6, 16), mat(0xd8c08a), 0.92, 0.06, 0.3);
    rope.rotation.x = Math.PI / 2;
    for (const [x, z, color] of [[-0.85, 0.35, 0xc8372d], [0.95, -0.35, 0xf0a63a]] as const) {
      add(group, new THREE.CylinderGeometry(0.15, 0.15, 0.36, 12), mat(color), x, 0.2, z).rotation.z = 1.35;
      add(group, new THREE.CylinderGeometry(0.155, 0.155, 0.1, 12), mat(0xf6f1e4), x, 0.2, z).rotation.z = 1.35;
    }
    const catchLight = new THREE.Group();
    const shell = mat(0x7ff0dd, { emissive: new THREE.Color(0x2dd4bf), emissiveIntensity: 0.9 });
    for (const [x, z] of [[-0.3, 0.08], [0.05, -0.12], [0.34, 0.1]] as const) {
      const s = add(catchLight, new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), shell, x, 0.08, z);
      s.castShadow = false;
    }
    group.add(catchLight);
    group.userData.catchLight = catchLight;
  } else {
    const pile = mat(0x5b4a38);
    const band = mat(0x2b2f36, { metalness: 0.5, roughness: 0.5 });
    const tops: Array<[number, number, number]> = [[0, 0, 1.55], [-0.5, 0.12, 1.02], [0.4, 0.38, 0.8]];
    for (const [x, z, h] of tops) {
      add(group, new THREE.CylinderGeometry(0.2, 0.23, h, 10), pile, x, h / 2, z);
      add(group, new THREE.CylinderGeometry(0.235, 0.235, 0.07, 10), band, x, h - 0.16, z);
    }
    const rope = add(group, new THREE.TorusGeometry(0.25, 0.05, 6, 18), mat(0xd8c08a), 0, 0.72, 0);
    rope.rotation.x = Math.PI / 2;
    const brass = mat(0xc8963e, { metalness: 0.78, roughness: 0.3 });
    add(group, new THREE.CylinderGeometry(0.2, 0.23, 0.08, 12), brass, 0, 1.6, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      add(group, new THREE.CylinderGeometry(0.018, 0.018, 0.4, 6), brass, Math.cos(a) * 0.17, 1.83, Math.sin(a) * 0.17);
    }
    add(group, new THREE.ConeGeometry(0.25, 0.2, 12), brass, 0, 2.12, 0);
    const ring = add(group, new THREE.TorusGeometry(0.09, 0.02, 6, 14), brass, 0, 2.29, 0);
    ring.castShadow = false;
    const glass = add(
      group,
      new THREE.CylinderGeometry(0.13, 0.13, 0.36, 12),
      mat(0xffe2a0, { emissive: new THREE.Color(0xffa726), roughness: 0.3 }),
      0, 1.83, 0,
    );
    glass.castShadow = false;
    group.userData.flame = glass;
  }
  setHarborPropUsed(group, used);
  return group;
}

/** Opened: the shells are gone from the pot, or the lantern burns bright. */
export function setHarborPropUsed(group: THREE.Object3D, used: boolean): void {
  const { catchLight, flame } = group.userData as { catchLight?: THREE.Object3D; flame?: THREE.Mesh };
  if (catchLight) catchLight.visible = !used;
  if (flame) (flame.material as THREE.MeshStandardMaterial).emissiveIntensity = used ? 1.8 : 0.35;
}
