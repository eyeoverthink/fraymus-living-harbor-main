/**
 * Multi-City 3D Procedural Architecture & Maritime Vessels:
 * - Frostspire Crossing (Nordic Alpine Harbor Island, Roads, Pier, Skyline, Streetlamps)
 * - Grand Strait Suspension Bridge (Twin Crimson Towers, Parabolic Main Cables, Arched Deck)
 * - Frostspire Signature Landmarks (Clocktower Monument, Aurora Observatory, Nordic Alpine Grand Hall)
 * - Inter-City Commuter Ferry Vessels (Multi-Deck Passenger Ferries with Wake & Radar)
 */

import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import { ROAD_LOOP_RADIUS, groundHeightAt } from './worldLogic';
import { BRIDGE_SPEC, FROSTSPIRE_CENTER_X, bridgeHeightAt } from './multiCityWorld';

export interface SecondCityRefs {
  group: THREE.Group;
  landMesh: THREE.Mesh;
  snowCapMeshes: THREE.Mesh[];
  lampBulbs: THREE.MeshStandardMaterial[];
  observatoryDome: THREE.Group;
  auroraRingMat: THREE.MeshStandardMaterial;
  streetLamps: Array<{ id: string; x: number; z: number; group: THREE.Group; pivot: THREE.Group }>;
}

export interface BridgeRefs {
  group: THREE.Group;
  deckMeshes: THREE.Mesh[];
  lampBulbs: THREE.MeshStandardMaterial[];
  beaconMats: THREE.MeshStandardMaterial[];
}

function makeClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Roman-style hour ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(64, 64);
    ctx.rotate(a);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-2.5, -50, 5, i % 3 === 0 ? 12 : 7);
    ctx.restore();
  }
  // Clock hands
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64, 28);
  ctx.moveTo(64, 64);
  ctx.lineTo(92, 64);
  ctx.stroke();

  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(64, 64, 6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFerrySignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 58);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(subtitle, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds Frostspire Crossing — a complete Nordic Alpine Harbor City centered at (76, 0)
 * with slate-granite cliffs, snow-frosted terrain, full ring road + cross avenue,
 * Clocktower Monument, Aurora Observatory, Nordic Alpine Grand Hall, West Ferry Pier,
 * and timber-and-copper northern skyline buildings.
 */
export function buildFrostspireCityTerrain(textures: ProceduralTexturePack): SecondCityRefs {
  const FX = FROSTSPIRE_CENTER_X;
  const group = new THREE.Group();
  group.name = 'frostspire_city_group';

  const snowCapMeshes: THREE.Mesh[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  const streetLamps: SecondCityRefs['streetLamps'] = [];

  // 1. Sculpted Nordic Island Shape (mirrors Harborblock with a West-facing Ferry Cove!)
  const islandShape = new THREE.Shape();
  const segs = 48;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // West harbor cove indent facing Harborblock across the Strait (cos < 0)
    const bayIndent = cos < -0.32 ? Math.max(0, Math.pow(-cos - 0.32, 1.35)) * 8.2 : 0;
    const crag = Math.sin(a * 5) * 0.65 + Math.cos(a * 3) * 0.45;
    const r = 27.6 - bayIndent + crag;
    const px = cos * r;
    const py = sin * r;
    if (i === 0) islandShape.moveTo(px, py);
    else islandShape.lineTo(px, py);
  }

  // Dark Nordic slate & granite cliff base
  const cliffGeo = new THREE.ExtrudeGeometry(islandShape, {
    depth: 3.1,
    bevelEnabled: true,
    bevelThickness: 0.42,
    bevelSize: 0.72,
    bevelSegments: 2,
  });
  cliffGeo.rotateX(Math.PI / 2);
  const cliffMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.09,
    roughness: 0.88,
    metalness: 0.08,
  });
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  cliffMesh.position.set(FX, -0.18, 0);
  cliffMesh.receiveShadow = true;
  group.add(cliffMesh);

  // Snow-frosted alpine ground cap (raycast target for building in Frostspire!)
  const landGeo = new THREE.ShapeGeometry(islandShape, 36);
  landGeo.rotateX(-Math.PI / 2);
  const landMat = new THREE.MeshStandardMaterial({
    color: 0xe2eef8,
    roughness: 0.86,
    metalness: 0.02,
  });
  const landMesh = new THREE.Mesh(landGeo, landMat);
  landMesh.position.set(FX, 0.3, 0);
  landMesh.receiveShadow = true;
  landMesh.name = 'land_surface_frostspire';
  snowCapMeshes.push(landMesh);
  group.add(landMesh);

  // Subtle coastal ice/snow rim apron along shoreline
  const beachGeo = new THREE.RingGeometry(23.8, 28.4, 48);
  beachGeo.rotateX(-Math.PI / 2);
  const beachMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.86,
    metalness: 0.05,
  });
  const beachMesh = new THREE.Mesh(beachGeo, beachMat);
  beachMesh.position.set(FX, 0.05, 0);
  beachMesh.receiveShadow = true;
  group.add(beachMesh);

  // 2. Frostspire Paved Ring Road Loop & West-East Avenue connecting directly to Bridge Abutment
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    map: textures.asphaltMap,
    roughness: 0.86,
    metalness: 0.06,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: textures.plazaMap,
    roughness: 0.8,
    metalness: 0.05,
  });

  const R = ROAD_LOOP_RADIUS;
  const roadW = 4.6;
  const roadLen = R * 2 + roadW;
  const roadSegments: Array<[number, number, number, number]> = [
    [FX, -R, roadLen, roadW],
    [FX, R, roadLen, roadW],
    [FX - R, 0, roadW, roadLen],
    [FX + R, 0, roadW, roadLen],
    [FX - 1.2, 0, roadLen + 5.2, 3.8], // Extends west to meet Bridge abutment cleanly at x = 59!
  ];
  for (const [rx, rz, w, d] of roadSegments) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.08, d + 1.4), sidewalkMat);
    curb.position.set(rx, 0.305, rz);
    curb.receiveShadow = true;
    group.add(curb);

    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), roadMat);
    road.position.set(rx, 0.335, rz);
    road.receiveShadow = true;
    group.add(road);
  }

  // Crisp Nordic ice-blue/amber road markings
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.55 });
  for (let t = -R + 2; t <= R - 2; t += 3.2) {
    const sN = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 0.16), stripeMat);
    sN.position.set(FX + t, 0.37, -R);
    group.add(sN);

    const sS = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 0.16), stripeMat);
    sS.position.set(FX + t, 0.37, R);
    group.add(sS);

    const sW = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 1.4), stripeMat);
    sW.position.set(FX - R, 0.37, t);
    group.add(sW);

    const sE = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 1.4), stripeMat);
    sE.position.set(FX + R, 0.37, t);
    group.add(sE);
  }

  // 3. Frostspire Central Clocktower Square & Monument
  const plazaPad = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.8, 0.12, 32), sidewalkMat);
  plazaPad.position.set(FX, 0.32, 0);
  plazaPad.receiveShadow = true;
  group.add(plazaPad);

  const clockTower = new THREE.Group();
  clockTower.position.set(FX, 0.38, -1.6);
  const graniteMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    map: textures.stoneMap,
    roughness: 0.78,
    metalness: 0.1,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    roughness: 0.35,
    metalness: 0.62,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a2d,
    map: textures.woodMap,
    roughness: 0.82,
  });

  const ctBase = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.2, 1.3, 8), graniteMat);
  ctBase.position.y = 0.65;
  ctBase.castShadow = true;
  ctBase.receiveShadow = true;
  clockTower.add(ctBase);

  const ctShaft = new THREE.Mesh(new THREE.BoxGeometry(2.1, 5.4, 2.1), graniteMat);
  ctShaft.position.y = 3.9;
  ctShaft.castShadow = true;
  ctShaft.receiveShadow = true;
  clockTower.add(ctShaft);

  // Timber corner ribs
  for (const cx of [-1.02, 1.02]) {
    for (const cz of [-1.02, 1.02]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.6, 0.24), timberMat);
      rib.position.set(cx, 3.9, cz);
      clockTower.add(rib);
    }
  }

  // Glowing 4-sided Clock Faces
  const clockTex = makeClockFaceTexture();
  const clockFaceMat = new THREE.MeshStandardMaterial({
    map: clockTex,
    emissive: new THREE.Color(0xfef3c7),
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  lampBulbs.push(clockFaceMat);
  const faceGeo = new THREE.CircleGeometry(0.76, 20);
  const faceDirs: Array<[number, number, number, number]> = [
    [0, 5.45, 1.08, 0],
    [0, 5.45, -1.08, Math.PI],
    [1.08, 5.45, 0, Math.PI / 2],
    [-1.08, 5.45, 0, -Math.PI / 2],
  ];
  for (const [fx, fy, fz, rotY] of faceDirs) {
    const face = new THREE.Mesh(faceGeo, clockFaceMat);
    face.position.set(fx, fy, fz);
    face.rotation.y = rotY;
    clockTower.add(face);
  }

  // Oxidized Copper Spire Roof + Golden Finial
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.6, 4), copperMat);
  spire.position.y = 8.4;
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  clockTower.add(spire);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 }),
  );
  finial.position.y = 10.35;
  clockTower.add(finial);
  group.add(clockTower);

  // 4. Aurora Observatory Tower at (FX + 10, -15) -> (86, -15)
  const obsGroup = new THREE.Group();
  obsGroup.position.set(FX + 10, groundHeightAt(FX + 10, -15), -15);

  const obsBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 2.8, 12), graniteMat);
  obsBase.position.y = 1.4;
  obsBase.castShadow = true;
  obsBase.receiveShadow = true;
  obsGroup.add(obsBase);

  const obsMid = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.85, 4.4, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.08 }),
  );
  obsMid.position.y = 4.9;
  obsMid.castShadow = true;
  obsGroup.add(obsMid);

  const obsDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.1, 0.36, 16), timberMat);
  obsDeck.position.y = 7.1;
  obsGroup.add(obsDeck);

  // Glowing Emerald-Cyan Aurora Energy Ring
  const auroraRingMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: new THREE.Color(0x2dd4bf),
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.3,
  });
  const auroraRing = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.14, 10, 28), auroraRingMat);
  auroraRing.rotation.x = Math.PI / 2;
  auroraRing.position.y = 7.42;
  obsGroup.add(auroraRing);

  // Rotating Copper Telescope Dome
  const observatoryDome = new THREE.Group();
  observatoryDome.position.y = 7.25;
  const domeHem = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    copperMat,
  );
  domeHem.castShadow = true;
  observatoryDome.add(domeHem);

  const scopeTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 2.8, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.8 }),
  );
  scopeTube.position.set(0, 1.35, 1.55);
  scopeTube.rotation.x = Math.PI * 0.28;
  observatoryDome.add(scopeTube);

  const scopeLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 12),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.9,
      roughness: 0.1,
    }),
  );
  scopeLens.position.set(0, 2.25, 2.65);
  scopeLens.rotation.x = -Math.PI * 0.22;
  observatoryDome.add(scopeLens);

  obsGroup.add(observatoryDome);
  group.add(obsGroup);

  // 5. Nordic Alpine Grand Hall at (FX - 4, 19.5) -> (72, 19.5)
  const hallGroup = new THREE.Group();
  hallGroup.position.set(FX - 4, groundHeightAt(FX - 4, 19.5), 19.5);
  const hallBase = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.1, 7.0), graniteMat);
  hallBase.position.y = 0.55;
  hallBase.castShadow = true;
  hallBase.receiveShadow = true;
  hallGroup.add(hallBase);

  const hallBody = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.2, 6.2), timberMat);
  hallBody.position.y = 2.6;
  hallBody.castShadow = true;
  hallBody.receiveShadow = true;
  hallGroup.add(hallBody);

  // Steep Nordic A-frame snow-dusted roof (extruded triangle prism)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-5.2, 0);
  roofShape.lineTo(0, 4.6);
  roofShape.lineTo(5.2, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 7.4, bevelEnabled: false });
  roofGeo.translate(0, 0, -3.7);
  const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.2 });
  const roofMesh = new THREE.Mesh(roofGeo, slateRoofMat);
  roofMesh.position.y = 4.05;
  roofMesh.castShadow = true;
  hallGroup.add(roofMesh);

  // Snow trim ridge on roof
  const snowRidge = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.35, 7.6),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82 }),
  );
  snowRidge.position.y = 8.55;
  hallGroup.add(snowRidge);

  // Warm Stained-Glass Gable Window facing the plaza
  const hallGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.2,
  });
  lampBulbs.push(hallGlassMat);
  const gableWin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 0.14), hallGlassMat);
  gableWin.position.set(0, 2.6, -3.12);
  hallGroup.add(gableWin);

  const roseWin = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16), hallGlassMat);
  roseWin.position.set(0, 5.65, -3.72);
  roseWin.rotation.y = Math.PI;
  hallGroup.add(roseWin);

  // Stone Hearth Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 1.1), graniteMat);
  chimney.position.set(2.8, 7.0, 1.2);
  chimney.castShadow = true;
  hallGroup.add(chimney);
  group.add(hallGroup);

  // 6. Frostspire West Ferry Pier & Terminal Shelter (x = 53.5, z = 7.2) facing Harborblock Pier!
  const pierGroup = new THREE.Group();
  pierGroup.position.set(53.5, 0.18, 7.2);
  const pierWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3d1,
    map: textures.woodMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.05,
    roughness: 0.84,
  });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x3f332b, roughness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.24, 3.8), pierWoodMat);
  deck.position.y = 0.2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  pierGroup.add(deck);

  for (let px = -4.6; px <= 4.6; px += 3.0) {
    for (const pz of [-1.55, 1.55]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.2, 10), pilingMat);
      piling.position.set(px, -0.45, pz);
      pierGroup.add(piling);
      const bollard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.21, 0.12, 10),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.72 }),
      );
      bollard.position.set(px, 0.68, pz);
      pierGroup.add(bollard);
    }
  }

  // Nordic Ferry Terminal Gable Shelter
  const shelter = new THREE.Group();
  shelter.position.set(2.4, 0.34, 0);
  const sWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 2.8), timberMat);
  sWall.position.y = 1.15;
  sWall.castShadow = true;
  shelter.add(sWall);
  const sRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.6, 4), copperMat);
  sRoof.position.y = 3.05;
  sRoof.rotation.y = Math.PI / 4;
  shelter.add(sRoof);

  const signTex = makeFerrySignTexture('FROSTSPIRE FERRY', 'HARBORBLOCK ↔ FROSTSPIRE');
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.85, 2.6),
    new THREE.MeshStandardMaterial({ map: signTex, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.25 }),
  );
  signBoard.position.set(-1.66, 1.9, 0);
  shelter.add(signBoard);
  pierGroup.add(shelter);
  group.add(pierGroup);

  // 7. Nordic Skyline Timber & Copper Mid-Rises (East & North-East Alpine Quarter)
  const skylineSpecs: Array<[number, number, number, number, number, number, number]> = [
    [FX + 18.8, -12.5, 4.4, 9.4, 4.2, 0x334155, 0x0d9488],
    [FX + 19.6, -3.5, 4.2, 11.2, 4.4, 0x475569, 0x1e3a5f],
    [FX + 12.0, -20.5, 4.8, 7.6, 4.0, 0x7c2d12, 0x0f766e],
    [FX - 5.5, -20.2, 4.5, 8.8, 4.0, 0x1e3a5f, 0x38bdf8],
  ];
  for (const [bx, bz, bw, bh, bd, col, roofCol] of skylineSpecs) {
    const bldg = new THREE.Group();
    bldg.position.set(bx, groundHeightAt(bx, bz), bz);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.76, metalness: 0.14 }),
    );
    body.position.y = bh / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    bldg.add(body);

    // Pitched Nordic hip roof
    const hipRoof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(bw, bd) * 0.78, 2.4, 4),
      new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.45, metalness: 0.42 }),
    );
    hipRoof.position.y = bh + 1.15;
    hipRoof.rotation.y = Math.PI / 4;
    hipRoof.castShadow = true;
    bldg.add(hipRoof);

    // Warm Nordic amber window bands
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.48,
      roughness: 0.2,
      metalness: 0.4,
    });
    lampBulbs.push(winMat);
    const floors = Math.max(2, Math.floor(bh / 2.0));
    for (let f = 0; f < floors; f++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, 0.58, bd * 0.7), winMat);
      band.position.y = 1.4 + f * 1.85;
      bldg.add(band);
      const bandZ = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.7, 0.58, bd + 0.08), winMat);
      bandZ.position.y = 1.4 + f * 1.85;
      bldg.add(bandZ);
    }
    group.add(bldg);
  }

  // 8. Nordic Streetlamps around Frostspire Ring Avenue
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.78 });
  const lampPositions: Array<[number, number]> = [
    [FX - 11.2, -11.2], [FX + 11.2, -11.2], [FX - 11.2, 11.2], [FX + 11.2, 11.2],
    [FX, -11.2], [FX, 11.2], [FX + 11.2, 0], [FX - 16.5, 4.2],
  ];
  lampPositions.forEach(([lx, lz], idx) => {
    const lamp = new THREE.Group();
    lamp.position.set(lx, groundHeightAt(lx, lz), lz);
    const pivot = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.36, 10), poleMat);
    base.position.y = 0.18;
    pivot.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8), poleMat);
    pole.position.y = 1.75;
    pole.castShadow = true;
    pivot.add(pole);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(0x7dd3fc),
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    lampBulbs.push(bulbMat);
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), bulbMat);
    lantern.position.set(0, 3.35, 0);
    pivot.add(lantern);
    lamp.add(pivot);
    group.add(lamp);
    streetLamps.push({ id: `fs_lamp_${idx}`, x: lx, z: lz, group: lamp, pivot });
  });

  // 9. Snow-Capped Glacial Sea Stacks flanking Frostspire's outer bay
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
  const iceCapMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
  const stackSpecs: Array<[number, number, number, number]> = [
    [FX + 38, -28, 7.5, 5.2],
    [FX + 42, 22, 6.2, 4.0],
    [FX + 12, 42, 8.0, 4.8],
    [FX - 12, -40, 6.5, 4.2],
  ];
  for (const [rx, rz, rad, h] of stackSpecs) {
    const rock = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), rockMat);
    rock.position.set(rx, h * 0.36 - 0.5, rz);
    group.add(rock);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.55, h * 0.45, 7), iceCapMat);
    cap.position.set(rx, h * 0.68 - 0.2, rz);
    group.add(cap);
  }

  return {
    group,
    landMesh,
    snowCapMeshes,
    lampBulbs,
    observatoryDome,
    auroraRingMat,
    streetLamps,
  };
}

/**
 * Builds the Grand Strait Suspension Bridge connecting Harborblock Bay (x = 17)
 * across the East Strait to Frostspire Crossing (x = 59).
 * Features twin Art-Deco crimson steel towers, stone caisson piers, sweeping parabolic
 * TubeGeometry main cables, vertical steel suspenders, arched asphalt roadway deck,
 * pedestrian railings, and warm bridge streetlamps.
 */
export function buildGrandSuspensionBridge(textures: ProceduralTexturePack): BridgeRefs {
  const group = new THREE.Group();
  group.name = 'grand_suspension_bridge';

  const deckMeshes: THREE.Mesh[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  const beaconMats: THREE.MeshStandardMaterial[] = [];

  const steelRedMat = new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    roughness: 0.42,
    metalness: 0.58,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.78,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    map: textures.stoneMap,
    roughness: 0.85,
  });
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    roughness: 0.86,
    metalness: 0.05,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3cd,
    roughness: 0.8,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.5,
  });

  // 1. Segmented Arched Roadway Deck matching bridgeHeightAt(x)
  const segments = 24;
  const x0 = BRIDGE_SPEC.xStart;
  const x1 = BRIDGE_SPEC.xEnd;
  const stepX = (x1 - x0) / segments;
  const deckW = BRIDGE_SPEC.halfWidth * 2; // 6.5m total width

  for (let i = 0; i < segments; i++) {
    const sx0 = x0 + i * stepX;
    const sx1 = sx0 + stepX;
    const mx = (sx0 + sx1) / 2;
    const y0 = bridgeHeightAt(sx0);
    const y1 = bridgeHeightAt(sx1);
    const my = (y0 + y1) / 2;
    const segLen = Math.hypot(stepX, y1 - y0) + 0.06;
    const pitch = Math.atan2(y1 - y0, stepX);

    const segGroup = new THREE.Group();
    segGroup.position.set(mx, my, BRIDGE_SPEC.zCenter);
    segGroup.rotation.z = pitch;

    // Steel truss underside girder
    const girder = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.48, deckW - 0.3), steelRedMat);
    girder.position.y = -0.32;
    girder.castShadow = true;
    segGroup.add(girder);

    // Asphalt road surface
    const road = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.14, BRIDGE_SPEC.roadWidth), roadMat);
    road.position.y = -0.04;
    road.receiveShadow = true;
    road.name = 'bridge_deck_surface';
    deckMeshes.push(road);
    segGroup.add(road);

    // Side pedestrian walkways & brushed steel guardrails
    for (const side of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.18, 0.85), sidewalkMat);
      walk.position.set(0, 0.01, side * (BRIDGE_SPEC.roadWidth / 2 + 0.42));
      walk.receiveShadow = true;
      segGroup.add(walk);

      const railTop = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.08, 0.09), steelRedMat);
      railTop.position.set(0, 0.88, side * (deckW / 2 - 0.08));
      segGroup.add(railTop);

      const railMid = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.06, 0.07), cableMat);
      railMid.position.set(0, 0.48, side * (deckW / 2 - 0.08));
      segGroup.add(railMid);
    }

    // Center dashed yellow highway stripe on alternating segments
    if (i % 2 === 0) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(segLen * 0.65, 0.02, 0.16), stripeMat);
      dash.position.y = 0.045;
      segGroup.add(dash);
    }

    group.add(segGroup);
  }

  // 2. Stone Abutment Piers at both ends of the bridge
  for (const ax of [x0 + 0.4, x1 - 0.4]) {
    const abutment = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.6, deckW + 1.2), concreteMat);
    abutment.position.set(ax, -1.35, 0);
    abutment.receiveShadow = true;
    group.add(abutment);
  }

  // 3. Twin Iconic Art-Deco Suspension Towers sitting on Stone Water Caissons
  const towerTopY = BRIDGE_SPEC.towerHeight;
  for (const tx of BRIDGE_SPEC.towerXs) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(tx, 0, 0);

    // Concrete water caisson pier descending into ocean
    const caisson = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, deckW + 3.2), concreteMat);
    caisson.position.y = -0.7;
    caisson.castShadow = true;
    caisson.receiveShadow = true;
    towerGroup.add(caisson);

    // Twin main steel tower legs straddling roadway at z = +-3.35
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.15, towerTopY, 1.15), steelRedMat);
      leg.position.set(0, towerTopY / 2 - 0.5, side * 3.35);
      leg.castShadow = true;
      towerGroup.add(leg);

      // Stepped Art-Deco crown cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.6, 1.45), steelRedMat);
      cap.position.set(0, towerTopY - 0.3, side * 3.35);
      towerGroup.add(cap);

      // Glowing aviation safety beacon atop each tower pylon
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xfca5a5,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      beaconMats.push(beaconMat);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), beaconMat);
      beacon.position.set(0, towerTopY + 0.22, side * 3.35);
      towerGroup.add(beacon);
    }

    // Horizontal Art-Deco cross-braces high above the roadway deck
    for (const cy of [7.6, 11.4, towerTopY - 1.2]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 6.7), steelRedMat);
      brace.position.set(0, cy, 0);
      brace.castShadow = true;
      towerGroup.add(brace);
    }

    group.add(towerGroup);
  }

  // 4. Sweeping Parabolic Main Suspension Cables + Vertical Suspender Rods
  const tWest = BRIDGE_SPEC.towerXs[0];
  const tEast = BRIDGE_SPEC.towerXs[1];
  const cablePeakY = towerTopY - 0.4;
  const cableMidDipY = BRIDGE_SPEC.peakDeckY + 1.55;

  const sampleCableY = (x: number): number => {
    if (x <= tWest) {
      const u = (x - x0) / (tWest - x0);
      return bridgeHeightAt(x0) + 0.8 + (cablePeakY - (bridgeHeightAt(x0) + 0.8)) * Math.pow(u, 1.6);
    }
    if (x >= tEast) {
      const u = (x1 - x) / (x1 - tEast);
      return bridgeHeightAt(x1) + 0.8 + (cablePeakY - (bridgeHeightAt(x1) + 0.8)) * Math.pow(u, 1.6);
    }
    const mid = (tWest + tEast) / 2;
    const half = (tEast - tWest) / 2;
    const u = (x - mid) / half; // -1..1
    return cableMidDipY + (cablePeakY - cableMidDipY) * (u * u);
  };

  for (const side of [-1, 1]) {
    const cz = side * 3.25;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const x = x0 + (i / 32) * (x1 - x0);
      pts.push(new THREE.Vector3(x, sampleCableY(x), cz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cableGeo = new THREE.TubeGeometry(curve, 44, 0.16, 8, false);
    const cableMesh = new THREE.Mesh(cableGeo, cableMat);
    cableMesh.castShadow = true;
    group.add(cableMesh);

    // Vertical suspender rods every 2.6m along the span
    for (let sx = x0 + 2.5; sx <= x1 - 2.5; sx += 2.6) {
      if (Math.abs(sx - tWest) < 1.2 || Math.abs(sx - tEast) < 1.2) continue;
      const topY = sampleCableY(sx);
      const botY = bridgeHeightAt(sx) + 0.15;
      const len = Math.max(0.4, topY - botY);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 6), cableMat);
      rod.position.set(sx, botY + len / 2, cz);
      group.add(rod);
    }
  }

  // 5. Bay Bridge LED String Illumination along Main Suspension Cables
  const bridgeLedMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });
  lampBulbs.push(bridgeLedMat);
  for (const side of [-1, 1]) {
    const cz = side * 3.25;
    for (let sx = x0 + 1.2; sx <= x1 - 1.2; sx += 1.5) {
      const sy = sampleCableY(sx);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), bridgeLedMat);
      led.position.set(sx, sy + 0.04, cz);
      group.add(led);
    }
  }

  // 6. Warm Bridge Deck Streetlamps
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.72 });
  for (const lx of [22.0, 32.8, 38.0, 43.2, 54.0]) {
    const ly = bridgeHeightAt(lx);
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.7, 6), poleMat);
      pole.position.set(lx, ly + 1.35, side * 2.95);
      group.add(pole);

      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: new THREE.Color(0xfbbf24),
        emissiveIntensity: 0.65,
        roughness: 0.2,
      });
      lampBulbs.push(bulbMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), bulbMat);
      bulb.position.set(lx, ly + 2.75, side * 2.72);
      group.add(bulb);
    }
  }

  return { group, deckMeshes, lampBulbs, beaconMats };
}

export interface OaklandDistrictRefs {
  group: THREE.Group;
  lampBulbs: THREE.MeshStandardMaterial[];
}

/**
 * Builds Oakland & East Bay Estuary Waterfront District (Jack London Square & Port Warehouses)
 * featuring glowing warm architectural windows and evening wharf illumination.
 */
export function buildOaklandWaterfrontDistrict(textures: ProceduralTexturePack): OaklandDistrictRefs {
  const OX = 45.0;
  const OZ = 2.0;
  const group = new THREE.Group();
  group.name = 'oakland_waterfront_district';
  const lampBulbs: THREE.MeshStandardMaterial[] = [];

  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x824a35,
    map: textures.stoneMap,
    roughness: 0.82,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  lampBulbs.push(glassMat);

  const warehouse = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 5.2), brickMat);
  warehouse.position.set(OX, 2.1, OZ);
  warehouse.castShadow = true;
  warehouse.receiveShadow = true;
  group.add(warehouse);

  // Warm architectural windows along the Oakland estuary waterfront
  for (let wx = -3.2; wx <= 3.2; wx += 1.6) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.15), glassMat);
    win.position.set(OX + wx, 2.3, OZ + 2.68);
    group.add(win);
    const winBack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.15), glassMat);
    winBack.position.set(OX + wx, 2.3, OZ - 2.68);
    group.add(winBack);
  }

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 5.0, 10), brickMat);
  tower.position.set(OX + 5.2, 2.5, OZ - 2.0);
  tower.castShadow = true;
  group.add(tower);

  return { group, lampBulbs };
}

/**
 * Builds a detailed multi-deck Inter-City Commuter Ferry for Strait crossings.
 * Bottom-center pivot at waterline (y = 0) so waves bob it naturally.
 */
export function buildCommuterFerryModel(
  hullColor = '#0284c7',
  accentColor = '#f97316',
): THREE.Group {
  const ferry = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: 0.45,
    metalness: 0.22,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.48,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.42,
    metalness: 0.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.45,
  });

  // 1. Main Double-Ended Ferry Hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 5.4), hullMat);
  hull.position.y = 0.28;
  hull.castShadow = true;
  ferry.add(hull);

  // Tapered bow & stern prows
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.48, 1.3, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.1, 1, 0.52);
  bow.position.set(0, 0.28, 3.28);
  ferry.add(bow);

  // Waterline stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.16, 5.48), accentMat);
  stripe.position.y = 0.58;
  ferry.add(stripe);

  // 2. Lower Passenger Cabin Deck with Glowing Windows
  const lowerCabin = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.92, 4.1), whiteMat);
  lowerCabin.position.set(0, 1.08, -0.1);
  lowerCabin.castShadow = true;
  ferry.add(lowerCabin);

  const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.36, 3.5), glassMat);
  winBand.position.set(0, 1.15, -0.1);
  ferry.add(winBand);

  // 3. Upper Panoramic Wheelhouse Bridge & Funnel
  const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 2.2), whiteMat);
  wheelhouse.position.set(0, 1.88, 0.45);
  wheelhouse.castShadow = true;
  ferry.add(wheelhouse);

  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.32, 1.9), glassMat);
  bridgeGlass.position.set(0, 1.96, 0.55);
  ferry.add(bridgeGlass);

  // Twin Smokestack Funnels
  for (const fx of [-0.36, 0.36]) {
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.82, 10), accentMat);
    funnel.position.set(fx, 1.95, -1.25);
    ferry.add(funnel);
  }

  // Soft white wake foam trail behind stern
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const wake = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.8, 16), wakeMat);
  wake.rotation.x = -Math.PI / 2;
  wake.scale.set(0.75, 1.6, 1);
  wake.position.set(0, 0.04, -3.5);
  ferry.add(wake);

  ferry.userData.wakeMesh = wake;
  return ferry;
}
