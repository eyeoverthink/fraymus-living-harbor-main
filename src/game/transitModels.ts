import * as THREE from 'three';
import { UNDER_GRID_Y } from './storyCampaign';
import type { PierDepartureRow } from './chronosFerry';

export interface TransitWorldModelsHandle {
  root: THREE.Group;
  amtrakGroup: THREE.Group;
  subwayGroup: THREE.Group;
  tramGroup: THREE.Group;
  seaplaneGroup: THREE.Group;
  seaplanePropL: THREE.Object3D;
  seaplanePropR: THREE.Object3D;
  windsock: THREE.Object3D;
  holidayLanternsGroup: THREE.Group;
  unionStationPos: THREE.Vector3;
  seaplaneDockPos: THREE.Vector3;
  ferryPierPos: THREE.Vector3;
  updatePierBoardTexture: (rows: PierDepartureRow[], formattedTime: string, modeLabel: string) => void;
}

function makeCanvasSign(
  text: string,
  subtext: string,
  bgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 140;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 140);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 124);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 256, 66);
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(subtext, 256, 108);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the complete 3D Commonwealth Transit Authority (CTA) network:
 * - Harborblock Central Union Station (x=-6, z=-24) with copper vaulted glass shed & subway stairwell
 * - Frostspire Alpine Station (x=76, z=-12)
 * - Cantilevered rail viaduct + steel rail tracks across the Grand Strait Bridge
 * - Amtrak "Strait Zephyr" 3-car silver-and-amber passenger consist
 * - Under-Grid Red Line 3-car Subway Metro & tiled vault platform (at UNDER_GRID_Y)
 * - Gold Line Boardwalk Tram shuttle
 * - Harborblock Seaplane Float Dock (x=24, z=-24), Frostspire Ice Airstrip (x=92, z=-24), & Amphibious Twin-Prop Seaplane
 * - Holiday Eve / Solstice Festival Lantern Garlands across First Street & Union Plaza
 */
export function buildTransitWorldModels(): TransitWorldModelsHandle {
  const root = new THREE.Group();
  root.name = 'cta_transit_megastructure';

  const brickMat = new THREE.MeshStandardMaterial({ color: 0x8b4533, roughness: 0.78 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x2f7d6e, roughness: 0.42, metalness: 0.45 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const railSteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.65,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });

  // =========================================================================
  // 1. HARBORBLOCK CENTRAL UNION STATION (x = -6, z = -24)
  // =========================================================================
  const unionGroup = new THREE.Group();
  unionGroup.position.set(-6, 0.25, -24);

  // Raised stone concourse deck & yellow safety platform edge
  const concourseDeck = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.5, 9.6), stoneMat);
  concourseDeck.position.y = 0.25;
  concourseDeck.receiveShadow = true;
  unionGroup.add(concourseDeck);

  const safetyStrip = new THREE.Mesh(
    new THREE.BoxGeometry(14.2, 0.06, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 }),
  );
  safetyStrip.position.set(0, 0.52, 4.4);
  unionGroup.add(safetyStrip);

  // Brick main headhouse wings
  const headhouse = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.4, 4.2), brickMat);
  headhouse.position.set(0, 2.7, -2.2);
  headhouse.castShadow = true;
  headhouse.receiveShadow = true;
  unionGroup.add(headhouse);

  // Arched copper-and-glass vaulted train shed canopy spanning over track side
  const vaultGeo = new THREE.CylinderGeometry(3.8, 3.8, 12.6, 18, 1, true, 0, Math.PI);
  const vault = new THREE.Mesh(vaultGeo, glassMat);
  vault.rotation.z = Math.PI / 2;
  vault.position.set(0, 4.2, 1.4);
  unionGroup.add(vault);

  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(3.84, 0.12, 8, 18, Math.PI), copperMat);
    rib.position.set(i * 3.0, 4.2, 1.4);
    rib.rotation.y = Math.PI / 2;
    unionGroup.add(rib);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.0, 8), darkSteelMat);
    col.position.set(i * 3.0, 2.5, 4.3);
    unionGroup.add(col);
  }

  // Grand Clock Tower Gable
  const clockTower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.8, 2.4), brickMat);
  clockTower.position.set(0, 3.9, -2.4);
  clockTower.castShadow = true;
  unionGroup.add(clockTower);

  const clockRoof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.1, 4), copperMat);
  clockRoof.rotation.y = Math.PI / 4;
  clockRoof.position.set(0, 8.35, -2.4);
  unionGroup.add(clockRoof);

  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.92, 20), warmGlowMat);
  clockFace.position.set(0, 5.7, -1.16);
  unionGroup.add(clockFace);

  // Solari Split-Flap Marquee Sign
  const unionSignTex = makeCanvasSign('UNION CENTRAL STATION', 'STRAIT ZEPHYR · RED LINE SUBWAY', '#0f172a', '#f59e0b');
  const unionSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.7),
    new THREE.MeshBasicMaterial({ map: unionSignTex }),
  );
  unionSign.position.set(0, 4.3, 0.02);
  unionGroup.add(unionSign);

  // Descending RED LINE SUBWAY entrance archway on West wing
  const subwayArch = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 2.4, 1.8),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 }),
  );
  subwayArch.position.set(-5.2, 1.7, 1.8);
  unionGroup.add(subwayArch);

  const subwaySignTex = makeCanvasSign('RED LINE METRO', 'UNDER-GRID SUBWAY · FREE', '#7f1d1d', '#fca5a5');
  const subwaySign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.68),
    new THREE.MeshBasicMaterial({ map: subwaySignTex }),
  );
  subwaySign.position.set(-5.2, 2.55, 2.74);
  unionGroup.add(subwaySign);

  // Tap-to-ride Commonwealth Transit Gates
  for (let g = -1; g <= 1; g++) {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.85), darkSteelMat);
    gate.position.set(g * 1.4, 0.98, 1.6);
    unionGroup.add(gate);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.12, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    );
    led.position.set(g * 1.4, 1.5, 1.6);
    unionGroup.add(led);
  }
  root.add(unionGroup);

  // =========================================================================
  // 2. FROSTSPIRE ALPINE STATION (x = 76, z = -12)
  // =========================================================================
  const alpineGroup = new THREE.Group();
  alpineGroup.position.set(76, 0.25, -12);
  const alpineDeck = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 6.2), stoneMat);
  alpineDeck.position.y = 0.22;
  alpineGroup.add(alpineDeck);

  const alpineHall = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 3.6, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 }),
  );
  alpineHall.position.set(0, 2.2, -1.2);
  alpineHall.castShadow = true;
  alpineGroup.add(alpineHall);

  const alpineRoof = new THREE.Mesh(
    new THREE.ConeGeometry(6.8, 2.6, 4),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62 }),
  );
  alpineRoof.rotation.y = Math.PI / 4;
  alpineRoof.scale.set(1.2, 1, 0.65);
  alpineRoof.position.set(0, 5.2, -1.2);
  alpineGroup.add(alpineRoof);

  const alpineSignTex = makeCanvasSign('FROSTSPIRE ALPINE', 'STRAIT ZEPHYR · GEOTHERMAL RAIL', '#0f172a', '#38bdf8');
  const alpineSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.4),
    new THREE.MeshBasicMaterial({ map: alpineSignTex }),
  );
  alpineSign.position.set(0, 3.25, 0.65);
  alpineGroup.add(alpineSign);
  root.add(alpineGroup);

  // =========================================================================
  // 3. CANTILEVERED RAIL VIADUCT & STEEL TRACKS (Harborblock -> Bridge -> Frostspire)
  // =========================================================================
  const railWaypoints = [
    new THREE.Vector3(-6, 0.46, -24.0),
    new THREE.Vector3(6, 0.68, -18.5),
    new THREE.Vector3(17, 1.48, -6.2),
    new THREE.Vector3(38, 1.98, -6.2),
    new THREE.Vector3(59, 1.48, -6.2),
    new THREE.Vector3(76, 0.46, -12.0),
  ];

  for (let i = 0; i < railWaypoints.length - 1; i++) {
    const a = railWaypoints[i];
    const b = railWaypoints[i + 1];
    const len = a.distanceTo(b);
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const segGroup = new THREE.Group();
    segGroup.position.copy(mid);
    segGroup.lookAt(b);

    // Steel truss girder bed
    const girder = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, len), darkSteelMat);
    girder.position.y = -0.14;
    segGroup.add(girder);

    // Parallel steel rails
    for (const rx of [-0.58, 0.58]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len), railSteelMat);
      rail.position.set(rx, 0.03, 0);
      segGroup.add(rail);
    }

    // Bridge support piers over water
    if (i >= 1 && i <= 3) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, mid.y + 1.8, 8), darkSteelMat);
      pier.position.set(0, -(mid.y + 1.8) / 2, 0);
      segGroup.add(pier);
    }
    root.add(segGroup);
  }

  // =========================================================================
  // 4. AMTRAK-STYLE "STRAIT ZEPHYR" 3-CAR PASSENGER CONSIST
  // =========================================================================
  const amtrakGroup = new THREE.Group();
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.26, metalness: 0.72 });
  const amberStripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.3 });
  const tealStripeMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.3 });
  const trainWinMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.15,
    roughness: 0.15,
  });

  // Lead Locomotive (z = +4.4)
  const loco = new THREE.Group();
  loco.position.set(0, 1.05, 4.4);
  const locoBody = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.8, 4.4), silverMat);
  locoBody.castShadow = true;
  loco.add(locoBody);
  const locoNose = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 1.35, 8), silverMat);
  locoNose.rotation.x = Math.PI / 2;
  locoNose.position.set(0, -0.15, 2.55);
  loco.add(locoNose);
  const locoStripe = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 4.5), amberStripeMat);
  locoStripe.position.y = -0.35;
  loco.add(locoStripe);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 0.35), glassMat);
  cabGlass.position.set(0, 0.35, 2.15);
  loco.add(cabGlass);
  // Twin glowing LED headlights
  for (const hx of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), warmGlowMat);
    hl.position.set(hx, -0.32, 3.22);
    loco.add(hl);
  }
  amtrakGroup.add(loco);

  // Car 2 (Panorama Observation Lounge Car, z = -0.3) & Car 3 (Café / Workstation Car, z = -5.0)
  for (let c = 0; c < 2; c++) {
    const car = new THREE.Group();
    car.position.set(0, 1.05, -0.3 - c * 4.7);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.75, 4.3), silverMat);
    body.castShadow = true;
    car.add(body);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 0.28, 4.32),
      c === 0 ? tealStripeMat : amberStripeMat,
    );
    stripe.position.y = -0.35;
    car.add(stripe);
    const sideWins = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.56, 3.6), trainWinMat);
    sideWins.position.y = 0.28;
    car.add(sideWins);
    if (c === 0) {
      // Panorama curved skylight dome
      const dome = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 3.4), glassMat);
      dome.position.y = 1.02;
      car.add(dome);
    }
    amtrakGroup.add(car);
  }
  root.add(amtrakGroup);

  // =========================================================================
  // 5. UNDER-GRID RED LINE SUBWAY METRO PLATFORM & 3-CAR TRAIN (at UNDER_GRID_Y)
  // =========================================================================
  const metroPlatform = new THREE.Group();
  metroPlatform.position.set(0, UNDER_GRID_Y, -14.8);
  const tubeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.35, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }),
  );
  tubeDeck.position.set(0, 0.18, 2.2);
  metroPlatform.add(tubeDeck);

  // Glowing crimson Red Line third-rail & safety strip
  const thirdRail = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.12, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.5 }),
  );
  thirdRail.position.set(0, 0.12, -1.1);
  metroPlatform.add(thirdRail);

  const vaultMetroSignTex = makeCanvasSign('0xDEADBEEF VAULT PLATFORM', 'RED LINE METRO · EVERY 20 MIN', '#1e1b4b', '#f43f5e');
  const vaultMetroSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.5),
    new THREE.MeshBasicMaterial({ map: vaultMetroSignTex }),
  );
  vaultMetroSign.position.set(0, 3.4, 3.6);
  metroPlatform.add(vaultMetroSign);
  root.add(metroPlatform);

  const subwayGroup = new THREE.Group();
  const redMetroMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.4 });
  for (let m = -1; m <= 1; m++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.75, 4.1), silverMat);
    car.position.set(0, 1.0, m * 4.4);
    subwayGroup.add(car);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 4.14), redMetroMat);
    band.position.set(0, 0.65, m * 4.4);
    subwayGroup.add(band);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.55, 3.5), trainWinMat);
    win.position.set(0, 1.25, m * 4.4);
    subwayGroup.add(win);
  }
  root.add(subwayGroup);

  // =========================================================================
  // 6. GOLD LINE BOARDWALK TRAM SHUTTLE
  // =========================================================================
  const tramGroup = new THREE.Group();
  const tramBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.65, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.25 }),
  );
  tramBody.position.y = 0.95;
  tramBody.castShadow = true;
  tramGroup.add(tramBody);
  const tramRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.28, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 }),
  );
  tramRoof.position.y = 1.9;
  tramGroup.add(tramRoof);
  const tramWins = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.52, 2.9), trainWinMat);
  tramWins.position.y = 1.18;
  tramGroup.add(tramWins);
  root.add(tramGroup);

  // =========================================================================
  // 7. HARBORBLOCK SEAPLANE FLOAT DOCK (24, -24), FROSTSPIRE ICE STRIP (92, -24) & AMPHIBIOUS SEAPLANE
  // =========================================================================
  const cedarMat = new THREE.MeshStandardMaterial({ color: 0x9a6b42, roughness: 0.82 });
  const dockGroup = new THREE.Group();
  dockGroup.position.set(24, 0.1, -24);
  const floatDeck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.36, 4.4), cedarMat);
  floatDeck.position.y = 0.22;
  dockGroup.add(floatDeck);
  const dockSignTex = makeCanvasSign('SEAPLANE FLOAT DOCK', 'FLIGHT HB-402 · HARBOR AIR', '#0c4a6e', '#38bdf8');
  const dockSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.15),
    new THREE.MeshBasicMaterial({ map: dockSignTex }),
  );
  dockSign.position.set(0, 2.35, -1.9);
  dockGroup.add(dockSign);

  // Animated Orange/White Airport Windsock
  const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8), darkSteelMat);
  sockPole.position.set(-3.4, 1.6, -1.5);
  dockGroup.add(sockPole);
  const windsock = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 1.25, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide, roughness: 0.65 }),
  );
  windsock.rotation.z = -Math.PI / 2;
  windsock.position.set(-2.75, 3.05, -1.5);
  dockGroup.add(windsock);
  root.add(dockGroup);

  // Frostspire Ice Airstrip (FSX) at (92, -24)
  const iceStrip = new THREE.Group();
  iceStrip.position.set(92, 0.25, -24);
  const runway = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 0.22, 4.6),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }),
  );
  iceStrip.add(runway);
  for (let bx = -4; bx <= 4; bx += 2) {
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    beacon.position.set(bx, 0.24, 2.1);
    iceStrip.add(beacon);
  }
  root.add(iceStrip);

  // Amphibious Twin-Prop Pontoon Seaplane (Flight CTA-402)
  const seaplaneGroup = new THREE.Group();
  const planeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.3 });
  const planeTealMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.35 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.38, 4.6, 12), planeWhiteMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.y = 1.05;
  fuselage.castShadow = true;
  seaplaneGroup.add(fuselage);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 10), glassMat);
  cockpit.scale.set(0.95, 0.72, 1.45);
  cockpit.position.set(0, 1.28, 1.2);
  seaplaneGroup.add(cockpit);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 1.25), planeWhiteMat);
  wing.position.set(0, 1.52, 0.2);
  wing.castShadow = true;
  seaplaneGroup.add(wing);

  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(7.22, 0.16, 0.32), planeTealMat);
  wingStripe.position.set(0, 1.52, 0.2);
  seaplaneGroup.add(wingStripe);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.9), planeTealMat);
  tailFin.position.set(0, 1.72, -1.95);
  seaplaneGroup.add(tailFin);

  const tailHoriz = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.65), planeWhiteMat);
  tailHoriz.position.set(0, 1.42, -2.0);
  seaplaneGroup.add(tailHoriz);

  // Twin Amphibious Pontoons
  for (const px of [-0.95, 0.95]) {
    const pontoon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 3.8, 10), planeTealMat);
    pontoon.rotation.x = Math.PI / 2;
    pontoon.position.set(px, 0.24, 0.25);
    seaplaneGroup.add(pontoon);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.18), darkSteelMat);
    strut.position.set(px * 0.8, 0.72, 0.25);
    seaplaneGroup.add(strut);
  }

  // Twin Spinning Propellers
  const propMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const buildProp = (x: number): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(x, 1.52, 0.92);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.05), propMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.05), propMat);
    p.add(bladeA, bladeB);
    return p;
  };
  const seaplanePropL = buildProp(-1.75);
  const seaplanePropR = buildProp(1.75);
  seaplaneGroup.add(seaplanePropL, seaplanePropR);

  // Wingtip Nav Strobes (Red Left, Green Right)
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  navL.position.set(-3.6, 1.54, 0.2);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  navR.position.set(3.6, 1.54, 0.2);
  seaplaneGroup.add(navL, navR);
  root.add(seaplaneGroup);

  // =========================================================================
  // 8. WINTER SOLSTICE / HOLIDAY EVE FESTIVAL LANTERN GARLANDS (World Mirror!)
  // =========================================================================
  const holidayLanternsGroup = new THREE.Group();
  const lanternColors = [0xf59e0b, 0xef4444, 0x2dd4bf, 0xfde047];
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const lx = -14 + t * 28;
    const lz = -16 + Math.sin(t * Math.PI) * 6;
    const ly = 5.4 - Math.sin(t * Math.PI) * 0.9;
    const mat = new THREE.MeshStandardMaterial({
      color: lanternColors[i % lanternColors.length],
      emissive: lanternColors[i % lanternColors.length],
      emissiveIntensity: 1.8,
      roughness: 0.3,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), mat);
    orb.position.set(lx, ly, lz);
    holidayLanternsGroup.add(orb);
  }
  root.add(holidayLanternsGroup);

  // =========================================================================
  // 9. 3D PIER SPLIT-FLAP DEPARTURE BOARD AT HARBORBLOCK EAST FERRY PIER (x=22.6, z=5.2)
  // =========================================================================
  const pierBoardGroup = new THREE.Group();
  pierBoardGroup.position.set(22.6, 0.35, 5.15);
  pierBoardGroup.rotation.y = -0.35; // Angled clearly toward arriving street travelers & harbor view

  // Twin steel H-frame stanchions + brass cornice + warm backlit hood
  for (const sx of [-2.05, 2.05]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.22), darkSteelMat);
    post.position.set(sx, 1.8, 0);
    post.castShadow = true;
    pierBoardGroup.add(post);
  }
  const boardCabinet = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.25, 0.32), darkSteelMat);
  boardCabinet.position.set(0, 2.55, 0);
  boardCabinet.castShadow = true;
  pierBoardGroup.add(boardCabinet);

  const brassCornice = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.14, 0.44),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.38, metalness: 0.6 }),
  );
  brassCornice.position.set(0, 3.72, 0.04);
  pierBoardGroup.add(brassCornice);

  const hoodLamp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.14), warmGlowMat);
  hoodLamp.position.set(0, 3.62, 0.28);
  pierBoardGroup.add(hoodLamp);

  // Live CanvasTexture for mechanical Solari Split-Flap characters
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 1024;
  boardCanvas.height = 512;
  const boardCtx = boardCanvas.getContext('2d');
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;

  const boardFaceMat = new THREE.MeshStandardMaterial({
    map: boardTex,
    emissiveMap: boardTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    roughness: 0.45,
  });
  // Double-sided readable face (front + rear)
  const frontPanel = new THREE.Mesh(new THREE.PlaneGeometry(4.18, 2.05), boardFaceMat);
  frontPanel.position.set(0, 2.55, 0.17);
  pierBoardGroup.add(frontPanel);
  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(4.18, 2.05), boardFaceMat);
  backPanel.position.set(0, 2.55, -0.17);
  backPanel.rotation.y = Math.PI;
  pierBoardGroup.add(backPanel);

  root.add(pierBoardGroup);

  let lastBoardSignature = '';
  const updatePierBoardTexture = (
    rows: PierDepartureRow[],
    formattedTime: string,
    modeLabel: string,
  ): void => {
    if (!boardCtx) return;
    const sig = `${formattedTime}|${modeLabel}|${rows
      .map((r) => `${r.id}:${r.destination}:${r.scheduledTime}:${r.countdownMinutes}:${r.status}`)
      .join('|')}`;
    if (sig === lastBoardSignature) return;
    lastBoardSignature = sig;

    // Charcoal Solari frame
    boardCtx.fillStyle = '#090d16';
    boardCtx.fillRect(0, 0, 1024, 512);
    boardCtx.strokeStyle = '#f59e0b';
    boardCtx.lineWidth = 8;
    boardCtx.strokeRect(8, 8, 1008, 496);

    // Header band
    boardCtx.fillStyle = '#111a2b';
    boardCtx.fillRect(16, 16, 992, 82);
    boardCtx.fillStyle = '#fbbf24';
    boardCtx.font = 'bold 34px monospace';
    boardCtx.textAlign = 'left';
    boardCtx.fillText('PIER 1 · HARBOR FERRY DEPARTURES', 36, 68);

    // Right clock tile
    boardCtx.fillStyle = '#05080f';
    boardCtx.fillRect(722, 28, 270, 56);
    boardCtx.strokeStyle = '#38bdf8';
    boardCtx.lineWidth = 2;
    boardCtx.strokeRect(722, 28, 270, 56);
    boardCtx.fillStyle = '#f8fafc';
    boardCtx.font = 'bold 28px monospace';
    boardCtx.textAlign = 'center';
    boardCtx.fillText(`${formattedTime} ${modeLabel}`, 857, 65);

    // Column titles
    boardCtx.fillStyle = '#94a3b8';
    boardCtx.font = 'bold 20px monospace';
    boardCtx.textAlign = 'left';
    boardCtx.fillText('ROUTE', 36, 132);
    boardCtx.fillText('DESTINATION', 288, 132);
    boardCtx.fillText('DEP', 586, 132);
    boardCtx.fillText('IN', 706, 132);
    boardCtx.fillText('STATUS', 816, 132);

    // Split-flap departure rows
    rows.slice(0, 3).forEach((row, idx) => {
      const ry = 152 + idx * 112;
      boardCtx.fillStyle = '#121b2b';
      boardCtx.fillRect(24, ry, 976, 94);
      // Mechanical horizontal split-flap center line across entire row
      boardCtx.fillStyle = 'rgba(0,0,0,0.45)';
      boardCtx.fillRect(24, ry + 46, 976, 3);

      boardCtx.fillStyle = '#fde68a';
      boardCtx.font = 'bold 25px monospace';
      boardCtx.textAlign = 'left';
      boardCtx.fillText(row.routeName.toUpperCase().slice(0, 14), 38, ry + 57);

      boardCtx.fillStyle = '#f8fafc';
      boardCtx.font = 'bold 22px monospace';
      boardCtx.fillText(row.destination.toUpperCase().slice(0, 19), 288, ry + 56);

      // Scheduled HH:MM flap tile
      boardCtx.fillStyle = '#05080f';
      boardCtx.fillRect(576, ry + 20, 108, 54);
      boardCtx.fillStyle = '#ffffff';
      boardCtx.font = 'bold 28px monospace';
      boardCtx.textAlign = 'center';
      boardCtx.fillText(row.scheduledTime, 630, ry + 57);

      // Countdown flap tile
      boardCtx.fillStyle = '#05080f';
      boardCtx.fillRect(696, ry + 20, 96, 54);
      boardCtx.fillStyle = '#38bdf8';
      boardCtx.font = 'bold 26px monospace';
      boardCtx.fillText(row.countdownMinutes <= 0 ? 'NOW' : `${row.countdownMinutes}m`, 744, ry + 56);

      // Status flap tile
      const statusBg =
        row.status === 'BOARDING'
          ? '#10b981'
          : row.status === 'ARRIVING'
            ? '#f59e0b'
            : row.status === 'DEPARTED'
              ? '#f43f5e'
              : '#0ea5e9';
      boardCtx.fillStyle = statusBg;
      boardCtx.fillRect(808, ry + 20, 178, 54);
      boardCtx.fillStyle = '#090d16';
      boardCtx.font = 'bold 24px monospace';
      boardCtx.fillText(row.status, 897, ry + 56);
    });

    boardTex.needsUpdate = true;
  };

  return {
    root,
    amtrakGroup,
    subwayGroup,
    tramGroup,
    seaplaneGroup,
    seaplanePropL,
    seaplanePropR,
    windsock,
    holidayLanternsGroup,
    unionStationPos: new THREE.Vector3(-6, 0.4, -24),
    seaplaneDockPos: new THREE.Vector3(24, 0.4, -24),
    ferryPierPos: new THREE.Vector3(22.6, 0.45, 7.2),
    updatePierBoardTexture,
  };
}
