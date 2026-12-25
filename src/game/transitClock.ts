// Commonwealth Transit Authority (CTA) — Synchronized Dual-Mode World Clock & Deterministic Master Timetable
// Pure deterministic TypeScript (zero DOM / Three.js deps) so Node 22 `node --test` runs natively.

import type { CityId } from './multiCityWorld.ts';
import type { TimeOfDay, WeatherType } from './types.ts';
import {
  computeChronosMinute,
  computePierSplitFlapBoard,
  formatChronosTime,
  sampleFerryPose,
  type FerryPose,
  type PierDepartureRow,
} from './chronosFerry.ts';

export type TransitMode = 'subway_red' | 'tram_gold' | 'amtrak_zephyr' | 'seaplane_air' | 'ferry';

export type ClockSyncMode = 'game_24x' | 'live_wall_mirror';

export interface TransitStation {
  id: string;
  name: string;
  cityId: CityId | 'new_meridian' | 'under_grid';
  modes: TransitMode[];
  x: number;
  y: number;
  z: number;
}

export interface ScheduledDeparture {
  tripId: string;
  lineName: string;
  mode: TransitMode;
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
  scheduledMinuteOfDay: number; // 0..1439
  etaMinutes: number;
  status: 'ON_TIME' | 'BOARDING' | 'IN_TRANSIT' | 'WEATHER_HOLD' | 'DELAYED';
  fareCredits: number;
  delayReason?: string;
}

export interface LiveVehiclePose {
  tripId: string;
  lineName: string;
  mode: TransitMode;
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number; // Non-zero for climbing/descending Seaplanes & Bridge rail arch
  speed: number;
  doorOpenAtStationId: string | null;
  passengerAgentIds: string[];
  groundedByWeather: boolean;
}

export interface TransitSnapshot {
  syncMode: ClockSyncMode;
  minuteOfDay: number; // 0..1439.99
  formattedTime: string;
  dayLabel: string;
  isHolidayEve: boolean;
  skyPhase: TimeOfDay;
  departures: ScheduledDeparture[];
  pierBoard: PierDepartureRow[];
  ferries: FerryPose[];
  vehicles: LiveVehiclePose[];
  ridingMode: TransitMode | null;
  aviationGrounded: boolean;
  freeTransitActive: boolean;
  totalFaresToTreasury: number;
  lastTransitAlert: string | null;
}

export const TRANSIT_STATIONS: readonly TransitStation[] = [
  {
    id: 'union_depot',
    name: 'Harborblock Central Union Station',
    cityId: 'harborblock',
    modes: ['amtrak_zephyr', 'subway_red'],
    x: -6,
    y: 0.3,
    z: -24,
  },
  {
    id: 'frostspire_alpine',
    name: 'Frostspire Alpine Station',
    cityId: 'frostspire',
    modes: ['amtrak_zephyr', 'subway_red'],
    x: 76,
    y: 0.3,
    z: -12,
  },
  {
    id: 'meridian_west',
    name: 'Meridian Union Terminal',
    cityId: 'new_meridian',
    modes: ['amtrak_zephyr', 'ferry'],
    x: -36,
    y: 0.3,
    z: -16,
  },
  {
    id: 'seaplane_dock',
    name: 'Harbor Seaplane Float Dock',
    cityId: 'harborblock',
    modes: ['seaplane_air'],
    x: 24,
    y: 0.5,
    z: -24,
  },
  {
    id: 'frostspire_airstrip',
    name: 'Aurora Ice Airstrip (FSX)',
    cityId: 'frostspire',
    modes: ['seaplane_air'],
    x: 92,
    y: 0.5,
    z: -24,
  },
  {
    id: 'subway_vault',
    name: '0xDEADBEEF Vault Metro Platform',
    cityId: 'under_grid',
    modes: ['subway_red'],
    x: 0,
    y: -8.0,
    z: -12,
  },
  {
    id: 'tram_plaza',
    name: 'Central Fountain Tram Stop',
    cityId: 'harborblock',
    modes: ['tram_gold'],
    x: -2.4,
    y: 0.3,
    z: 3.5,
  },
  {
    id: 'tram_boardwalk',
    name: 'South Boardwalk Carnival Pier',
    cityId: 'harborblock',
    modes: ['tram_gold'],
    x: -2.4,
    y: 0.72,
    z: 24.0,
  },
];

export function formatMinuteOfDay(minuteOfDay: number): string {
  return formatChronosTime(minuteOfDay);
}

export function minuteOfDayToSkyPhase(minuteOfDay: number): TimeOfDay {
  const h = (((minuteOfDay % 1440) + 1440) % 1440) / 60;
  if (h >= 5.2 && h < 8.5) return 'dawn';
  if (h >= 8.5 && h < 16.5) return 'day';
  if (h >= 16.5 && h < 20.2) return 'sunset';
  return 'night';
}

export function isAviationGroundedWeather(weather: WeatherType): boolean {
  return weather === 'storm' || weather === 'fog';
}

// Smooth piecewise polyline sampler for deterministic train & tram rails
interface RailWaypoint {
  x: number;
  y: number;
  z: number;
}

const ZEPHYR_RAIL_PATH: readonly RailWaypoint[] = [
  { x: -6, y: 0.52, z: -24.0 },   // Harborblock Central Union Station
  { x: 6, y: 0.75, z: -18.5 },    // North Waterfront curve
  { x: 17, y: 1.55, z: -6.2 },    // West Bridge lower rail abutment
  { x: 38, y: 2.05, z: -6.2 },    // Grand Strait Suspension Bridge lower rail truss mid-span
  { x: 59, y: 1.55, z: -6.2 },    // East Bridge lower rail abutment
  { x: 76, y: 0.52, z: -12.0 },   // Frostspire Alpine Station
];

function samplePolyline(
  pts: readonly RailWaypoint[],
  uRaw: number,
): { x: number; y: number; z: number; heading: number; pitch: number } {
  const u = Math.max(0, Math.min(1, uRaw));
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y, pts[i + 1].z - pts[i].z);
    segLens.push(d);
    totalLen += d;
  }
  const targetDist = u * totalLen;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i] || 1e-4;
    if (acc + len >= targetDist || i === segLens.length - 1) {
      const localT = Math.max(0, Math.min(1, (targetDist - acc) / len));
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const horiz = Math.max(1e-4, Math.hypot(dx, dz));
      return {
        x: a.x + dx * localT,
        y: a.y + dy * localT,
        z: a.z + dz * localT,
        heading: Math.atan2(dx, dz),
        pitch: Math.atan2(dy, horiz),
      };
    }
    acc += len;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, z: last.z, heading: 0, pitch: 0 };
}

/**
 * Pure deterministic modulo math computing live 3D poses for all Commonwealth Transit vehicles.
 * Zero drift across reloads or across multi-world Duet links!
 */
export function sampleTransitPoses(
  minuteOfDay: number,
  weather: WeatherType,
  groundAviationOverride = false,
): LiveVehiclePose[] {
  const normMin = ((minuteOfDay % 1440) + 1440) % 1440;
  const grounded = groundAviationOverride || isAviationGroundedWeather(weather);

  // 1. Amtrak "Strait Zephyr" Intercity Heavy Rail (30-min round-trip cycle aligned with :05 & :35)
  const zephyrCycle = ((normMin - 5) % 30 + 30) % 30; // 0..30
  let zU = 0;
  let zDir = 1;
  let zDoor: string | null = null;
  if (zephyrCycle < 3.0) {
    zU = 0;
    zDoor = 'union_depot';
  } else if (zephyrCycle < 15.0) {
    zU = (zephyrCycle - 3.0) / 12.0;
    zDir = 1;
  } else if (zephyrCycle < 18.0) {
    zU = 1;
    zDoor = 'frostspire_alpine';
  } else {
    zU = 1 - (zephyrCycle - 18.0) / 12.0;
    zDir = -1;
  }
  const zSample = samplePolyline(ZEPHYR_RAIL_PATH, zU);
  const zephyrPose: LiveVehiclePose = {
    tripId: zDir > 0 ? 'HB-ZEPHYR-E' : 'HB-ZEPHYR-W',
    lineName: 'Strait Zephyr Rail',
    mode: 'amtrak_zephyr',
    x: zSample.x,
    y: zSample.y,
    z: zSample.z,
    heading: zDir > 0 ? zSample.heading : zSample.heading + Math.PI,
    pitch: zDir > 0 ? zSample.pitch : -zSample.pitch,
    speed: zDoor ? 0 : 12.5,
    doorOpenAtStationId: zDoor,
    passengerAgentIds: ['astrid', 'marcus', 'mateo'],
    groundedByWeather: false,
  };

  // 2. Under-Grid Red Line Subway Metro (20-min cycle aligned with :00/:20/:40)
  // Glides along the subterranean tube platform at z = -14.8 inside the Under-Grid Vault (and reports -8m tube level)
  const subCycle = normMin % 20; // 0..20
  let subX = 0;
  let subDoor: string | null = null;
  let subDir = 1;
  if (subCycle < 3.0) {
    subX = -16;
    subDoor = 'union_depot';
  } else if (subCycle < 9.0) {
    subX = -16 + ((subCycle - 3.0) / 6.0) * 16;
    subDir = 1;
  } else if (subCycle < 12.0) {
    subX = 0;
    subDoor = 'subway_vault';
  } else if (subCycle < 17.0) {
    subX = ((subCycle - 12.0) / 5.0) * 16;
    subDir = 1;
  } else {
    subX = 16 - ((subCycle - 17.0) / 3.0) * 32;
    subDir = -1;
  }
  const subwayPose: LiveVehiclePose = {
    tripId: 'HB-RED-01',
    lineName: 'Red Line Under-Grid Metro',
    mode: 'subway_red',
    x: subX,
    y: -8.0,
    z: -14.8,
    heading: subDir > 0 ? Math.PI / 2 : -Math.PI / 2,
    pitch: 0,
    speed: subDoor ? 0 : 14.0,
    doorOpenAtStationId: subDoor,
    passengerAgentIds: ['nyx', 'juno'],
    groundedByWeather: false,
  };

  // 3. Gold Line Boardwalk Tram Shuttle (15-min cycle aligned with :00/:15/:30/:45)
  const tramCycle = normMin % 15; // 0..15
  let tramZ = 4.0;
  let tramDoor: string | null = null;
  let tramDir = 1;
  if (tramCycle < 2.2) {
    tramZ = 4.0;
    tramDoor = 'tram_plaza';
  } else if (tramCycle < 7.5) {
    tramZ = 4.0 + ((tramCycle - 2.2) / 5.3) * 19.8;
    tramDir = 1;
  } else if (tramCycle < 9.7) {
    tramZ = 23.8;
    tramDoor = 'tram_boardwalk';
  } else {
    tramZ = 23.8 - ((tramCycle - 9.7) / 5.3) * 19.8;
    tramDir = -1;
  }
  const tramPose: LiveVehiclePose = {
    tripId: 'HB-GOLD-01',
    lineName: 'Gold Line Boardwalk Tram',
    mode: 'tram_gold',
    x: -2.8,
    y: tramZ > 22.8 ? 0.72 : 0.32,
    z: tramZ,
    heading: tramDir > 0 ? 0 : Math.PI,
    pitch: 0,
    speed: tramDoor ? 0 : 6.4,
    doorOpenAtStationId: tramDoor,
    passengerAgentIds: ['sora', 'pi'],
    groundedByWeather: false,
  };

  // 4. Commonwealth Amphibious Seaplane CTA-402 (parabolic flight arc between Harbor Dock 24,-24 & Frostspire Ice Strip 92,-24)
  let airX = 24.0;
  let airY = 0.65;
  let airZ = -24.0;
  let airHeading = Math.PI / 2;
  let airPitch = 0;
  let airSpeed = 0;
  let airDoor: string | null = 'seaplane_dock';

  if (!grounded) {
    const airCycle = normMin % 24; // Smooth 24-game-min loop so flights are always lively to spot & board!
    if (airCycle < 3.5) {
      airX = 24.0;
      airY = 0.65;
      airZ = -24.0;
      airHeading = Math.PI / 2;
      airDoor = 'seaplane_dock';
    } else if (airCycle < 12.0) {
      const t = (airCycle - 3.5) / 8.5; // 0..1 Eastbound
      airX = 24.0 + t * 68.0;
      airZ = -24.0 - Math.sin(t * Math.PI) * 9.0;
      const altitude = Math.sin(t * Math.PI) * 32.0;
      airY = 0.65 + altitude;
      const dAlt = Math.cos(t * Math.PI) * 32.0;
      airPitch = Math.atan2(dAlt, 68.0);
      airHeading = Math.atan2(68.0, -Math.cos(t * Math.PI) * 9.0 * Math.PI);
      airSpeed = 24.0;
      airDoor = null;
    } else if (airCycle < 15.5) {
      airX = 92.0;
      airY = 0.65;
      airZ = -24.0;
      airHeading = -Math.PI / 2;
      airDoor = 'frostspire_airstrip';
    } else {
      const t = (airCycle - 15.5) / 8.5; // 0..1 Westbound
      airX = 92.0 - t * 68.0;
      airZ = -24.0 + Math.sin(t * Math.PI) * 8.0;
      const altitude = Math.sin(t * Math.PI) * 32.0;
      airY = 0.65 + altitude;
      const dAlt = Math.cos(t * Math.PI) * 32.0;
      airPitch = Math.atan2(dAlt, 68.0);
      airHeading = Math.atan2(-68.0, Math.cos(t * Math.PI) * 8.0 * Math.PI);
      airSpeed = 24.0;
      airDoor = null;
    }
  }

  const seaplanePose: LiveVehiclePose = {
    tripId: 'HB-402',
    lineName: 'Harbor Seaplane Air',
    mode: 'seaplane_air',
    x: airX,
    y: airY,
    z: airZ,
    heading: airHeading,
    pitch: airPitch,
    speed: airSpeed,
    doorOpenAtStationId: airDoor,
    passengerAgentIds: grounded ? [] : ['ikenna', 'coach_bell'],
    groundedByWeather: grounded,
  };

  return [zephyrPose, subwayPose, tramPose, seaplanePose];
}

/**
 * Generates live Split-Flap Solari Departure Board rows from the current game minute and weather.
 */
export function computeScheduledDepartures(
  minuteOfDay: number,
  weather: WeatherType,
  freePublicTransit = false,
  groundAviationOverride = false,
): ScheduledDeparture[] {
  const norm = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  const grounded = groundAviationOverride || isAviationGroundedWeather(weather);

  const nextSlot = (period: number, offset: number): { minute: number; eta: number } => {
    const rem = ((norm - offset) % period + period) % period;
    const eta = rem === 0 ? 0 : period - rem;
    return { minute: (norm + eta) % 1440, eta };
  };

  const red = nextSlot(20, 0);
  const gold = nextSlot(15, 0);
  const zephyr = nextSlot(30, 5);
  const air = nextSlot(120, 60); // 01:00, 03:00 ... 07:00, 09:00 ...
  const harborFerry = sampleFerryPose(minuteOfDay, 0);

  return [
    {
      tripId: 'FERRY-01',
      lineName: 'Harbor Ferry',
      mode: 'ferry',
      originId: 'union_depot',
      originName: harborFerry.originName,
      destinationId: 'frostspire_alpine',
      destinationName: harborFerry.destinationName,
      scheduledMinuteOfDay: harborFerry.scheduledDepartureMinute,
      etaMinutes: harborFerry.countdownMinutes,
      status:
        harborFerry.boardStatus === 'BOARDING'
          ? 'BOARDING'
          : harborFerry.boardStatus === 'ON TIME'
            ? 'ON_TIME'
            : 'IN_TRANSIT',
      fareCredits: 0,
    },
    {
      tripId: 'HB-ZEPHYR',
      lineName: 'Strait Zephyr Rail',
      mode: 'amtrak_zephyr',
      originId: 'union_depot',
      originName: 'Harbor Central',
      destinationId: 'frostspire_alpine',
      destinationName: 'Frostspire Alpine',
      scheduledMinuteOfDay: zephyr.minute,
      etaMinutes: zephyr.eta,
      status: zephyr.eta <= 3 ? 'BOARDING' : 'ON_TIME',
      fareCredits: freePublicTransit ? 0 : 4,
    },
    {
      tripId: 'HB-RED-01',
      lineName: 'Red Line Subway',
      mode: 'subway_red',
      originId: 'union_depot',
      originName: 'Union Sub (-8m)',
      destinationId: 'subway_vault',
      destinationName: '0xDEADBEEF Vault',
      scheduledMinuteOfDay: red.minute,
      etaMinutes: red.eta,
      status: red.eta <= 2 ? 'BOARDING' : 'ON_TIME',
      fareCredits: 0,
    },
    {
      tripId: 'HB-GOLD-01',
      lineName: 'Gold Line Tram',
      mode: 'tram_gold',
      originId: 'tram_plaza',
      originName: 'Central Fountain',
      destinationId: 'tram_boardwalk',
      destinationName: 'Boardwalk Carnival Pier',
      scheduledMinuteOfDay: gold.minute,
      etaMinutes: gold.eta,
      status: gold.eta <= 2 ? 'BOARDING' : 'ON_TIME',
      fareCredits: 0,
    },
    {
      tripId: 'FLIGHT HB-402',
      lineName: 'Harbor Seaplane Air',
      mode: 'seaplane_air',
      originId: 'seaplane_dock',
      originName: 'Harbor Float Dock',
      destinationId: 'frostspire_airstrip',
      destinationName: 'Aurora Ice Strip (FSX)',
      scheduledMinuteOfDay: air.minute,
      etaMinutes: air.eta,
      status: grounded ? 'WEATHER_HOLD' : air.eta <= 6 ? 'BOARDING' : 'ON_TIME',
      fareCredits: freePublicTransit ? 0 : 18,
      delayReason: grounded ? `Grounded (${weather.toUpperCase()} crosswind)` : undefined,
    },
  ];
}

/**
 * Checks if a player world (x, z) lies aboard the Amtrak Strait Zephyr consist for moving-floor physics.
 */
export function isPointOnAmtrakTrain(px: number, pz: number, pose: LiveVehiclePose): boolean {
  const dx = px - pose.x;
  const dz = pz - pose.z;
  const cosH = Math.cos(-pose.heading);
  const sinH = Math.sin(-pose.heading);
  const localX = dx * cosH - dz * sinH;
  const localZ = dx * sinH + dz * cosH;
  return Math.abs(localX) <= 1.8 && Math.abs(localZ) <= 7.2;
}

export class CommonwealthClock {
  public syncMode: ClockSyncMode = 'game_24x';
  public minuteOfDay = computeChronosMinute(Date.now(), 'fast');
  public dayLabel = 'Harborblock Chronos';
  public isHolidayEve = false;

  constructor(nowDate: Date = new Date()) {
    this.syncToEpoch(nowDate);
  }

  public setSyncMode(mode: ClockSyncMode, nowDate: Date = new Date()): void {
    this.syncMode = mode;
    this.syncToEpoch(nowDate);
  }

  public syncToEpoch(nowDate: Date = new Date()): number {
    const nowMs = nowDate.getTime();
    const chronosMode = this.syncMode === 'live_wall_mirror' ? 'live' : 'fast';
    this.minuteOfDay = computeChronosMinute(nowMs, chronosMode);

    const month = nowDate.getMonth() + 1;
    const day = nowDate.getDate();
    this.isHolidayEve = (month === 12 && (day === 24 || day === 25)) || (month === 12 && day === 21);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    this.dayLabel =
      this.syncMode === 'live_wall_mirror'
        ? `${months[nowDate.getMonth()]} ${day}, ${nowDate.getFullYear()}`
        : `Fast 24x · ${months[nowDate.getMonth()]} ${day}`;
    return this.minuteOfDay;
  }

  public syncToRealClock(nowDate: Date): void {
    this.syncMode = 'live_wall_mirror';
    this.syncToEpoch(nowDate);
  }

  /**
   * Pure epoch-driven tick (ignores performance.now / elapsed dt so all tabs stay 100% synchronized).
   */
  public step(_dt: number, nowDate?: Date): number {
    return this.syncToEpoch(nowDate ?? new Date());
  }

  public setHours(hours: number): void {
    this.minuteOfDay = (((hours * 60) % 1440) + 1440) % 1440;
  }

  public getHours(): number {
    return this.minuteOfDay / 60;
  }
}

export class TransitAuthorityEngine {
  public readonly clock = new CommonwealthClock();
  private ridingMode: TransitMode | null = null;
  private totalFaresToTreasury = 0;
  private lastWeather: WeatherType = 'clear';
  private lastTransitAlert: string | null = null;
  private freeTransitActive = false;
  private groundAviationOverride = false;

  public setWorldMirrorFlags(freePublicTransit: boolean, groundAviation: boolean): void {
    this.freeTransitActive = freePublicTransit;
    this.groundAviationOverride = groundAviation;
  }

  public toggleSyncMode(nowDate?: Date): ClockSyncMode {
    const next: ClockSyncMode =
      this.clock.syncMode === 'game_24x' ? 'live_wall_mirror' : 'game_24x';
    this.clock.setSyncMode(next, nowDate);
    this.lastTransitAlert =
      next === 'live_wall_mirror'
        ? `Chronos locked to Live Mode (${formatMinuteOfDay(this.clock.minuteOfDay)} · ${this.clock.dayLabel}).`
        : `Chronos set to Fast Mode 24x (${formatMinuteOfDay(this.clock.minuteOfDay)}).`;
    return next;
  }

  public boardTransit(
    mode: TransitMode,
    weather: WeatherType,
    playerCash: number,
  ): { ok: boolean; farePaid: number; summary: string } {
    const grounded = this.groundAviationOverride || isAviationGroundedWeather(weather);
    if (mode === 'seaplane_air' && grounded) {
      return {
        ok: false,
        farePaid: 0,
        summary: `Flight HB-402 is on WEATHER_HOLD (${weather.toUpperCase()})! Board the Strait Zephyr or Harbor Ferry instead.`,
      };
    }

    const baseFare = mode === 'amtrak_zephyr' ? 4 : mode === 'seaplane_air' ? 18 : 0;
    const fare = this.freeTransitActive ? 0 : baseFare;
    if (playerCash < fare) {
      return {
        ok: false,
        farePaid: 0,
        summary: `Need $${fare} CR to board ${mode.replace('_', ' ')}.`,
      };
    }

    this.ridingMode = mode;
    this.totalFaresToTreasury += fare;
    const label =
      mode === 'amtrak_zephyr'
        ? 'Strait Zephyr Panorama Car'
        : mode === 'seaplane_air'
          ? 'Flight HB-402 Amphibious Seaplane'
          : mode === 'subway_red'
            ? 'Red Line Under-Grid Metro'
            : 'Gold Line Boardwalk Tram';
    const summary =
      fare > 0
        ? `Boarded ${label}! ($${fare} CR fare routed to Town Transit Treasury)`
        : `Boarded ${label} (FREE Harborblock Public Transit)!`;
    this.lastTransitAlert = summary;
    return { ok: true, farePaid: fare, summary };
  }

  public disembarkTransit(): void {
    this.ridingMode = null;
  }

  public getRidingMode(): TransitMode | null {
    return this.ridingMode;
  }

  /**
   * Synchronizes the Chronos clock to epoch time and returns live vehicle poses + weather alerts.
   */
  public step(
    dt: number,
    weather: WeatherType,
    nowDate?: Date,
  ): {
    vehicles: LiveVehiclePose[];
    ferries: FerryPose[];
    aviationJustGrounded: boolean;
    strandedCommuterPost?: { authorName: string; caption: string };
  } {
    this.clock.step(dt, nowDate);
    const wasGrounded = this.groundAviationOverride || isAviationGroundedWeather(this.lastWeather);
    const isNowGrounded = this.groundAviationOverride || isAviationGroundedWeather(weather);
    this.lastWeather = weather;

    const vehicles = sampleTransitPoses(
      this.clock.minuteOfDay,
      weather,
      this.groundAviationOverride,
    );
    const ferries: FerryPose[] = [
      sampleFerryPose(this.clock.minuteOfDay, 0),
      sampleFerryPose(this.clock.minuteOfDay, 1),
    ];

    if (!wasGrounded && isNowGrounded) {
      if (this.ridingMode === 'seaplane_air') {
        this.ridingMode = null;
      }
      this.lastTransitAlert = `WEATHER HOLD: Flight HB-402 grounded by ${weather.toUpperCase()} — commuters rerouting to Strait Zephyr & Harbor Ferry!`;
      return {
        vehicles,
        ferries,
        aviationJustGrounded: true,
        strandedCommuterPost: {
          authorName: 'Sora Vance',
          caption: `Stranded at the Seaplane Float Dock because SOMEONE summoned ${weather} right before boarding?! @dez_clutch CommonsRide surge 1.5x!!`,
        },
      };
    }

    return { vehicles, ferries, aviationJustGrounded: false };
  }

  public getSnapshot(weather: WeatherType): TransitSnapshot {
    const grounded = this.groundAviationOverride || isAviationGroundedWeather(weather);
    return {
      syncMode: this.clock.syncMode,
      minuteOfDay: this.clock.minuteOfDay,
      formattedTime: formatMinuteOfDay(this.clock.minuteOfDay),
      dayLabel: this.clock.dayLabel,
      isHolidayEve: this.clock.isHolidayEve,
      skyPhase: minuteOfDayToSkyPhase(this.clock.minuteOfDay),
      departures: computeScheduledDepartures(
        this.clock.minuteOfDay,
        weather,
        this.freeTransitActive,
        this.groundAviationOverride,
      ),
      pierBoard: computePierSplitFlapBoard(this.clock.minuteOfDay),
      ferries: [
        sampleFerryPose(this.clock.minuteOfDay, 0),
        sampleFerryPose(this.clock.minuteOfDay, 1),
      ],
      vehicles: sampleTransitPoses(
        this.clock.minuteOfDay,
        weather,
        this.groundAviationOverride,
      ),
      ridingMode: this.ridingMode,
      aviationGrounded: grounded,
      freeTransitActive: this.freeTransitActive,
      totalFaresToTreasury: this.totalFaresToTreasury,
      lastTransitAlert: this.lastTransitAlert,
    };
  }
}
