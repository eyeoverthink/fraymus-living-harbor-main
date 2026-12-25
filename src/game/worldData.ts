/**
 * Pure-logic data & dynamics systems ported from OpenRW:
 * - Weather.hpp/.cpp (24-hour + dual weather condition interpolation)
 * - ZoneData.hpp/.cpp (hierarchical bounding-box district tree)
 * - CutsceneData.hpp/.cpp (keyframe camera tracks + timed captions)
 * - Chase.hpp/.cpp (30fps keyframe vehicle chase replay coordinator)
 * - VehicleGenerator.hpp (timed curb vehicle spawn pads)
 * - PedData.hpp/.cpp & AnimGroup.hpp/.cpp (pedestrian stats, threat masks, anim cycles)
 * - ModelData.hpp::DynamicObjectData & RaycastCallbacks.hpp (uprootable props + self-ignoring raycast)
 *
 * Zero Three.js or DOM dependencies so every system is unit-testable in Node.
 */

import type { CarEntity, TimeOfDay, WeatherType } from './types';

export type Vec3 = [number, number, number];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// ============================================================================
// 1. Weather.hpp / Weather.cpp — 24-Hour & Dual-Condition Weather Interpolation
// ============================================================================

export type WeatherConditionIndex = 0 | 1 | 2 | 3;

export const WeatherCondition = {
  Sunny: 0 as WeatherConditionIndex,
  Cloudy: 1 as WeatherConditionIndex,
  Rainy: 2 as WeatherConditionIndex,
  Foggy: 3 as WeatherConditionIndex,
} as const;

export interface WeatherEntry {
  ambientColor: Vec3;
  directLightColor: Vec3;
  skyTopColor: Vec3;
  skyBottomColor: Vec3;
  sunCoreColor: Vec3;
  sunCoronaColor: Vec3;
  sunCoreSize: number;
  sunCoronaSize: number;
  sunBrightness: number;
  fogStart: number;
  farClipping: number;
  lowCloudColor: Vec3;
  topCloudColor: Vec3;
  bottomCloudColor: Vec3;
}

export function mixWeatherEntry(a: WeatherEntry, b: WeatherEntry, t: number): WeatherEntry {
  const c = Math.max(0, Math.min(1, t));
  return {
    ambientColor: lerpVec3(a.ambientColor, b.ambientColor, c),
    directLightColor: lerpVec3(a.directLightColor, b.directLightColor, c),
    skyTopColor: lerpVec3(a.skyTopColor, b.skyTopColor, c),
    skyBottomColor: lerpVec3(a.skyBottomColor, b.skyBottomColor, c),
    sunCoreColor: lerpVec3(a.sunCoreColor, b.sunCoreColor, c),
    sunCoronaColor: lerpVec3(a.sunCoronaColor, b.sunCoronaColor, c),
    sunCoreSize: lerp(a.sunCoreSize, b.sunCoreSize, c),
    sunCoronaSize: lerp(a.sunCoronaSize, b.sunCoronaSize, c),
    sunBrightness: lerp(a.sunBrightness, b.sunBrightness, c),
    fogStart: lerp(a.fogStart, b.fogStart, c),
    farClipping: lerp(a.farClipping, b.farClipping, c),
    lowCloudColor: lerpVec3(a.lowCloudColor, b.lowCloudColor, c),
    topCloudColor: lerpVec3(a.topCloudColor, b.topCloudColor, c),
    bottomCloudColor: lerpVec3(a.bottomCloudColor, b.bottomCloudColor, c),
  };
}

function makeAnchorEntry(
  skyTop: Vec3,
  skyBot: Vec3,
  ambient: Vec3,
  direct: Vec3,
  sunCore: Vec3,
  sunCorona: Vec3,
  sunBrightness: number,
  fogStart: number,
  farClipping: number
): WeatherEntry {
  return {
    ambientColor: ambient,
    directLightColor: direct,
    skyTopColor: skyTop,
    skyBottomColor: skyBot,
    sunCoreColor: sunCore,
    sunCoronaColor: sunCorona,
    sunCoreSize: 1.6,
    sunCoronaSize: 4.8,
    sunBrightness,
    fogStart,
    farClipping,
    lowCloudColor: lerpVec3(skyBot, [1, 1, 1], 0.3),
    topCloudColor: lerpVec3(skyTop, [1, 1, 1], 0.45),
    bottomCloudColor: lerpVec3(ambient, skyBot, 0.5),
  };
}

interface HourlyAnchor {
  hour: number;
  entry: WeatherEntry;
}

function build24HourCurve(anchors: HourlyAnchor[]): WeatherEntry[] {
  const result: WeatherEntry[] = [];
  for (let h = 0; h < 24; h++) {
    let prev = anchors[anchors.length - 1];
    let next = anchors[0];
    for (let i = 0; i < anchors.length; i++) {
      const curr = anchors[i];
      const nxt = anchors[(i + 1) % anchors.length];
      const span = nxt.hour > curr.hour ? nxt.hour - curr.hour : 24 - curr.hour + nxt.hour;
      const dist = h >= curr.hour ? h - curr.hour : 24 - curr.hour + h;
      if (dist <= span) {
        prev = curr;
        next = nxt;
        const fac = span > 0 ? dist / span : 0;
        result.push(mixWeatherEntry(prev.entry, next.entry, fac));
        break;
      }
    }
  }
  return result;
}

/**
 * Generates the 4 x 24 = 96-entry timecycle table matching OpenRW Weather::entries.
 */
export function createHarborblockWeatherTable(): WeatherEntry[] {
  const sunny = build24HourCurve([
    {
      hour: 0,
      entry: makeAnchorEntry([0.05, 0.08, 0.17], [0.1, 0.16, 0.28], [0.22, 0.28, 0.44], [0.5, 0.62, 0.88], [0.85, 0.92, 1], [0.42, 0.58, 0.88], 0.55, 42, 130),
    },
    {
      hour: 6,
      entry: makeAnchorEntry([0.36, 0.48, 0.72], [0.98, 0.76, 0.62], [0.76, 0.65, 0.6], [1.0, 0.82, 0.66], [1.0, 0.95, 0.82], [1.0, 0.66, 0.45], 1.15, 52, 165),
    },
    {
      hour: 13,
      entry: makeAnchorEntry([0.23, 0.54, 0.88], [0.75, 0.91, 0.98], [0.78, 0.86, 0.95], [1.0, 0.98, 0.93], [1.0, 0.98, 0.9], [1.0, 0.92, 0.72], 1.5, 65, 195),
    },
    {
      hour: 18,
      entry: makeAnchorEntry([0.28, 0.3, 0.56], [0.98, 0.56, 0.38], [0.72, 0.52, 0.48], [1.0, 0.62, 0.36], [1.0, 0.84, 0.54], [1.0, 0.44, 0.24], 1.25, 46, 155),
    },
  ]);

  const cloudy = build24HourCurve([
    {
      hour: 0,
      entry: makeAnchorEntry([0.06, 0.08, 0.14], [0.13, 0.16, 0.22], [0.22, 0.25, 0.34], [0.44, 0.52, 0.68], [0.75, 0.82, 0.92], [0.4, 0.48, 0.62], 0.35, 36, 115),
    },
    {
      hour: 6,
      entry: makeAnchorEntry([0.42, 0.48, 0.6], [0.76, 0.72, 0.7], [0.62, 0.62, 0.66], [0.82, 0.78, 0.74], [0.95, 0.92, 0.85], [0.82, 0.76, 0.68], 0.75, 40, 130),
    },
    {
      hour: 13,
      entry: makeAnchorEntry([0.45, 0.56, 0.68], [0.75, 0.82, 0.88], [0.68, 0.73, 0.8], [0.85, 0.88, 0.92], [0.96, 0.96, 0.94], [0.82, 0.86, 0.9], 0.95, 45, 145),
    },
    {
      hour: 18,
      entry: makeAnchorEntry([0.26, 0.28, 0.4], [0.68, 0.54, 0.5], [0.52, 0.46, 0.5], [0.76, 0.58, 0.48], [0.92, 0.75, 0.58], [0.78, 0.48, 0.38], 0.7, 38, 125),
    },
  ]);

  const rainy = build24HourCurve([
    {
      hour: 0,
      entry: makeAnchorEntry([0.04, 0.06, 0.11], [0.09, 0.12, 0.18], [0.18, 0.22, 0.3], [0.35, 0.42, 0.56], [0.55, 0.62, 0.74], [0.28, 0.34, 0.46], 0.25, 24, 95),
    },
    {
      hour: 6,
      entry: makeAnchorEntry([0.24, 0.3, 0.4], [0.46, 0.5, 0.56], [0.45, 0.48, 0.55], [0.58, 0.62, 0.7], [0.75, 0.78, 0.82], [0.55, 0.58, 0.64], 0.42, 28, 105),
    },
    {
      hour: 13,
      entry: makeAnchorEntry([0.26, 0.36, 0.48], [0.5, 0.58, 0.66], [0.52, 0.58, 0.66], [0.66, 0.72, 0.8], [0.82, 0.86, 0.9], [0.6, 0.66, 0.74], 0.55, 30, 112),
    },
    {
      hour: 18,
      entry: makeAnchorEntry([0.16, 0.2, 0.3], [0.42, 0.36, 0.4], [0.36, 0.34, 0.42], [0.54, 0.46, 0.48], [0.72, 0.6, 0.54], [0.52, 0.38, 0.36], 0.4, 26, 100),
    },
  ]);

  const foggy = build24HourCurve([
    {
      hour: 0,
      entry: makeAnchorEntry([0.1, 0.13, 0.19], [0.18, 0.22, 0.29], [0.28, 0.32, 0.4], [0.44, 0.48, 0.58], [0.65, 0.7, 0.78], [0.4, 0.46, 0.56], 0.3, 18, 78),
    },
    {
      hour: 6,
      entry: makeAnchorEntry([0.52, 0.58, 0.66], [0.78, 0.81, 0.85], [0.66, 0.7, 0.74], [0.76, 0.78, 0.82], [0.92, 0.9, 0.88], [0.76, 0.78, 0.82], 0.6, 20, 82),
    },
    {
      hour: 13,
      entry: makeAnchorEntry([0.58, 0.66, 0.74], [0.82, 0.87, 0.9], [0.72, 0.76, 0.8], [0.82, 0.86, 0.88], [0.95, 0.95, 0.94], [0.82, 0.85, 0.88], 0.7, 22, 86),
    },
    {
      hour: 18,
      entry: makeAnchorEntry([0.38, 0.36, 0.46], [0.72, 0.64, 0.64], [0.56, 0.52, 0.58], [0.72, 0.62, 0.58], [0.9, 0.78, 0.68], [0.74, 0.58, 0.52], 0.55, 19, 80),
    },
  ]);

  return [...sunny, ...cloudy, ...rainy, ...foggy];
}

/**
 * Direct port of OpenRW Weather::interpolate(prev, next, alpha, tod).
 */
export function interpolateWeatherTable(
  entries: WeatherEntry[],
  prev: WeatherConditionIndex,
  next: WeatherConditionIndex,
  alpha: number,
  todHours: number
): WeatherEntry {
  const wrapped = ((todHours % 24) + 24) % 24;
  const hour = Math.floor(wrapped);
  const t = wrapped - hour;
  const nextHour = (hour + 1) % 24;

  const nI = next * 24;
  const nextWeather = mixWeatherEntry(entries[nI + hour], entries[nI + nextHour], t);

  if (alpha >= 1) {
    return nextWeather;
  }

  const pI = prev * 24;
  const prevWeather = mixWeatherEntry(entries[pI + hour], entries[pI + nextHour], t);
  return mixWeatherEntry(prevWeather, nextWeather, alpha);
}

export function mapAppWeatherToCondition(weather: WeatherType): WeatherConditionIndex {
  switch (weather) {
    case 'rain':
    case 'storm':
      return WeatherCondition.Rainy;
    case 'fog':
      return WeatherCondition.Foggy;
    case 'snow':
      return WeatherCondition.Cloudy;
    case 'rainbow':
    case 'clear':
    default:
      return WeatherCondition.Sunny;
  }
}

export function mapTimeOfDayToHour(tod: TimeOfDay): number {
  switch (tod) {
    case 'dawn':
      return 6.4;
    case 'day':
      return 13.0;
    case 'sunset':
      return 18.2;
    case 'night':
      return 23.0;
  }
}

// ============================================================================
// 2. ZoneData.hpp / ZoneData.cpp — Hierarchical Bounding-Box City Districts
// ============================================================================

export interface ZoneNode {
  id: string;
  name: string;
  subtitle: string;
  min: Vec3;
  max: Vec3;
  island: number;
  pedGroupDay: number;
  pedGroupNight: number;
  parent: ZoneNode | null;
  children: ZoneNode[];
}

export function createZoneNode(
  id: string,
  name: string,
  subtitle: string,
  min: Vec3,
  max: Vec3,
  island = 1,
  pedGroupDay = 1,
  pedGroupNight = 1
): ZoneNode {
  return {
    id,
    name,
    subtitle,
    min,
    max,
    island,
    pedGroupDay,
    pedGroupNight,
    parent: null,
    children: [],
  };
}

export function isZoneContained(inner: ZoneNode, outer: ZoneNode): boolean {
  return (
    inner.min[0] >= outer.min[0] &&
    inner.min[1] >= outer.min[1] &&
    inner.min[2] >= outer.min[2] &&
    inner.max[0] <= outer.max[0] &&
    inner.max[1] <= outer.max[1] &&
    inner.max[2] <= outer.max[2]
  );
}

export function zoneContainsPoint(zone: ZoneNode, x: number, y: number, z: number): boolean {
  return (
    x >= zone.min[0] &&
    y >= zone.min[1] &&
    z >= zone.min[2] &&
    x <= zone.max[0] &&
    y <= zone.max[1] &&
    z <= zone.max[2]
  );
}

/**
 * Direct port of OpenRW ZoneData::insertZone — maintains nested spatial hierarchy.
 */
export function insertZone(outer: ZoneNode, inner: ZoneNode): boolean {
  if (!isZoneContained(inner, outer)) return false;

  for (const child of outer.children) {
    if (insertZone(child, inner)) {
      return true;
    }
  }

  // Move any existing children that belong inside `inner` down into `inner`
  const remaining: ZoneNode[] = [];
  for (const child of outer.children) {
    if (!insertZone(inner, child)) {
      remaining.push(child);
    }
  }
  outer.children = remaining;
  outer.children.push(inner);
  inner.parent = outer;
  return true;
}

/**
 * Direct port of OpenRW ZoneData::findLeafAtPoint.
 */
export function findLeafZoneAtPoint(root: ZoneNode, x: number, y: number, z: number): ZoneNode | null {
  for (const child of root.children) {
    const desc = findLeafZoneAtPoint(child, x, y, z);
    if (desc) return desc;
  }
  return zoneContainsPoint(root, x, y, z) ? root : null;
}

export function createHarborblockZoneTree(): ZoneNode {
  const world = createZoneNode(
    'zone_island',
    'Harborblock Archipelago',
    'Two-City Coastal World',
    [-60, -10, -60],
    [140, 45, 60],
    1,
    1,
    1
  );

  // Harborblock Bay districts
  const downtown = createZoneNode(
    'zone_boulevard',
    'Harbor Boulevard',
    'Harborblock Main Ring Road & Shopfront Strip',
    [-19, -2, -19],
    [19, 30, 19],
    1,
    2,
    2
  );

  const plaza = createZoneNode(
    'zone_plaza',
    'Central Fountain Plaza',
    'Harborblock Town Square & Arcade Commons',
    [-9.5, -2, -9.5],
    [9.5, 30, 9.5],
    1,
    3,
    2
  );

  const marina = createZoneNode(
    'zone_marina',
    'Boardwalk Pier & Marina',
    'Harborblock Lighthouse Point & Ferry Docks',
    [19.1, -4, 3.5],
    [34, 30, 26],
    1,
    4,
    3
  );

  const skyline = createZoneNode(
    'zone_skyline',
    'Skyline Business Row',
    'Harborblock North Midrise District',
    [-20, -2, -30],
    [20, 35, -19.1],
    1,
    5,
    4
  );

  const westPark = createZoneNode(
    'zone_park',
    'Emerald West Park',
    'Harborblock Coastal Grove & Overlook',
    [-34, -2, -19],
    [-19.1, 30, 22],
    1,
    2,
    1
  );

  // Grand Suspension Bridge spanning East Strait
  const grandBridge = createZoneNode(
    'zone_bridge',
    'Grand Strait Suspension Bridge',
    'Inter-City Steel Crossing · Harborblock ↔ Frostspire',
    [17.0, -2, -4.5],
    [59.0, 35, 4.5],
    2,
    2,
    2
  );

  // Frostspire Crossing Nordic Alpine City (centered at x = 76)
  const frostspireCity = createZoneNode(
    'zone_frostspire',
    'Frostspire Crossing',
    'Nordic Alpine Harbor City',
    [48, -4, -34],
    [112, 40, 34],
    2,
    3,
    2
  );

  const frostspirePlaza = createZoneNode(
    'zone_frostspire_plaza',
    'Frostspire Clocktower Square',
    'Nordic Market Commons & Alpine Shops',
    [66, -2, -10],
    [86, 35, 10],
    2,
    4,
    3
  );

  const frostspireObservatory = createZoneNode(
    'zone_frostspire_observatory',
    'Aurora Observatory Ridge',
    'Geothermal Dome & Northern Pine Overlook',
    [74, -2, -26],
    [104, 38, -10.5],
    2,
    2,
    2
  );

  const frostspireHall = createZoneNode(
    'zone_frostspire_hall',
    'Nordic Alpine Grand Hall',
    'South Timber Guildhall & Hearth Terrace',
    [60, -2, 11],
    [86, 35, 29],
    2,
    3,
    2
  );

  const frostspireHarbor = createZoneNode(
    'zone_frostspire_harbor',
    'Frostspire Ferry Harbor',
    'West Pier Terminal & Strait Clipper Docks',
    [48.5, -4, 4.6],
    [64, 30, 22],
    2,
    3,
    2
  );

  insertZone(world, downtown);
  insertZone(world, plaza);
  insertZone(world, marina);
  insertZone(world, skyline);
  insertZone(world, westPark);
  insertZone(world, grandBridge);
  insertZone(world, frostspireCity);
  insertZone(world, frostspirePlaza);
  insertZone(world, frostspireObservatory);
  insertZone(world, frostspireHall);
  insertZone(world, frostspireHarbor);

  return world;
}

// ============================================================================
// 3. CutsceneData.hpp / CutsceneData.cpp — Keyframe Camera Cutscene Tracks
// ============================================================================

export interface CutsceneTextEntry {
  time: number;
  length: number;
  text: string;
}

export interface CutsceneTrack {
  name: string;
  duration: number;
  position: Array<[number, Vec3]>;
  target: Array<[number, Vec3]>;
  zoom: Array<[number, number]>;
  rotation: Array<[number, number]>;
  texts: CutsceneTextEntry[];
}

function sampleScalarTrack(keys: Array<[number, number]>, time: number): number {
  if (keys.length === 0) return 0;
  let result = keys[keys.length - 1][1];
  for (let i = 0; i < keys.length; i++) {
    if (keys[i][0] <= time) {
      const a = keys[i][1];
      let b = a;
      let tNext = keys[i][0];
      if (i + 1 < keys.length) {
        b = keys[i + 1][1];
        tNext = keys[i + 1][0];
      }
      const diff = tNext - keys[i][0];
      result = diff > 0 ? lerp(a, b, (time - keys[i][0]) / diff) : b;
    }
  }
  return result;
}

function sampleVec3Track(keys: Array<[number, Vec3]>, time: number): Vec3 {
  if (keys.length === 0) return [0, 0, 0];
  let result = keys[keys.length - 1][1];
  for (let i = 0; i < keys.length; i++) {
    if (keys[i][0] <= time) {
      const a = keys[i][1];
      let b = a;
      let tNext = keys[i][0];
      if (i + 1 < keys.length) {
        b = keys[i + 1][1];
        tNext = keys[i + 1][0];
      }
      const diff = tNext - keys[i][0];
      result = diff > 0 ? lerpVec3(a, b, (time - keys[i][0]) / diff) : b;
    }
  }
  return result;
}

export function getCutscenePositionAt(track: CutsceneTrack, time: number): Vec3 {
  return sampleVec3Track(track.position, time);
}

export function getCutsceneTargetAt(track: CutsceneTrack, time: number): Vec3 {
  return sampleVec3Track(track.target, time);
}

export function getCutsceneZoomAt(track: CutsceneTrack, time: number): number {
  return sampleScalarTrack(track.zoom, time);
}

export function getCutsceneRotationAt(track: CutsceneTrack, time: number): number {
  return sampleScalarTrack(track.rotation, time);
}

export function getActiveCutsceneCaption(track: CutsceneTrack, time: number): string | null {
  for (const entry of track.texts) {
    if (time >= entry.time && time <= entry.time + entry.length) {
      return entry.text;
    }
  }
  return null;
}

export function createHarborblockTourCutscene(): CutsceneTrack {
  return {
    name: 'Harborblock Scenic Aerial Tour',
    duration: 24,
    position: [
      [0, [34, 15, 28]],
      [6, [31, 9.5, 4]],
      [12, [10, 11, -24]],
      [18, [-26, 14, -8]],
      [24, [34, 15, 28]],
    ],
    target: [
      [0, [2, 1.5, 2]],
      [6, [21, 3.2, 6]],
      [12, [0, 3.5, -6]],
      [18, [0, 1.2, 3]],
      [24, [2, 1.5, 2]],
    ],
    zoom: [
      [0, 44],
      [6, 38],
      [12, 42],
      [18, 46],
      [24, 44],
    ],
    rotation: [
      [0, 0],
      [6, 0.03],
      [12, -0.025],
      [18, 0.02],
      [24, 0],
    ],
    texts: [
      { time: 0.4, length: 5.0, text: 'Welcome to Harborblock Island — where coastal life never slows down.' },
      { time: 6.2, length: 5.2, text: 'Boardwalk Pier & Marina — lighthouse beacons guide the harbor fleet home.' },
      { time: 12.2, length: 5.2, text: 'Skyline Business Row — shops, cafes, and citizens power the island economy.' },
      { time: 18.2, length: 5.2, text: 'Emerald West Park & Central Plaza — press [V] anytime to jump back in.' },
    ],
  };
}

// ============================================================================
// 4. Chase.hpp / Chase.cpp — 30fps Keyframe Vehicle Chase Coordinator
// ============================================================================

export const CHASE_KEYFRAMES_PER_SECOND = 30;

export interface ChaseKeyframe {
  position: Vec3;
  velocity: Vec3;
  heading: number;
  steeringAngle: number;
  acceleratorPower: number;
  brakePower: number;
  handbrake: boolean;
}

export interface ChasePose {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  handbrake: boolean;
}

/**
 * Generates a smooth, high-speed 30fps vehicle stunt/patrol loop around Harbor Boulevard
 * with rounded drift corners and handbrake hairpins.
 */
export function generateHarborLoopChaseKeyframes(roadRadius = 15.2, durationSec = 14): ChaseKeyframe[] {
  const totalFrames = Math.max(30, Math.round(durationSec * CHASE_KEYFRAMES_PER_SECOND));
  const frames: ChaseKeyframe[] = [];

  // Rounded-square superellipse path matching the city ring road
  const samplePoint = (u: number): [number, number] => {
    const theta = u * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const exp = 0.28; // crisp rounded square corners
    const x = Math.sign(cos) * Math.pow(Math.abs(cos), exp) * (roadRadius + 0.9);
    const z = Math.sign(sin) * Math.pow(Math.abs(sin), exp) * (roadRadius + 0.9);
    return [x, z];
  };

  const dt = 1 / CHASE_KEYFRAMES_PER_SECOND;
  for (let i = 0; i < totalFrames; i++) {
    const u0 = i / totalFrames;
    const u1 = ((i + 1) % totalFrames) / totalFrames;
    const uPrev = ((i - 1 + totalFrames) % totalFrames) / totalFrames;

    const [x0, z0] = samplePoint(u0);
    const [x1, z1] = samplePoint(u1);
    const [xp, zp] = samplePoint(uPrev);

    const vx = (x1 - x0) / dt;
    const vz = (z1 - z0) / dt;
    const heading = Math.atan2(vx, vz);
    const prevHeading = Math.atan2(x0 - xp, z0 - zp);
    let dHeading = heading - prevHeading;
    while (dHeading > Math.PI) dHeading -= Math.PI * 2;
    while (dHeading < -Math.PI) dHeading += Math.PI * 2;

    const sharpCorner = Math.abs(dHeading) > 0.055;
    frames.push({
      position: [x0, 0.22, z0],
      velocity: [vx, 0, vz],
      heading,
      steeringAngle: Math.round(Math.max(-1, Math.min(1, dHeading * 14)) * 127),
      acceleratorPower: sharpCorner ? 160 : 255,
      brakePower: sharpCorner ? 90 : 0,
      handbrake: sharpCorner,
    });
  }

  return frames;
}

export class ChaseCoordinator {
  private chaseTime = -1;
  private active = false;
  private tracks = new Map<string, ChaseKeyframe[]>();

  addChaseVehicle(vehicleId: string, keyframes: ChaseKeyframe[]): void {
    this.tracks.set(vehicleId, keyframes);
  }

  removeChaseVehicle(vehicleId: string): void {
    this.tracks.delete(vehicleId);
  }

  start(): void {
    this.chaseTime = 0;
    this.active = true;
  }

  stop(): void {
    this.active = false;
    this.chaseTime = -1;
  }

  isActive(): boolean {
    return this.active;
  }

  getVehicleIds(): string[] {
    return Array.from(this.tracks.keys());
  }

  update(dt: number): Map<string, ChasePose> {
    const poses = new Map<string, ChasePose>();
    if (!this.active) return poses;

    this.chaseTime += dt;
    const exactFrame = this.chaseTime * CHASE_KEYFRAMES_PER_SECOND;

    for (const [id, frames] of this.tracks.entries()) {
      if (frames.length === 0) continue;
      const idx0 = Math.floor(exactFrame) % frames.length;
      const idx1 = (idx0 + 1) % frames.length;
      const frac = exactFrame - Math.floor(exactFrame);

      const a = frames[idx0];
      const b = frames[idx1];

      let dHeading = b.heading - a.heading;
      while (dHeading > Math.PI) dHeading -= Math.PI * 2;
      while (dHeading < -Math.PI) dHeading += Math.PI * 2;

      const speed = Math.hypot(a.velocity[0], a.velocity[2]);
      poses.set(id, {
        x: lerp(a.position[0], b.position[0], frac),
        y: lerp(a.position[1], b.position[1], frac),
        z: lerp(a.position[2], b.position[2], frac),
        heading: a.heading + dHeading * frac,
        speed,
        handbrake: a.handbrake,
      });
    }

    return poses;
  }
}

// ============================================================================
// 5. VehicleGenerator.hpp — Timed Curb Vehicle Generators
// ============================================================================

export interface VehicleGeneratorDef {
  generatorId: number;
  x: number;
  z: number;
  heading: number;
  kind: CarEntity['kind'];
  color: string;
  alwaysSpawn: boolean;
  minDelaySec: number;
  lastSpawnTime: number;
  /** 0-100 finite count, 101 = infinite spawns (matching OpenRW) */
  remainingSpawns: number;
}

export function createStarterVehicleGenerators(): VehicleGeneratorDef[] {
  return [
    {
      generatorId: 1,
      x: -14.2,
      z: 9.0,
      heading: 0,
      kind: 'taxi',
      color: '#facc15',
      alwaysSpawn: true,
      minDelaySec: 18,
      lastSpawnTime: -18,
      remainingSpawns: 101,
    },
    {
      generatorId: 2,
      x: 14.2,
      z: -9.5,
      heading: Math.PI,
      kind: 'coupe',
      color: '#ef4444',
      alwaysSpawn: true,
      minDelaySec: 22,
      lastSpawnTime: -22,
      remainingSpawns: 101,
    },
    {
      generatorId: 3,
      x: 0.0,
      z: -14.2,
      heading: Math.PI / 2,
      kind: 'truck',
      color: '#38bdf8',
      alwaysSpawn: true,
      minDelaySec: 26,
      lastSpawnTime: -26,
      remainingSpawns: 101,
    },
  ];
}

export interface GeneratorSpawnRequest {
  generatorId: number;
  x: number;
  z: number;
  heading: number;
  kind: CarEntity['kind'];
  color: string;
}

/**
 * Evaluates curb vehicle generators; spawns a parked vehicle if cooldown elapsed,
 * remainingSpawns > 0, total car cap allows, and the pad is clear.
 */
export function stepVehicleGenerators(
  generators: VehicleGeneratorDef[],
  existingCars: ReadonlyArray<{ x: number; z: number }>,
  nowSec: number,
  maxCars = 8
): GeneratorSpawnRequest[] {
  const requests: GeneratorSpawnRequest[] = [];
  if (existingCars.length >= maxCars) return requests;

  let projectedCount = existingCars.length;
  for (const gen of generators) {
    if (projectedCount >= maxCars) break;
    if (gen.remainingSpawns <= 0) continue;
    if (nowSec - gen.lastSpawnTime < gen.minDelaySec) continue;

    // Check clearance around generator pad (radius 4.8m)
    const blocked = existingCars.some((car) => Math.hypot(car.x - gen.x, car.z - gen.z) < 4.8);
    if (blocked) continue;

    gen.lastSpawnTime = nowSec;
    if (gen.remainingSpawns < 101) {
      gen.remainingSpawns -= 1;
    }
    projectedCount += 1;
    requests.push({
      generatorId: gen.generatorId,
      x: gen.x,
      z: gen.z,
      heading: gen.heading,
      kind: gen.kind,
      color: gen.color,
    });
  }

  return requests;
}

// ============================================================================
// 6. PedData.hpp/.cpp & AnimGroup.hpp/.cpp — Personalities, Threats & Cycles
// ============================================================================

export const PedThreat = {
  PLAYER1: 1,
  CIVMALE: 16,
  CIVFEMALE: 32,
  COP: 64,
  EMERGENCY: 65536,
  GUN: 1048576,
  COP_CAR: 2097152,
  FAST_CAR: 4194304,
  EXPLOSION: 8388608,
} as const;

const THREAT_LOOKUP: Record<string, number> = {
  PLAYER1: PedThreat.PLAYER1,
  CIVMALE: PedThreat.CIVMALE,
  CIVFEMALE: PedThreat.CIVFEMALE,
  COP: PedThreat.COP,
  EMERGENCY: PedThreat.EMERGENCY,
  GUN: PedThreat.GUN,
  COP_CAR: PedThreat.COP_CAR,
  FAST_CAR: PedThreat.FAST_CAR,
  EXPLOSION: PedThreat.EXPLOSION,
};

export function threatFromName(name: string): number {
  return THREAT_LOOKUP[name.toUpperCase()] ?? 0;
}

export type AnimCycleName = 'Idle' | 'Walk' | 'Run' | 'SprintPanic' | 'IdleChat' | 'CheerWave' | 'CarSit';

export interface PedStatsProfile {
  name: string;
  fleeDistance: number;
  fear: number; // 0..100
  temper: number; // 0..100
  lawful: number; // 0..100
  avoidFlags: number;
}

export const PED_STATS_PRESETS: PedStatsProfile[] = [
  {
    name: 'cautious_shopper',
    fleeDistance: 10,
    fear: 82,
    temper: 20,
    lawful: 90,
    avoidFlags: PedThreat.EXPLOSION | PedThreat.FAST_CAR,
  },
  {
    name: 'harbor_local',
    fleeDistance: 8,
    fear: 55,
    temper: 45,
    lawful: 75,
    avoidFlags: PedThreat.EXPLOSION | PedThreat.FAST_CAR,
  },
  {
    name: 'festival_fan',
    fleeDistance: 6,
    fear: 25,
    temper: 30,
    lawful: 85,
    avoidFlags: PedThreat.FAST_CAR,
  },
];

export function getPedStatsForCitizenId(id: string): PedStatsProfile {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return PED_STATS_PRESETS[Math.abs(hash) % PED_STATS_PRESETS.length];
}

export interface PedReactionResult {
  reaction: 'none' | 'flee' | 'cheer';
  cycle: AnimCycleName;
  fleeTargetX: number;
  fleeTargetZ: number;
  durationSec: number;
}

export function evaluatePedReaction(
  pedX: number,
  pedZ: number,
  stats: PedStatsProfile,
  threatX: number,
  threatZ: number,
  threatBit: number
): PedReactionResult {
  const dx = pedX - threatX;
  const dz = pedZ - threatZ;
  const dist = Math.hypot(dx, dz);

  if (dist > stats.fleeDistance) {
    return { reaction: 'none', cycle: 'Walk', fleeTargetX: pedX, fleeTargetZ: pedZ, durationSec: 0 };
  }

  const avoidsThreat = (stats.avoidFlags & threatBit) !== 0;
  if (avoidsThreat && stats.fear >= 45) {
    const nx = dist > 0.05 ? dx / dist : 1;
    const nz = dist > 0.05 ? dz / dist : 0;
    const escapeDist = stats.fleeDistance + 2.5;
    return {
      reaction: 'flee',
      cycle: 'SprintPanic',
      fleeTargetX: Math.max(-17, Math.min(17, pedX + nx * escapeDist)),
      fleeTargetZ: Math.max(-17, Math.min(17, pedZ + nz * escapeDist)),
      durationSec: 4.5,
    };
  }

  if (threatBit === PedThreat.EXPLOSION) {
    return {
      reaction: 'cheer',
      cycle: 'CheerWave',
      fleeTargetX: pedX,
      fleeTargetZ: pedZ,
      durationSec: 3.0,
    };
  }

  return { reaction: 'none', cycle: 'Walk', fleeTargetX: pedX, fleeTargetZ: pedZ, durationSec: 0 };
}

// ============================================================================
// 7. DynamicObjectData::uprootForce & ClosestNotMeRayResultCallback
// ============================================================================

export interface DynamicPropBody {
  id: string;
  x: number;
  z: number;
  radius: number;
  uprootForce: number;
  uprooted: boolean;
  tiltAngle: number;
  tiltVel: number;
  fallYaw: number;
  respawnTimer: number;
}

export function createDynamicPropBody(
  id: string,
  x: number,
  z: number,
  uprootForce = 3.6,
  radius = 0.55
): DynamicPropBody {
  return {
    id,
    x,
    z,
    radius,
    uprootForce,
    uprooted: false,
    tiltAngle: 0,
    tiltVel: 0,
    fallYaw: 0,
    respawnTimer: 0,
  };
}

/**
 * Applies an impact impulse to a streetlamp/prop; if impactForce >= uprootForce,
 * it uproots and topples away from the impact origin.
 */
export function applyImpactToDynamicProp(
  prop: DynamicPropBody,
  impactForce: number,
  impactFromX: number,
  impactFromZ: number
): boolean {
  if (prop.uprooted || impactForce < prop.uprootForce) {
    return false;
  }
  prop.uprooted = true;
  prop.fallYaw = Math.atan2(prop.x - impactFromX, prop.z - impactFromZ);
  prop.tiltVel = Math.min(8.5, 3.2 + impactForce * 0.45);
  prop.respawnTimer = 12.0;
  return true;
}

export function stepDynamicProp(prop: DynamicPropBody, dt: number): void {
  if (!prop.uprooted) return;

  // Fall under gravity until flat on curb (~84 degrees)
  const maxTilt = Math.PI * 0.46;
  if (prop.tiltAngle < maxTilt) {
    prop.tiltVel += 9.2 * dt;
    prop.tiltAngle = Math.min(maxTilt, prop.tiltAngle + prop.tiltVel * dt);
  }

  prop.respawnTimer -= dt;
  if (prop.respawnTimer <= 0) {
    prop.uprooted = false;
    prop.tiltAngle = 0;
    prop.tiltVel = 0;
    prop.respawnTimer = 0;
  }
}

export interface RaycastTargetBody {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface ClosestRayHit {
  id: string;
  distance: number;
  hitX: number;
  hitZ: number;
}

/**
 * Direct port of OpenRW ClosestNotMeRayResultCallback — casts a 2D ray and
 * returns the closest intersecting body while ignoring `selfId`.
 */
export function closestNotMeRayHit(
  selfId: string,
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  maxDistance: number,
  bodies: ReadonlyArray<RaycastTargetBody>
): ClosestRayHit | null {
  const len = Math.hypot(dirX, dirZ);
  if (len < 1e-6) return null;
  const nx = dirX / len;
  const nz = dirZ / len;

  let best: ClosestRayHit | null = null;
  for (const body of bodies) {
    if (body.id === selfId) continue;

    const ocX = body.x - originX;
    const ocZ = body.z - originZ;
    const proj = ocX * nx + ocZ * nz;
    if (proj < 0 || proj > maxDistance) continue;

    const perpSq = ocX * ocX + ocZ * ocZ - proj * proj;
    const rSq = body.radius * body.radius;
    if (perpSq > rSq) continue;

    const hitDist = Math.max(0, proj - Math.sqrt(rSq - perpSq));
    if (hitDist <= maxDistance && (!best || hitDist < best.distance)) {
      best = {
        id: body.id,
        distance: hitDist,
        hitX: originX + nx * hitDist,
        hitZ: originZ + nz * hitDist,
      };
    }
  }
  return best;
}
