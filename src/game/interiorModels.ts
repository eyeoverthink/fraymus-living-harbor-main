import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import {
  buildArticulatedCastMember,
  NAMED_CAST_LOOKS,
  type ArticulatedCastRig,
  type NamedCastId,
} from './firstStreetModels';
import type { InteriorChamberId } from './duetMerger';

export interface ChamberCoords {
  id: Exclude<InteriorChamberId, 'overworld'>;
  label: string;
  centerX: number;
  floorY: number;
  centerZ: number;
  spawnX: number;
  spawnZ: number;
  boundsHalfX: number;
  boundsHalfZ: number;
  doorX: number;
  doorZ: number;
}

export const INTERIOR_CHAMBERS: Record<Exclude<InteriorChamberId, 'overworld' | 'under_grid'>, ChamberCoords> = {
  coop_apartment: {
    id: 'coop_apartment',
    label: 'Co-op Harbor Apartment',
    centerX: 40,
    floorY: -28,
    centerZ: 0,
    spawnX: 40,
    spawnZ: 3.4,
    boundsHalfX: 5.6,
    boundsHalfZ: 5.0,
    doorX: -5.8,
    doorZ: 11.4,
  },
  polytechnic_lab: {
    id: 'polytechnic_lab',
    label: 'Polytechnic & Conservatory Lab',
    centerX: 80,
    floorY: -28,
    centerZ: 0,
    spawnX: 80,
    spawnZ: 4.0,
    boundsHalfX: 6.4,
    boundsHalfZ: 5.6,
    doorX: 6.8,
    doorZ: -11.4,
  },
  commons_house_set: {
    id: 'commons_house_set',
    label: 'CH 2 Commons House Penthouse',
    centerX: 120,
    floorY: -28,
    centerZ: 0,
    spawnX: 120,
    spawnZ: 4.2,
    boundsHalfX: 7.0,
    boundsHalfZ: 5.8,
    doorX: -11.6,
    doorZ: -5.2,
  },
};

export interface WalkInInteriorsHandle {
  group: THREE.Group;
  exteriorDoorsGroup: THREE.Group;
  tvScreenMesh: THREE.Mesh;
  studioCameras: THREE.Group[];
  interiorRigs: ArticulatedCastRig[];
  doorPortals: Array<{ id: Exclude<InteriorChamberId, 'overworld' | 'under_grid'>; label: string; x: number; z: number; ring: THREE.Mesh }>;
}

function makeRoomShell(
  cx: number,
  fy: number,
  w: number,
  h: number,
  d: number,
  floorColor: number,
  wallColor: number,
  accentHex: number,
): THREE.Group {
  const room = new THREE.Group();
  room.position.set(cx, fy, 0);

  const floorMat = new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.72 });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), floorMat);
  floor.position.y = -0.18;
  floor.receiveShadow = true;
  room.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.25, d),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
  );
  ceiling.position.y = h + 0.12;
  room.add(ceiling);

  // Back wall (-Z), Left wall (-X), Right wall (+X) — keep front (+Z) open for camera sightline
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), wallMat);
  backWall.position.set(0, h / 2, -d / 2);
  room.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, d), wallMat);
  leftWall.position.set(-w / 2, h / 2, 0);
  room.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, d), wallMat);
  rightWall.position.set(w / 2, h / 2, 0);
  room.add(rightWall);

  // Crown LED strip along upper back wall
  const crownLed = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.12, 0.14), trimMat);
  crownLed.position.set(0, h - 0.35, -d / 2 + 0.22);
  room.add(crownLed);

  // Glowing Exit Door frame on right-front wall
  const exitFrame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.35, 0.18), trimMat);
  exitFrame.position.set(w / 2 - 0.2, 1.18, d / 2 - 1.4);
  exitFrame.rotation.y = Math.PI / 2;
  room.add(exitFrame);

  // Dedicated chamber illumination so interiors are crisp & atmospheric
  const mainLight = new THREE.PointLight(0xfff4e0, 2.1, 20, 1.4);
  mainLight.position.set(0, h - 0.7, 0.6);
  const accentLight = new THREE.PointLight(accentHex, 1.15, 16, 1.6);
  accentLight.position.set(-w * 0.32, h * 0.62, -d * 0.25);
  room.add(mainLight, accentLight);

  return room;
}

function makeRoomLabelSprite(text: string, accentHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(11, 18, 32, 0.9)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 308, 52, 14);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 160, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.9, 0.58, 1);
  return sp;
}

export function buildWalkInInteriors(
  textures: ProceduralTexturePack,
  cinemaTexture?: THREE.Texture,
): WalkInInteriorsHandle {
  const group = new THREE.Group();
  const exteriorDoorsGroup = new THREE.Group();
  const studioCameras: THREE.Group[] = [];
  const interiorRigs: ArticulatedCastRig[] = [];

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    roughness: 0.72,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 });
  const tealGlow = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: new THREE.Color(0x0d9488),
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const amberGlow = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 1.15,
    roughness: 0.22,
  });

  // -------------------------------------------------------------------------
  // 1. CO-OP HARBOR APARTMENT (x = 40, y = -28)
  // -------------------------------------------------------------------------
  const aptCfg = INTERIOR_CHAMBERS.coop_apartment;
  const aptRoom = makeRoomShell(aptCfg.centerX, aptCfg.floorY, 12.6, 5.2, 11.4, 0x8b6b4c, 0x2a3548, 0xf59e0b);
  group.add(aptRoom);

  // Cozy woven area rug
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.04, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.92 }),
  );
  rug.position.set(0, 0.02, 0.4);
  aptRoom.add(rug);

  // Bed with quilted headboard + warm throw (Sleep to Dawn + Living Memory Sleep Pass!)
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 3.1), woodMat);
  bedFrame.position.set(-4.1, 0.26, -2.9);
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(2.38, 0.34, 2.86),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }),
  );
  mattress.position.set(-4.1, 0.64, -2.9);
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.36, 1.9),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.8 }),
  );
  blanket.position.set(-4.1, 0.65, -2.42);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.22, 0.58),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 }),
  );
  pillow.position.set(-4.1, 0.9, -3.95);
  const bedTag = makeRoomLabelSprite('BED · SLEEP TO DAWN', '#f59e0b');
  bedTag.position.set(-4.1, 2.15, -2.9);
  aptRoom.add(bedFrame, mattress, blanket, pillow, bedTag);

  // Wall Smart-TV tuned live to CH 1 / CH 2 / CH 3
  const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.35, 0.16), darkMetal);
  tvFrame.position.set(0.2, 2.55, -5.42);
  const tvScreenMat = cinemaTexture
    ? new THREE.MeshStandardMaterial({
        map: cinemaTexture,
        emissiveMap: cinemaTexture,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.95,
        roughness: 0.18,
      })
    : tealGlow;
  const tvScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 2.08), tvScreenMat);
  tvScreenMesh.position.set(0.2, 2.55, -5.32);
  aptRoom.add(tvFrame, tvScreenMesh);

  // Desk Computer Workstation (`fray://` Browser + FrameFeed + Living Memory Plug)
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 1.25), woodMat);
  deskTop.position.set(4.1, 0.92, -3.4);
  const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.88, 0.08), darkMetal);
  monitorFrame.position.set(4.1, 1.62, -3.72);
  const monitorGlow = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.74, 0.02), tealGlow);
  monitorGlow.position.set(4.1, 1.62, -3.66);
  const chair = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.95, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 }),
  );
  chair.position.set(4.1, 0.48, -2.35);
  const deskTag = makeRoomLabelSprite('FRAY:// DESK WORKSTATION', '#2dd4bf');
  deskTag.position.set(4.1, 2.6, -3.5);
  aptRoom.add(deskTop, monitorFrame, monitorGlow, chair, deskTag);

  // -------------------------------------------------------------------------
  // 2. POLYTECHNIC & CONSERVATORY SKILL LAB (x = 80, y = -28)
  // -------------------------------------------------------------------------
  const labCfg = INTERIOR_CHAMBERS.polytechnic_lab;
  const labRoom = makeRoomShell(labCfg.centerX, labCfg.floorY, 14.2, 5.4, 12.6, 0x1e293b, 0x162235, 0x38bdf8);
  group.add(labRoom);

  const labBanner = makeRoomLabelSprite('POLYTECHNIC LAB · 6 MASTERY TRACKS', '#38bdf8');
  labBanner.position.set(0, 4.15, -5.8);
  labRoom.add(labBanner);

  const labStudents: Array<{ id: NamedCastId; x: number; z: number; track: string }> = [
    { id: 'ikenna', x: -4.2, z: -3.2, track: 'AUDIO CRAFT' },
    { id: 'pi', x: 0, z: -3.2, track: 'CIVIC DESIGN' },
    { id: 'nyx', x: 4.2, z: -3.2, track: 'FRAYCODE' },
    { id: 'dez', x: -4.2, z: 0.4, track: 'STUNT EV' },
    { id: 'juno', x: 0, z: 0.4, track: 'HOSPITALITY' },
    { id: 'astrid', x: 4.2, z: 0.4, track: 'CO-OP HUSTLE' },
  ];

  for (const st of labStudents) {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 1.15), woodMat);
    desk.position.set(st.x, 0.88, st.z - 0.55);
    const mon = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.08), darkMetal);
    mon.position.set(st.x, 1.38, st.z - 0.85);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.52, 0.02), tealGlow);
    scr.position.set(st.x, 1.38, st.z - 0.8);
    labRoom.add(desk, mon, scr);

    const look = NAMED_CAST_LOOKS.find((l) => l.id === st.id);
    if (look) {
      const rig = buildArticulatedCastMember(look, textures);
      rig.group.position.set(st.x, 0, st.z + 0.35);
      rig.group.rotation.y = Math.PI;
      labRoom.add(rig.group);
      interiorRigs.push(rig);
    }
  }

  // -------------------------------------------------------------------------
  // 3. CHANNEL 2 "THE COMMONS HOUSE" GLASS PENTHOUSE (x = 120, y = -28)
  // -------------------------------------------------------------------------
  const houseCfg = INTERIOR_CHAMBERS.commons_house_set;
  const houseRoom = makeRoomShell(houseCfg.centerX, houseCfg.floorY, 15.2, 5.8, 13.0, 0x261f3a, 0x1e1b4b, 0xf43f5e);
  group.add(houseRoom);

  const houseSign = makeRoomLabelSprite('CH 2 · THE COMMONS HOUSE LIVE SET', '#f43f5e');
  houseSign.position.set(0, 4.45, -5.9);
  houseRoom.add(houseSign);

  // Curved Reality-TV Sofa Lounge
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.72 });
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.05, 1.2), sofaMat);
  sofaBack.position.set(-1.1, 0.55, -3.2);
  const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.44, 1.5), woodMat);
  coffeeTable.position.set(-1.1, 0.22, -1.2);
  houseRoom.add(sofaBack, coffeeTable);

  // Neon Glass Confessional Booth on right side!
  const boothGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 3.2, 2.8),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.24,
      roughness: 0.15,
      metalness: 0.3,
    }),
  );
  boothGlass.position.set(4.9, 1.6, -3.2);
  const boothChair = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), amberGlow);
  boothChair.position.set(4.9, 0.45, -3.4);
  const boothTag = makeRoomLabelSprite('CONFESSIONAL BOOTH · ON AIR', '#fb7185');
  boothTag.position.set(4.9, 3.65, -3.2);
  houseRoom.add(boothGlass, boothChair, boothTag);

  // 3 Animated Studio Cameras aimed at the penthouse stage (planMultiAngleEdit)
  for (const [cx, cz, ry] of [
    [-5.4, 3.6, 0.68],
    [0.2, 4.4, 0],
    [5.4, 3.6, -0.68],
  ]) {
    const camGroup = new THREE.Group();
    camGroup.position.set(cx, 0, cz);
    camGroup.rotation.y = ry;
    const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 1.5, 8), darkMetal);
    tripod.position.y = 0.75;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.7), darkMetal);
    body.position.set(0, 1.62, 0);
    const tally = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: new THREE.Color(0xef4444), emissiveIntensity: 1.8 }),
    );
    tally.position.set(0, 1.88, -0.25);
    camGroup.add(tripod, body, tally);
    houseRoom.add(camGroup);
    studioCameras.push(camGroup);
  }

  // Sculpted Contestants inside the Commons House
  const houseContestants: Array<{ id: NamedCastId; x: number; z: number; ry: number }> = [
    { id: 'mateo', x: -3.2, z: -2.0, ry: 0.25 },
    { id: 'sora', x: -1.1, z: -2.0, ry: 0.0 },
    { id: 'marcus', x: 1.2, z: -2.0, ry: -0.28 },
    { id: 'coach_bell', x: 4.9, z: -2.9, ry: 0.0 },
  ];
  for (const c of houseContestants) {
    const look = NAMED_CAST_LOOKS.find((l) => l.id === c.id);
    if (look) {
      const rig = buildArticulatedCastMember(look, textures);
      rig.group.position.set(c.x, 0, c.z);
      rig.group.rotation.y = c.ry;
      houseRoom.add(rig.group);
      interiorRigs.push(rig);
    }
  }

  // -------------------------------------------------------------------------
  // 4. GLOWING OVERWORLD WALK-IN DOORWAY PORTALS
  // -------------------------------------------------------------------------
  const doorPortals: WalkInInteriorsHandle['doorPortals'] = [];
  const portalDefs: Array<{
    id: Exclude<InteriorChamberId, 'overworld' | 'under_grid'>;
    label: string;
    x: number;
    z: number;
    color: number;
    hex: string;
  }> = [
    {
      id: 'coop_apartment',
      label: 'Co-op Apartment',
      x: aptCfg.doorX,
      z: aptCfg.doorZ,
      color: 0xf59e0b,
      hex: '#f59e0b',
    },
    {
      id: 'polytechnic_lab',
      label: 'Polytechnic Lab',
      x: labCfg.doorX,
      z: labCfg.doorZ,
      color: 0x38bdf8,
      hex: '#38bdf8',
    },
    {
      id: 'commons_house_set',
      label: 'CH 2 Commons House',
      x: houseCfg.doorX,
      z: houseCfg.doorZ,
      color: 0xf43f5e,
      hex: '#f43f5e',
    },
  ];

  for (const pd of portalDefs) {
    const portal = new THREE.Group();
    portal.position.set(pd.x, 0.34, pd.z);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.08, 10, 24),
      new THREE.MeshStandardMaterial({
        color: pd.color,
        emissive: new THREE.Color(pd.color),
        emissiveIntensity: 1.35,
        roughness: 0.25,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    portal.add(ring);

    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.09, 10, 20, Math.PI),
      new THREE.MeshStandardMaterial({
        color: pd.color,
        emissive: new THREE.Color(pd.color),
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
    );
    arch.position.y = 1.15;
    portal.add(arch);

    const tag = makeRoomLabelSprite(`[E] ${pd.label}`, pd.hex);
    tag.scale.set(2.35, 0.48, 1);
    tag.position.y = 2.65;
    portal.add(tag);

    exteriorDoorsGroup.add(portal);
    doorPortals.push({ id: pd.id, label: pd.label, x: pd.x, z: pd.z, ring });
  }

  return {
    group,
    exteriorDoorsGroup,
    tvScreenMesh,
    studioCameras,
    interiorRigs,
    doorPortals,
  };
}
