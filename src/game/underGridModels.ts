import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import {
  UNDER_GRID_BOUNDS,
  UNDER_GRID_Y,
  type UnderGridTerminal,
} from './storyCampaign';

export interface UnderGridRefs {
  group: THREE.Group;
  terminalMeshes: Map<string, { screenMat: THREE.MeshStandardMaterial; ring: THREE.Mesh; pos: THREE.Vector3 }>;
  exitBeacon: THREE.Mesh;
  serverLeds: THREE.MeshStandardMaterial[];
  pulseRings: THREE.Mesh[];
}

/**
 * Builds "The Under-Grid" — a moody, neon-lit brutalist subterranean server & transit vault
 * located beneath Harborblock Bay (y = -28m). Dropping down any stone Harbor Tunnel brings
 * the player into this secret underworld of flooded catwalks, server racks, Mystery Crates,
 * and Nyx's fourth-wall signal lab.
 */
export function buildUnderGridVault(
  textures: ProceduralTexturePack,
  terminals: readonly UnderGridTerminal[],
): UnderGridRefs {
  const group = new THREE.Group();
  group.position.set(0, UNDER_GRID_Y, 0);

  const W = UNDER_GRID_BOUNDS.halfW * 2 + 2; // 27m
  const D = UNDER_GRID_BOUNDS.halfD * 2 + 2; // 23m
  const H = 8.4;

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.88,
    metalness: 0.12,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
  });
  const darkFloorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.62,
    metalness: 0.28,
    bumpMap: textures.stoneBump,
    bumpScale: 0.03,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.78,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.34,
    metalness: 0.72,
  });
  const sumpWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    emissive: new THREE.Color(0x042f2e),
    emissiveIntensity: 0.75,
    roughness: 0.16,
    metalness: 0.45,
  });

  // Main concrete floor slab & flooded central conduit channel
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.6, D), darkFloorMat);
  floor.position.y = -0.3;
  floor.receiveShadow = true;
  group.add(floor);

  // Recessed glowing teal flooded sump strips flanking the center walkway
  for (const sx of [-4.2, 4.2]) {
    const channel = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, D - 4.5), sumpWaterMat);
    channel.position.set(sx, 0.02, -0.5);
    group.add(channel);

    // Steel curb rails beside sump
    for (const edge of [-0.92, 0.92]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, D - 4.2), steelMat);
      curb.position.set(sx + edge, 0.09, -0.5);
      group.add(curb);
    }
  }

  // Brutalist enclosing walls & ribbed concrete ceiling
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.8), concreteMat);
  backWall.position.set(0, H / 2, -D / 2);
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.8), concreteMat);
  frontWall.position.set(0, H / 2, D / 2);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, H, D), concreteMat);
  leftWall.position.set(-W / 2, H / 2, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, H, D), concreteMat);
  rightWall.position.set(W / 2, H / 2, 0);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(W, 0.7, D), concreteMat);
  ceiling.position.set(0, H + 0.35, 0);
  group.add(backWall, frontWall, leftWall, rightWall, ceiling);

  // Overhead structural steel ribs + glowing cyan/amber industrial strip lights + geothermal pipes
  const cyanStripMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: new THREE.Color(0x14b8a6),
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const amberStripMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  for (const rz of [-8.0, -3.0, 2.0, 7.0]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 1, 0.45, 0.55), steelMat);
    beam.position.set(0, H - 0.35, rz);
    group.add(beam);

    // Side concrete pillars
    for (const px of [-W / 2 + 0.75, W / 2 - 0.75]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, H, 0.9), steelMat);
      pillar.position.set(px, H / 2, rz);
      group.add(pillar);
    }

    const lightBar = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.12, 0.22),
      rz < 0 ? cyanStripMat : amberStripMat,
    );
    lightBar.position.set(0, H - 0.62, rz);
    group.add(lightBar);
  }

  // Overhead copper geothermal conduit pipes running east-west toward Frostspire!
  for (const py of [6.4, 7.0]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, W - 1.2, 10), copperMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, py, -D / 2 + 1.1);
    group.add(pipe);
  }

  // Humming server rack banks along the east & west subterranean walls
  const serverLeds: THREE.MeshStandardMaterial[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const sz = -6.8 + i * 4.2;
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.6, 2.2), steelMat);
      rack.position.set(side * (W / 2 - 1.6), 1.8, sz);
      group.add(rack);

      const ledMat = new THREE.MeshStandardMaterial({
        color: side < 0 ? 0x38bdf8 : 0xf59e0b,
        emissive: new THREE.Color(side < 0 ? 0x0ea5e9 : 0xd97706),
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      serverLeds.push(ledMat);
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.6, 0.16), ledMat);
      ledStrip.position.set(side * (W / 2 - 2.32), 2.0, sz);
      group.add(ledStrip);
    }
  }

  // 3 Interactive Glowing Signal Terminals (0xDEADBEEF Genesis, Nyx Lab, Frostspire Geothermal)
  const terminalMeshes = new Map<
    string,
    { screenMat: THREE.MeshStandardMaterial; ring: THREE.Mesh; pos: THREE.Vector3 }
  >();
  const pulseRings: THREE.Mesh[] = [];

  for (const term of terminals) {
    const tGroup = new THREE.Group();
    tGroup.position.set(term.x, 0, term.z);

    // Concrete console plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.34, 1.8), steelMat);
    plinth.position.y = 0.17;
    tGroup.add(plinth);

    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 0.9), concreteMat);
    desk.position.y = 0.86;
    tGroup.add(desk);

    const screenMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(term.accentHex),
      emissive: new THREE.Color(term.accentHex),
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.85, 0.08), screenMat);
    screen.position.set(0, 1.72, -0.15);
    tGroup.add(screen);

    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.0, 0.12), steelMat);
    screenFrame.position.set(0, 1.72, -0.2);
    tGroup.add(screenFrame);

    // Floating holographic floor ring showing interaction zone
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.06, 8, 28),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(term.accentHex),
        emissive: new THREE.Color(term.accentHex),
        emissiveIntensity: 1.2,
        roughness: 0.2,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.14;
    tGroup.add(ring);
    pulseRings.push(ring);

    // Label sprite above terminal
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 48, 10);
      ctx.fill();
      ctx.strokeStyle = term.accentHex;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 17px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(term.code, 128, 32);
    }
    const labelTex = new THREE.CanvasTexture(canvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthWrite: false }),
    );
    sprite.scale.set(2.5, 0.62, 1);
    sprite.position.set(0, 2.75, 0);
    tGroup.add(sprite);

    group.add(tGroup);
    terminalMeshes.set(term.id, {
      screenMat,
      ring,
      pos: new THREE.Vector3(term.x, UNDER_GRID_Y, term.z),
    });
  }

  // Illuminated Surface Ascent Harbor Tunnel Exit at (0, 8.6)
  const exitGroup = new THREE.Group();
  exitGroup.position.set(UNDER_GRID_BOUNDS.exitX, 0, UNDER_GRID_BOUNDS.exitZ);

  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.34, 10, 18, Math.PI), concreteMat);
  arch.position.y = 1.1;
  exitGroup.add(arch);

  const exitBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.25, 3.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  exitBeacon.position.y = 1.6;
  exitGroup.add(exitBeacon);

  const exitRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.08, 8, 28),
    amberStripMat,
  );
  exitRing.rotation.x = Math.PI / 2;
  exitRing.position.y = 0.12;
  exitGroup.add(exitRing);
  pulseRings.push(exitRing);

  group.add(exitGroup);

  // Dedicated dramatic noir/neon vault lighting (2 PointLights — crisp, fast, zero GPU bloat)
  const cyanVaultLight = new THREE.PointLight(0x2dd4bf, 28, 28, 1.4);
  cyanVaultLight.position.set(0, 6.2, -4.5);
  const amberExitLight = new THREE.PointLight(0xf59e0b, 22, 22, 1.5);
  amberExitLight.position.set(0, 5.4, 6.2);
  group.add(cyanVaultLight, amberExitLight);

  return {
    group,
    terminalMeshes,
    exitBeacon,
    serverLeds,
    pulseRings,
  };
}
