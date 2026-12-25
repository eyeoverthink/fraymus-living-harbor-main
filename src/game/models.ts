import * as THREE from 'three';
import type {
  BlockMaterial,
  BoatKind,
  CarEntity,
  CitizenEntity,
  MarioPropEntity,
  SeasonType,
  ShopEntity,
  TreeKind,
} from './types';
import type { ProceduralTexturePack } from './textures';
import { ROAD_LOOP_RADIUS, groundHeightAt } from './worldLogic';
import type { PickupKind } from './worldObjects';
import type { AIGraph } from './ai/AIGraph';
import { buildSculptedCharacterHead, type HairStyleId } from './characterFaces';

const SHADOW_GEO = new THREE.CircleGeometry(1, 20);
SHADOW_GEO.rotateX(-Math.PI / 2);

export function createContactShadow(
  radius: number,
  textures: ProceduralTexturePack,
  yOffset = 0.02,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const disc = new THREE.Mesh(SHADOW_GEO, mat);
  disc.scale.set(radius, 1, radius);
  disc.position.y = yOffset;
  return disc;
}

export interface StreetLampRef {
  id: string;
  x: number;
  z: number;
  group: THREE.Group;
  pivot: THREE.Group;
}

export interface SunOrbRef {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coronaMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  coronaMat: THREE.MeshBasicMaterial;
}

export interface DioramaEnvironmentRefs {
  group: THREE.Group;
  landMesh: THREE.Mesh;
  grassMeshes: THREE.Mesh[];
  waterMesh: THREE.Mesh;
  lampBulbs: THREE.MeshStandardMaterial[];
  streetLamps: StreetLampRef[];
  sunOrb: SunOrbRef;
  fountainJet: THREE.Mesh;
  rainbowMesh: THREE.Mesh;
  skyUniforms: {
    topColor: { value: THREE.Color };
    bottomColor: { value: THREE.Color };
  };
}

/**
 * Builds the coastal urban island diorama with paved road loop, crosswalks,
 * central fountain plaza, wooden harbor pier, coastal cliff skirt, distant
 * rocky islets, uprootable streetlamps, gradient sky dome, sun corona orb,
 * and animated wave ocean surface.
 */
export function buildDioramaTerrain(textures: ProceduralTexturePack): DioramaEnvironmentRefs {
  const group = new THREE.Group();
  const grassMeshes: THREE.Mesh[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  const streetLamps: StreetLampRef[] = [];

  // 0. Atmospheric Gradient Sky Dome (ported from OpenRW GameShaders::Sky)
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x3a82d6) },
    bottomColor: { value: new THREE.Color(0x9bd2f5) },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(420, 20, 12),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vLocalPos;
        void main() {
          float h = clamp(vLocalPos.y * 1.35, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.72)), 1.0);
        }
      `,
    }),
  );
  skyDome.position.set(38, 0, 0);
  skyDome.renderOrder = -1;
  group.add(skyDome);

  // 0b. Sun/Moon Core & Corona Orb driven by OpenRW Weather::Entry
  const sunOrbGroup = new THREE.Group();
  const sunCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    fog: false,
    depthWrite: false,
  });
  const sunCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), sunCoreMat);
  sunOrbGroup.add(sunCoreMesh);

  const sunCoronaMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    fog: false,
    depthWrite: false,
  });
  const sunCoronaMesh = new THREE.Mesh(new THREE.SphereGeometry(5.6, 16, 12), sunCoronaMat);
  sunOrbGroup.add(sunCoronaMesh);
  sunOrbGroup.position.set(42, 54, 32);
  group.add(sunOrbGroup);
  const sunOrb: SunOrbRef = {
    group: sunOrbGroup,
    coreMesh: sunCoreMesh,
    coronaMesh: sunCoronaMesh,
    coreMat: sunCoreMat,
    coronaMat: sunCoronaMat,
  };

  // 1. Expansive animated ocean plane extending across both cities and the horizon fog
  const waterGeo = new THREE.PlaneGeometry(560, 440, 26, 20);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e6b8c,
    roughness: 0.22,
    metalness: 0.35,
    bumpMap: textures.waterBump,
    bumpScale: 0.16,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(38, -0.35, 0);
  waterMesh.receiveShadow = true;
  waterMesh.name = 'water_surface';
  group.add(waterMesh);

  // 2. Sculpted coastal island base (custom indented harbor bay shape)
  const islandShape = new THREE.Shape();
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    // Natural harbor bay cove on the East (+X) side
    const bayIndent = cosA > 0.45 ? Math.pow((cosA - 0.45) / 0.55, 1.4) * Math.max(0, 1 - Math.abs(sinA) * 1.45) * 7.2 : 0;
    const organic = Math.sin(a * 5) * 0.65 + Math.cos(a * 3) * 0.55;
    const r = 27.6 - bayIndent + organic;
    const x = cosA * r;
    const y = sinA * r;
    if (i === 0) islandShape.moveTo(x, y);
    else islandShape.lineTo(x, y);
  }
  const islandGeo = new THREE.ExtrudeGeometry(islandShape, {
    depth: 3.4,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.85,
    bevelThickness: 0.65,
  });
  islandGeo.rotateX(Math.PI / 2);
  const cliffMat = new THREE.MeshStandardMaterial({
    color: 0x877b6d,
    roughness: 0.9,
    metalness: 0.04,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
  });
  const cliffBase = new THREE.Mesh(islandGeo, cliffMat);
  // Top bevel adds +0.65 on Y, so y=-0.38 places the cliff top cleanly at y=0.27 beneath grass/roads
  cliffBase.position.y = -0.38;
  cliffBase.receiveShadow = true;
  cliffBase.castShadow = true;
  group.add(cliffBase);

  // Top grass meadow cap flush over the island
  const topShape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const bayIndent = cosA > 0.45 ? Math.pow((cosA - 0.45) / 0.55, 1.4) * Math.max(0, 1 - Math.abs(sinA) * 1.45) * 7.2 : 0;
    const organic = Math.sin(a * 5) * 0.65 + Math.cos(a * 3) * 0.55;
    const r = 26.2 - bayIndent + organic;
    const x = cosA * r;
    const y = sinA * r;
    if (i === 0) topShape.moveTo(x, y);
    else topShape.lineTo(x, y);
  }
  const topGeo = new THREE.ShapeGeometry(topShape, 1);
  topGeo.rotateX(-Math.PI / 2);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x5c9452,
    roughness: 0.88,
    metalness: 0.02,
  });
  const landMesh = new THREE.Mesh(topGeo, grassMat);
  landMesh.position.y = 0.30;
  landMesh.receiveShadow = true;
  landMesh.name = 'land_surface';
  group.add(landMesh);
  grassMeshes.push(landMesh);

  // Sandy beach strip along the harbor cove
  const beachGeo = new THREE.RingGeometry(17.8, 23.6, 28, 1, -0.58, 1.16);
  beachGeo.rotateX(-Math.PI / 2);
  const beachMat = new THREE.MeshStandardMaterial({
    color: 0xe6cb94,
    roughness: 0.92,
    metalness: 0.0,
  });
  const beach = new THREE.Mesh(beachGeo, beachMat);
  beach.position.set(2.2, 0.315, 0);
  beach.receiveShadow = true;
  group.add(beach);

  // 3. Paved Urban Road Loop + Cross Avenue (Y = 0.335 to prevent Z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    roughness: 0.84,
    metalness: 0.06,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.plazaMap,
    roughness: 0.82,
    metalness: 0.04,
  });

  const R = ROAD_LOOP_RADIUS;
  const roadW = 4.6;
  const roadLen = R * 2 + roadW;

  const roadSegments: Array<[number, number, number, number]> = [
    [0, -R, roadLen, roadW],
    [0, R, roadLen, roadW],
    [-R, 0, roadW, roadLen],
    [R, 0, roadW, roadLen],
    [1.2, 0, roadLen + 5.2, 3.8],
  ];
  for (const [rx, rz, w, d] of roadSegments) {
    // Sidewalk curb bed slightly wider underneath
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.08, d + 1.4), sidewalkMat);
    curb.position.set(rx, 0.305, rz);
    curb.receiveShadow = true;
    group.add(curb);

    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), roadMat);
    road.position.set(rx, 0.335, rz);
    road.receiveShadow = true;
    group.add(road);
  }

  // Crisp dashed yellow road markings
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.55 });
  for (let t = -R + 2; t <= R - 2; t += 3.2) {
    const sN = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 0.16), stripeMat);
    sN.position.set(t, 0.37, -R);
    group.add(sN);

    const sS = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 0.16), stripeMat);
    sS.position.set(t, 0.37, R);
    group.add(sS);

    const sW = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 1.4), stripeMat);
    sW.position.set(-R, 0.37, t);
    group.add(sW);

    const sE = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 1.4), stripeMat);
    sE.position.set(R, 0.37, t);
    group.add(sE);
  }

  // 4. Central Urban Plaza & Stone Fountain
  const plazaPad = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.4, 0.12, 32), sidewalkMat);
  plazaPad.position.set(0, 0.32, 0);
  plazaPad.receiveShadow = true;
  group.add(plazaPad);

  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0.38, -1.6);
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.72, metalness: 0.08 });
  const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 0.45, 20), stoneTrimMat);
  basinOuter.position.y = 0.225;
  basinOuter.castShadow = true;
  basinOuter.receiveShadow = true;
  fountainGroup.add(basinOuter);
  const basinWater = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.42, 0.12, 20),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.25 }),
  );
  basinWater.position.y = 0.42;
  fountainGroup.add(basinWater);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.15, 14), stoneTrimMat);
  pillar.position.y = 0.75;
  pillar.castShadow = true;
  fountainGroup.add(pillar);
  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.35, 0.24, 16), stoneTrimMat);
  topBowl.position.y = 1.3;
  fountainGroup.add(topBowl);
  const fountainJet = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.75, 12),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.78, roughness: 0.1 }),
  );
  fountainJet.position.y = 1.72;
  fountainGroup.add(fountainJet);
  group.add(fountainGroup);

  // 5. Wooden Harbor Pier extending East into the bay (south of the Grand Bridge approach)
  const pierGroup = new THREE.Group();
  pierGroup.position.set(22.5, 0.18, 7.2);
  const pierWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.05,
    roughness: 0.82,
  });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x5c432d, roughness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.24, 3.6), pierWoodMat);
  deck.position.y = 0.2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  pierGroup.add(deck);
  for (let px = -4.5; px <= 4.5; px += 3.0) {
    for (const pz of [-1.5, 1.5]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.2, 10), pilingMat);
      piling.position.set(px, -0.45, pz);
      piling.castShadow = true;
      pierGroup.add(piling);
      // Brass mooring cap
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.21, 0.09, 10),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.75 }),
      );
      cap.position.set(px, 0.66, pz);
      pierGroup.add(cap);
    }
  }
  group.add(pierGroup);

  // 6. Urban Streetlamps around the main avenue (uprootable DynamicObjectData props)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.75 });
  const lampPositions: Array<[number, number]> = [
    [-11.2, -11.2], [11.2, -11.2], [-11.2, 11.2], [11.2, 11.2],
    [0, -11.2], [0, 11.2], [-11.2, 0], [17.2, 3.6], [26.8, 2.7],
  ];
  lampPositions.forEach(([lx, lz], idx) => {
    const lamp = new THREE.Group();
    lamp.position.set(lx, groundHeightAt(lx, lz), lz);
    const pivot = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.35, 10), poleMat);
    base.position.y = 0.175;
    pivot.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 8), poleMat);
    pole.position.y = 1.7;
    pole.castShadow = true;
    pivot.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.07), poleMat);
    arm.position.set(0.25, 3.22, 0);
    pivot.add(arm);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    lampBulbs.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), bulbMat);
    bulb.position.set(0.52, 3.06, 0);
    pivot.add(bulb);
    lamp.add(pivot);
    group.add(lamp);
    streetLamps.push({ id: `lamp_${idx}`, x: lx, z: lz, group: lamp, pivot });
  });

  // 7. Urban Background Skyline Mid-Rise Buildings (Northwest Urban Quarter)
  const skylineSpecs: Array<[number, number, number, number, number, number]> = [
    [-19.5, -15.5, 4.4, 8.2, 4.2, 0x94a3b8],
    [-13.5, -20.0, 4.8, 10.6, 4.2, 0xcbd5e1],
    [-6.5, -20.5, 4.2, 6.8, 3.8, 0xb45309],
    [1.8, -20.8, 4.6, 9.2, 4.0, 0x64748b],
  ];
  for (const [bx, bz, bw, bh, bd, col] of skylineSpecs) {
    const bldg = new THREE.Group();
    bldg.position.set(bx, groundHeightAt(bx, bz), bz);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.78, metalness: 0.12 }),
    );
    body.position.y = bh / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    bldg.add(body);

    // Parapet cornice
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.3, 0.35, bd + 0.3),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
    );
    parapet.position.y = bh + 0.15;
    bldg.add(parapet);

    // Rooftop mechanical penthouse
    const pent = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.45, 0.9, bd * 0.45),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.3 }),
    );
    pent.position.set(0.3, bh + 0.6, -0.2);
    bldg.add(pent);

    // Warm architectural window bands
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.22,
      roughness: 0.18,
      metalness: 0.5,
    });
    lampBulbs.push(winMat);
    const floors = Math.max(2, Math.floor(bh / 2.0));
    for (let f = 0; f < floors; f++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, 0.62, bd * 0.72), winMat);
      band.position.y = 1.4 + f * 1.85;
      bldg.add(band);
      const bandZ = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.72, 0.62, bd + 0.08), winMat);
      bandZ.position.y = 1.4 + f * 1.85;
      bldg.add(bandZ);
    }
    group.add(bldg);
  }

  // 8. Distant Scenic Rocky Outcrops & Outer Islands (Natural Horizon Boundary)
  const outerIslets: Array<[number, number, number, number]> = [
    [54, -36, 9, 4.5],
    [-58, -42, 12, 6.2],
    [-52, 46, 8, 3.6],
    [48, 42, 10, 4.0],
    [68, 4, 7, 3.2],
  ];
  for (const [ix, iz, rad, h] of outerIslets) {
    const islet = new THREE.Group();
    islet.position.set(ix, -0.5, iz);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), cliffMat);
    rock.position.y = h / 2;
    islet.add(rock);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.68, h * 0.45, 7), grassMat);
    cap.position.y = h * 0.72;
    islet.add(cap);
    grassMeshes.push(cap);
    group.add(islet);
  }

  // 9. Rainbow Arc (hidden unless weather === 'rainbow')
  const rainbowGroup = new THREE.Mesh(
    new THREE.TorusGeometry(32, 0.85, 8, 48, Math.PI),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  rainbowGroup.position.set(0, -1, -18);
  rainbowGroup.visible = false;
  const rainbowColors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0xa855f7];
  rainbowColors.forEach((col, i) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(32 - i * 0.75, 0.36, 8, 48, Math.PI),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.58 }),
    );
    rainbowGroup.add(arc);
  });
  group.add(rainbowGroup);

  return {
    group,
    landMesh,
    grassMeshes,
    waterMesh,
    lampBulbs,
    streetLamps,
    sunOrb,
    fountainJet,
    rainbowMesh: rainbowGroup,
    skyUniforms,
  };
}

/**
 * Visual-only procedural Lighthouse mesh placed inside the entity's `meshSlot`.
 * Replacing this slot with an approved GLB leaves the outer entity root, transform,
 * sockets, collision footprint, and rotating beacon rig completely intact.
 */
export function buildLighthouseProceduralMesh(textures: ProceduralTexturePack): THREE.Group {
  const visual = new THREE.Group();
  visual.name = 'lighthouse_procedural_mesh';

  // 1. Octagonal stone plinth
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 2.05, 1.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, bumpMap: textures.stoneBump, bumpScale: 0.06 }),
  );
  plinth.position.y = 0.55;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  visual.add(plinth);

  // 2. Red-and-white striped tapered tower
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.48, 7.6, 18),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.lighthouseStripeMap,
      roughness: 0.65,
      metalness: 0.06,
    }),
  );
  tower.position.y = 4.9;
  tower.castShadow = true;
  tower.receiveShadow = true;
  visual.add(tower);

  // 3. Entry door with stone frame
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.25, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }),
  );
  doorFrame.position.set(0, 1.65, 1.42);
  visual.add(doorFrame);
  const doorLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 1.1, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 }),
  );
  doorLeaf.position.set(0, 1.62, 1.45);
  visual.add(doorLeaf);

  // 4. Cantilevered gallery deck
  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(1.38, 1.05, 0.38, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 }),
  );
  deck.position.y = 8.85;
  deck.castShadow = true;
  visual.add(deck);

  // 5. Iron safety railing ring
  const rail = new THREE.Mesh(
    new THREE.TorusGeometry(1.3, 0.055, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.75 }),
  );
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 9.42;
  visual.add(rail);

  // 6. Glazed lantern room + glowing fresnel core
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, 1.25, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.48,
      roughness: 0.1,
      metalness: 0.2,
      depthWrite: false,
    }),
  );
  lanternGlass.position.y = 9.62;
  visual.add(lanternGlass);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 1),
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: new THREE.Color(0xfde047),
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
  );
  core.position.y = 9.62;
  visual.add(core);

  // 7. Red conical dome roof + brass finial
  const cupola = new THREE.Mesh(
    new THREE.ConeGeometry(1.06, 1.15, 16),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.25 }),
  );
  cupola.position.y = 10.75;
  cupola.castShadow = true;
  visual.add(cupola);

  const finial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.08, 0.75, 8),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.88 }),
  );
  finial.position.y = 11.55;
  visual.add(finial);

  return visual;
}

/**
 * External Lighthouse Beacon Rig mounted on the entity root's `beacon` socket OUTSIDE `meshSlot`.
 * Preserves rotating dual light cones and weather opacity response across procedural and approved GLB swaps.
 */
export function buildLighthouseBeaconRig(beaconOffset: [number, number, number] = [0, 9.62, 0]): {
  beaconPivot: THREE.Group;
  beamMat: THREE.MeshBasicMaterial;
} {
  const beaconPivot = new THREE.Group();
  beaconPivot.name = 'lighthouse_beacon_rig';
  beaconPivot.position.set(beaconOffset[0], beaconOffset[1], beaconOffset[2]);
  const beamGeo = new THREE.ConeGeometry(2.2, 13, 14, 1, true);
  beamGeo.translate(0, -6.5, 0);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamA = new THREE.Mesh(beamGeo, beamMat);
  const beamB = new THREE.Mesh(beamGeo, beamMat);
  beamB.rotation.y = Math.PI;
  beaconPivot.add(beamA, beamB);
  return { beaconPivot, beamMat };
}

/**
 * Stable Tandem Lighthouse Entity Root:
 * - `meshSlot`: swappable visual mesh container (procedural proxy by default; approved GLB when promoted)
 * - `beaconPivot` & `beamMat`: mounted OUTSIDE `meshSlot` on named `sockets.beacon`
 * - `collisionRadius`: preserved navigation/collision contract
 */
export function buildLighthouseModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.name = 'lighthouse_entity_root';

  const meshSlot = new THREE.Group();
  meshSlot.name = 'meshSlot';
  meshSlot.add(buildLighthouseProceduralMesh(textures));
  group.add(meshSlot);

  const beaconSocket: [number, number, number] = [0, 9.62, 0];
  const { beaconPivot, beamMat } = buildLighthouseBeaconRig(beaconSocket);
  group.add(beaconPivot);

  group.add(createContactShadow(2.4, textures));
  group.userData.meshSlot = meshSlot;
  group.userData.beaconPivot = beaconPivot;
  group.userData.beamMat = beamMat;
  group.userData.sockets = { beacon: beaconSocket };
  group.userData.collisionRadius = 2.15;
  group.userData.activeAssetDigest = null;
  return group;
}

/**
 * 8-10 part composite Harbor Boats (Sailboat, Tugboat, Coastal Yacht).
 */
export function buildBoatModel(kind: BoatKind, accentColor: string): THREE.Group {
  const group = new THREE.Group();

  // Extruded pointed hull
  const hullShape = new THREE.Shape();
  const len = kind === 'tugboat' ? 2.8 : kind === 'yacht' ? 3.5 : 3.1;
  const halfW = kind === 'tugboat' ? 0.95 : 0.78;
  hullShape.moveTo(0, len * 0.55);
  hullShape.quadraticCurveTo(halfW, len * 0.15, halfW * 0.85, -len * 0.45);
  hullShape.lineTo(-halfW * 0.85, -len * 0.45);
  hullShape.quadraticCurveTo(-halfW, len * 0.15, 0, len * 0.55);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.58,
    bevelEnabled: true,
    bevelSize: 0.1,
    bevelThickness: 0.12,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hullMat = new THREE.MeshStandardMaterial({
    color: kind === 'yacht' ? 0xf8fafc : accentColor,
    roughness: 0.34,
    metalness: 0.18,
  });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.52;
  hull.castShadow = true;
  group.add(hull);

  // Teak wooden deck inset
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 1.45, 0.12, len * 0.72),
    new THREE.MeshStandardMaterial({ color: 0xb4824d, roughness: 0.78 }),
  );
  deck.position.set(0, 0.58, -0.1);
  group.add(deck);

  // Cabin superstructure
  const cabinH = kind === 'tugboat' ? 0.95 : 0.55;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 1.1, cabinH, len * 0.36),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38 }),
  );
  cabin.position.set(0, 0.64 + cabinH / 2, -0.18);
  cabin.castShadow = true;
  group.add(cabin);

  // Dark tinted cabin windows
  const win = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 1.15, cabinH * 0.42, len * 0.3),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.65 }),
  );
  win.position.set(0, 0.72 + cabinH * 0.52, -0.12);
  group.add(win);

  if (kind === 'sailboat') {
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 3.6, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.7 }),
    );
    mast.position.set(0, 2.35, 0.25);
    mast.castShadow = true;
    group.add(mast);

    const boom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.6 }),
    );
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 1.25, -0.6);
    group.add(boom);

    // Main triangular sail
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(0, 2.8);
    sailShape.quadraticCurveTo(0.9, 1.3, 1.6, 0.05);
    sailShape.closePath();
    const sailGeo = new THREE.ShapeGeometry(sailShape);
    sailGeo.rotateY(Math.PI / 2);
    const sail = new THREE.Mesh(
      sailGeo,
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.75, side: THREE.DoubleSide }),
    );
    sail.position.set(0.04, 1.22, 0.22);
    sail.castShadow = true;
    group.add(sail);

    // Mast pennant
    const pennant = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.48, 4),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.6 }),
    );
    pennant.rotation.x = -Math.PI / 2;
    pennant.position.set(0, 4.12, 0.05);
    group.add(pennant);
  } else if (kind === 'tugboat') {
    // Smokestack funnel + red band
    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.26, 1.2, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 }),
    );
    stack.position.set(0, 1.95, -0.35);
    stack.castShadow = true;
    group.add(stack);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.25, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }),
    );
    band.position.set(0, 2.1, -0.35);
    group.add(band);

    // Rubber tire fenders along hull
    for (const sx of [-halfW * 0.92, halfW * 0.92]) {
      const fender = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.07, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }),
      );
      fender.rotation.y = Math.PI / 2;
      fender.position.set(sx, 0.42, 0.2);
      group.add(fender);
    }
  } else {
    // Yacht stripe + radar arch
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 1.62, 0.14, len * 0.8),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.25, metalness: 0.35 }),
    );
    stripe.position.set(0, 0.46, 0.02);
    group.add(stripe);

    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.07, 8, 14, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.5 }),
    );
    arch.position.set(0, 1.18, -0.55);
    group.add(arch);
  }

  // Soft sea foam wake ring
  const wake = new THREE.Mesh(
    new THREE.RingGeometry(halfW * 1.05, halfW * 1.45, 18),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.y = 0.05;
  group.add(wake);

  return group;
}

/**
 * 6-8 part composite Trees (Oak, Pine, Palm, Sakura) with seasonal foliage palettes.
 */
export function buildTreeModel(
  kind: TreeKind,
  season: SeasonType,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: kind === 'palm' ? 0x8b6b4a : 0x6b4a30,
    roughness: 0.9,
  });

  // Palette shifts smoothly by season
  const foliageHex = (() => {
    if (kind === 'sakura' || season === 'sakura') return [0xf9a8d4, 0xf472b6, 0xfbcfe8];
    if (season === 'winter') return kind === 'pine' ? [0x2d5a47, 0x3b6e57, 0xe2e8f0] : [0x64748b, 0x94a3b8, 0xf1f5f9];
    if (season === 'autumn') return kind === 'pine' ? [0x2b593f, 0x35694b, 0x457d5a] : [0xd97706, 0xea580c, 0xf59e0b];
    if (kind === 'pine') return [0x1f5c3a, 0x286e46, 0x358255];
    if (kind === 'palm') return [0x4d8c3a, 0x65a30d, 0x3f7a2e];
    return [0x3d8242, 0x4f9a4b, 0x2f6d38];
  })();

  // Root flare
  const roots = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.35, 7), barkMat);
  roots.position.y = 0.175;
  group.add(roots);

  if (kind === 'pine') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.2, 8), barkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    group.add(trunk);

    const tiers = [
      { y: 1.75, r: 1.35, h: 1.65, c: foliageHex[0] },
      { y: 2.7, r: 1.05, h: 1.45, c: foliageHex[1] },
      { y: 3.55, r: 0.72, h: 1.25, c: foliageHex[2] },
    ];
    for (const t of tiers) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(t.r, t.h, 8),
        new THREE.MeshStandardMaterial({ color: t.c, roughness: 0.84 }),
      );
      cone.position.y = t.y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);
    }
  } else if (kind === 'palm') {
    // Segmented gently curved palm trunk
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - s * 0.015, 0.2 - s * 0.015, 0.95, 7), barkMat);
      seg.position.set(s * 0.12, 0.65 + s * 0.85, 0);
      seg.rotation.z = -0.12;
      seg.castShadow = true;
      group.add(seg);
    }
    const crownX = 0.42;
    const crownY = 3.8;
    const frondMat = new THREE.MeshStandardMaterial({ color: foliageHex[0], roughness: 0.74 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.55), frondMat);
      frond.position.set(crownX + Math.sin(a) * 0.68, crownY - 0.05, Math.cos(a) * 0.68);
      frond.rotation.y = a;
      frond.rotation.x = 0.35;
      frond.castShadow = true;
      group.add(frond);
    }
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.9, 8), barkMat);
    trunk.position.y = 0.95;
    trunk.castShadow = true;
    group.add(trunk);

    const clusters: Array<[number, number, number, number, number]> = [
      [0, 2.5, 0, 1.15, foliageHex[0]],
      [0.62, 2.25, 0.45, 0.78, foliageHex[1]],
      [-0.6, 2.3, -0.35, 0.82, foliageHex[2]],
      [0.18, 3.05, -0.25, 0.75, foliageHex[1]],
      [-0.28, 2.18, 0.58, 0.7, foliageHex[0]],
    ];
    for (const [cx, cy, cz, r, col] of clusters) {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 1),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.82 }),
      );
      puff.position.set(cx, cy, cz);
      puff.castShadow = true;
      puff.receiveShadow = true;
      group.add(puff);
    }
  }

  group.add(createContactShadow(1.35, textures));
  return group;
}

/**
 * 10-12 part composite Urban Shops & Businesses (Cafe, Bakery, Pizzeria, Arcade, Tech).
 */
export function buildShopModel(
  shop: ShopEntity,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();

  const palette: Record<ShopEntity['kind'], { wall: number; accent: number; awning: number }> = {
    cafe: { wall: 0xe7d9c4, accent: 0x0f766e, awning: 0x14b8a6 },
    bakery: { wall: 0xfef3c7, accent: 0xd97706, awning: 0xf59e0b },
    pizzeria: { wall: 0xfecaca, accent: 0xb91c1c, awning: 0xdc2626 },
    arcade: { wall: 0x312e81, accent: 0xec4899, awning: 0x6366f1 },
    tech: { wall: 0xe2e8f0, accent: 0x0284c7, awning: 0x0ea5e9 },
  };
  const pal = palette[shop.kind];
  const height = 3.2 + (shop.level - 1) * 1.1;

  // 1. Stone curb plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 0.28, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }),
  );
  plinth.position.y = 0.14;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main building shell
  const wallMat = new THREE.MeshStandardMaterial({
    color: pal.wall,
    bumpMap: shop.kind === 'pizzeria' ? textures.brickBump : textures.stoneBump,
    bumpScale: 0.03,
    roughness: 0.78,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, height, 3.2), wallMat);
  body.position.y = 0.28 + height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Roof cornice & parapet
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(4.05, 0.34, 3.45),
    new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.45, metalness: 0.18 }),
  );
  parapet.position.y = 0.28 + height + 0.16;
  parapet.castShadow = true;
  group.add(parapet);

  // 4. Illuminated shopfront glass window
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.35, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.3,
    }),
  );
  glass.position.set(-0.55, 1.2, 1.58);
  group.add(glass);

  // 5. Framed entry door with jambs
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.72, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }),
  );
  doorFrame.position.set(1.12, 1.14, 1.58);
  group.add(doorFrame);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.56, 0.18),
    new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.42 }),
  );
  door.position.set(1.12, 1.1, 1.6);
  group.add(door);

  // 6. Sloped striped awning over the storefront
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(3.75, 0.18, 0.92),
    new THREE.MeshStandardMaterial({ color: pal.awning, roughness: 0.65 }),
  );
  awning.position.set(0, 2.25, 1.98);
  awning.rotation.x = 0.26;
  awning.castShadow = true;
  group.add(awning);

  // 7. Rooftop HVAC unit
  const hvac = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.5, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.55 }),
  );
  hvac.position.set(-1.1, 0.28 + height + 0.55, -0.7);
  group.add(hvac);

  // 8. Signature 3D Rooftop Business Emblem
  const signY = 0.28 + height + 0.95;
  if (shop.kind === 'cafe') {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.34, 0.72, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
    );
    cup.position.set(0.5, signY, 0.4);
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.06, 6, 12, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
    );
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.9, signY, 0.4);
    group.add(cup, handle);
  } else if (shop.kind === 'bakery') {
    const loaf = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.75, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }),
    );
    loaf.rotation.z = Math.PI / 2;
    loaf.position.set(0.4, signY, 0.4);
    group.add(loaf);
  } else if (shop.kind === 'pizzeria') {
    const slice = new THREE.Mesh(
      new THREE.ConeGeometry(0.58, 0.95, 3),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 }),
    );
    slice.rotation.z = -Math.PI / 6;
    slice.position.set(0.4, signY + 0.1, 0.4);
    group.add(slice);
  } else {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: new THREE.Color(pal.accent),
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.75,
      }),
    );
    star.position.set(0.4, signY + 0.1, 0.4);
    group.add(star);
  }

  // 9. Floating golden coin indicator when shop has collectable cash
  const cashOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.85,
    }),
  );
  cashOrb.position.set(0, 0.28 + height + 1.95, 0);
  cashOrb.visible = shop.storedCash > 0;
  group.add(cashOrb);
  group.userData.cashOrb = cashOrb;

  group.add(createContactShadow(2.7, textures));
  return group;
}

const CITIZEN_SKIN_PALETTE = [0xf1c29b, 0xdca580, 0xc68b59, 0x8d5524, 0xe8c3a5, 0x6f4228];
const CITIZEN_IRIS_PALETTE = ['#3b2820', '#2563eb', '#15803d', '#6b4226', '#475569'];
const CITIZEN_HAIRSTYLES: HairStyleId[] = ['citizen_parted', 'citizen_curls', 'citizen_ponytail', 'short_crop'];

/**
 * Expressive sculpted 3D Citizen / Player Avatar with real painted face, rounded limbs,
 * and optional Sims Plumbob crystal.
 */
export function buildCitizenModel(
  citizen: Pick<CitizenEntity, 'shirtColor' | 'pantsColor' | 'hairColor'>,
  textures: ProceduralTexturePack,
  isPlayer = false,
): THREE.Group {
  const group = new THREE.Group();

  const parseHex = (c: string | number, fallback: number): number => {
    if (typeof c === 'number') return c;
    const parsed = parseInt(c.replace('#', ''), 16);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const shirtInt = parseHex(citizen.shirtColor, 0x3b82f6);
  const pantsInt = parseHex(citizen.pantsColor, 0x1e293b);
  const hairInt = parseHex(citizen.hairColor, 0x2b1d14);

  const seed = Math.abs(shirtInt ^ (pantsInt << 3) ^ hairInt);
  const skinHex = isPlayer ? 0xe8b896 : CITIZEN_SKIN_PALETTE[seed % CITIZEN_SKIN_PALETTE.length];
  const irisHex = isPlayer ? '#0284c7' : CITIZEN_IRIS_PALETTE[seed % CITIZEN_IRIS_PALETTE.length];
  const hairStyle: HairStyleId = isPlayer ? 'hero_cap' : CITIZEN_HAIRSTYLES[seed % CITIZEN_HAIRSTYLES.length];

  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsInt, roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtInt, roughness: 0.68 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68 });

  // Articulated rounded legs
  const legL = new THREE.Group();
  legL.position.set(-0.13, 0.56, 0);
  const legLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.36, 6, 10), pantsMat);
  legLMesh.position.y = -0.24;
  legLMesh.castShadow = true;
  const shoeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.11, 6, 8), shoeMat);
  shoeL.rotation.x = Math.PI / 2;
  shoeL.position.set(0, -0.49, 0.045);
  legL.add(legLMesh, shoeL);

  const legR = new THREE.Group();
  legR.position.set(0.13, 0.56, 0);
  const legRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.36, 6, 10), pantsMat);
  legRMesh.position.y = -0.24;
  legRMesh.castShadow = true;
  const shoeR = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.11, 6, 8), shoeMat);
  shoeR.rotation.x = Math.PI / 2;
  shoeR.position.set(0, -0.49, 0.045);
  legR.add(legRMesh, shoeR);

  // Tapered stylized torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.6, 14), shirtMat);
  torso.scale.set(1.08, 1, 0.72);
  torso.position.y = 0.88;
  torso.castShadow = true;

  // Articulated rounded arms with hands
  const armL = new THREE.Group();
  armL.position.set(-0.31, 1.12, 0);
  const armLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.32, 6, 10), shirtMat);
  armLMesh.position.y = -0.22;
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), skinMat);
  handL.position.y = -0.44;
  armL.add(armLMesh, handL);

  const armR = new THREE.Group();
  armR.position.set(0.31, 1.12, 0);
  const armRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.32, 6, 10), shirtMat);
  armRMesh.position.y = -0.22;
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), skinMat);
  handR.position.y = -0.44;
  armR.add(armRMesh, handR);

  // Sculpted expressive head with eyes, eyebrows, nose, mouth, hair/cap
  const head = buildSculptedCharacterHead({
    skinHex,
    hairHex: hairInt,
    irisHex,
    expression: isPlayer ? 'cheerful' : seed % 3 === 0 ? 'warm_smile' : seed % 3 === 1 ? 'cheerful' : 'confident_smirk',
    hairStyle,
    glasses: !isPlayer && seed % 5 === 0 ? 'dark_rect' : null,
    hatHex: isPlayer ? 0xdc2626 : undefined,
    headScale: isPlayer ? 1.06 : 1.0,
  });
  head.position.y = 1.22;

  // Backpack accent
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.36, 0.16),
    new THREE.MeshStandardMaterial({ color: isPlayer ? 0xf59e0b : 0x334155, roughness: 0.65 }),
  );
  pack.position.set(0, 0.9, -0.21);

  // Sims Plumbob floating faceted diamond overhead
  const plumbobMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: new THREE.Color(0x16a34a),
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.25,
  });
  const plumbob = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), plumbobMat);
  plumbob.scale.set(0.72, 1.45, 0.72);
  plumbob.position.y = 2.26;
  plumbob.visible = isPlayer;

  group.add(legL, legR, torso, armL, armR, head, pack, plumbob);
  group.add(createContactShadow(0.56, textures));

  group.userData.legL = legL;
  group.userData.legR = legR;
  group.userData.armL = armL;
  group.userData.armR = armR;
  group.userData.plumbob = plumbob;
  group.userData.plumbobMat = plumbobMat;
  return group;
}

/**
 * 10-part composite GTA-style City Vehicle (Sports Coupe, Taxi, Harbor Truck).
 */
export function buildCarModel(car: Pick<CarEntity, 'color' | 'kind'>, textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: car.color,
    roughness: 0.24,
    metalness: 0.52,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.72,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });

  // Chassis
  const len = car.kind === 'truck' ? 3.5 : 3.0;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.56, len), bodyMat);
  chassis.position.y = 0.52;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Cabin greenhouse
  const cabinZ = car.kind === 'truck' ? 0.55 : -0.1;
  const cabinLen = car.kind === 'truck' ? 1.35 : 1.55;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.52, cabinLen), bodyMat);
  cabin.position.set(0, 1.02, cabinZ);
  cabin.castShadow = true;
  group.add(cabin);

  // Tinted windows wrap
  const windows = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.36, cabinLen - 0.18), glassMat);
  windows.position.set(0, 1.02, cabinZ);
  group.add(windows);

  // Front & rear bumpers
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.18), bumperMat);
  frontBumper.position.set(0, 0.35, len / 2 + 0.04);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.18), bumperMat);
  rearBumper.position.set(0, 0.35, -len / 2 - 0.04);
  group.add(frontBumper, rearBumper);

  // Glowing headlights & taillights
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: new THREE.Color(0xfef08a), emissiveIntensity: 1.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: new THREE.Color(0xdc2626), emissiveIntensity: 1.1 });
  for (const sx of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headMat);
    hl.position.set(sx, 0.58, len / 2 + 0.02);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), tailMat);
    tl.position.set(sx, 0.58, -len / 2 - 0.02);
    group.add(hl, tl);
  }

  // 4 wheels with tires & metallic hubs
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.27, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const wheelCoords: Array<[number, number]> = [
    [-0.78, len * 0.31], [0.78, len * 0.31],
    [-0.78, -len * 0.31], [0.78, -len * 0.31],
  ];
  for (const [wx, wz] of wheelCoords) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.32, wz);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.position.set(wx, 0.32, wz);
    group.add(w, hub);
  }

  // Taxi sign or coupe spoiler
  if (car.kind === 'taxi') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.18, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: new THREE.Color(0xf59e0b), emissiveIntensity: 0.7 }),
    );
    sign.position.set(0, 1.36, cabinZ);
    group.add(sign);
  } else if (car.kind === 'coupe') {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.28), bumperMat);
    spoiler.position.set(0, 0.94, -len / 2 + 0.18);
    group.add(spoiler);
  }

  group.add(createContactShadow(1.65, textures));
  return group;
}

/**
 * Minecraft-style modular stackable voxel block with procedural albedo/bump textures.
 */
export function buildBlockModel(
  material: BlockMaterial,
  textures: ProceduralTexturePack,
  size = 1.5,
): THREE.Group {
  const group = new THREE.Group();

  let mat: THREE.MeshStandardMaterial;
  if (material === 'brick') {
    mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.brickMap,
      bumpMap: textures.brickBump,
      bumpScale: 0.06,
      roughness: 0.85,
    });
  } else if (material === 'wood') {
    mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.05,
      roughness: 0.76,
    });
  } else if (material === 'stone') {
    mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.stoneMap,
      bumpMap: textures.stoneBump,
      bumpScale: 0.07,
      roughness: 0.88,
    });
  } else if (material === 'glass') {
    mat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.56,
      roughness: 0.08,
      metalness: 0.2,
    });
  } else {
    mat = new THREE.MeshStandardMaterial({ color: 0x5c9452, roughness: 0.9 });
  }

  const core = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
  core.position.y = size / 2;
  core.castShadow = material !== 'glass';
  core.receiveShadow = true;
  group.add(core);

  // Subtle architectural edge frame for glass/stone blocks
  if (material === 'glass') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.7 });
    const topRim = new THREE.Mesh(new THREE.BoxGeometry(size + 0.04, 0.08, size + 0.04), frameMat);
    topRim.position.y = size - 0.04;
    const botRim = new THREE.Mesh(new THREE.BoxGeometry(size + 0.04, 0.08, size + 0.04), frameMat);
    botRim.position.y = 0.04;
    group.add(topRim, botRim);
  }

  return group;
}

/**
 * Interactive Coastal World Props: Harbor Tunnel, Mystery Crate, Spring Jump Pad.
 */
export function buildMarioPropModel(
  prop: MarioPropEntity,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();

  if (prop.kind === 'warp_pipe') {
    // Coastal Stone Harbor Tunnel Portal (replaces green warp pipe, same warp mechanics)
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: textures.stoneMap,
      bumpMap: textures.stoneBump,
      bumpScale: 0.05,
      roughness: 0.85,
    });
    const capStoneMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.72,
    });
    const timberMat = new THREE.MeshStandardMaterial({
      color: 0x7c4a21,
      map: textures.woodMap,
      roughness: 0.82,
    });
    const darkInteriorMat = new THREE.MeshStandardMaterial({
      color: 0x061420,
      roughness: 0.95,
    });
    const portalGlowMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: new THREE.Color(0x0d9488),
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });

    // Stepped stone foundation plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 1.85), capStoneMat);
    plinth.position.y = 0.12;
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    // Left & right masonry abutment piers
    const leftPier = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 1.55), stoneMat);
    leftPier.position.set(-0.78, 0.9, 0);
    leftPier.castShadow = true;
    leftPier.receiveShadow = true;

    const rightPier = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 1.55), stoneMat);
    rightPier.position.set(0.78, 0.9, 0);
    rightPier.castShadow = true;
    rightPier.receiveShadow = true;

    // Barrel-vaulted stone tunnel roof housing
    const vaultBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.06, 1.56, 16, 1, false, 0, Math.PI),
      stoneMat,
    );
    vaultBody.rotation.z = Math.PI / 2;
    vaultBody.rotation.y = Math.PI / 2;
    vaultBody.position.set(0, 1.28, 0);
    vaultBody.castShadow = true;
    vaultBody.receiveShadow = true;

    // Stone arch ring & keystone on front and back faces
    const archRingFront = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.16, 8, 16, Math.PI), capStoneMat);
    archRingFront.position.set(0, 1.24, 0.76);
    const archRingBack = archRingFront.clone();
    archRingBack.position.z = -0.76;

    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 1.72), capStoneMat);
    keystone.position.set(0, 2.04, 0);
    keystone.castShadow = true;

    // Dark recessed tunnel passage + glowing sea-teal subterranean warp shimmer
    const tunnelDark = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.25, 1.44), darkInteriorMat);
    tunnelDark.position.set(0, 0.86, 0);
    const tunnelArchDark = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.44, 14), darkInteriorMat);
    tunnelArchDark.rotation.x = Math.PI / 2;
    tunnelArchDark.position.set(0, 1.45, 0);

    const portalShimmer = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.35), portalGlowMat);
    portalShimmer.position.set(0, 0.95, 0.74);
    const portalShimmerBack = portalShimmer.clone();
    portalShimmerBack.rotation.y = Math.PI;
    portalShimmerBack.position.z = -0.74;

    // Brass harbor lantern mounted over front & back keystones
    const lanternFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.0,
      roughness: 0.2,
    });
    for (const zSign of [1, -1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 8), lanternFrameMat);
      cap.position.set(0, 2.26, zSign * 0.82);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lanternGlassMat);
      bulb.position.set(0, 2.13, zSign * 0.82);
      group.add(cap, bulb);
    }

    // Twin coastal timber mooring bollards flanking the tunnel mouth
    for (const xSign of [-1, 1]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.62, 10), timberMat);
      bollard.position.set(xSign * 1.15, 0.42, 0.82);
      bollard.castShadow = true;
      const ironBand = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.08, 10), lanternFrameMat);
      ironBand.position.set(xSign * 1.15, 0.58, 0.82);
      group.add(bollard, ironBand);
    }

    group.add(
      plinth,
      leftPier,
      rightPier,
      vaultBody,
      archRingFront,
      archRingBack,
      keystone,
      tunnelDark,
      tunnelArchDark,
      portalShimmer,
      portalShimmerBack,
      createContactShadow(1.65, textures),
    );
  } else if (prop.kind === 'question_block') {
    // Maritime Mystery Crate (replaces ? block, same bonk-for-reward mechanics)
    const mat = new THREE.MeshStandardMaterial({
      color: prop.used ? 0x64748b : 0xffffff,
      map: prop.used ? textures.woodMap : textures.questionBlockMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.04,
      emissive: prop.used ? new THREE.Color(0x000000) : new THREE.Color(0x0f766e),
      emissiveIntensity: prop.used ? 0 : 0.18,
      roughness: prop.used ? 0.9 : 0.62,
      metalness: 0.12,
    });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.26, 1.26), mat);
    cube.position.y = 0.63;
    cube.castShadow = true;
    cube.receiveShadow = true;
    group.add(cube);

    // Raised wrought-iron corner trim straps so it reads unmistakably as a cargo crate
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.4 });
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(1.31, 0.11, 1.31), strapMat);
    topBand.position.y = 1.2;
    const botBand = new THREE.Mesh(new THREE.BoxGeometry(1.31, 0.11, 1.31), strapMat);
    botBand.position.y = 0.06;
    group.add(topBand, botBand);

    group.userData.qMesh = cube;
  } else {
    // Bouncy Jump Pad
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 1.0, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 }),
    );
    base.position.y = 0.11;
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.08, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.8 }),
    );
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.32;
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.82, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }),
    );
    pad.position.y = 0.5;
    const star = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.2, 5),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 }),
    );
    star.position.y = 0.51;
    group.add(base, coil, pad, star, createContactShadow(1.1, textures));
  }

  return group;
}

/**
 * Sculpted Glowing Pearlescent Sea Shell (replaces gold coin, same pickup mechanics).
 */
export function buildCoinModel(): THREE.Group {
  const group = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: new THREE.Color(0x2dd4bf),
    emissiveIntensity: 0.52,
    roughness: 0.22,
    metalness: 0.28,
  });
  const ribAccentMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.38,
    roughness: 0.25,
    metalness: 0.22,
  });
  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: new THREE.Color(0xfde68a),
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.35,
  });

  // Sculpted 5-ribbed scalloped fan shell radiating from a tapered hinge base
  const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), ribAccentMat);
  hinge.position.y = -0.26;
  group.add(hinge);

  const fanAngles = [-0.58, -0.29, 0, 0.29, 0.58];
  fanAngles.forEach((ang, idx) => {
    const isCenter = idx === 2;
    const ribLen = isCenter ? 0.62 : Math.abs(idx - 2) === 1 ? 0.56 : 0.46;
    const rib = new THREE.Mesh(
      new THREE.ConeGeometry(isCenter ? 0.15 : 0.13, ribLen, 7),
      idx % 2 === 0 ? shellMat : ribAccentMat,
    );
    // Point apex downward into hinge so wide scalloped edge fans upward
    rib.rotation.z = Math.PI + ang;
    rib.position.set(
      Math.sin(-ang) * (ribLen * 0.46),
      -0.24 + Math.cos(ang) * (ribLen * 0.46),
      (idx % 2 === 0 ? 0.02 : -0.02),
    );
    rib.scale.set(1.0, 1.0, 0.55);
    group.add(rib);
  });

  // Luminous golden-ivory sea pearl nestled in the shell heart
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), pearlMat);
  pearl.position.set(0, -0.02, 0.06);
  group.add(pearl);

  return group;
}

/**
 * Ported OpenRW PickupObject 3D model with pulsing glowing corona halo (VisualFX).
 */
export function buildPickupModel(kind: PickupKind, colorHex: number): THREE.Group {
  const group = new THREE.Group();

  // Pulsing additive corona ring (PickupObject::m_corona)
  const coronaMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const corona = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.92, 20), coronaMat);
  corona.rotation.x = -Math.PI / 2;
  corona.position.y = -0.58;
  group.add(corona);

  const itemPivot = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.42,
    roughness: 0.25,
    metalness: 0.55,
  });

  if (kind === 'health') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), baseMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.24), baseMat);
    const medBox = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.16), whiteMat);
    itemPivot.add(medBox, crossV, crossH);
  } else if (kind === 'armour') {
    const shield = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), baseMat);
    shield.scale.set(0.95, 1.15, 0.45);
    itemPivot.add(shield);
  } else if (kind === 'adrenaline') {
    const capTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.38, 6, 12), baseMat);
    capTop.rotation.z = 0.5;
    itemPivot.add(capTop);
  } else if (kind === 'package') {
    const crate = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), baseMat);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.06, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.2, metalness: 0.85 }),
    );
    itemPivot.add(crate, band);
  } else if (kind === 'money') {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.42), baseMat);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.35, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 }),
    );
    itemPivot.add(stack, strap);
  } else {
    // Firework Launcher tube
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.85, 12), baseMat);
    tube.rotation.z = Math.PI / 3;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.32, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.5 }),
    );
    cone.position.set(-0.42, 0.24, 0);
    cone.rotation.z = Math.PI / 3;
    itemPivot.add(tube, cone);
  }

  group.add(itemPivot);
  group.userData.coronaMat = coronaMat;
  group.userData.itemPivot = itemPivot;
  return group;
}

/**
 * Glowing ballistic firework projectile (ProjectileObject).
 */
export function buildProjectileModel(): THREE.Group {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 10),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(core, halo);
  return group;
}

/**
 * Expanding shockwave ring VisualFX for projectile detonations & zapper impacts.
 */
export function buildExplosionWaveModel(colorHex = 0xf97316): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 1.0, 24), mat);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

/**
 * Ported OpenRW DebugDraw 3D line overlay for the AIGraph vehicle & pedestrian nodes.
 */
export function buildAIGraphDebugOverlay(graph: AIGraph): THREE.Group {
  const group = new THREE.Group();
  const vehPositions: number[] = [];
  const pedPositions: number[] = [];
  const seen = new Set<string>();

  for (const node of graph.nodes) {
    for (const conn of node.connections) {
      const key = node.id < conn.id ? `${node.id}:${conn.id}` : `${conn.id}:${node.id}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const yA = groundHeightAt(node.x, node.z) + 0.45;
      const yB = groundHeightAt(conn.x, conn.z) + 0.45;
      const target = node.type === 'Vehicle' ? vehPositions : pedPositions;
      target.push(node.x, yA, node.z, conn.x, yB, conn.z);
    }
  }

  if (vehPositions.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vehPositions, 3));
    const lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    );
    group.add(lines);
  }

  if (pedPositions.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pedPositions, 3));
    const lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.75 }),
    );
    group.add(lines);
  }

  group.visible = false;
  return group;
}

/**
 * High-speed Chase Cruiser for the OpenRW ChaseCoordinator 30fps stunt loop.
 * Features white/navy interceptor livery and alternating red/blue roof beacons.
 */
export function buildChaseCruiserModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(2.2, textures, 0.03));

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.14, metalness: 0.65 });

  // Main low-slung interceptor chassis
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 3.65), trimMat);
  lower.position.y = 0.52;
  lower.castShadow = true;
  group.add(lower);

  // White racing hood & doors stripe
  const doors = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.42, 1.55), bodyMat);
  doors.position.set(0, 0.54, -0.05);
  group.add(doors);

  // Cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.5, 1.72), bodyMat);
  cabin.position.set(0, 1.0, -0.15);
  cabin.castShadow = true;
  group.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.38, 1.8), glassMat);
  windshield.position.set(0, 1.0, -0.15);
  group.add(windshield);

  // Spoiler wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.1, 0.38), trimMat);
  wing.position.set(0, 1.06, -1.62);
  group.add(wing);

  // Alternating Red & Blue Lightbar Beacons
  const lightBarBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.09, 0.24), trimMat);
  lightBarBase.position.set(0, 1.29, -0.1);
  group.add(lightBarBase);

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 2.2,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: new THREE.Color(0x3b82f6),
    emissiveIntensity: 0.4,
  });
  const redLamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.22), redMat);
  redLamp.position.set(-0.26, 1.38, -0.1);
  group.add(redLamp);
  const blueLamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.22), blueMat);
  blueLamp.position.set(0.26, 1.38, -0.1);
  group.add(blueLamp);

  // Bright headlights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (const sx of [-0.6, 0.6]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), headMat);
    hl.position.set(sx, 0.56, 1.84);
    group.add(hl);
  }

  // Wheels
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.9, 1.15],
    [0.9, 1.15],
    [-0.9, -1.15],
    [0.9, -1.15],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.36, wz);
    group.add(w);
  }

  group.userData.lightRedMat = redMat;
  group.userData.lightBlueMat = blueMat;
  return group;
}

/**
 * Classic urban Harborblock Payphone Booth (OpenRW PlayerController Payphone interaction).
 * Features teal metal frame, translucent glass panes, handset box, and pulsing ring beacon.
 */
export function buildPayphoneBoothModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(1.15, textures, 0.02));

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.36, metalness: 0.42 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.4, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.38,
    roughness: 0.1,
    metalness: 0.25,
  });

  // Concrete step pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.14, 1.45),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }),
  );
  pad.position.y = 0.07;
  group.add(pad);

  // 4 corner metal posts
  const postGeo = new THREE.BoxGeometry(0.11, 2.35, 0.11);
  for (const [px, pz] of [
    [-0.56, -0.56],
    [0.56, -0.56],
    [-0.56, 0.56],
    [0.56, 0.56],
  ]) {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(px, 1.31, pz);
    post.castShadow = true;
    group.add(post);
  }

  // 3 glass side panels (front open)
  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.1, 0.05), glassMat);
  backGlass.position.set(0, 1.25, -0.56);
  const leftGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 1.06), glassMat);
  leftGlass.position.set(-0.56, 1.25, 0);
  const rightGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 1.06), glassMat);
  rightGlass.position.set(0.56, 1.25, 0);
  group.add(backGlass, leftGlass, rightGlass);

  // Internal payphone console + yellow handset
  const consoleBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.68, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 }),
  );
  consoleBox.position.set(0, 1.38, -0.38);
  const handset = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.36, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }),
  );
  handset.position.set(-0.24, 1.42, -0.32);
  group.add(consoleBox, handset);

  // Booth roof + illuminated "PHONE" crown sign
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.22, 1.36), roofMat);
  roof.position.y = 2.55;
  roof.castShadow = true;
  group.add(roof);

  const ringBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: new THREE.Color(0x06b6d4),
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.95), ringBeaconMat);
  crown.position.y = 2.79;
  group.add(crown);

  // Ground pulse ring visible while ringing
  const ringHaloMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ringHalo = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.25, 24), ringHaloMat);
  ringHalo.rotation.x = -Math.PI / 2;
  ringHalo.position.y = 0.16;
  group.add(ringHalo);

  group.userData.ringBeaconMat = ringBeaconMat;
  group.userData.ringHalo = ringHalo;
  group.userData.ringHaloMat = ringHaloMat;
  return group;
}

/**
 * Glowing golden GTA-style Job Checkpoint Beacon (OpenRW SfxParameters CHECKPOINT 94).
 */
export function buildJobCheckpointBeaconModel(): THREE.Group {
  const group = new THREE.Group();

  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.75, 11, 20, 1, true), pillarMat);
  pillar.position.y = 5.5;
  group.add(pillar);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.05, 28), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.16;
  group.add(groundRing);

  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.62, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.65,
    }),
  );
  marker.position.y = 2.6;
  group.add(marker);

  group.userData.beaconMarker = marker;
  group.userData.groundRing = groundRing;
  group.visible = false;
  return group;
}

/**
 * Street Radio Broadcast Tower & Station House (Fraymus World Street Radio landmark).
 * Features broadcast booth, glass studio window, steel lattice antenna spire, and pulsing ON-AIR beacon.
 */
export function buildRadioStationModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(2.4, textures, 0.03));

  // Stone foundation slab
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.28, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }),
  );
  base.position.y = 0.14;
  group.add(base);

  // Main modern charcoal-and-amber broadcast booth
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 2.6, 2.7),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.2 }),
  );
  body.position.y = 1.58;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Warm illuminated broadcast window
  const windowMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.1, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.7,
      roughness: 0.15,
    }),
  );
  windowMesh.position.set(0, 1.65, 1.35);
  group.add(windowMesh);

  // Glowing crimson ON-AIR roof sign
  const onAirMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: new THREE.Color(0xe11d48),
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  const onAirSign = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.38, 0.22), onAirMat);
  onAirSign.position.set(0, 3.12, 1.25);
  group.add(onAirSign);

  // Tall steel broadcast spire mast + dish rings
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.7 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 5.4, 8), mastMat);
  mast.position.set(-0.65, 5.5, -0.35);
  mast.castShadow = true;
  group.add(mast);

  for (const ry of [4.2, 5.6, 6.9]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42 - (ry - 4.2) * 0.08, 0.045, 6, 14), mastMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-0.65, ry, -0.35);
    group.add(ring);
  }

  // Pulsing red broadcast tip orb + expanding radio wave ring
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    emissive: new THREE.Color(0xf43f5e),
    emissiveIntensity: 2.2,
  });
  const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), tipMat);
  tipOrb.position.set(-0.65, 8.28, -0.35);
  group.add(tipOrb);

  const waveMat = new THREE.MeshBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const waveRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 20), waveMat);
  waveRing.rotation.x = -Math.PI / 2;
  waveRing.position.set(-0.65, 8.25, -0.35);
  group.add(waveRing);

  group.userData.onAirMat = onAirMat;
  group.userData.tipMat = tipMat;
  group.userData.waveRing = waveRing;
  group.userData.waveMat = waveMat;
  return group;
}

/**
 * Pi's Jingle & Recording Studio (Fraymus World Studio landmark).
 * Features warm teal/cream timber walls, rooftop emerald acoustic equalizer bars, and studio glow.
 */
export function buildRecordingStudioModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(2.3, textures, 0.03));

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.24, 3.1),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }),
  );
  plinth.position.y = 0.12;
  group.add(plinth);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3.25, 2.75, 2.75),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.58, metalness: 0.12 }),
  );
  body.position.y = 1.62;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Cream acoustic parapet roof trim
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(3.45, 0.26, 2.95),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 }),
  );
  trim.position.y = 3.08;
  group.add(trim);

  // Warm studio glass booth window
  const boothGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.25, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 0.75,
      roughness: 0.12,
    }),
  );
  boothGlass.position.set(0, 1.55, 1.38);
  group.add(boothGlass);

  // Rooftop animated 5-bar neon equalizer sign
  const eqBars: THREE.Mesh[] = [];
  const barColors = [0x34d399, 0x22d3ee, 0xfacc15, 0x22d3ee, 0x34d399];
  for (let i = 0; i < 5; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.85, 0.24),
      new THREE.MeshStandardMaterial({
        color: barColors[i],
        emissive: new THREE.Color(barColors[i]),
        emissiveIntensity: 1.3,
        roughness: 0.2,
      }),
    );
    bar.position.set((i - 2) * 0.44, 3.65, 0.35);
    group.add(bar);
    eqBars.push(bar);
  }

  group.userData.eqBars = eqBars;
  return group;
}

