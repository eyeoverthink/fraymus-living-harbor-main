import * as THREE from 'three';
import { createContactShadow } from './models';
import type { ProceduralTexturePack } from './textures';
import { formatCinemaStripText, type CinemaReel } from './firstStreetCore';
import { buildSculptedCharacterHead, type FaceExpression, type HairStyleId } from './characterFaces';

// ---------------------------------------------------------------------------
// 1. First Street TV Outdoor Cinema Big Screen (screen.js)
// ---------------------------------------------------------------------------

export interface CinemaScreenHandle {
  group: THREE.Group;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
  bulbMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function buildOutdoorCinemaScreenModel(
  textures: ProceduralTexturePack,
  maxAnisotropy = 4,
): CinemaScreenHandle {
  const group = new THREE.Group();
  group.add(createContactShadow(4.8, textures, 0.03));

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.72,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.55,
  });
  const speakerMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.35,
  });

  // Twin concrete footings + steel lattice legs (left & right)
  for (const sx of [-2.8, 2.8]) {
    const footing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 1.35), concreteMat);
    footing.position.set(sx, 0.24, 0);
    footing.castShadow = true;
    footing.receiveShadow = true;
    group.add(footing);

    // Dual upright steel columns per tower
    for (const sz of [-0.36, 0.36]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.3, 8), steelMat);
      col.position.set(sx, 2.05, sz);
      col.castShadow = true;
      group.add(col);
    }

    // Horizontal & diagonal lattice cross-braces
    const braceH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.85), steelMat);
    braceH.position.set(sx, 1.45, 0);
    group.add(braceH);

    const diag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.12), steelMat);
    diag.position.set(sx, 2.15, 0);
    diag.rotation.x = 0.52;
    group.add(diag);
  }

  // Main horizontal gantry beam supporting the screen casing
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 0.9), steelMat);
  gantry.position.set(0, 3.12, 0);
  gantry.castShadow = true;
  group.add(gantry);

  // Cinema screen casing box (16:9 ratio: 6.4m x 3.6m visible surface)
  const casing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.35, 0.62), frameMat);
  casing.position.set(0, 5.42, 0);
  casing.castShadow = true;
  casing.receiveShadow = true;
  group.add(casing);

  // Architectural crown hood above marquee
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(7.45, 0.24, 0.88),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4, metalness: 0.5 }),
  );
  crown.position.set(0, 7.66, 0.08);
  group.add(crown);

  // Side PA loudspeakers angled toward the plaza
  for (const sx of [-3.92, 3.92]) {
    const spk = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.55, 0.72), speakerMat);
    spk.position.set(sx, 5.35, 0.18);
    spk.rotation.y = sx < 0 ? 0.22 : -0.22;
    spk.castShadow = true;
    group.add(spk);

    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 1.3, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 }),
    );
    grille.position.set(sx + (sx < 0 ? 0.04 : -0.04), 5.35, 0.55);
    grille.rotation.y = sx < 0 ? 0.22 : -0.22;
    group.add(grille);
  }

  // Live 2D Canvas procedural cinema screen surface
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, maxAnisotropy);

  const screenMat = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.05,
  });
  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.55, 3.68), screenMat);
  screenPlane.position.set(0, 5.42, 0.34);
  group.add(screenPlane);

  // Glowing golden marquee bulbs across top and bottom rims
  const bulbMaterials: THREE.MeshStandardMaterial[] = [];
  const bulbGeo = new THREE.SphereGeometry(0.085, 8, 8);
  for (let i = 0; i < 12; i++) {
    const bx = -3.3 + (i / 11) * 6.6;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: i % 2 === 0 ? 1.5 : 0.7,
      roughness: 0.2,
    });
    bulbMaterials.push(mat);
    const topBulb = new THREE.Mesh(bulbGeo, mat);
    topBulb.position.set(bx, 7.46, 0.36);
    const botBulb = new THREE.Mesh(bulbGeo, mat);
    botBulb.position.set(bx, 3.38, 0.36);
    group.add(topBulb, botBulb);
  }

  return {
    group,
    canvas,
    ctx,
    texture,
    bulbMaterials,
    dispose: () => {
      texture.dispose();
    },
  };
}

export interface CinemaBroadcastOverride {
  channel: 1 | 2 | 3;
  headline?: string;
  subline?: string;
  accentHex?: string;
  badge?: string;
}

/**
 * Draws a crisp procedural animated frame for First Street TV Cinema (zero external video/404s).
 * Supports CH 1 (Public Cinema Reels), CH 2 (Screenwriter Live Drama), and CH 3 (fray:// Mock Commercials).
 */
export function renderCinemaScreenFrame(
  handle: CinemaScreenHandle,
  reel: CinemaReel,
  localSec: number,
  soundOn: boolean,
  override?: CinemaBroadcastOverride,
): void {
  const ctx = handle.ctx;
  if (!ctx) return;
  const W = handle.canvas.width;
  const H = handle.canvas.height;
  const t = localSec;

  ctx.save();
  if (override && override.channel === 2) {
    // CH 2: Commonwealth Reality & Screenwriter AI Live Broadcast
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1e1b4b');
    grad.addColorStop(1, '#312e81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle scanline bars & live signal meter
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    for (let i = 0; i < 8; i++) {
      const bw = 24 + Math.abs(Math.sin(t * 2.4 + i * 0.9)) * 70;
      ctx.fillRect(28 + i * 58, 178, 42, -bw);
    }

    // LIVE CH 2 Badge
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(22, 22, 138, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(override.badge ?? 'CH 2 · LIVE DRAMA', 32, 36);

    ctx.fillStyle = override.accentHex ?? '#fbbf24';
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((override.headline ?? 'SCREENWRITER DIRECTOR LIVE').slice(0, 38), 22, 86);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '14px "Plus Jakarta Sans", sans-serif';
    const sub = override.subline ?? '10,000 CR Commonwealth Race across Harborblock & Frostspire';
    ctx.fillText(sub.slice(0, 56), 22, 122);
    if (sub.length > 56) {
      ctx.fillText(sub.slice(56, 112), 22, 144);
    }

    ctx.fillStyle = 'rgba(9, 13, 22, 0.94)';
    ctx.fillRect(0, H - 38, W, 38);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(0, H - 38, W, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('COMMONWEALTH LIVE · PRESS [U] FOR FRAYPHONE CAST & SCREENWRITER', 16, H - 18);
    ctx.restore();
    handle.texture.needsUpdate = true;
    return;
  }

  if (override && override.channel === 3) {
    // CH 3: fray:// Citizen App Mock Commercials
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#042f2e');
    grad.addColorStop(0.6, '#0f766e');
    grad.addColorStop(1, '#115e59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Animated diagonal broadcast stripes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    const shift = (t * 45) % 60;
    for (let x = -60; x < W + 60; x += 60) {
      ctx.fillRect(x + shift, 0, 18, H - 38);
    }

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(22, 22, 168, 28);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(override.badge ?? 'CH 3 · FRAY:// SPOT', 32, 36);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((override.headline ?? 'FRAY:// LOCAL CO-OP APPS').slice(0, 34), 22, 92);

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
    const sub = override.subline ?? 'OPEN FRAYPHONE [U] TO LAUNCH CITIZEN-BUILT APPS!';
    ctx.fillText(sub.slice(0, 54), 22, 134);
    if (sub.length > 54) {
      ctx.fillText(sub.slice(54, 108), 22, 156);
    }

    ctx.fillStyle = 'rgba(9, 13, 22, 0.94)';
    ctx.fillRect(0, H - 38, W, 38);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(0, H - 38, W, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CH 3 MOCK COMMERCIAL · BUILT BY HARBORBLOCK CITIZENS', 16, H - 18);
    ctx.restore();
    handle.texture.needsUpdate = true;
    return;
  }

  if (reel.theme === 'sunset_harbor') {
    const grad = ctx.createLinearGradient(0, 0, 0, H - 40);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.45, '#ea580c');
    grad.addColorStop(0.7, '#fbbf24');
    grad.addColorStop(0.72, '#0c4a6e');
    grad.addColorStop(1, '#082f49');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Setting sun
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(W * 0.68, H * 0.55, 36, 0, Math.PI * 2);
    ctx.fill();

    // Moving harbor sailboat silhouette
    const bx = ((t * 28) % (W + 120)) - 60;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(bx, H * 0.72);
    ctx.lineTo(bx + 54, H * 0.72);
    ctx.lineTo(bx + 44, H * 0.78);
    ctx.lineTo(bx + 8, H * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(bx + 26, H * 0.72);
    ctx.lineTo(bx + 26, H * 0.44);
    ctx.lineTo(bx + 52, H * 0.7);
    ctx.closePath();
    ctx.fill();

    // Sweeping lighthouse beam on left headland
    const beamAngle = Math.sin(t * 1.4) * 0.25;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
    ctx.beginPath();
    ctx.moveTo(64, H * 0.45);
    ctx.lineTo(W, H * (0.28 + beamAngle));
    ctx.lineTo(W, H * (0.48 + beamAngle));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(54, H * 0.44, 20, H * 0.32);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(54, H * 0.52, 20, 14);
    ctx.fillRect(54, H * 0.66, 20, 14);
  } else if (reel.theme === 'jazz_visualizer') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#311042');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 20 harmonic equalizer bars synced to time
    const bars = 20;
    const bw = (W - 80) / bars;
    for (let i = 0; i < bars; i++) {
      const amp = 0.28 + 0.65 * Math.abs(Math.sin(t * 2.8 + i * 0.55) * Math.cos(t * 1.3 - i * 0.3));
      const bh = amp * 135;
      ctx.fillStyle = i % 3 === 0 ? '#f43f5e' : i % 3 === 1 ? '#fbbf24' : '#2dd4bf';
      ctx.fillRect(42 + i * bw, H - 54 - bh, bw - 5, bh);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('HARMONICUS LATE SESSION · LIVE MIX', 42, 46);
  } else if (reel.theme === 'retro_arcade') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, W, H);
    // Ground brick row
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, H - 76, W, 38);
    // Stone harbor tunnel portals
    ctx.fillStyle = '#64748b';
    ctx.fillRect(68, H - 122, 52, 46);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(80, H - 110, 28, 34);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(84, H - 106, 20, 26);

    ctx.fillStyle = '#64748b';
    ctx.fillRect(376, H - 132, 52, 56);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(388, H - 118, 28, 42);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(392, H - 114, 20, 34);

    // Timber mystery crates + glowing shells
    for (let i = 0; i < 3; i++) {
      const qx = 185 + i * 52;
      const bounce = Math.abs(Math.sin(t * 3.5 + i)) * 12;
      ctx.fillStyle = '#9a6332';
      ctx.fillRect(qx, 98, 36, 36);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(qx + 1, 99, 34, 34);
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(qx + 18, 116, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(qx + 18, 72 - bounce, 10, Math.PI, 0);
      ctx.lineTo(qx + 18, 81 - bounce);
      ctx.closePath();
      ctx.fill();
    }
    // Bouncing hero dot
    const hx = ((t * 95) % (W - 60)) + 30;
    const hy = H - 92 - Math.abs(Math.sin(t * 5.2)) * 44;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(hx - 10, hy - 14, 20, 22);
  } else {
    // lantern_night
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.65, '#0f172a');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Floating warm paper lanterns
    for (let i = 0; i < 14; i++) {
      const lx = ((i * 47 + t * (10 + (i % 4) * 4)) % (W + 40)) - 20;
      const ly = 40 + ((i * 31) % 150) + Math.sin(t * 1.5 + i) * 8;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.beginPath();
      ctx.arc(lx, ly, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(lx - 6, ly - 8, 12, 16);
    }
  }

  // Crisp bottom cinema title ticker strip (screen.js::stripText)
  ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
  ctx.fillRect(0, H - 38, W, 38);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, H - 38, W, 2);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatCinemaStripText(reel, soundOn), 16, H - 18);
  ctx.restore();

  handle.texture.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// 2. Harmonicus Grand Theatre (door-looks.js::theatreParts)
// ---------------------------------------------------------------------------

export function buildHarmonicusTheatreModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(4.2, textures, 0.03));

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe7dfd1,
    roughness: 0.78,
    bumpMap: textures.stoneBump,
    bumpScale: 0.03,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb5a48b, roughness: 0.68 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x1f8a7a, roughness: 0.36, metalness: 0.45 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26, metalness: 0.82 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  // 1. Stepped grand plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.38, 4.8), trimMat);
  plinth.position.y = 0.19;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main theatre auditorium box
  const hall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 4.2), stoneMat);
  hall.position.y = 2.18;
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  // 3. Four classical fluted columns on the front facade
  const colGeo = new THREE.CylinderGeometry(0.2, 0.24, 3.45, 10);
  for (const cx of [-2.3, -1.05, 1.05, 2.3]) {
    const col = new THREE.Mesh(colGeo, stoneMat);
    col.position.set(cx, 2.1, 2.2);
    col.castShadow = true;
    group.add(col);
  }

  // 4. Recessed double crimson theatre doors
  const doorRecess = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 2.15, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.55 }),
  );
  doorRecess.position.set(0, 1.45, 2.08);
  group.add(doorRecess);

  // 5. Lit Broadway marquee canopy projecting out front
  const marquee = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.55, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.45 }),
  );
  marquee.position.set(0, 2.95, 2.48);
  marquee.castShadow = true;
  group.add(marquee);

  const marqueeFace = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.34, 0.1), glowMat);
  marqueeFace.position.set(0, 2.95, 3.04);
  group.add(marqueeFace);

  // 6. Upper drum with 5 warm-lit windows
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.28, 1.45, 16), stoneMat);
  drum.position.y = 4.7;
  drum.castShadow = true;
  group.add(drum);

  for (let i = 0; i < 5; i++) {
    const a = -0.9 + (i / 4) * 1.8;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.14), glowMat);
    win.position.set(Math.sin(a) * 2.18, 4.72, Math.cos(a) * 2.18);
    win.rotation.y = a;
    group.add(win);
  }

  // 7. Ribbed copper dome & brass finial spire
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.12, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    domeMat,
  );
  dome.position.y = 5.4;
  dome.castShadow = true;
  group.add(dome);

  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 0.65, 10), brassMat);
  cupola.position.y = 7.65;
  group.add(cupola);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 8), brassMat);
  spire.position.y = 8.4;
  group.add(spire);

  return group;
}

// ---------------------------------------------------------------------------
// 3. PiPet's Pet Shop Corner Landmark (door-looks.js::petParts)
// ---------------------------------------------------------------------------

export function buildPiPetShopModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(3.1, textures, 0.03));

  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.brickMap,
    bumpMap: textures.brickBump,
    bumpScale: 0.05,
    roughness: 0.82,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.6 });
  const earMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 0.28, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }),
  );
  plinth.position.y = 0.14;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.25, 3.2), brickMat);
  body.position.y = 1.9;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.34, 3.45), trimMat);
  cornice.position.y = 3.68;
  group.add(cornice);

  // Iconic rooftop cat ears!
  const earGeo = new THREE.ConeGeometry(0.55, 0.98, 4);
  for (const sx of [-1.2, 1.2]) {
    const ear = new THREE.Mesh(earGeo, earMat);
    ear.position.set(sx, 4.3, 0.9);
    ear.rotation.y = Math.PI / 4;
    ear.castShadow = true;
    group.add(ear);
  }

  // Golden paw medallion sign on upper front facade
  const pawMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.65,
  });
  const padMain = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), pawMat);
  padMain.rotation.x = Math.PI / 2;
  padMain.position.set(0, 3.05, 1.65);
  group.add(padMain);
  for (const [tx, ty] of [
    [-0.3, 3.42],
    [0, 3.52],
    [0.3, 3.42],
  ]) {
    const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), pawMat);
    toe.rotation.x = Math.PI / 2;
    toe.position.set(tx, ty, 1.66);
    group.add(toe);
  }

  // Storefront display window + door + awning
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 1.35, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.65,
      roughness: 0.15,
    }),
  );
  glass.position.set(-0.62, 1.22, 1.58);
  group.add(glass);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.65, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 }),
  );
  door.position.set(1.22, 1.12, 1.58);
  group.add(door);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.18, 0.92), awningMat);
  awning.position.set(0, 2.32, 1.98);
  awning.rotation.x = 0.26;
  awning.castShadow = true;
  group.add(awning);

  return group;
}

// ---------------------------------------------------------------------------
// 4. First Street Bench (street-look.js)
// ---------------------------------------------------------------------------

export function buildStreetBenchModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(1.15, textures, 0.02));

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    roughness: 0.78,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.72,
  });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.56), woodMat);
  seat.position.set(0, 0.48, 0);
  seat.castShadow = true;
  group.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.44, 0.09), woodMat);
  back.position.set(0, 0.78, -0.24);
  back.rotation.x = -0.18;
  back.castShadow = true;
  group.add(back);

  for (const sx of [-0.78, 0.78]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.52), ironMat);
    leg.position.set(sx, 0.24, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.52), ironMat);
    arm.position.set(sx, 0.62, 0);
    group.add(leg, arm);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 5. Articulated Posed First Street Cast Rig (figures.js::buildHumanoid)
// ---------------------------------------------------------------------------

export type CastPoseName = 'stand' | 'wave' | 'point' | 'cheer';

export type NamedCastId =
  | 'ikenna'
  | 'mateo'
  | 'nyx'
  | 'pi'
  | 'sora'
  | 'dez'
  | 'astrid'
  | 'marcus'
  | 'juno'
  | 'coach_bell';

export interface ArticulatedCastRig {
  id: NamedCastId;
  name: string;
  group: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  forearmL: THREE.Group;
  armR: THREE.Group;
  forearmR: THREE.Group;
  thighL: THREE.Group;
  shinL: THREE.Group;
  thighR: THREE.Group;
  shinR: THREE.Group;
}

export interface CastAppearance {
  id: NamedCastId;
  name: string;
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  hat?: number;
  accentHex: string;
}

export const NAMED_CAST_LOOKS: readonly CastAppearance[] = [
  {
    id: 'ikenna',
    name: 'Ikenna',
    skin: 0x7c4a2d,
    shirt: 0xd97706,
    pants: 0x3f4938,
    hair: 0x111827,
    accentHex: '#38bdf8',
  },
  {
    id: 'mateo',
    name: 'Mateo',
    skin: 0xc9916a,
    shirt: 0xea580c,
    pants: 0x1e3a5f,
    hair: 0x261a14,
    hat: 0x1e3a8a,
    accentHex: '#f59e0b',
  },
  {
    id: 'nyx',
    name: 'Nyx',
    skin: 0xe6b99a,
    shirt: 0x0f766e,
    pants: 0x1f2937,
    hair: 0x111827,
    accentHex: '#c084fc',
  },
  {
    id: 'pi',
    name: 'Pi',
    skin: 0xdca580,
    shirt: 0x059669,
    pants: 0x334155,
    hair: 0x1f2937,
    hat: 0x475569,
    accentHex: '#34d399',
  },
  {
    id: 'sora',
    name: 'Sora',
    skin: 0xe5be9e,
    shirt: 0xf97316,
    pants: 0x475569,
    hair: 0x18181b,
    accentHex: '#fb923c',
  },
  {
    id: 'dez',
    name: 'Dez',
    skin: 0xc68b59,
    shirt: 0x2563eb,
    pants: 0x1e293b,
    hair: 0x1c1917,
    accentHex: '#facc15',
  },
  {
    id: 'astrid',
    name: 'Dr. Astrid',
    skin: 0xf1d2be,
    shirt: 0xbae6fd,
    pants: 0x475569,
    hair: 0xcbd5e1,
    accentHex: '#7dd3fc',
  },
  {
    id: 'marcus',
    name: 'Marcus',
    skin: 0x6f4228,
    shirt: 0x374151,
    pants: 0x1e293b,
    hair: 0x4b5563,
    accentHex: '#f43f5e',
  },
  {
    id: 'juno',
    name: 'Juno',
    skin: 0xe8c3a5,
    shirt: 0x65a30d,
    pants: 0x1e3a5f,
    hair: 0x292524,
    accentHex: '#86efac',
  },
  {
    id: 'coach_bell',
    name: 'Coach Bell',
    skin: 0xd9a78b,
    shirt: 0x1e3a8a,
    pants: 0x78716c,
    hair: 0x94a3b8,
    accentHex: '#eab308',
  },
];

function createNameplateSprite(name: string, accentHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(14, 21, 34, 0.88)';
    ctx.beginPath();
    ctx.roundRect(10, 8, 172, 40, 12);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 96, 29);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.4, 1);
  sprite.position.y = 2.38;
  return sprite;
}

const CAST_FACE_PROFILES: Record<
  NamedCastId,
  {
    irisHex: string;
    expression: FaceExpression;
    hairStyle: HairStyleId;
    glasses?: 'gold_round' | 'dark_rect' | 'ice_rim' | null;
    facialHair?: 'none' | 'goatee' | 'trimmed_beard' | 'mustache';
  }
> = {
  ikenna: { irisHex: '#4b2e19', expression: 'warm_smile', hairStyle: 'locs', glasses: 'gold_round' },
  mateo: { irisHex: '#5b3a29', expression: 'confident_smirk', hairStyle: 'beanie_headphones', facialHair: 'goatee' },
  nyx: { irisHex: '#7c3aed', expression: 'focused', hairStyle: 'cyber_bob' },
  pi: { irisHex: '#2f241c', expression: 'warm_smile', hairStyle: 'fedora' },
  sora: { irisHex: '#3b2820', expression: 'cheerful', hairStyle: 'windswept_bob' },
  dez: { irisHex: '#634124', expression: 'confident_smirk', hairStyle: 'fade_headband' },
  astrid: { irisHex: '#2563eb', expression: 'warm_smile', hairStyle: 'nordic_braid', glasses: 'ice_rim' },
  marcus: { irisHex: '#3f2a1d', expression: 'focused', hairStyle: 'trimmed_exec', glasses: 'dark_rect', facialHair: 'trimmed_beard' },
  juno: { irisHex: '#3e2723', expression: 'cheerful', hairStyle: 'wavy_hairpin' },
  coach_bell: { irisHex: '#334155', expression: 'warm_smile', hairStyle: 'short_crop', facialHair: 'mustache' },
};

export function buildArticulatedCastMember(
  look: CastAppearance,
  textures: ProceduralTexturePack,
): ArticulatedCastRig {
  const group = new THREE.Group();
  group.add(createContactShadow(0.64, textures, 0.02));

  const skinMat = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.62 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.68 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: look.pants, roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({ color: look.accentHex, roughness: 0.45 });

  const hips = new THREE.Group();
  hips.position.y = 0.84;
  group.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.19, 0.18, 12), pantsMat);
  pelvis.scale.set(1.12, 1, 0.74);
  hips.add(pelvis);

  // Tapered stylized torso + collar lapel accent
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.56, 14), shirtMat);
  chest.scale.set(1.08, 1, 0.72);
  chest.position.y = 0.28;
  chest.castShadow = true;
  torso.add(chest);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 8, 14), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.54, 0.01);
  torso.add(collar);

  // Sculpted Expressive Head with Face Texture, Eyes, Brows, Nose, Mouth & Custom Hair/Accessories
  const head = new THREE.Group();
  head.position.y = 0.6;
  torso.add(head);

  const faceProfile = CAST_FACE_PROFILES[look.id];
  const sculptedHead = buildSculptedCharacterHead({
    skinHex: look.skin,
    hairHex: look.hair,
    irisHex: faceProfile.irisHex,
    expression: faceProfile.expression,
    hairStyle: faceProfile.hairStyle,
    glasses: faceProfile.glasses ?? null,
    facialHair: faceProfile.facialHair ?? 'none',
    hatHex: look.hat,
    accentHex: look.accentHex,
    headScale: 1.05,
  });
  head.add(sculptedHead);

  // Articulated Rounded Arms (shoulder ball + capsule upper + forearm + hand)
  const makeArm = (side: -1 | 1) => {
    const upper = new THREE.Group();
    upper.position.set(side * 0.30, 0.5, 0);
    torso.add(upper);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), shirtMat);
    upper.add(shoulder);

    const upperMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 6, 10), shirtMat);
    upperMesh.position.y = -0.14;
    upperMesh.castShadow = true;
    upper.add(upperMesh);

    const forearm = new THREE.Group();
    forearm.position.y = -0.27;
    upper.add(forearm);

    const foreMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.15, 6, 10), skinMat);
    foreMesh.position.y = -0.12;
    forearm.add(foreMesh);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
    hand.position.y = -0.24;
    forearm.add(hand);

    return { upper, forearm };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Visible glowing handheld FrayPhone prop in left hand!
  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.6 }),
  );
  phoneBody.position.set(0, -0.26, 0.06);
  const phoneScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.064, 0.11, 0.01),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(look.accentHex),
      emissiveIntensity: 1.15,
      roughness: 0.2,
    }),
  );
  phoneScreen.position.set(0, -0.26, 0.072);
  leftArm.forearm.add(phoneBody, phoneScreen);

  // Articulated Legs (rounded capsule thigh + shin + sculpted sneaker)
  const makeLeg = (side: -1 | 1) => {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.125, -0.04, 0);
    hips.add(thigh);

    const thighMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.24, 6, 10), pantsMat);
    thighMesh.position.y = -0.2;
    thighMesh.castShadow = true;
    thigh.add(thighMesh);

    const shin = new THREE.Group();
    shin.position.y = -0.39;
    thigh.add(shin);

    const shinMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.24, 6, 10), pantsMat);
    shinMesh.position.y = -0.19;
    shin.add(shinMesh);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.12, 6, 10), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.37, 0.045);
    shin.add(shoe);

    return { thigh, shin };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const plate = createNameplateSprite(look.name, look.accentHex);
  plate.position.y = 2.48;
  group.add(plate);

  return {
    id: look.id,
    name: look.name,
    group,
    hips,
    torso,
    head,
    armL: leftArm.upper,
    forearmL: leftArm.forearm,
    armR: rightArm.upper,
    forearmR: rightArm.forearm,
    thighL: leftLeg.thigh,
    shinL: leftLeg.shin,
    thighR: rightLeg.thigh,
    shinR: rightLeg.shin,
  };
}

/**
 * Applies smooth articulated walk, idle, wave, or cheer poses (ported from figures.js).
 */
export function animateCastRig(
  rig: ArticulatedCastRig,
  mode: 'walk' | CastPoseName,
  phase: number,
): void {
  // Reset rotations gently
  rig.hips.position.y = 0.84;
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.armL.rotation.set(0, 0, 0.06);
  rig.forearmL.rotation.set(0, 0, 0);
  rig.armR.rotation.set(0, 0, -0.06);
  rig.forearmR.rotation.set(0, 0, 0);
  rig.thighL.rotation.set(0, 0, 0);
  rig.shinL.rotation.set(0, 0, 0);
  rig.thighR.rotation.set(0, 0, 0);
  rig.shinR.rotation.set(0, 0, 0);

  if (mode === 'walk') {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    rig.hips.position.y = 0.84 + Math.abs(s) * 0.05;
    rig.thighL.rotation.x = s * 0.55;
    rig.shinL.rotation.x = Math.max(0, -c) * 0.45;
    rig.thighR.rotation.x = -s * 0.55;
    rig.shinR.rotation.x = Math.max(0, c) * 0.45;
    rig.armL.rotation.x = -s * 0.45;
    rig.forearmL.rotation.x = -0.2;
    rig.armR.rotation.x = s * 0.45;
    rig.forearmR.rotation.x = -0.2;
    rig.torso.rotation.y = s * 0.08;
  } else if (mode === 'wave') {
    rig.armR.rotation.z = -2.55 + Math.sin(phase * 4.5) * 0.28;
    rig.forearmR.rotation.z = -0.45 + Math.sin(phase * 4.5) * 0.25;
    rig.head.rotation.z = Math.sin(phase * 2) * 0.08;
  } else if (mode === 'cheer') {
    const bounce = Math.abs(Math.sin(phase * 5.0));
    rig.hips.position.y = 0.84 + bounce * 0.2;
    rig.armL.rotation.z = 2.65;
    rig.armR.rotation.z = -2.65;
    rig.head.rotation.x = -0.15;
  } else if (mode === 'point') {
    rig.armR.rotation.x = -1.45;
    rig.head.rotation.y = -0.2;
  } else {
    // idle breathing
    rig.torso.rotation.x = Math.sin(phase * 1.4) * 0.02;
    rig.head.rotation.y = Math.sin(phase * 0.7) * 0.14;
  }
}

// ---------------------------------------------------------------------------
// 6. VoltGlide Electric Scooter & Charging Dock (Commonwealth Mobility)
// ---------------------------------------------------------------------------

export function buildElectricScooterModel(accentHex = 0x38bdf8): THREE.Group {
  const group = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.65 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.45 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  // Deck baseboard
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.96), darkMat);
  deck.position.set(0, 0.18, 0);
  deck.castShadow = true;
  group.add(deck);

  const deckStripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.72), glowMat);
  deckStripe.position.set(0, 0.17, 0);
  group.add(deckStripe);

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const frontWheel = new THREE.Mesh(wheelGeo, darkMat);
  frontWheel.position.set(0, 0.14, 0.44);
  const rearWheel = new THREE.Mesh(wheelGeo, darkMat);
  rearWheel.position.set(0, 0.14, -0.44);
  group.add(frontWheel, rearWheel);

  // Steering stem & handlebars
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 10), bodyMat);
  stem.position.set(0, 0.65, 0.36);
  stem.rotation.x = -0.18;
  stem.castShadow = true;
  group.add(stem);

  const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 10), darkMat);
  bars.rotation.z = Math.PI / 2;
  bars.position.set(0, 1.08, 0.28);
  group.add(bars);

  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.08), glowMat);
  headlight.position.set(0, 0.96, 0.36);
  group.add(headlight);

  return group;
}

export function buildScooterDockRackModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(2.2, textures, 0.02));

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.4), baseMat);
  pad.position.y = 0.06;
  pad.receiveShadow = true;
  group.add(pad);

  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.65, 0.24), baseMat);
  pylon.position.set(-1.35, 0.88, -0.45);
  pylon.castShadow = true;
  group.add(pylon);

  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.28), signMat);
  sign.position.set(-1.35, 1.32, -0.45);
  group.add(sign);

  // Park 3 glowing VoltGlide scooters neatly in the charging rack
  for (const sx of [-0.55, 0.3, 1.15]) {
    const sc = buildElectricScooterModel(0x38bdf8);
    sc.position.set(sx, 0.1, 0.08);
    sc.rotation.y = Math.PI;
    group.add(sc);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 7. Civic Conservatory Workstation & Local AI Terminal Desk
// ---------------------------------------------------------------------------

export function buildCivicTerminalModel(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(1.6, textures, 0.02));

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    roughness: 0.72,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: new THREE.Color(0x0d9488),
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });

  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.0), woodMat);
  desk.position.y = 0.84;
  desk.castShadow = true;
  group.add(desk);

  for (const sx of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.84, 0.86), metalMat);
    leg.position.set(sx, 0.42, 0);
    group.add(leg);
  }

  // Dual wide civic monitors
  for (const [mx, ry] of [
    [-0.42, 0.16],
    [0.42, -0.16],
  ]) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), metalMat);
    stand.position.set(mx, 0.98, -0.2);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.46, 0.06), metalMat);
    frame.position.set(mx, 1.24, -0.22);
    frame.rotation.y = ry;
    const lcd = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.02), screenMat);
    lcd.position.set(mx, 1.24, -0.185);
    lcd.rotation.y = ry;
    group.add(stand, frame, lcd);
  }

  return group;
}

