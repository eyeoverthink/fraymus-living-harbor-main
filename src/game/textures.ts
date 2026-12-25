import * as THREE from 'three';

export interface ProceduralTexturePack {
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  plazaMap: THREE.CanvasTexture;
  questionBlockMap: THREE.CanvasTexture;
  lighthouseStripeMap: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeat = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Brick Albedo + Bump
  const [brickC, bCtx] = makeCanvas(256);
  const [brickBC, bbCtx] = makeCanvas(256);
  bCtx.fillStyle = '#c8bfb2';
  bCtx.fillRect(0, 0, 256, 256);
  bbCtx.fillStyle = '#2a2a2a';
  bbCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const rowH = 256 / rows;
  const colW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW / 2);
    for (let c = -1; c <= cols; c++) {
      const shade = 165 + ((r * 19 + c * 37) % 32);
      bCtx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.45)}, ${Math.round(shade * 0.34)})`;
      bCtx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);
      bbCtx.fillStyle = '#d4d4d4';
      bbCtx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);
    }
  }
  const brickMap = configureTexture(brickC, aniso, true);
  const brickBump = configureTexture(brickBC, aniso, false);

  // 2. Timber Planks Albedo + Bump
  const [woodC, wCtx] = makeCanvas(256);
  const [woodBC, wbCtx] = makeCanvas(256);
  wCtx.fillStyle = '#9a6b42';
  wCtx.fillRect(0, 0, 256, 256);
  wbCtx.fillStyle = '#888888';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    const y = (i * 256) / 6;
    const h = 256 / 6;
    wCtx.fillStyle = i % 2 === 0 ? '#a9774b' : '#96653d';
    wCtx.fillRect(0, y + 2, 256, h - 4);
    wCtx.fillStyle = '#5d3d22';
    wCtx.fillRect(0, y, 256, 3);
    wbCtx.fillStyle = '#202020';
    wbCtx.fillRect(0, y, 256, 3);
    // Fine grain streaks
    for (let g = 0; g < 16; g++) {
      wCtx.fillStyle = 'rgba(70, 42, 18, 0.14)';
      wCtx.fillRect(0, y + 4 + ((g * 7) % (h - 6)), 256, 1.5);
    }
  }
  const woodMap = configureTexture(woodC, aniso, true);
  const woodBump = configureTexture(woodBC, aniso, false);

  // 3. Cobblestone Albedo + Bump
  const [stoneC, sCtx] = makeCanvas(256);
  const [stoneBC, sbCtx] = makeCanvas(256);
  sCtx.fillStyle = '#68717a';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#303030';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const v = 132 + ((r * 29 + c * 43) % 36);
      const x = c * 42.6 + (r % 2) * 14;
      const y = r * 42.6;
      sCtx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
      sCtx.beginPath();
      sCtx.roundRect((x % 256) + 3, y + 3, 36, 36, 8);
      sCtx.fill();
      sbCtx.fillStyle = '#dcdcdc';
      sbCtx.beginPath();
      sbCtx.roundRect((x % 256) + 3, y + 3, 36, 36, 8);
      sbCtx.fill();
    }
  }
  const stoneMap = configureTexture(stoneC, aniso, true);
  const stoneBump = configureTexture(stoneBC, aniso, false);

  // 4. Asphalt Road Texture
  const [aspC, aCtx] = makeCanvas(256);
  aCtx.fillStyle = '#343b46';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const tone = 44 + (i % 24);
    aCtx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 10})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  const asphaltMap = configureTexture(aspC, aniso, true, 6);

  // 5. Urban Plaza Tile Texture
  const [plzC, pCtx] = makeCanvas(256);
  pCtx.fillStyle = '#cfc7b8';
  pCtx.fillRect(0, 0, 256, 256);
  pCtx.strokeStyle = '#a89f90';
  pCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 32) {
    pCtx.beginPath();
    pCtx.moveTo(i, 0);
    pCtx.lineTo(i, 256);
    pCtx.stroke();
    pCtx.beginPath();
    pCtx.moveTo(0, i);
    pCtx.lineTo(256, i);
    pCtx.stroke();
  }
  const plazaMap = configureTexture(plzC, aniso, true, 5);

  // 6. Maritime Mystery Crate Texture (replaces ? block with weathered harbor cargo crate)
  const [qC, qCtx] = makeCanvas(256);
  // Warm cedar plank base
  qCtx.fillStyle = '#9a6332';
  qCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    const py = i * (256 / 6);
    qCtx.fillStyle = i % 2 === 0 ? '#a9703c' : '#8e5a2b';
    qCtx.fillRect(14, py + 2, 228, 256 / 6 - 4);
    qCtx.fillStyle = '#5c3617';
    qCtx.fillRect(14, py, 228, 3);
  }
  // Diagonal timber cross-brace
  qCtx.strokeStyle = '#7c4a21';
  qCtx.lineWidth = 22;
  qCtx.beginPath();
  qCtx.moveTo(26, 26);
  qCtx.lineTo(230, 230);
  qCtx.moveTo(230, 26);
  qCtx.lineTo(26, 230);
  qCtx.stroke();
  // Heavy outer timber frame
  qCtx.strokeStyle = '#6b3e1a';
  qCtx.lineWidth = 24;
  qCtx.strokeRect(12, 12, 232, 232);
  // Dark wrought-iron corner brackets & brass rivets
  qCtx.fillStyle = '#27303f';
  const corners = [[0, 0], [212, 0], [0, 212], [212, 212]];
  for (const [cx, cy] of corners) {
    qCtx.fillRect(cx, cy, 44, 44);
  }
  qCtx.fillStyle = '#fbbf24';
  const rivets = [[22, 22], [234, 22], [22, 234], [234, 234]];
  for (const [rx, ry] of rivets) {
    qCtx.beginPath();
    qCtx.arc(rx, ry, 7, 0, Math.PI * 2);
    qCtx.fill();
  }
  // Center glowing sea-gold compass star seal
  qCtx.save();
  qCtx.translate(128, 128);
  qCtx.fillStyle = '#1e293b';
  qCtx.beginPath();
  qCtx.arc(0, 0, 56, 0, Math.PI * 2);
  qCtx.fill();
  qCtx.strokeStyle = '#38bdf8';
  qCtx.lineWidth = 5;
  qCtx.stroke();
  qCtx.fillStyle = '#fde68a';
  qCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? 42 : 16;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) qCtx.moveTo(px, py);
    else qCtx.lineTo(px, py);
  }
  qCtx.closePath();
  qCtx.fill();
  qCtx.fillStyle = '#5eead4';
  qCtx.beginPath();
  qCtx.arc(0, 0, 11, 0, Math.PI * 2);
  qCtx.fill();
  qCtx.restore();
  const questionBlockMap = configureTexture(qC, aniso, true);

  // 7. Lighthouse Red/White Stripe Texture
  const [lhC, lhCtx] = makeCanvas(256);
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    lhCtx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#dc2626';
    lhCtx.fillRect(0, (i * 256) / bands, 256, 256 / bands + 1);
  }
  const lighthouseStripeMap = configureTexture(lhC, aniso, true);

  // 8. Water Ripple Bump Map
  const [wtrC, wtCtx] = makeCanvas(256);
  wtCtx.fillStyle = '#808080';
  wtCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      const wave =
        Math.sin((x / 256) * Math.PI * 6 + Math.cos((y / 256) * Math.PI * 4)) * 45 +
        Math.cos((y / 256) * Math.PI * 8) * 30;
      const lum = Math.max(0, Math.min(255, Math.round(128 + wave)));
      wtCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
      wtCtx.fillRect(x, y, 8, 8);
    }
  }
  const waterBump = configureTexture(wtrC, aniso, false, 14);

  // 9. Soft Radial Contact Shadow Map
  const [shC, shCtx] = makeCanvas(128);
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8, 12, 22, 0.52)');
  grad.addColorStop(0.55, 'rgba(8, 12, 22, 0.24)');
  grad.addColorStop(1, 'rgba(8, 12, 22, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = configureTexture(shC, 1, true);

  const all = [
    brickMap,
    brickBump,
    woodMap,
    woodBump,
    stoneMap,
    stoneBump,
    asphaltMap,
    plazaMap,
    questionBlockMap,
    lighthouseStripeMap,
    waterBump,
    contactShadowMap,
  ];

  return {
    brickMap,
    brickBump,
    woodMap,
    woodBump,
    stoneMap,
    stoneBump,
    asphaltMap,
    plazaMap,
    questionBlockMap,
    lighthouseStripeMap,
    waterBump,
    contactShadowMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
