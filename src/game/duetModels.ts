import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import { BOARDWALK_BOUNDS, WEST_MAINLAND_TERMINAL } from './duetMerger';

export interface BlueprintPart {
  geo: THREE.BufferGeometry;
  color: number;
  x: number;
  y: number;
  z: number;
  rx?: number;
  ry?: number;
  rz?: number;
  emissive?: number;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
}

/**
 * Duet World B helper: constructs double-sided procedural meshes from a declarative blueprint
 * so boardwalk stalls, carnival banners, and riverboat balustrades render crisply from every angle.
 */
export function dressBlueprint(parts: readonly BlueprintPart[]): THREE.Group {
  const g = new THREE.Group();
  for (const p of parts) {
    const mat = new THREE.MeshStandardMaterial({
      color: p.color,
      roughness: p.roughness ?? 0.55,
      metalness: p.metalness ?? 0.15,
      side: THREE.DoubleSide,
      ...(p.emissive !== undefined
        ? { emissive: new THREE.Color(p.emissive), emissiveIntensity: p.emissiveIntensity ?? 0.9 }
        : {}),
    });
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.position.set(p.x, p.y, p.z);
    if (p.rx) mesh.rotation.x = p.rx;
    if (p.ry) mesh.rotation.y = p.ry;
    if (p.rz) mesh.rotation.z = p.rz;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

export interface DuetWorldModelsHandle {
  boardwalkGroup: THREE.Group;
  ferrisWheelRotor: THREE.Group;
  midwayWheelRotor: THREE.Group;
  riverboatGroup: THREE.Group;
  riverboatPaddle: THREE.Group;
  mainlandTerminalGroup: THREE.Group;
  schoolThermometerFill: THREE.Mesh;
}

function makeDuetSignSprite(title: string, subtitle: string, accentHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(11, 18, 32, 0.92)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 348, 84, 16);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 180, 38);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle, 180, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(4.4, 1.18, 1);
  return sp;
}

export function buildDuetWorldModels(textures: ProceduralTexturePack): DuetWorldModelsHandle {
  const boardwalkGroup = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd9a870,
    map: textures.woodMap,
    roughness: 0.78,
  });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.92 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });

  // -------------------------------------------------------------------------
  // 1. SOUTH BOARDWALK CARNIVAL PIER (x in [-12, 12], z in [23, 34])
  // -------------------------------------------------------------------------
  const deckW = BOARDWALK_BOUNDS.maxX - BOARDWALK_BOUNDS.minX;
  const deckD = BOARDWALK_BOUNDS.maxZ - BOARDWALK_BOUNDS.minZ;
  const deckCz = (BOARDWALK_BOUNDS.minZ + BOARDWALK_BOUNDS.maxZ) / 2;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.36, deckD), woodMat);
  deck.position.set(0, BOARDWALK_BOUNDS.deckY - 0.18, deckCz);
  deck.receiveShadow = true;
  deck.castShadow = true;
  boardwalkGroup.add(deck);

  // Connecting timber causeway ramp into Harborblock south coast
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.34, 4.4), woodMat);
  ramp.position.set(0, 0.54, 21.8);
  ramp.rotation.x = 0.08;
  ramp.receiveShadow = true;
  boardwalkGroup.add(ramp);

  // Submerged timber pilings + warm glowing pier string-light posts
  const postBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  for (let px = -11; px <= 11; px += 5.5) {
    for (const pz of [24.0, 29.0, 33.4]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.2, 8), pilingMat);
      piling.position.set(px, -0.35, pz);
      boardwalkGroup.add(piling);
    }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 8), steelMat);
    post.position.set(px, BOARDWALK_BOUNDS.deckY + 1.2, 33.5);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), postBulbMat);
    bulb.position.set(px, BOARDWALK_BOUNDS.deckY + 2.48, 33.5);
    boardwalkGroup.add(post, bulb);
  }

  // Boardwalk Entrance Neon Arch
  const entranceArch = dressBlueprint([
    { geo: new THREE.CylinderGeometry(0.18, 0.22, 4.2, 10), color: 0xf59e0b, x: -3.2, y: BOARDWALK_BOUNDS.deckY + 2.1, z: 23.6 },
    { geo: new THREE.CylinderGeometry(0.18, 0.22, 4.2, 10), color: 0xf59e0b, x: 3.2, y: BOARDWALK_BOUNDS.deckY + 2.1, z: 23.6 },
    {
      geo: new THREE.BoxGeometry(7.2, 0.72, 0.36),
      color: 0x0f172a,
      emissive: 0xec4899,
      emissiveIntensity: 0.45,
      x: 0,
      y: BOARDWALK_BOUNDS.deckY + 4.25,
      z: 23.6,
    },
  ]);
  boardwalkGroup.add(entranceArch);

  const archSign = makeDuetSignSprite('BOARDWALK CARNIVAL PIER', '70% HOUSE EDGE -> SCHOOLS & TRANSIT', '#f472b6');
  archSign.position.set(0, BOARDWALK_BOUNDS.deckY + 5.25, 23.6);
  boardwalkGroup.add(archSign);

  // Iconic Neon Lucky Ferris Wheel (East Pier)
  const ferrisBase = new THREE.Group();
  ferrisBase.position.set(7.6, BOARDWALK_BOUNDS.deckY, 29.2);
  boardwalkGroup.add(ferrisBase);

  for (const sz of [-1.25, 1.25]) {
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 7.6, 0.24), steelMat);
    legL.position.set(-1.55, 3.6, sz);
    legL.rotation.z = -0.36;
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 7.6, 0.24), steelMat);
    legR.position.set(1.55, 3.6, sz);
    legR.rotation.z = 0.36;
    ferrisBase.add(legL, legR);
  }

  const ferrisWheelRotor = new THREE.Group();
  ferrisWheelRotor.position.set(0, 6.75, 0);
  ferrisBase.add(ferrisWheelRotor);

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: new THREE.Color(0xe11d48),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  for (const sz of [-0.75, 0.75]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.14, 10, 28), rimMat);
    rim.position.z = sz;
    ferrisWheelRotor.add(rim);
  }

  const gondolaColors = [0x38bdf8, 0xfacc15, 0x34d399, 0xc084fc, 0xfb923c, 0xf472b6, 0x2dd4bf, 0xfef08a];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, 8.8, 0.08), steelMat);
    spoke.rotation.z = a;
    ferrisWheelRotor.add(spoke);

    const gx = Math.cos(a) * 4.4;
    const gy = Math.sin(a) * 4.4;
    const gondola = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.86, 1.1),
      new THREE.MeshStandardMaterial({
        color: gondolaColors[i % gondolaColors.length],
        emissive: new THREE.Color(gondolaColors[i % gondolaColors.length]),
        emissiveIntensity: 0.35,
        roughness: 0.35,
      }),
    );
    gondola.position.set(gx, gy, 0);
    ferrisWheelRotor.add(gondola);
  }

  // Midway Lucky Wheel & Ring Toss Carnival Booths (West Pier)
  const carnivalBooth = dressBlueprint([
    { geo: new THREE.BoxGeometry(4.8, 1.05, 2.2), color: 0xb91c1c, x: -7.2, y: BOARDWALK_BOUNDS.deckY + 0.52, z: 27.6 },
    { geo: new THREE.BoxGeometry(5.1, 0.18, 2.45), color: 0xfef3c7, x: -7.2, y: BOARDWALK_BOUNDS.deckY + 1.08, z: 27.6 },
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 2.4, 8), color: 0xf59e0b, x: -9.4, y: BOARDWALK_BOUNDS.deckY + 2.25, z: 26.6 },
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 2.4, 8), color: 0xf59e0b, x: -5.0, y: BOARDWALK_BOUNDS.deckY + 2.25, z: 26.6 },
    {
      geo: new THREE.ConeGeometry(3.5, 1.35, 4),
      color: 0xec4899,
      emissive: 0xbe185d,
      emissiveIntensity: 0.35,
      x: -7.2,
      y: BOARDWALK_BOUNDS.deckY + 4.05,
      z: 27.6,
      ry: Math.PI / 4,
    },
  ]);
  boardwalkGroup.add(carnivalBooth);

  // Spinning Midway Lucky Wheel mounted inside booth
  const midwayWheelRotor = new THREE.Group();
  midwayWheelRotor.position.set(-7.2, BOARDWALK_BOUNDS.deckY + 2.25, 28.45);
  const wheelDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.14, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.6,
      roughness: 0.3,
    }),
  );
  wheelDisc.rotation.x = Math.PI / 2;
  const wheelCross = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 0.18), rimMat);
  midwayWheelRotor.add(wheelDisc, wheelCross);
  boardwalkGroup.add(midwayWheelRotor);

  // Public School & Transit Fund Thermometer Pillar
  const thermoFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.4, 0.4), steelMat);
  thermoFrame.position.set(-1.8, BOARDWALK_BOUNDS.deckY + 1.7, 30.8);
  const schoolThermometerFill = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 2.8, 0.44),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x16a34a),
      emissiveIntensity: 1.0,
      roughness: 0.25,
    }),
  );
  schoolThermometerFill.position.set(-1.8, BOARDWALK_BOUNDS.deckY + 1.5, 30.82);
  boardwalkGroup.add(thermoFrame, schoolThermometerFill);

  // -------------------------------------------------------------------------
  // 2. SAILING RIVERBOAT CASINO (Moving Deck-Floor Physics Vessel!)
  // -------------------------------------------------------------------------
  const riverboatGroup = new THREE.Group();
  const hullParts = dressBlueprint([
    // Deep crimson & white grand paddlewheel hull (14m x 6.4m walkable deck)
    { geo: new THREE.BoxGeometry(13.2, 1.35, 6.2), color: 0x7f1d1d, x: 0, y: 0.32, z: 0 },
    { geo: new THREE.BoxGeometry(13.8, 0.28, 6.6), color: 0xf8fafc, x: 0, y: 1.08, z: 0 },
    // Main Casino Salon Deckhouse
    {
      geo: new THREE.BoxGeometry(8.8, 2.35, 4.4),
      color: 0xfffbeb,
      x: 0.4,
      y: 2.36,
      z: 0,
    },
    // Glowing golden ballroom windows
    {
      geo: new THREE.BoxGeometry(7.6, 1.15, 4.52),
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.15,
      x: 0.4,
      y: 2.42,
      z: 0,
    },
    // Upper Promenade & Wheelhouse
    { geo: new THREE.BoxGeometry(10.2, 0.26, 5.2), color: 0xf8fafc, x: 0.2, y: 3.62, z: 0 },
    { geo: new THREE.BoxGeometry(3.8, 1.65, 3.0), color: 0x0f172a, x: 2.2, y: 4.55, z: 0 },
    // Twin Victorian Smokestacks with Gold Crowns
    { geo: new THREE.CylinderGeometry(0.32, 0.38, 3.4, 10), color: 0x1e293b, x: 1.8, y: 5.5, z: -1.1 },
    { geo: new THREE.CylinderGeometry(0.32, 0.38, 3.4, 10), color: 0x1e293b, x: 1.8, y: 5.5, z: 1.1 },
    {
      geo: new THREE.CylinderGeometry(0.42, 0.34, 0.35, 10),
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      x: 1.8,
      y: 7.25,
      z: -1.1,
    },
    {
      geo: new THREE.CylinderGeometry(0.42, 0.34, 0.35, 10),
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      x: 1.8,
      y: 7.25,
      z: 1.1,
    },
  ]);
  riverboatGroup.add(hullParts);

  const boatSign = makeDuetSignSprite('SS COMMONWEALTH CASINO', 'STEP ABOARD · MOVING DECK PHYSICS', '#fbbf24');
  boatSign.position.set(0.4, 6.2, 0);
  riverboatGroup.add(boatSign);

  // Rotating Rear Red Sternwheel Paddle
  const riverboatPaddle = new THREE.Group();
  riverboatPaddle.position.set(-7.1, 1.25, 0);
  const paddleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.4, 10), steelMat);
  axle.rotation.x = Math.PI / 2;
  riverboatPaddle.add(axle);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 4.0), paddleMat);
    blade.rotation.z = a;
    riverboatPaddle.add(blade);
  }
  riverboatGroup.add(riverboatPaddle);

  // -------------------------------------------------------------------------
  // 3. WEST BAY MAINLAND FERRY TERMINAL (World C Handshake Portal)
  // -------------------------------------------------------------------------
  const mainlandTerminalGroup = new THREE.Group();
  mainlandTerminalGroup.position.set(WEST_MAINLAND_TERMINAL.x, 0.25, WEST_MAINLAND_TERMINAL.z);

  const terminalParts = dressBlueprint([
    { geo: new THREE.BoxGeometry(5.6, 0.36, 4.8), color: 0x94a3b8, x: 0, y: 0.18, z: 0 },
    { geo: new THREE.BoxGeometry(3.2, 2.4, 3.6), color: 0x1e3a8a, x: -0.6, y: 1.5, z: 0 },
    {
      geo: new THREE.BoxGeometry(0.18, 1.4, 2.6),
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.1,
      x: 1.05,
      y: 1.55,
      z: 0,
    },
    { geo: new THREE.BoxGeometry(4.4, 0.28, 4.2), color: 0x0f172a, x: -0.3, y: 2.85, z: 0 },
  ]);
  mainlandTerminalGroup.add(terminalParts);

  const ferrySign = makeDuetSignSprite('WEST BAY MAINLAND TERMINAL', 'DUET FERRY HANDSHAKE · SYNC PASS', '#38bdf8');
  ferrySign.position.set(0, 4.25, 0);
  mainlandTerminalGroup.add(ferrySign);

  return {
    boardwalkGroup,
    ferrisWheelRotor,
    midwayWheelRotor,
    riverboatGroup,
    riverboatPaddle,
    mainlandTerminalGroup,
    schoolThermometerFill,
  };
}
