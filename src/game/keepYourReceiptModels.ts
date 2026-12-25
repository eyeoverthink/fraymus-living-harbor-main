import * as THREE from 'three';
import type { ThermalReceiptEntry } from './keepYourReceiptEngine';
import { DUSK_LANDMARKS } from './keepYourReceiptEngine';

export const FOURTEEN_FIRST_BASEMENT_COORDS = {
  centerX: 160,
  floorY: -28,
  centerZ: 0,
  spawnX: 160,
  spawnZ: 3.4,
  boundsHalfX: 5.8,
  boundsHalfZ: 4.8,
} as const;

export interface KeepYourReceiptModelsHandle {
  overworldGroup: THREE.Group;
  /** Mina's booth and the empty 14 First storefront. They stand in the city at every hour, not only at dusk. */
  streetGroup: THREE.Group;
  /** The empty storefront alone: hidden once the open shop stands on the lot. */
  shop14Group: THREE.Group;
  basementGroup: THREE.Group;
  cartoonYouGroup: THREE.Group;
  cartoonPiGroup: THREE.Group;
  realPiGroup: THREE.Group;
  keyholeRingMesh: THREE.Mesh;
  basementBulbLight: THREE.PointLight;
  basementBulbGroup: THREE.Group;
  updateReceiptWall: (receipts: ThermalReceiptEntry[], newcomerName: string) => void;
  dispose: () => void;
}

function createThreeToneGradient(): THREE.DataTexture {
  const colors = new Uint8Array([82, 82, 92, 255, 178, 178, 188, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createCartoonFaceTexture(variant: 'cartoon_you' | 'cartoon_pi'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Flat bright comic paper skin fill
  ctx.fillStyle = variant === 'cartoon_you' ? '#ffe0b5' : '#fde2c4';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle halftone cheek dots
  ctx.fillStyle = variant === 'cartoon_you' ? 'rgba(239, 68, 68, 0.28)' : 'rgba(56, 189, 248, 0.28)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(54 + (i % 3) * 10, 154 + Math.floor(i / 3) * 10, 3.2, 0, Math.PI * 2);
    ctx.arc(182 + (i % 3) * 10, 154 + Math.floor(i / 3) * 10, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Oversized expressive cartoon eyes with thick ink outlines
  const drawEye = (cx: number, cy: number) => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(cx + (variant === 'cartoon_you' ? 4 : -3), cy + 2, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + 8, cy - 5, 4, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(88, 114);
  drawEye(168, 114);

  // Expressive inked eyebrows
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(60, 74);
  ctx.quadraticCurveTo(88, variant === 'cartoon_you' ? 60 : 72, 112, 78);
  ctx.moveTo(144, 78);
  ctx.quadraticCurveTo(168, variant === 'cartoon_you' ? 58 : 66, 198, 72);
  ctx.stroke();

  // Wide comic grin (slightly uncanny)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(76, 174);
  ctx.quadraticCurveTo(128, 224, 180, 174);
  ctx.quadraticCurveTo(128, 186, 76, 174);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addInkOutlinedPart(
  parent: THREE.Group,
  geom: THREE.BufferGeometry,
  mat: THREE.Material | THREE.Material[],
  outlineMat: THREE.Material,
  pos: [number, number, number],
  outlineScale = 1.09,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.castShadow = true;
  parent.add(mesh);

  const outline = new THREE.Mesh(geom, outlineMat);
  outline.position.set(pos[0], pos[1], pos[2]);
  outline.scale.setScalar(outlineScale);
  parent.add(outline);
  return mesh;
}

function buildCartoonDoubleModel(
  variant: 'cartoon_you' | 'cartoon_pi',
  gradientMap: THREE.DataTexture,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const group = new THREE.Group();
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.BackSide });
  disposables.push(outlineMat);

  const shirtColor = variant === 'cartoon_you' ? 0xef4444 : 0x06b6d4;
  const pantsColor = variant === 'cartoon_you' ? 0x2563eb : 0x312e81;
  const hatColor = variant === 'cartoon_you' ? 0xdc2626 : 0xfacc15;
  const skinColor = variant === 'cartoon_you' ? 0xffe0b5 : 0xfde2c4;

  const shirtMat = new THREE.MeshToonMaterial({ color: shirtColor, gradientMap });
  const pantsMat = new THREE.MeshToonMaterial({ color: pantsColor, gradientMap });
  const hatMat = new THREE.MeshToonMaterial({ color: hatColor, gradientMap });
  const skinMat = new THREE.MeshToonMaterial({ color: skinColor, gradientMap });
  const faceTex = createCartoonFaceTexture(variant);
  const faceFrontMat = new THREE.MeshToonMaterial({ map: faceTex, gradientMap });
  disposables.push(shirtMat, pantsMat, hatMat, skinMat, faceTex, faceFrontMat);

  // Legs
  const legGeom = new THREE.BoxGeometry(0.24, 0.66, 0.26);
  disposables.push(legGeom);
  addInkOutlinedPart(group, legGeom, pantsMat, outlineMat, [-0.15, 0.34, 0]);
  addInkOutlinedPart(group, legGeom, pantsMat, outlineMat, [0.15, 0.34, 0]);

  // Torso
  const torsoGeom = new THREE.BoxGeometry(0.62, 0.72, 0.34);
  disposables.push(torsoGeom);
  addInkOutlinedPart(group, torsoGeom, shirtMat, outlineMat, [0, 1.02, 0]);

  // Arms
  const armGeom = new THREE.BoxGeometry(0.19, 0.6, 0.21);
  disposables.push(armGeom);
  addInkOutlinedPart(group, armGeom, shirtMat, outlineMat, [-0.42, 1.0, 0]);
  addInkOutlinedPart(group, armGeom, shirtMat, outlineMat, [0.42, 1.0, 0]);

  // Oversized expressive cartoon head (+Z gets the inked cartoon face!)
  const headGeom = new THREE.BoxGeometry(0.56, 0.56, 0.54);
  disposables.push(headGeom);
  const headMats = [skinMat, skinMat, skinMat, skinMat, faceFrontMat, skinMat];
  addInkOutlinedPart(group, headGeom, headMats, outlineMat, [0, 1.66, 0], 1.08);

  // Signature cartoon cap (red cap matching the player for Cartoon You; yellow beanie/visor for Cartoon Pi)
  const capGeom = new THREE.BoxGeometry(0.6, 0.2, 0.58);
  const brimGeom = new THREE.BoxGeometry(0.56, 0.07, 0.28);
  disposables.push(capGeom, brimGeom);
  addInkOutlinedPart(group, capGeom, hatMat, outlineMat, [0, 2.0, 0], 1.07);
  addInkOutlinedPart(group, brimGeom, hatMat, outlineMat, [0, 1.93, 0.34], 1.07);

  // Prop: Cartoon You carries a fluttering thermal receipt; Cartoon Pi carries a bright yellow jingle boombox!
  if (variant === 'cartoon_you') {
    const receiptGeom = new THREE.BoxGeometry(0.18, 0.34, 0.03);
    const receiptMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
    disposables.push(receiptGeom, receiptMat);
    addInkOutlinedPart(group, receiptGeom, receiptMat, outlineMat, [0.46, 0.82, 0.22], 1.14);
  } else {
    const deckGeom = new THREE.BoxGeometry(0.52, 0.28, 0.22);
    const deckMat = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap });
    disposables.push(deckGeom, deckMat);
    addInkOutlinedPart(group, deckGeom, deckMat, outlineMat, [0.48, 0.88, 0.22], 1.1);
  }

  // Distinct ink-ring halo beneath feet so you spot them across the dusk street
  const haloGeom = new THREE.RingGeometry(0.52, 0.68, 24);
  const haloMat = new THREE.MeshBasicMaterial({
    color: variant === 'cartoon_you' ? 0xf43f5e : 0x22d3ee,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  disposables.push(haloGeom, haloMat);
  const halo = new THREE.Mesh(haloGeom, haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  group.add(halo);

  return group;
}

function buildRealPiModel(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd6b092, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  disposables.push(jacketMat, pantsMat, skinMat, hairMat);

  const legGeom = new THREE.BoxGeometry(0.22, 0.68, 0.22);
  const torsoGeom = new THREE.BoxGeometry(0.54, 0.68, 0.3);
  const headGeom = new THREE.BoxGeometry(0.4, 0.42, 0.4);
  const hairGeom = new THREE.BoxGeometry(0.42, 0.14, 0.42);
  disposables.push(legGeom, torsoGeom, headGeom, hairGeom);

  const lLeg = new THREE.Mesh(legGeom, pantsMat);
  lLeg.position.set(-0.14, 0.34, 0);
  const rLeg = new THREE.Mesh(legGeom, pantsMat);
  rLeg.position.set(0.14, 0.34, 0);
  const torso = new THREE.Mesh(torsoGeom, jacketMat);
  torso.position.set(0, 1.0, 0);
  const head = new THREE.Mesh(headGeom, skinMat);
  head.position.set(0, 1.56, 0);
  const hair = new THREE.Mesh(hairGeom, hairMat);
  hair.position.set(0, 1.8, 0);
  group.add(lLeg, rLeg, torso, head, hair);

  return group;
}

function createSignTexture(title: string, subtitle: string, bg: string, fg: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = fg;
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 76);
  ctx.fillStyle = accent;
  ctx.font = '600 24px monospace';
  ctx.fillText(subtitle, 256, 122);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintReceiptWallCanvas(
  canvas: HTMLCanvasElement,
  receipts: ThermalReceiptEntry[],
  newcomerName: string,
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  // Damp basement brick-slate backdrop
  ctx.fillStyle = '#171923';
  ctx.fillRect(0, 0, w, h);

  // Subtle brick mortar lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Red yarn lines radiating from center portrait to pinned receipts
  const cx = w / 2;
  const cy = h / 2 - 12;
  const slots = [
    [735, 118], [248, 128], [768, 305], [220, 315],
    [875, 140], [105, 155], [860, 345], [110, 345],
  ];
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  for (const [sx, sy] of slots) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(sx + 55, sy + 20);
    ctx.stroke();
  }

  // Pinned thermal receipts across left & right flanks
  const shown = receipts.slice(0, slots.length);
  shown.forEach((rcpt, idx) => {
    const [rx, ry] = slots[idx];
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(((idx % 3) - 1) * 0.045);

    ctx.fillStyle = rcpt.issuedBy === 'cartoon_you' ? '#fef3c7' : '#f8fafc';
    ctx.fillRect(0, 0, 124, 150);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 124, 150);

    // Pushpin
    ctx.fillStyle = rcpt.issuedBy === 'cartoon_you' ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(62, 10, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(rcpt.shopName.slice(0, 16), 8, 30);
    ctx.font = '10px monospace';
    ctx.fillText(`TO: ${rcpt.billedTo.slice(0, 12)}`, 8, 48);
    ctx.fillText(`DAY ${rcpt.dayNumber} · ${rcpt.timeLabel}`, 8, 64);
    ctx.fillText(rcpt.item.slice(0, 16), 8, 86);
    ctx.fillText(rcpt.item.slice(16, 32), 8, 100);
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`TOTAL $${rcpt.amount}.00`, 8, 124);
    ctx.fillStyle = rcpt.issuedBy === 'cartoon_you' ? '#b91c1c' : '#0f766e';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(rcpt.issuedBy === 'cartoon_you' ? 'FORGED BY OTHER YOU' : 'SIGNED BY YOU', 8, 141);
    ctx.restore();
  });

  // CENTERPIECE: Large hand-drawn Cartoon Portrait of Your Face taped to the brick wall!
  ctx.save();
  ctx.translate(cx - 125, cy - 155);
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(0, 0, 250, 310);
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, 250, 310);

  // Masking tape corners
  ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.fillRect(-10, -8, 46, 18);
  ctx.fillRect(214, -8, 46, 18);

  // Drawn Cartoon Head & Red Cap
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(125, 108, 66, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(54, 102, 152, 16);
  ctx.strokeRect(54, 102, 152, 16);

  // Face oval
  ctx.fillStyle = '#ffe0b5';
  ctx.beginPath();
  ctx.ellipse(125, 154, 58, 64, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Giant comic eyes
  for (const ex of [102, 148]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, 142, 15, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(ex + 3, 144, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Uncanny cartoon grin
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(92, 182);
  ctx.quadraticCurveTo(125, 214, 158, 182);
  ctx.quadraticCurveTo(125, 190, 92, 182);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Scrawled caption at bottom of portrait
  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(newcomerName.toUpperCase(), 125, 256);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('KEEP YOUR RECEIPT', 125, 282);
  ctx.fillText(`(${receipts.length} BILLS IN YOUR NAME)`, 125, 300);
  ctx.restore();
}

export function buildKeepYourReceiptModels(
  groundHeightAt: (x: number, z: number) => number,
): KeepYourReceiptModelsHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const gradientMap = createThreeToneGradient();
  disposables.push(gradientMap);

  const overworldGroup = new THREE.Group();
  overworldGroup.visible = false;
  const streetGroup = new THREE.Group();

  // 1. Mina's Dusk Soup Shop (MINA_BOOTH in harborPlaces.ts)
  const soupShop = new THREE.Group();
  const mx = DUSK_LANDMARKS.minaSoupShop.x;
  const mz = DUSK_LANDMARKS.minaSoupShop.z;
  soupShop.position.set(mx, groundHeightAt(mx, mz), mz);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x45281c, roughness: 0.78 });
  const warmCounterMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.52 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });
  const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.32, metalness: 0.75 });
  const soupSignTex = createSignTexture("MINA'S DUSK SOUP", 'SAME AS YESTERDAY?', '#1c120d', '#fef3c7', '#f59e0b');
  const soupSignMat = new THREE.MeshStandardMaterial({ map: soupSignTex, roughness: 0.45 });
  disposables.push(woodMat, warmCounterMat, lanternMat, potMat, soupSignTex, soupSignMat);

  const booth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.7, 2.8), woodMat);
  booth.position.set(0, 1.35, 0);
  booth.castShadow = true;
  booth.receiveShadow = true;
  soupShop.add(booth);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 0.75), warmCounterMat);
  counter.position.set(0, 0.48, 1.55);
  soupShop.add(counter);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.38, 14), potMat);
  pot.position.set(-0.7, 1.15, 1.55);
  soupShop.add(pot);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), lanternMat);
  lantern.position.set(1.2, 2.2, 1.65);
  soupShop.add(lantern);

  const soupSign = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.95, 0.14), soupSignMat);
  soupSign.position.set(0, 3.05, 1.35);
  soupShop.add(soupSign);
  streetGroup.add(soupShop);

  // 2. 14 First Street, the empty storefront next door (FIRST_STREET_STAGE in harborPlaces.ts)
  const shop14 = new THREE.Group();
  const s14x = DUSK_LANDMARKS.shop14FirstStreet.x;
  const s14z = DUSK_LANDMARKS.shop14FirstStreet.z;
  shop14.position.set(s14x, groundHeightAt(s14x, s14z), s14z);

  const darkWallMat = new THREE.MeshStandardMaterial({ color: 0x1e2433, roughness: 0.88 });
  const paperWindowMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.92 });
  const sign14Tex = createSignTexture('14 FIRST STREET', 'EMPTY SHOP · KEY #14', '#0f172a', '#e2e8f0', '#f43f5e');
  const sign14Mat = new THREE.MeshStandardMaterial({ map: sign14Tex, roughness: 0.5 });
  disposables.push(darkWallMat, paperWindowMat, sign14Tex, sign14Mat);

  const shop14Body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 3.2), darkWallMat);
  shop14Body.position.set(0, 1.6, 0);
  shop14Body.castShadow = true;
  shop14.add(shop14Body);

  const paperedWin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 0.1), paperWindowMat);
  paperedWin.position.set(-0.4, 1.2, 1.62);
  shop14.add(paperedWin);

  const sign14Mesh = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.95, 0.14), sign14Mat);
  sign14Mesh.position.set(0, 3.45, 1.55);
  shop14.add(sign14Mesh);

  const keyholeRingGeom = new THREE.RingGeometry(0.55, 0.78, 24);
  const keyholeRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  disposables.push(keyholeRingGeom, keyholeRingMat);
  const keyholeRingMesh = new THREE.Mesh(keyholeRingGeom, keyholeRingMat);
  keyholeRingMesh.rotation.x = -Math.PI / 2;
  keyholeRingMesh.position.set(0, 0.06, 2.25);
  shop14.add(keyholeRingMesh);
  keyholeRingMesh.visible = false; // the key only means something in the dusk story
  streetGroup.add(shop14);

  // 3. Cel-Shaded Cartoon You, Cartoon Pi, and Real Pi
  const cartoonYouGroup = buildCartoonDoubleModel('cartoon_you', gradientMap, disposables);
  const cartoonPiGroup = buildCartoonDoubleModel('cartoon_pi', gradientMap, disposables);
  const realPiGroup = buildRealPiModel(disposables);

  cartoonPiGroup.position.set(
    DUSK_LANDMARKS.cartoonPiSpot.x,
    groundHeightAt(DUSK_LANDMARKS.cartoonPiSpot.x, DUSK_LANDMARKS.cartoonPiSpot.z),
    DUSK_LANDMARKS.cartoonPiSpot.z,
  );
  realPiGroup.position.set(
    DUSK_LANDMARKS.realPiStart.x,
    groundHeightAt(DUSK_LANDMARKS.realPiStart.x, DUSK_LANDMARKS.realPiStart.z),
    DUSK_LANDMARKS.realPiStart.z,
  );
  realPiGroup.visible = false;

  overworldGroup.add(cartoonYouGroup, cartoonPiGroup, realPiGroup);

  // 4. Subterranean Room Below 14 First Street (centerX: 160, floorY: -28, centerZ: 0)
  const basementGroup = new THREE.Group();
  basementGroup.position.set(
    FOURTEEN_FIRST_BASEMENT_COORDS.centerX,
    FOURTEEN_FIRST_BASEMENT_COORDS.floorY,
    FOURTEEN_FIRST_BASEMENT_COORDS.centerZ,
  );

  const concreteFloorMat = new THREE.MeshStandardMaterial({ color: 0x222633, roughness: 0.9 });
  const basementWallMat = new THREE.MeshStandardMaterial({ color: 0x161925, roughness: 0.88 });
  const metalDeskMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.55 });
  disposables.push(concreteFloorMat, basementWallMat, metalDeskMat);

  const bFloor = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.35, 10.6), concreteFloorMat);
  bFloor.position.y = -0.18;
  bFloor.receiveShadow = true;
  basementGroup.add(bFloor);

  const bCeiling = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.25, 10.6), basementWallMat);
  bCeiling.position.y = 4.6;
  basementGroup.add(bCeiling);

  const bBack = new THREE.Mesh(new THREE.BoxGeometry(12.4, 4.7, 0.3), basementWallMat);
  bBack.position.set(0, 2.35, -5.2);
  basementGroup.add(bBack);

  const bLeft = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.7, 10.6), basementWallMat);
  bLeft.position.set(-6.1, 2.35, 0);
  basementGroup.add(bLeft);

  const bRight = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.7, 10.6), basementWallMat);
  bRight.position.set(6.1, 2.35, 0);
  basementGroup.add(bRight);

  // Dynamic 3D Wall of Receipts + Drawn Cartoon Portrait of Your Face
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 1024;
  wallCanvas.height = 512;
  const wallTexture = new THREE.CanvasTexture(wallCanvas);
  wallTexture.colorSpace = THREE.SRGBColorSpace;
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTexture,
    roughness: 0.65,
    emissive: new THREE.Color(0x1f1912),
    emissiveIntensity: 0.28,
  });
  disposables.push(wallTexture, wallMat);

  const receiptWallMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 4.1), wallMat);
  receiptWallMesh.position.set(0, 2.25, -4.98);
  basementGroup.add(receiptWallMesh);

  // Wooden stair landing & filing desk with spare thermal paper rolls
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.1), metalDeskMat);
  desk.position.set(-3.4, 0.45, -2.5);
  basementGroup.add(desk);

  // Hanging swaying warm tungsten bulb
  const basementBulbGroup = new THREE.Group();
  basementBulbGroup.position.set(0, 4.45, -1.6);
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6),
    new THREE.MeshBasicMaterial({ color: 0x09090b }),
  );
  cord.position.y = -0.55;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), lanternMat);
  bulb.position.y = -1.12;
  const basementBulbLight = new THREE.PointLight(0xffd27d, 4.5, 18, 1.4);
  basementBulbLight.position.y = -1.25;
  basementBulbGroup.add(cord, bulb, basementBulbLight);
  basementGroup.add(basementBulbGroup);

  const updateReceiptWall = (receipts: ThermalReceiptEntry[], newcomerName: string) => {
    paintReceiptWallCanvas(wallCanvas, receipts, newcomerName);
    wallTexture.needsUpdate = true;
  };
  updateReceiptWall([], 'Newcomer');

  return {
    overworldGroup,
    streetGroup,
    shop14Group: shop14,
    basementGroup,
    cartoonYouGroup,
    cartoonPiGroup,
    realPiGroup,
    keyholeRingMesh,
    basementBulbLight,
    basementBulbGroup,
    updateReceiptWall,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
