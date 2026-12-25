/**
 * Multi-City World Architecture & Regional Climate Engine (pure logic — zero Three.js/DOM).
 * Connects Harborblock Bay (Temperate Coastal) and Frostspire Crossing (Nordic Alpine)
 * via the Grand Strait Suspension Bridge and Inter-City Commuter Ferries.
 */

import {
  HARBORBLOCK_LANDMARKS,
  computeArrivalPose,
  type StreetLandmark,
} from './firstStreetCore.ts';
import { FJORD } from '../shared/fjordPlace.ts';
import type { SeasonType, TimeOfDay, WeatherType } from './types.ts';

export type WorldArrivalPose = ReturnType<typeof computeArrivalPose>;

export type CityId = 'san_francisco' | 'oakland' | 'berkeley' | 'silicon_valley' | 'harborblock' | 'frostspire';

export interface CityClimateState {
  cityId: CityId;
  weather: WeatherType;
  season: SeasonType;
  timeOfDay: TimeOfDay;
  temperatureC: number;
}

export interface CityDefinition {
  id: CityId;
  name: string;
  shortName: string;
  biome: string;
  centerX: number;
  centerZ: number;
  islandRadius: number;
  roadLoopRadius: number;
  defaultWeather: WeatherType;
  defaultSeason: SeasonType;
  baseTempC: number;
  skyTintRgb: [number, number, number];
  waterHex: number;
  accentHex: string;
}

export const HARBORBLOCK_CENTER_X = 0;
export const FROSTSPIRE_CENTER_X = 76;

export const WORLD_CITIES: Record<CityId, CityDefinition> = {
  san_francisco: {
    id: 'san_francisco',
    name: 'San Francisco Bay',
    shortName: 'San Francisco',
    biome: 'Coastal Hills & Financial Metropolis',
    centerX: 0,
    centerZ: 0,
    islandRadius: 28.0,
    roadLoopRadius: 14,
    defaultWeather: 'clear',
    defaultSeason: 'summer',
    baseTempC: 20,
    skyTintRgb: [1.0, 0.98, 0.94],
    waterHex: 0x0c4a6e,
    accentHex: '#f59e0b',
  },
  oakland: {
    id: 'oakland',
    name: 'Oakland & East Bay',
    shortName: 'Oakland',
    biome: 'Port & Arts Harbor',
    centerX: 45,
    centerZ: 0,
    islandRadius: 26.0,
    roadLoopRadius: 14,
    defaultWeather: 'clear',
    defaultSeason: 'summer',
    baseTempC: 23,
    skyTintRgb: [1.0, 1.0, 1.0],
    waterHex: 0x0e6b8c,
    accentHex: '#38bdf8',
  },
  berkeley: {
    id: 'berkeley',
    name: 'Berkeley Hills',
    shortName: 'Berkeley',
    biome: 'University & Redwood Ridge',
    centerX: 45,
    centerZ: -28,
    islandRadius: 22.0,
    roadLoopRadius: 12,
    defaultWeather: 'clear',
    defaultSeason: 'summer',
    baseTempC: 21,
    skyTintRgb: [0.95, 1.0, 0.96],
    waterHex: 0x075985,
    accentHex: '#34d399',
  },
  silicon_valley: {
    id: 'silicon_valley',
    name: 'Silicon Valley / San Jose',
    shortName: 'Silicon Valley',
    biome: 'Tech Innovation Hub & Valley',
    centerX: 10,
    centerZ: 55,
    islandRadius: 26.0,
    roadLoopRadius: 14,
    defaultWeather: 'clear',
    defaultSeason: 'summer',
    baseTempC: 27,
    skyTintRgb: [1.0, 0.96, 0.90],
    waterHex: 0x0284c7,
    accentHex: '#ec4899',
  },
  harborblock: {
    id: 'harborblock',
    name: 'Harborblock Bay',
    shortName: 'Harborblock',
    biome: 'Temperate Coastal Metropolis',
    centerX: HARBORBLOCK_CENTER_X,
    centerZ: 0,
    islandRadius: 27.5,
    roadLoopRadius: 14,
    defaultWeather: 'clear',
    defaultSeason: 'summer',
    baseTempC: 22,
    skyTintRgb: [1.0, 1.0, 1.0],
    waterHex: 0x0e6b8c,
    accentHex: '#f59e0b',
  },
  frostspire: {
    id: 'frostspire',
    name: 'Frostspire Crossing',
    shortName: 'Frostspire',
    biome: 'Nordic Alpine Harbor',
    centerX: FROSTSPIRE_CENTER_X,
    centerZ: 0,
    islandRadius: 27.5,
    roadLoopRadius: 14,
    defaultWeather: 'snow',
    defaultSeason: 'winter',
    baseTempC: -2,
    skyTintRgb: [0.85, 0.93, 1.08],
    waterHex: 0x0c4a6e,
    accentHex: '#38bdf8',
  },
};

export const BRIDGE_SPEC = {
  xStart: 17.0,
  xEnd: 59.0,
  zCenter: 0,
  halfWidth: 3.25,
  baseDeckY: 0.30,
  peakDeckY: 2.85,
  towerXs: [27.5, 48.5] as readonly [number, number],
  towerHeight: 15.8,
  roadWidth: 4.8,
} as const;

export function isOnBridge(x: number, z: number): boolean {
  return (
    x >= BRIDGE_SPEC.xStart &&
    x <= BRIDGE_SPEC.xEnd &&
    Math.abs(z - BRIDGE_SPEC.zCenter) <= BRIDGE_SPEC.halfWidth
  );
}

/**
 * Smooth suspension bridge deck profile: meets Harborblock and Frostspire cross-avenues
 * flush at y = 0.30m and arches gracefully up to y = 2.85m over the central shipping strait
 * so boats and ferries pass cleanly underneath.
 */
export function bridgeHeightAt(x: number): number {
  const span = BRIDGE_SPEC.xEnd - BRIDGE_SPEC.xStart;
  const u = Math.max(0, Math.min(1, (x - BRIDGE_SPEC.xStart) / span));
  const arch = Math.pow(Math.sin(u * Math.PI), 1.35);
  return Number((BRIDGE_SPEC.baseDeckY + (BRIDGE_SPEC.peakDeckY - BRIDGE_SPEC.baseDeckY) * arch).toFixed(3));
}

export function getCityAtPoint(x: number, _z = 0): CityId {
  return x >= (HARBORBLOCK_CENTER_X + FROSTSPIRE_CENTER_X) / 2 ? 'frostspire' : 'harborblock';
}

export function getCityCenter(cityId: CityId): { x: number; z: number } {
  const def = WORLD_CITIES[cityId];
  return { x: def.centerX, z: def.centerZ };
}

/**
 * Smoothstep blend weight across the East Strait:
 * 0.0 inside Harborblock Bay (x <= 24), smoothly interpolating across the bridge,
 * 1.0 inside Frostspire Crossing (x >= 52).
 */
export function computeClimateBlend(x: number): number {
  const t = Math.max(0, Math.min(1, (x - 24) / (52 - 24)));
  return t * t * (3 - 2 * t);
}

export function computeTemperatureC(
  cityId: CityId,
  weather: WeatherType,
  season: SeasonType,
  timeOfDay: TimeOfDay,
): number {
  let temp = WORLD_CITIES[cityId].baseTempC;

  // Season shift relative to city's natural baseline
  if (cityId === 'harborblock') {
    if (season === 'winter') temp -= 14;
    else if (season === 'autumn') temp -= 6;
    else if (season === 'spring' || season === 'sakura') temp -= 2;
  } else {
    // Frostspire is alpine; warmer seasons still stay brisk compared to Harborblock
    if (season === 'summer') temp += 11;
    else if (season === 'spring' || season === 'sakura') temp += 6;
    else if (season === 'autumn') temp += 3;
  }

  if (weather === 'snow') temp = Math.min(temp, cityId === 'frostspire' ? -3 : 0);
  else if (weather === 'storm') temp -= 3;
  else if (weather === 'rain') temp -= 2;
  else if (weather === 'fog') temp -= 1;
  else if (weather === 'clear' || weather === 'rainbow') temp += 1;

  if (timeOfDay === 'night') temp -= 4;
  else if (timeOfDay === 'dawn') temp -= 2;
  else if (timeOfDay === 'sunset') temp -= 1;

  return Math.round(temp);
}

export function createDefaultCityClimates(): Record<CityId, CityClimateState> {
  return {
    san_francisco: {
      cityId: 'san_francisco',
      weather: 'clear',
      season: 'summer',
      timeOfDay: 'sunset',
      temperatureC: computeTemperatureC('san_francisco', 'clear', 'summer', 'sunset'),
    },
    oakland: {
      cityId: 'oakland',
      weather: 'clear',
      season: 'summer',
      timeOfDay: 'sunset',
      temperatureC: computeTemperatureC('oakland', 'clear', 'summer', 'sunset'),
    },
    berkeley: {
      cityId: 'berkeley',
      weather: 'clear',
      season: 'summer',
      timeOfDay: 'sunset',
      temperatureC: computeTemperatureC('berkeley', 'clear', 'summer', 'sunset'),
    },
    silicon_valley: {
      cityId: 'silicon_valley',
      weather: 'clear',
      season: 'summer',
      timeOfDay: 'sunset',
      temperatureC: computeTemperatureC('silicon_valley', 'clear', 'summer', 'sunset'),
    },
    harborblock: {
      cityId: 'harborblock',
      weather: 'clear',
      season: 'summer',
      timeOfDay: 'sunset',
      temperatureC: computeTemperatureC('harborblock', 'clear', 'summer', 'sunset'),
    },
    frostspire: {
      cityId: 'frostspire',
      weather: 'snow',
      season: 'winter',
      timeOfDay: 'sunset',
      temperatureC: computeTemperatureC('frostspire', 'snow', 'winter', 'sunset'),
    },
  };
}

export interface BlendedClimateResult {
  dominantCityId: CityId;
  blendToFrostspire: number;
  effectiveWeather: WeatherType;
  effectiveSeason: SeasonType;
  effectiveTimeOfDay: TimeOfDay;
  temperatureC: number;
  skyTintRgb: [number, number, number];
}

export function resolveBlendedClimate(
  focusX: number,
  climates: Record<CityId, CityClimateState>,
): BlendedClimateResult {
  const w = computeClimateBlend(focusX);
  const hb = climates.harborblock;
  const fs = climates.frostspire;
  const dominantCityId: CityId = w >= 0.5 ? 'frostspire' : 'harborblock';
  const dom = climates[dominantCityId];

  const hbTint = WORLD_CITIES.harborblock.skyTintRgb;
  const fsTint = WORLD_CITIES.frostspire.skyTintRgb;

  return {
    dominantCityId,
    blendToFrostspire: w,
    effectiveWeather: dom.weather,
    effectiveSeason: dom.season,
    effectiveTimeOfDay: dom.timeOfDay,
    temperatureC: Math.round(hb.temperatureC + (fs.temperatureC - hb.temperatureC) * w),
    skyTintRgb: [
      hbTint[0] + (fsTint[0] - hbTint[0]) * w,
      hbTint[1] + (fsTint[1] - hbTint[1]) * w,
      hbTint[2] + (fsTint[2] - hbTint[2]) * w,
    ],
  };
}

export {
  sampleFerryPose,
  type FerryPhase,
  type FerryPose,
} from './chronosFerry.ts';

export interface WorldLandmark extends StreetLandmark {
  cityScope: 'world' | 'bridge' | 'san_francisco' | 'oakland' | 'berkeley' | 'silicon_valley' | 'harborblock' | 'frostspire';
  customCamera?: {
    camX: number;
    camY: number;
    camZ: number;
    lookX: number;
    lookY: number;
    lookZ: number;
  };
}

export const WORLD_LANDMARKS: readonly WorldLandmark[] = [
  {
    id: 'sf_ferry_building',
    name: 'San Francisco Ferry Building & Embarcadero',
    subtitle: 'Historic Clock Tower, Marketplace & Cross-Bay Ferry Hub',
    category: 'harbor',
    x: 0.0,
    z: -4.0,
    w: 7.5,
    d: 5.0,
    frontYaw: 0,
    arriveDist: 5.0,
    cityScope: 'san_francisco',
    customCamera: {
      camX: 0,
      camY: 14.0,
      camZ: 22.0,
      lookX: 0,
      lookY: 2.2,
      lookZ: -4.0,
    },
  },
  {
    id: 'oakland_jack_london',
    name: 'Oakland Jack London Square',
    subtitle: 'Port of Oakland, Waterfront Promenade & Historic Saloon',
    category: 'harbor',
    x: 45.0,
    z: 2.0,
    w: 7.0,
    d: 5.0,
    frontYaw: 0,
    arriveDist: 5.0,
    cityScope: 'oakland',
    customCamera: {
      camX: 45,
      camY: 14.5,
      camZ: 24.0,
      lookX: 45,
      lookY: 2.0,
      lookZ: 2.0,
    },
  },
  {
    id: 'berkeley_campanile',
    name: 'UC Berkeley Campanile & Telegraph Ave',
    subtitle: 'Historic Sather Tower, Academic Plaza & Redwood Ridge',
    category: 'culture',
    x: 45.0,
    z: -28.0,
    w: 6.5,
    d: 6.5,
    frontYaw: 0,
    arriveDist: 5.0,
    cityScope: 'berkeley',
    customCamera: {
      camX: 45,
      camY: 16.0,
      camZ: -12.0,
      lookX: 45,
      lookY: 3.0,
      lookZ: -28.0,
    },
  },
  {
    id: 'silicon_valley_hub',
    name: 'Silicon Valley Innovation Plaza',
    subtitle: 'San Jose Tech Hub, Redwood Canopy & Startup Square',
    category: 'culture',
    x: 10.0,
    z: 55.0,
    w: 8.0,
    d: 6.0,
    frontYaw: 0,
    arriveDist: 5.5,
    cityScope: 'silicon_valley',
    customCamera: {
      camX: 10,
      camY: 18.0,
      camZ: 75.0,
      lookX: 10,
      lookY: 3.0,
      lookZ: 55.0,
    },
  },
  {
    id: 'world_overview',
    name: 'Two-City Archipelago Panorama',
    subtitle: 'Harborblock Bay + Grand Suspension Bridge + Frostspire Crossing',
    category: 'harbor',
    x: 38.0,
    z: 0.0,
    w: 8.0,
    d: 8.0,
    frontYaw: 0,
    arriveDist: 0,
    cityScope: 'world',
    customCamera: {
      camX: 38,
      camY: 54,
      camZ: 74,
      lookX: 38,
      lookY: 2.0,
      lookZ: -2,
    },
  },
  {
    id: 'grand_bridge',
    name: 'Grand Strait Suspension Bridge',
    subtitle: 'Inter-City Steel Crossing & Ferry Shipping Channel',
    category: 'harbor',
    x: 38.0,
    z: 0.0,
    w: 42.0,
    d: 6.5,
    frontYaw: Math.PI / 2,
    arriveDist: 0,
    cityScope: 'bridge',
    customCamera: {
      camX: 38,
      camY: 16.5,
      camZ: 31,
      lookX: 38,
      lookY: 4.5,
      lookZ: 0,
    },
  },
  ...HARBORBLOCK_LANDMARKS.map((lm) => ({
    ...lm,
    cityScope: 'harborblock' as const,
  })),
  {
    id: 'nordic_fjord_sanctuary',
    name: 'Nordic Fjord Screen-Saver Sanctuary',
    subtitle: 'Lofoten Red Cabins, Glassy Water & Snow-Capped Mountain Backdrops',
    category: 'harbor',
    x: FJORD.x,
    z: FJORD.z + 1,
    w: 8.0,
    d: 8.0,
    frontYaw: 0,
    arriveDist: 6.0,
    cityScope: 'harborblock',
    customCamera: {
      camX: FJORD.x + 3,
      camY: 6,
      camZ: FJORD.z + 19,
      lookX: FJORD.x,
      lookY: 3,
      lookZ: FJORD.z,
    },
  },
  {
    id: 'frostspire_plaza',
    name: 'Frostspire Clocktower Square',
    subtitle: 'Nordic Alpine Market Plaza & Winter Shops',
    category: 'plaza',
    x: 76.0,
    z: 0.0,
    w: 6.0,
    d: 6.0,
    frontYaw: 0,
    arriveDist: 5.5,
    cityScope: 'frostspire',
    customCamera: {
      camX: 102,
      camY: 24,
      camZ: 28,
      lookX: 76,
      lookY: 3.0,
      lookZ: 0,
    },
  },
  {
    id: 'frostspire_observatory',
    name: 'Aurora Observatory Tower',
    subtitle: 'Geothermal Dome & Northern Sky Beacon',
    category: 'culture',
    x: 86.0,
    z: -15.0,
    w: 5.8,
    d: 5.8,
    frontYaw: -Math.PI * 0.25,
    arriveDist: 6.5,
    cityScope: 'frostspire',
    customCamera: {
      camX: 102,
      camY: 17,
      camZ: 4,
      lookX: 86,
      lookY: 5.5,
      lookZ: -15,
    },
  },
  {
    id: 'frostspire_hall',
    name: 'Nordic Alpine Grand Hall',
    subtitle: 'A-Frame Timber Guildhall & Hearth Terrace',
    category: 'culture',
    x: 72.0,
    z: 19.5,
    w: 7.4,
    d: 5.6,
    frontYaw: Math.PI,
    arriveDist: 6.5,
    cityScope: 'frostspire',
    customCamera: {
      camX: 90,
      camY: 15,
      camZ: 36,
      lookX: 72,
      lookY: 4.0,
      lookZ: 19.5,
    },
  },
  {
    id: 'frostspire_harbor',
    name: 'Frostspire Ferry Terminal',
    subtitle: 'West Pier Commuter Dock & Arctic Beacon',
    category: 'harbor',
    x: 54.5,
    z: 7.2,
    w: 5.2,
    d: 3.8,
    frontYaw: -Math.PI / 2,
    arriveDist: 4.5,
    cityScope: 'frostspire',
    customCamera: {
      camX: 43,
      camY: 13.5,
      camZ: 25,
      lookX: 55,
      lookY: 2.5,
      lookZ: 6,
    },
  },
];

export function computeWorldLandmarkPose(lm: WorldLandmark): WorldArrivalPose {
  const base = computeArrivalPose(lm);
  if (!lm.customCamera) return base;
  return {
    ...base,
    x: lm.id === 'world_overview' ? 0 : lm.id === 'grand_bridge' ? 38.0 : base.x,
    z: lm.id === 'world_overview' ? 6.2 : lm.id === 'grand_bridge' ? 0.0 : base.z,
    cameraX: lm.customCamera.camX,
    cameraY: lm.customCamera.camY,
    cameraZ: lm.customCamera.camZ,
    lookX: lm.customCamera.lookX,
    lookY: lm.customCamera.lookY,
    lookZ: lm.customCamera.lookZ,
  };
}
