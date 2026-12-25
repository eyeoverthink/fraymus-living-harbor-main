import * as THREE from 'three';

export type FaceExpression = 'warm_smile' | 'confident_smirk' | 'focused' | 'cheerful';
export type HairStyleId =
  | 'locs'
  | 'beanie_headphones'
  | 'cyber_bob'
  | 'fedora'
  | 'windswept_bob'
  | 'fade_headband'
  | 'nordic_braid'
  | 'trimmed_exec'
  | 'wavy_hairpin'
  | 'short_crop'
  | 'hero_cap'
  | 'citizen_curls'
  | 'citizen_parted'
  | 'citizen_ponytail';

export interface SculptedHeadOptions {
  skinHex: number;
  hairHex: number;
  irisHex: string;
  expression: FaceExpression;
  hairStyle: HairStyleId;
  glasses?: 'gold_round' | 'dark_rect' | 'ice_rim' | null;
  facialHair?: 'none' | 'goatee' | 'trimmed_beard' | 'mustache';
  hatHex?: number;
  accentHex?: string;
  headScale?: number;
}

function hexNumToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function adjustHexBrightness(hex: number, factor: number): string {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 0xff) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

const faceTextureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates a crisp 256x256 procedural stylized face texture mapped around a sphere
 * so u = 0.5 (x = 128) sits dead-center on the front of the head (+Z after -PI/2 Y rotation).
 */
export function getOrCreateFaceTexture(opts: SculptedHeadOptions): THREE.CanvasTexture {
  const cacheKey = [
    opts.skinHex,
    opts.hairHex,
    opts.irisHex,
    opts.expression,
    opts.facialHair ?? 'none',
    opts.hairStyle,
  ].join('|');

  const cached = faceTextureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const skinCss = hexNumToCss(opts.skinHex);
    const skinLight = adjustHexBrightness(opts.skinHex, 1.1);
    const skinShadow = adjustHexBrightness(opts.skinHex, 0.82);
    const skinDeep = adjustHexBrightness(opts.skinHex, 0.68);
    const hairCss = hexNumToCss(opts.hairHex);

    // Base skin fill across full equirectangular sphere map
    ctx.fillStyle = skinCss;
    ctx.fillRect(0, 0, 256, 256);

    // Soft forehead/cheek radial light highlight centered at front face (128, 126)
    const faceGlow = ctx.createRadialGradient(128, 118, 10, 128, 128, 66);
    faceGlow.addColorStop(0, skinLight);
    faceGlow.addColorStop(0.7, skinCss);
    faceGlow.addColorStop(1, skinShadow);
    ctx.fillStyle = faceGlow;
    ctx.fillRect(58, 52, 140, 152);

    // Subtle lower-jaw / chin contour shadow
    const chinGrad = ctx.createLinearGradient(0, 154, 0, 204);
    chinGrad.addColorStop(0, 'rgba(0,0,0,0)');
    chinGrad.addColorStop(1, 'rgba(30, 18, 14, 0.16)');
    ctx.fillStyle = chinGrad;
    ctx.fillRect(72, 154, 112, 50);

    // Hairline crown & back-of-head wrap (so seam at u=0/1 is always covered by hair)
    ctx.fillStyle = hairCss;
    ctx.fillRect(0, 0, 256, 68);
    ctx.fillRect(0, 66, 66, 118);
    ctx.fillRect(190, 66, 66, 118);
    // Soft sideburn taper
    ctx.beginPath();
    ctx.moveTo(64, 66);
    ctx.lineTo(82, 66);
    ctx.lineTo(74, 124);
    ctx.lineTo(64, 128);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(192, 66);
    ctx.lineTo(174, 66);
    ctx.lineTo(182, 124);
    ctx.lineTo(192, 128);
    ctx.closePath();
    ctx.fill();

    // Rosy warm cheek blush ovals
    ctx.fillStyle = 'rgba(235, 118, 108, 0.2)';
    ctx.beginPath();
    ctx.ellipse(98, 138, 12, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(158, 138, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes (left at x=108, right at x=148, y=118)
    const drawEye = (cx: number, cy: number) => {
      // Subtle eye socket shadow
      ctx.fillStyle = 'rgba(28, 18, 14, 0.12)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 12.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sclera (bright clean whites)
      ctx.fillStyle = '#fcfaf7';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 10.5, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Colored iris
      ctx.fillStyle = opts.irisHex;
      ctx.beginPath();
      ctx.arc(cx, cy + 0.4, 6.2, 0, Math.PI * 2);
      ctx.fill();

      // Deep pupil
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx, cy + 0.5, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Twin glossy catchlights (key to expressive, alive character eyes!)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 2.3, cy - 2.2, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 2.4, cy + 1.8, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp upper eyelid / lash arch
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy + 1.5, 10.6, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    };
    drawEye(108, 119);
    drawEye(148, 119);

    // Expressive eyebrows
    ctx.strokeStyle = hairCss;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    if (opts.expression === 'focused') {
      ctx.beginPath();
      ctx.moveTo(96, 103);
      ctx.quadraticCurveTo(108, 101, 118, 106);
      ctx.moveTo(160, 103);
      ctx.quadraticCurveTo(148, 101, 138, 106);
      ctx.stroke();
    } else if (opts.expression === 'confident_smirk') {
      ctx.beginPath();
      ctx.moveTo(96, 104);
      ctx.quadraticCurveTo(108, 99, 118, 103);
      ctx.moveTo(138, 103);
      ctx.quadraticCurveTo(148, 96, 160, 101);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(96, 104);
      ctx.quadraticCurveTo(108, 98, 118, 103);
      ctx.moveTo(138, 103);
      ctx.quadraticCurveTo(148, 98, 160, 104);
      ctx.stroke();
    }

    // Subtle nose bridge & nostril shade under 3D sculpted nose
    ctx.fillStyle = skinDeep;
    ctx.beginPath();
    ctx.ellipse(128, 137, 5.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Facial hair (drawn before mouth highlight)
    if (opts.facialHair === 'trimmed_beard') {
      ctx.fillStyle = hairCss;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(94, 146);
      ctx.quadraticCurveTo(104, 177, 128, 180);
      ctx.quadraticCurveTo(152, 177, 162, 146);
      ctx.quadraticCurveTo(146, 160, 128, 161);
      ctx.quadraticCurveTo(110, 160, 94, 146);
      ctx.closePath();
      ctx.fill();
      // Mustache strip
      ctx.beginPath();
      ctx.ellipse(128, 146, 14, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (opts.facialHair === 'goatee') {
      ctx.fillStyle = hairCss;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.ellipse(128, 166, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(128, 146, 11, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (opts.facialHair === 'mustache') {
      ctx.fillStyle = hairCss;
      ctx.beginPath();
      ctx.moveTo(112, 148);
      ctx.quadraticCurveTo(128, 141, 144, 148);
      ctx.quadraticCurveTo(128, 151, 112, 148);
      ctx.fill();
    }

    // Mouth expression
    ctx.strokeStyle = '#5c2c24';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    if (opts.expression === 'cheerful') {
      // Open warm joyful smile with white teeth glint
      ctx.fillStyle = '#9f3a36';
      ctx.beginPath();
      ctx.moveTo(114, 150);
      ctx.quadraticCurveTo(128, 164, 142, 150);
      ctx.quadraticCurveTo(128, 153, 114, 150);
      ctx.fill();
      ctx.fillStyle = '#fffaf5';
      ctx.fillRect(119, 151, 18, 3.5);
      ctx.beginPath();
      ctx.moveTo(114, 150);
      ctx.quadraticCurveTo(128, 164, 142, 150);
      ctx.stroke();
    } else if (opts.expression === 'confident_smirk') {
      ctx.beginPath();
      ctx.moveTo(116, 153);
      ctx.quadraticCurveTo(131, 157, 143, 148);
      ctx.stroke();
    } else if (opts.expression === 'focused') {
      ctx.beginPath();
      ctx.moveTo(117, 153);
      ctx.quadraticCurveTo(128, 155, 139, 152);
      ctx.stroke();
    } else {
      // Warm friendly smile
      ctx.beginPath();
      ctx.moveTo(115, 150);
      ctx.quadraticCurveTo(128, 160, 141, 150);
      ctx.stroke();
    }

    // Subtle lower lip shadow
    ctx.strokeStyle = 'rgba(72, 34, 24, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(128, 157, 7, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  faceTextureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Builds a complete, expressive, sculpted 3D stylized head (rounded oval cranium + painted face texture +
 * sculpted 3D nose, ears, neck, custom 3D hairstyle, glasses, and headgear) facing +Z.
 */
export function buildSculptedCharacterHead(opts: SculptedHeadOptions): THREE.Group {
  const headGroup = new THREE.Group();
  const s = opts.headScale ?? 1.0;
  headGroup.scale.setScalar(s);

  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinHex, roughness: 0.6 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: getOrCreateFaceTexture(opts),
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairHex, roughness: 0.78 });

  // Neck connecting smoothly to collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 0.12, 10), skinMat);
  neck.position.set(0, 0.01, 0);
  headGroup.add(neck);

  // Rounded slightly elongated cranium with face texture rotated so u=0.5 faces +Z
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.215, 22, 16), faceMat);
  cranium.scale.set(0.95, 1.05, 0.96);
  cranium.rotation.y = -Math.PI / 2;
  cranium.position.set(0, 0.22, 0);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Sculpted 3D nose tip
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), skinMat);
  nose.scale.set(0.9, 0.85, 1.18);
  nose.position.set(0, 0.195, 0.206);
  headGroup.add(nose);

  // Sculpted 3D ears
  const earGeo = new THREE.SphereGeometry(0.044, 10, 8);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.55, 1.05, 0.8);
    ear.position.set(sx * 0.205, 0.205, -0.01);
    headGroup.add(ear);
  }

  // Optional 3D Eyeglasses
  if (opts.glasses) {
    const frameColor =
      opts.glasses === 'gold_round'
        ? 0xf59e0b
        : opts.glasses === 'ice_rim'
          ? 0x38bdf8
          : 0x1e293b;
    const frameMat = new THREE.MeshStandardMaterial({
      color: frameColor,
      roughness: 0.28,
      metalness: 0.72,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.3,
    });

    for (const sx of [-0.072, 0.072]) {
      const rim =
        opts.glasses === 'dark_rect'
          ? new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.06, 0.018), frameMat)
          : new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0085, 8, 16), frameMat);
      rim.position.set(sx, 0.238, 0.204);
      headGroup.add(rim);

      if (opts.glasses !== 'dark_rect') {
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.042, 14), lensMat);
        lens.position.set(sx, 0.238, 0.202);
        headGroup.add(lens);
      }

      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.2), frameMat);
      temple.position.set(sx > 0 ? 0.118 : -0.118, 0.242, 0.105);
      headGroup.add(temple);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.014), frameMat);
    bridge.position.set(0, 0.244, 0.208);
    headGroup.add(bridge);
  }

  // 3D Sculpted Hairstyles & Headgear
  switch (opts.hairStyle) {
    case 'locs': {
      // Sculpted short locs crown (Ikenna)
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.222, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat,
      );
      cap.position.set(0, 0.24, -0.01);
      headGroup.add(cap);
      const locGeo = new THREE.CapsuleGeometry(0.026, 0.075, 4, 8);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const loc = new THREE.Mesh(locGeo, hairMat);
        loc.position.set(Math.cos(a) * 0.155, 0.375 + (i % 2) * 0.02, Math.sin(a) * 0.155 - 0.01);
        loc.rotation.z = -Math.cos(a) * 0.45;
        loc.rotation.x = Math.sin(a) * 0.45;
        headGroup.add(loc);
      }
      break;
    }
    case 'beanie_headphones': {
      // Knit coastal beanie + DJ headphones (Mateo)
      const beanieMat = new THREE.MeshStandardMaterial({
        color: opts.hatHex ?? 0x1e3a8a,
        roughness: 0.78,
      });
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.226, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
        beanieMat,
      );
      dome.position.set(0, 0.255, -0.015);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.202, 0.036, 8, 18), beanieMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.315, -0.01);
      headGroup.add(dome, cuff);

      // Studio headphones band & amber ear cups
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 });
      const cupMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: new THREE.Color(0xd97706),
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.016, 8, 18, Math.PI), bandMat);
      arch.position.set(0, 0.23, 0);
      headGroup.add(arch);
      for (const sx of [-0.235, 0.235]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.045, 12), cupMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx, 0.21, 0);
        headGroup.add(cup);
      }
      break;
    }
    case 'cyber_bob': {
      // Sleek cyber-bob + violet neural ear-node (Nyx)
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.224, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        hairMat,
      );
      cap.position.set(0, 0.235, -0.015);
      headGroup.add(cap);
      for (const sx of [-0.19, 0.19]) {
        const side = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.15, 6, 10), hairMat);
        side.position.set(sx, 0.18, -0.04);
        headGroup.add(side);
      }
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.07), hairMat);
      bangs.position.set(0.04, 0.355, 0.165);
      bangs.rotation.z = -0.22;
      headGroup.add(bangs);
      const earNode = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.07, 0.06),
        new THREE.MeshStandardMaterial({
          color: 0xc084fc,
          emissive: new THREE.Color(0xa855f7),
          emissiveIntensity: 1.1,
          roughness: 0.25,
        }),
      );
      earNode.position.set(0.22, 0.22, 0.04);
      headGroup.add(earNode);
      break;
    }
    case 'fedora': {
      // Classic slate felt fedora with amber ribbon (Pi)
      const hairBack = new THREE.Mesh(
        new THREE.SphereGeometry(0.218, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        hairMat,
      );
      hairBack.position.set(0, 0.23, -0.01);
      const hatMat = new THREE.MeshStandardMaterial({ color: opts.hatHex ?? 0x475569, roughness: 0.56 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.034, 18), hatMat);
      brim.position.set(0, 0.355, 0.01);
      brim.rotation.x = 0.05;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.225, 0.19, 14), hatMat);
      crown.position.set(0, 0.455, -0.005);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.222, 0.048, 14),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }),
      );
      band.position.set(0, 0.39, -0.005);
      headGroup.add(hairBack, brim, crown, band);
      break;
    }
    case 'windswept_bob': {
      // Windswept coastal bob (Sora)
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.224, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
        hairMat,
      );
      cap.position.set(0, 0.24, -0.02);
      const sweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 6, 10), hairMat);
      sweep.position.set(-0.18, 0.21, 0.02);
      sweep.rotation.z = 0.35;
      const sweepR = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 6, 10), hairMat);
      sweepR.position.set(0.19, 0.21, -0.02);
      sweepR.rotation.z = -0.35;
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 6, 10), hairMat);
      tail.position.set(0, 0.17, -0.19);
      tail.rotation.x = 0.45;
      headGroup.add(cap, sweep, sweepR, tail);
      break;
    }
    case 'fade_headband': {
      // High-top fade + racing-yellow athletic headband (Dez)
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.205, 0.14, 14), hairMat);
      top.position.set(0, 0.375, -0.01);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.204, 0.024, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }),
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.32, 0);
      headGroup.add(top, band);
      break;
    }
    case 'nordic_braid': {
      // Silver-blonde braided crown + side braid (Dr. Astrid)
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.224, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat,
      );
      cap.position.set(0, 0.245, -0.01);
      const crownBraid = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.036, 8, 18), hairMat);
      crownBraid.rotation.x = Math.PI / 2 - 0.15;
      crownBraid.position.set(0, 0.345, 0);
      const braidDrop = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.24, 6, 10), hairMat);
      braidDrop.position.set(0.17, 0.08, -0.06);
      braidDrop.rotation.z = -0.18;
      headGroup.add(cap, crownBraid, braidDrop);
      break;
    }
    case 'trimmed_exec': {
      // Clean salt-and-pepper executive cut (Marcus)
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
        hairMat,
      );
      cap.position.set(0, 0.245, -0.01);
      headGroup.add(cap);
      break;
    }
    case 'wavy_hairpin': {
      // Wavy hair with top bun & wooden hairpin (Juno)
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.225, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        hairMat,
      );
      cap.position.set(0, 0.238, -0.015);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), hairMat);
      bun.position.set(0, 0.41, -0.11);
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.26, 8),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 }),
      );
      pin.rotation.z = Math.PI / 2 - 0.28;
      pin.position.set(0, 0.42, -0.11);
      headGroup.add(cap, bun, pin);
      break;
    }
    case 'hero_cap': {
      // Iconic crimson hero cap with curved visor & golden Commonwealth emblem (Player)
      const capMat = new THREE.MeshStandardMaterial({ color: opts.hatHex ?? 0xdc2626, roughness: 0.48 });
      const visorMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.52 });
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.232, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
        capMat,
      );
      dome.position.set(0, 0.26, -0.008);
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.032, 14, 1, false, -0.8, 1.6), visorMat);
      visor.position.set(0, 0.305, 0.13);
      visor.rotation.x = 0.14;
      const badge = new THREE.Mesh(
        new THREE.CircleGeometry(0.048, 14),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 }),
      );
      badge.position.set(0, 0.36, 0.216);
      headGroup.add(dome, visor, badge);
      break;
    }
    case 'citizen_curls': {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), hairMat);
        puff.position.set(Math.cos(a) * 0.145, 0.36 + (i % 2) * 0.03, Math.sin(a) * 0.145 - 0.02);
        headGroup.add(puff);
      }
      break;
    }
    case 'citizen_ponytail': {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.222, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat,
      );
      cap.position.set(0, 0.24, -0.01);
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.18, 6, 10), hairMat);
      tail.position.set(0, 0.22, -0.23);
      tail.rotation.x = 0.45;
      headGroup.add(cap, tail);
      break;
    }
    case 'short_crop':
    case 'citizen_parted':
    default: {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.222, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hairMat,
      );
      cap.position.set(0, 0.245, -0.01);
      const fringe = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 8), hairMat);
      fringe.rotation.z = Math.PI / 2 - 0.12;
      fringe.position.set(0, 0.365, 0.14);
      headGroup.add(cap, fringe);
      break;
    }
  }

  return headGroup;
}
