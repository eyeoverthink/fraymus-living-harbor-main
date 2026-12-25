import type {
  BoatEntity,
  CarEntity,
  CitizenEntity,
  CoinEntity,
  LighthouseEntity,
  MarioPropEntity,
  PlacedBlock,
  ShopEntity,
  ShopKind,
  TreeEntity,
  WorldSaveData,
} from './types.ts';

import {
  FROSTSPIRE_CENTER_X,
  bridgeHeightAt,
  createDefaultCityClimates,
  getCityCenter,
  isOnBridge,
  type CityId,
} from './multiCityWorld.ts';
import { BOARDWALK_BOUNDS, isPointOnBoardwalkPier } from './duetMerger.ts';
import { isOnFjordShore } from '../shared/fjordPlace.ts';

export const SAVE_STORAGE_KEY = 'harborblock_city_save_v1';
/** The city keeps itself here while you play. The save you make by hand stays yours, in its own place. */
export const AUTO_SAVE_STORAGE_KEY = 'harborblock_city_auto_v1';
export const ISLAND_RADIUS = 30;
export const ROAD_LOOP_RADIUS = 14;
export const ROAD_HALF_WIDTH = 2.4;

export type TerrainZone = 'road' | 'plaza' | 'city_lot' | 'coast' | 'water';

function classifySingleCityIsland(
  lx: number,
  lz: number,
  baySide: 'east' | 'west',
): TerrainZone {
  const dist = Math.hypot(lx, lz);
  const inBay = baySide === 'east'
    ? lx > 14 && Math.abs(lz) < 16 && dist > 19
    : lx < -14 && Math.abs(lz) < 16 && dist > 19;
  const effectiveCoast = inBay ? 19.5 : 27.5;

  if (dist > effectiveCoast) return 'water';
  if (dist > effectiveCoast - 4.2) return 'coast';

  const ax = Math.abs(lx);
  const az = Math.abs(lz);
  const onHorizontalRoad =
    az >= ROAD_LOOP_RADIUS - ROAD_HALF_WIDTH &&
    az <= ROAD_LOOP_RADIUS + ROAD_HALF_WIDTH &&
    ax <= ROAD_LOOP_RADIUS + ROAD_HALF_WIDTH;
  const onVerticalRoad =
    ax >= ROAD_LOOP_RADIUS - ROAD_HALF_WIDTH &&
    ax <= ROAD_LOOP_RADIUS + ROAD_HALF_WIDTH &&
    az <= ROAD_LOOP_RADIUS + ROAD_HALF_WIDTH;
  const onCrossRoad = Math.abs(lz) <= 2.1 && ax <= ROAD_LOOP_RADIUS + 4;

  if (onHorizontalRoad || onVerticalRoad || onCrossRoad) {
    return 'road';
  }
  if (dist < 6.5) return 'plaza';
  return 'city_lot';
}

/**
 * Pure terrain classification for our interconnected two-city coastal world:
 * - Harborblock Bay at (0, 0) with east bay cove
 * - Grand Strait Suspension Bridge connecting (17, 0) <-> (59, 0)
 * - Frostspire Crossing at (76, 0) with west harbor cove
 */
export function getTerrainZone(x: number, z: number): TerrainZone {
  if (isOnBridge(x, z)) {
    return 'road';
  }
  if (isPointOnBoardwalkPier(x, z)) {
    return 'plaza';
  }

  const hbZone = classifySingleCityIsland(x, z, 'east');
  if (hbZone !== 'water') return hbZone;

  const fsZone = classifySingleCityIsland(x - FROSTSPIRE_CENTER_X, z, 'west');
  if (fsZone !== 'water') return fsZone;

  if (isOnFjordShore(x, z)) return 'city_lot';
  return 'water';
}

/**
 * Deterministic ground elevation so every building, tree, lighthouse, citizen, car,
 * bridge traveler, boardwalk visitor, and block sits flush across both cities and the Suspension Bridge.
 */
export function groundHeightAt(x: number, z: number): number {
  if (isOnBridge(x, z)) {
    return bridgeHeightAt(x);
  }
  if (isPointOnBoardwalkPier(x, z)) {
    return BOARDWALK_BOUNDS.deckY;
  }
  const zone = getTerrainZone(x, z);
  if (zone === 'water') return -0.35;
  if (zone === 'coast') {
    const distHb = Math.hypot(x, z);
    const distFs = Math.hypot(x - FROSTSPIRE_CENTER_X, z);
    const dist = Math.min(distHb, distFs);
    const t = Math.max(0, Math.min(1, (27.5 - dist) / 4.2));
    return -0.2 + t * 0.45;
  }
  if (zone === 'road') return 0.28;
  if (zone === 'plaza') return 0.34;
  return 0.32;
}

export function isOnLand(x: number, z: number): boolean {
  return getTerrainZone(x, z) !== 'water';
}

export function snapToGrid(value: number, step = 1.5): number {
  return Math.round(value / step) * step;
}

export function computeBlockStackY(
  blocks: Pick<PlacedBlock, 'x' | 'y' | 'z'>[],
  gx: number,
  gz: number,
  blockSize = 1.5,
): number {
  const base = groundHeightAt(gx, gz);
  let highestTop = base;
  for (const b of blocks) {
    if (Math.abs(b.x - gx) < 0.1 && Math.abs(b.z - gz) < 0.1) {
      const top = b.y + blockSize;
      if (top > highestTop) highestTop = top;
    }
  }
  return Number(highestTop.toFixed(3));
}

export function getShopIncomePerTick(shop: Pick<ShopEntity, 'kind' | 'level'>): number {
  const baseByKind: Record<ShopKind, number> = {
    cafe: 12,
    bakery: 15,
    pizzeria: 18,
    arcade: 22,
    tech: 25,
  };
  return Math.round(baseByKind[shop.kind] * (1 + (shop.level - 1) * 0.65));
}

export function getShopUpgradeCost(level: number): number {
  return Math.round(90 * Math.pow(1.65, level - 1));
}

export function stepCitizenNeeds(citizen: CitizenEntity, dt: number, visitedShopKind?: ShopKind | null): CitizenEntity {
  const clamp = (v: number) => Math.max(5, Math.min(100, v));
  let { mood, hunger, fun, energy } = citizen.needs;

  hunger = clamp(hunger - dt * 0.55);
  fun = clamp(fun - dt * 0.42);
  energy = clamp(energy - dt * 0.3);

  let activity = citizen.activity;

  if (visitedShopKind) {
    if (visitedShopKind === 'cafe') {
      energy = clamp(energy + 28);
      mood = clamp(mood + 18);
      activity = 'Sipping espresso';
    } else if (visitedShopKind === 'bakery' || visitedShopKind === 'pizzeria') {
      hunger = clamp(hunger + 38);
      mood = clamp(mood + 20);
      activity = visitedShopKind === 'bakery' ? 'Enjoying pastry' : 'Eating hot pizza';
    } else if (visitedShopKind === 'arcade') {
      fun = clamp(fun + 40);
      mood = clamp(mood + 22);
      activity = 'Playing arcade games';
    } else {
      fun = clamp(fun + 25);
      mood = clamp(mood + 16);
      activity = 'Browsing gadgets';
    }
  } else {
    const avg = (hunger + fun + energy) / 3;
    mood = clamp(mood + (avg - mood) * Math.min(1, dt * 0.25));
  }

  return {
    ...citizen,
    activity,
    needs: { mood, hunger, fun, energy },
  };
}

export function findOpenSpotFor(
  category: 'land' | 'coast' | 'water' | 'road',
  existingPoints: Array<{ x: number; z: number }>,
  rng: () => number = Math.random,
  targetCity: CityId = 'harborblock',
): { x: number; z: number } {
  const center = getCityCenter(targetCity);
  for (let attempt = 0; attempt < 90; attempt++) {
    let x = center.x;
    let z = center.z;
    if (category === 'water') {
      const angle = rng() * Math.PI * 2;
      const radius = 31 + rng() * 14;
      x = center.x + Math.cos(angle) * radius;
      z = center.z + Math.sin(angle) * radius;
      if (getTerrainZone(x, z) !== 'water') continue;
    } else if (category === 'coast') {
      const angle = rng() * Math.PI * 2;
      const radius = 23 + rng() * 4.2;
      x = center.x + Math.cos(angle) * radius;
      z = center.z + Math.sin(angle) * radius;
      if (getTerrainZone(x, z) !== 'coast') continue;
    } else if (category === 'road') {
      const side = Math.floor(rng() * 4);
      const t = (rng() * 2 - 1) * (ROAD_LOOP_RADIUS - 2);
      if (side === 0) { x = center.x + t; z = -ROAD_LOOP_RADIUS; }
      else if (side === 1) { x = center.x + t; z = ROAD_LOOP_RADIUS; }
      else if (side === 2) { x = center.x - ROAD_LOOP_RADIUS; z = t; }
      else { x = center.x + ROAD_LOOP_RADIUS; z = t; }
    } else {
      x = center.x + (rng() * 2 - 1) * 23;
      z = center.z + (rng() * 2 - 1) * 23;
      const zone = getTerrainZone(x, z);
      if (zone !== 'city_lot' && zone !== 'plaza') continue;
    }

    const minSpacing = category === 'water' ? 5.5 : category === 'coast' ? 5.0 : 3.2;
    const tooClose = existingPoints.some((p) => Math.hypot(p.x - x, p.z - z) < minSpacing);
    if (!tooClose) {
      return { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) };
    }
  }

  // Deterministic fallback inside chosen city
  if (category === 'water') return { x: center.x + (targetCity === 'frostspire' ? -34 : 35), z: 8 };
  if (category === 'coast') return { x: center.x + (targetCity === 'frostspire' ? -22 : 22), z: -13 };
  if (category === 'road') return { x: center.x, z: ROAD_LOOP_RADIUS };
  return { x: center.x - 8, z: -8 };
}

const CITIZEN_NAMES = [
  'Maya', 'Leo', 'Sora', 'Elena', 'Marco', 'Nadia', 'Theo', 'Hana', 'Devon', 'Clara', 'Jules', 'Owen',
];
const SHIRT_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#14b8a6', '#8b5cf6', '#f97316'];
const PANTS_COLORS = ['#1e293b', '#334155', '#475569', '#292524', '#1e3a5f'];
const HAIR_COLORS = ['#292524', '#78350f', '#b45309', '#f59e0b', '#1c1917', '#6b21a8'];

export function createCitizen(id: string, x: number, z: number, index = 0): CitizenEntity {
  return {
    id,
    name: CITIZEN_NAMES[index % CITIZEN_NAMES.length],
    x,
    z,
    targetX: x + (index % 2 === 0 ? 5 : -5),
    targetZ: z + (index % 3 === 0 ? 4 : -4),
    speed: 2.0 + (index % 3) * 0.35,
    shirtColor: SHIRT_COLORS[index % SHIRT_COLORS.length],
    pantsColor: PANTS_COLORS[index % PANTS_COLORS.length],
    hairColor: HAIR_COLORS[index % HAIR_COLORS.length],
    needs: {
      mood: 76 + (index * 5) % 20,
      hunger: 68 + (index * 7) % 25,
      fun: 70 + (index * 9) % 24,
      energy: 80 + (index * 3) % 18,
    },
    activity: 'Exploring Harborblock',
    targetShopId: null,
  };
}

export function createDefaultShopName(kind: ShopKind, count: number): string {
  const names: Record<ShopKind, string[]> = {
    cafe: ['Harbor Roast Cafe', 'Pier 9 Espresso', 'Lighthouse Brew'],
    bakery: ['Golden Crumb Bakery', 'Seaside Croissant', 'Cobble Oven'],
    pizzeria: ['Brick Oven Pizza', 'Mario Slice Co.', 'Marina Pizzeria'],
    arcade: ['Star Coin Arcade', 'Pixel Harbor', '8-Bit Plaza'],
    tech: ['Beacon Electronics', 'Voxel Lab Store', 'Harbor Tech'],
  };
  const list = names[kind];
  return list[count % list.length];
}

export function createStarterWorld(): WorldSaveData {
  const FX = FROSTSPIRE_CENTER_X;
  const trees: TreeEntity[] = [
    // Harborblock Bay temperate & coastal groves
    { id: 'tree-1', x: -7.5, z: -7.5, kind: 'oak', scale: 1.08, rotation: 0.4 },
    { id: 'tree-2', x: -10.5, z: -5.5, kind: 'pine', scale: 1.15, rotation: 1.1 },
    { id: 'tree-3', x: -8.5, z: 7.5, kind: 'oak', scale: 0.96, rotation: 2.2 },
    { id: 'tree-4', x: -19.5, z: -9.0, kind: 'pine', scale: 1.12, rotation: 0.9 },
    { id: 'tree-5', x: -20.5, z: 5.5, kind: 'pine', scale: 1.0, rotation: 1.8 },
    { id: 'tree-6', x: 7.5, z: 9.2, kind: 'oak', scale: 1.04, rotation: 2.9 },
    { id: 'tree-7', x: 18.5, z: -15.5, kind: 'palm', scale: 1.0, rotation: 0.5 },
    { id: 'tree-8', x: -3.2, z: -9.8, kind: 'sakura', scale: 1.05, rotation: 1.5 },
    // Frostspire Crossing alpine evergreen forest
    { id: 'tree-fs-1', x: FX - 8.5, z: -8.2, kind: 'pine', scale: 1.24, rotation: 0.3 },
    { id: 'tree-fs-2', x: FX + 9.2, z: -7.4, kind: 'pine', scale: 1.18, rotation: 1.2 },
    { id: 'tree-fs-3', x: FX - 9.4, z: 8.8, kind: 'pine', scale: 1.12, rotation: 2.1 },
    { id: 'tree-fs-4', x: FX + 19.2, z: -7.5, kind: 'pine', scale: 1.28, rotation: 0.7 },
    { id: 'tree-fs-5', x: FX + 18.8, z: 6.4, kind: 'pine', scale: 1.22, rotation: 1.9 },
    { id: 'tree-fs-6', x: FX + 16.5, z: 14.5, kind: 'pine', scale: 1.15, rotation: 2.6 },
    { id: 'tree-fs-7', x: FX - 16.5, z: -16.0, kind: 'pine', scale: 1.14, rotation: 0.5 },
    { id: 'tree-fs-8', x: FX + 4.5, z: -20.0, kind: 'pine', scale: 1.26, rotation: 1.4 },
  ];

  const lighthouses: LighthouseEntity[] = [
    { id: 'lh-1', x: 21.5, z: -13.5, rotation: -0.6 },
    { id: 'lh-fs-1', x: FX - 20.5, z: -14.2, rotation: 0.6 },
  ];

  const boats: BoatEntity[] = [
    { id: 'boat-1', kind: 'sailboat', orbitRadius: 29.5, orbitCenterX: 3.5, orbitCenterZ: 1.5, angle: 0.42, speed: 0.14, color: '#e11d48' },
    { id: 'boat-2', kind: 'tugboat', orbitRadius: 31.5, orbitCenterX: 2.5, orbitCenterZ: 0.5, angle: 0.98, speed: -0.1, color: '#f59e0b' },
    { id: 'boat-3', kind: 'yacht', orbitRadius: 30.0, orbitCenterX: 2.0, orbitCenterZ: 1.0, angle: -0.22, speed: 0.16, color: '#0ea5e9' },
    // Frostspire Harbor & Strait fleet
    { id: 'boat-fs-1', kind: 'sailboat', orbitRadius: 31.0, orbitCenterX: FX, orbitCenterZ: 0, angle: 0.6, speed: 0.13, color: '#38bdf8' },
    { id: 'boat-fs-2', kind: 'tugboat', orbitRadius: 33.5, orbitCenterX: FX, orbitCenterZ: 0, angle: 2.4, speed: -0.11, color: '#f97316' },
    { id: 'boat-fs-3', kind: 'yacht', orbitRadius: 30.5, orbitCenterX: FX, orbitCenterZ: 0, angle: -1.1, speed: 0.15, color: '#10b981' },
  ];

  const shops: ShopEntity[] = [
    // Harborblock Bay shops
    { id: 'shop-1', name: 'Harbor Roast Cafe', kind: 'cafe', x: -6.5, z: -6.2, rotation: Math.PI / 2, level: 1, storedCash: 24, visitors: 3 },
    { id: 'shop-2', name: 'Golden Crumb Bakery', kind: 'bakery', x: 6.5, z: -6.5, rotation: -Math.PI / 2, level: 1, storedCash: 30, visitors: 4 },
    { id: 'shop-3', name: 'Star Coin Arcade', kind: 'arcade', x: -6.5, z: 6.5, rotation: 0, level: 1, storedCash: 42, visitors: 5 },
    { id: 'shop-4', name: 'Brick Oven Pizza', kind: 'pizzeria', x: 7.0, z: 5.8, rotation: Math.PI, level: 1, storedCash: 36, visitors: 3 },
    // Frostspire Crossing Nordic businesses
    { id: 'shop-fs-1', name: 'Glacier Bean Roastery', kind: 'cafe', x: FX - 6.8, z: -6.5, rotation: Math.PI / 2, level: 1, storedCash: 28, visitors: 4 },
    { id: 'shop-fs-2', name: 'Nordic Hearth Bakery', kind: 'bakery', x: FX + 6.8, z: -6.5, rotation: -Math.PI / 2, level: 1, storedCash: 34, visitors: 4 },
    { id: 'shop-fs-3', name: 'Fjord Pixel Arcade', kind: 'arcade', x: FX - 6.8, z: 6.8, rotation: 0, level: 1, storedCash: 46, visitors: 5 },
    { id: 'shop-fs-4', name: 'Alpine Tech Outfitters', kind: 'tech', x: FX + 7.2, z: 6.2, rotation: Math.PI, level: 1, storedCash: 52, visitors: 3 },
  ];

  const blocks: PlacedBlock[] = [
    { id: 'blk-1', x: -3, y: 0.34, z: -4.5, material: 'brick' },
    { id: 'blk-2', x: -1.5, y: 0.34, z: -4.5, material: 'brick' },
    { id: 'blk-3', x: -3, y: 1.84, z: -4.5, material: 'glass' },
    // Nordic ice-and-timber lookout blocks in Frostspire
    { id: 'blk-fs-1', x: FX + 3, y: 0.34, z: -4.5, material: 'stone' },
    { id: 'blk-fs-2', x: FX + 3, y: 1.84, z: -4.5, material: 'glass' },
  ];

  const citizens: CitizenEntity[] = [
    // Harborblock Bay residents
    createCitizen('cit-1', -2.5, 4.2, 0),
    createCitizen('cit-2', 4.5, -3.5, 1),
    createCitizen('cit-3', -4.2, -3.8, 2),
    createCitizen('cit-4', 3.5, 5.0, 3),
    createCitizen('cit-5', 9.2, -8.5, 4),
    createCitizen('cit-6', -9.0, 4.0, 5),
    // Frostspire Crossing residents
    { ...createCitizen('cit-fs-1', FX - 3.0, 4.5, 6), activity: 'Exploring Frostspire' },
    { ...createCitizen('cit-fs-2', FX + 4.8, -3.2, 7), activity: 'Warming up at Glacier Bean' },
    { ...createCitizen('cit-fs-3', FX - 5.2, -4.0, 8), activity: 'Watching the Strait Ferry' },
    { ...createCitizen('cit-fs-4', FX + 3.2, 5.4, 9), activity: 'Strolling Clocktower Square' },
    { ...createCitizen('cit-fs-5', FX + 10.0, -7.5, 10), activity: 'Visiting Aurora Observatory' },
  ];

  const cars: CarEntity[] = [
    // Harborblock Bay vehicles
    { id: 'car-hero', x: -8.6, z: 14.6, heading: 0, speed: 0, color: '#ef4444', kind: 'coupe', isTraffic: false, laneSign: 1 },
    { id: 'car-taxi-1', x: 14, z: 0, heading: Math.PI / 2, speed: 5.4, color: '#facc15', kind: 'taxi', isTraffic: true, laneSign: 1 },
    { id: 'car-truck-1', x: -14, z: 2, heading: -Math.PI / 2, speed: 4.5, color: '#0284c7', kind: 'truck', isTraffic: true, laneSign: -1 },
    // Frostspire Crossing & Bridge Express vehicles
    { id: 'car-fs-hero', x: FX, z: 14, heading: -Math.PI / 2, speed: 0, color: '#38bdf8', kind: 'coupe', isTraffic: false, laneSign: 1 },
    { id: 'car-fs-taxi', x: FX - 14, z: 0, heading: Math.PI / 2, speed: 5.2, color: '#f97316', kind: 'taxi', isTraffic: true, laneSign: 1 },
    { id: 'car-bridge-shuttle', x: 34, z: 0, heading: Math.PI / 2, speed: 5.6, color: '#10b981', kind: 'truck', isTraffic: true, laneSign: 1 },
  ];

  const marioProps: MarioPropEntity[] = [
    { id: 'pipe-1', kind: 'warp_pipe', x: -10.5, y: groundHeightAt(-10.5, 10.5), z: 10.5, pairIndex: 0 },
    { id: 'pipe-2', kind: 'warp_pipe', x: 19.0, y: groundHeightAt(19.0, 4.5), z: 4.5, pairIndex: 0 },
    // Inter-city warp pipe pair connecting Harborblock Plaza directly to Frostspire Crossing!
    { id: 'pipe-fs-1', kind: 'warp_pipe', x: FX - 10.5, y: groundHeightAt(FX - 10.5, 10.5), z: 10.5, pairIndex: 1 },
    { id: 'pipe-fs-2', kind: 'warp_pipe', x: FX + 10.5, y: groundHeightAt(FX + 10.5, -10.5), z: -10.5, pairIndex: 1 },
    { id: 'qblk-1', kind: 'question_block', x: 1.1, y: groundHeightAt(1.1, -4.2), z: -4.2, used: false },
    { id: 'qblk-2', kind: 'question_block', x: 3.1, y: groundHeightAt(3.1, -4.2), z: -4.2, used: false },
    { id: 'qblk-fs-1', kind: 'question_block', x: FX + 1.1, y: groundHeightAt(FX + 1.1, -4.2), z: -4.2, used: false },
    { id: 'qblk-fs-2', kind: 'question_block', x: FX + 3.1, y: groundHeightAt(FX + 3.1, -4.2), z: -4.2, used: false },
    { id: 'jpad-1', kind: 'jump_pad', x: 4.5, y: groundHeightAt(4.5, 3.2), z: 3.2 },
    { id: 'jpad-fs-1', kind: 'jump_pad', x: FX - 4.5, y: groundHeightAt(FX - 4.5, 3.2), z: 3.2 },
  ];

  return {
    version: 1,
    savedAt: new Date().toISOString(),
    cityName: 'Harborblock Archipelago',
    cash: 650,
    coins: 0,
    atmosphere: {
      weather: 'clear',
      timeOfDay: 'sunset',
      season: 'summer',
    },
    cityClimates: createDefaultCityClimates(),
    blocks,
    trees,
    lighthouses,
    boats,
    shops,
    citizens,
    cars,
    marioProps,
  };
}

export function createStarterCoins(): CoinEntity[] {
  const FX = FROSTSPIRE_CENTER_X;
  const coords: Array<[number, number, number]> = [
    [0, 1.35, 3.5],
    [2.5, 1.35, 3.5],
    [-2.5, 1.35, 3.5],
    [0, 1.35, 12.6],
    [9.5, 1.35, 0],
    [-9.5, 1.35, 0],
    [17.5, 1.35, -8.5],
    [-16.5, 1.35, 8.5],
    [4.5, 3.4, 3.2],
    [14.0, 1.35, 14.0],
    // Suspension Bridge golden arch coin trail
    [28.0, bridgeHeightAt(28.0) + 1.15, 0],
    [33.0, bridgeHeightAt(33.0) + 1.15, 0],
    [38.0, bridgeHeightAt(38.0) + 1.15, 0],
    [43.0, bridgeHeightAt(43.0) + 1.15, 0],
    [48.0, bridgeHeightAt(48.0) + 1.15, 0],
    // Frostspire Crossing coins
    [FX, 1.35, 4.2],
    [FX + 3.0, 1.35, 4.2],
    [FX - 3.0, 1.35, 4.2],
    [FX + 14.0, 1.35, 0],
    [FX, 1.35, -14.0],
  ];
  return coords.map(([x, y, z], idx) => ({
    id: `coin-${idx + 1}`,
    x,
    y,
    z,
    collected: false,
    respawnTimer: 0,
  }));
}

export function serializeWorld(data: WorldSaveData): string {
  return JSON.stringify({ ...data, version: 1, savedAt: new Date().toISOString() });
}

export function deserializeWorld(raw: string | null): WorldSaveData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WorldSaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.atmosphere || !Array.isArray(parsed.shops) || !Array.isArray(parsed.trees)) {
      return null;
    }
    const fallback = createStarterWorld();
    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : fallback.savedAt,
      cityName: typeof parsed.cityName === 'string' ? parsed.cityName : fallback.cityName,
      cash: typeof parsed.cash === 'number' && Number.isFinite(parsed.cash) ? parsed.cash : fallback.cash,
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? parsed.coins : 0,
      atmosphere: {
        weather: parsed.atmosphere.weather ?? fallback.atmosphere.weather,
        timeOfDay: parsed.atmosphere.timeOfDay ?? fallback.atmosphere.timeOfDay,
        season: parsed.atmosphere.season ?? fallback.atmosphere.season,
      },
      cityClimates: parsed.cityClimates ?? fallback.cityClimates,
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : fallback.blocks,
      trees: parsed.trees,
      lighthouses: Array.isArray(parsed.lighthouses) ? parsed.lighthouses : fallback.lighthouses,
      boats: Array.isArray(parsed.boats) ? parsed.boats : fallback.boats,
      shops: parsed.shops,
      citizens: Array.isArray(parsed.citizens) ? parsed.citizens : fallback.citizens,
      cars: Array.isArray(parsed.cars) ? parsed.cars : fallback.cars,
      marioProps: Array.isArray(parsed.marioProps) ? parsed.marioProps : fallback.marioProps,
    };
  } catch {
    return null;
  }
}

/** The city to go on with after a reload: whichever of the two saves is newer. */
export function newestCity(byHand: string | null, byItself: string | null): WorldSaveData | null {
  const hand = deserializeWorld(byHand);
  const auto = deserializeWorld(byItself);
  if (!hand || !auto) return hand ?? auto;
  return (Date.parse(auto.savedAt) || 0) >= (Date.parse(hand.savedAt) || 0) ? auto : hand;
}
