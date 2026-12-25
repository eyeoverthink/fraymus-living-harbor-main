/**
 * Deterministic Chronos Clock, Ferry Timetable & Pier Split-Flap Departure Engine
 * Pure deterministic TypeScript (zero DOM / Three.js / performance.now dependencies).
 *
 * - Fast Mode (default): minuteOfDay = ((nowMs / 1000) * 0.4) % 1440 (1 real min = 24 game mins)
 * - Live Mode:           minuteOfDay = hours * 60 + minutes + seconds / 60 (local wall clock)
 * - Every ferry's exact world position, yaw heading, wake state, and docking phase is purely f(minuteOfDay).
 */

export type ChronosClockMode = 'fast' | 'live';

export type FerryPhase =
  | 'DOCKED_BOARDING'
  | 'DEPARTING'
  | 'CROSSING'
  | 'APPROACHING'
  | 'DOCKED_ARRIVAL';

export type PierBoardStatus = 'BOARDING' | 'DEPARTED' | 'ON TIME' | 'ARRIVING';

export interface FerryPose {
  id: string;
  label: string;
  x: number;
  z: number;
  heading: number;
  speed: number;
  docked: boolean;
  wakeActive: boolean;
  phase: FerryPhase;
  legProgress: number; // 0..1 monotonically within active leg
  originName: string;
  destinationName: string;
  scheduledDepartureMinute: number;
  countdownMinutes: number;
  boardStatus: PierBoardStatus;
}

export interface PierDepartureRow {
  id: string;
  routeName: string;
  origin: string;
  destination: string;
  scheduledMinute: number;
  scheduledTime: string;
  countdownMinutes: number;
  status: PierBoardStatus;
  phase: FerryPhase;
}

export interface ChronosSelfTestCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface ChronosSelfTestResult {
  passed: boolean;
  checks: ChronosSelfTestCheck[];
}

export const MINUTES_PER_DAY = 1440;
export const FERRY_HEADWAY_MINUTES = 30;

export function normalizeMinuteOfDay(minuteOfDay: number): number {
  return ((minuteOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/**
 * Pure deterministic Chronos Clock derived strictly from epoch milliseconds (never performance.now()).
 * - Fast Mode: ((nowMs / 1000) * 0.4) % 1440  (1 real minute = 24 game minutes)
 * - Live Mode: local wall clock hours * 60 + minutes + seconds / 60
 */
export function computeChronosMinute(nowMs: number, mode: ChronosClockMode): number {
  if (mode === 'live') {
    const d = new Date(nowMs);
    return normalizeMinuteOfDay(d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60);
  }
  return normalizeMinuteOfDay((nowMs / 1000) * 0.4);
}

/**
 * Formats minuteOfDay [0..1440) into 24-hour "HH:MM".
 */
export function formatChronosTime(minuteOfDay: number): string {
  const norm = Math.floor(normalizeMinuteOfDay(minuteOfDay));
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.max(0, Math.min(1, t));
}

/**
 * Evaluates the 5-phase timetable state machine for a single 30-game-minute leg:
 * - [0, 5)   DOCKED_BOARDING  (u = 0, wakeActive = false, status = BOARDING)
 * - [5, 8)   DEPARTING        (u smoothly eases 0 -> 0.14, wakeActive = true, status = DEPARTED)
 * - [8, 22)  CROSSING         (u smoothly glides 0.14 -> 0.86, wakeActive = true, status = ON TIME)
 * - [22, 26) APPROACHING      (u smoothly eases 0.86 -> 1.0, wakeActive = true, status = ARRIVING)
 * - [26, 30) DOCKED_ARRIVAL   (u = 1, wakeActive = false, status = ARRIVING)
 */
function evaluateLegState(cycleMin: number): {
  phase: FerryPhase;
  legProgress: number;
  docked: boolean;
  wakeActive: boolean;
  speedFactor: number;
  boardStatus: PierBoardStatus;
  dockTurnFraction: number;
} {
  if (cycleMin < 5) {
    return {
      phase: 'DOCKED_BOARDING',
      legProgress: 0,
      docked: true,
      wakeActive: false,
      speedFactor: 0,
      boardStatus: 'BOARDING',
      dockTurnFraction: 0,
    };
  }
  if (cycleMin < 8) {
    const localT = (cycleMin - 5) / 3;
    // C1-smooth quadratic ease-in from 0 to 0.14 (matches cruising slope at cycleMin=8)
    const u = 0.14 * (localT * localT * (1.2 - 0.2 * localT));
    return {
      phase: 'DEPARTING',
      legProgress: u,
      docked: false,
      wakeActive: true,
      speedFactor: 0.45 + 0.55 * localT,
      boardStatus: 'DEPARTED',
      dockTurnFraction: 0,
    };
  }
  if (cycleMin < 22) {
    const localT = (cycleMin - 8) / 14;
    const u = 0.14 + localT * 0.72;
    return {
      phase: 'CROSSING',
      legProgress: u,
      docked: false,
      wakeActive: true,
      speedFactor: 1.0,
      boardStatus: 'ON TIME',
      dockTurnFraction: 0,
    };
  }
  if (cycleMin < 26) {
    const localT = (cycleMin - 22) / 4;
    const easeOut = 1 - Math.pow(1 - localT, 2);
    const u = 0.86 + 0.14 * easeOut;
    return {
      phase: 'APPROACHING',
      legProgress: u,
      docked: false,
      wakeActive: true,
      speedFactor: Math.max(0.2, 1 - localT * 0.8),
      boardStatus: 'ARRIVING',
      dockTurnFraction: 0,
    };
  }
  // [26, 30): Moored at destination pier; gently swing yaw during [27.5, 30) so midnight wraparound is C0 continuous
  return {
    phase: 'DOCKED_ARRIVAL',
    legProgress: 1,
    docked: true,
    wakeActive: false,
    speedFactor: 0,
    boardStatus: 'ARRIVING',
    dockTurnFraction: smoothstep(27.5, 30.0, cycleMin),
  };
}

/**
 * Computes exact deterministic world pose for Harborblock City's two ferry routes purely as f(minuteOfDay).
 * Keeps the exact existing harbor piers and routes:
 * - Route 0 ("Harbor Ferry"): Harborblock Pier 1 (x=28.5, z=7.2) <-> Frostspire Terminal (x=47.5, z=7.2)
 *   Departures every 30 game minutes (:00 outbound, :30 inbound; 60-min round trip divides 1440 cleanly).
 * - Route 1 ("Nordic Clipper"): Harbor Channel South Slip (x=38, z=23.5) <-> North Channel Buoy (x=38, z=-23.5)
 *   passing directly beneath the Grand Strait Suspension Bridge arch along the oval shipping lane (rx=5.4, rz=23.5).
 *   Departures every 30 game minutes (:15 northbound, :45 southbound; 60-min round trip divides 1440 cleanly).
 */
export function sampleFerryPose(minuteOfDay: number, routeIndex: 0 | 1): FerryPose {
  const normMin = normalizeMinuteOfDay(minuteOfDay);

  if (routeIndex === 0) {
    // 60-minute round trip: [0,30) outbound Pier 1 -> Frostspire Terminal, [30,60) inbound Frostspire -> Pier 1
    const roundMin = normMin % 60;
    const outbound = roundMin < 30;
    const legMin = outbound ? roundMin : roundMin - 30;
    const leg = evaluateLegState(legMin);

    const worldProgress = outbound ? leg.legProgress : 1 - leg.legProgress;
    const dir = outbound ? 1 : -1;

    const x = 28.5 + (47.5 - 28.5) * worldProgress;
    // Gentle curved wake arc slightly south of the bridge towers, tapering to 0 exactly at both piers (z = 7.2)
    const arcSign = outbound ? 1 : -0.6;
    const z = 7.2 + Math.sin(worldProgress * Math.PI) * 3.8 * arcSign;

    // Exact analytic tangent along the curved route
    const dxdp = (47.5 - 28.5) * dir;
    const dzdp = Math.cos(worldProgress * Math.PI) * Math.PI * 3.8 * arcSign * dir;
    const travelHeading = Math.atan2(dxdp, dzdp);
    const arriveHeading = outbound ? Math.PI * 0.5 : -Math.PI * 0.5;
    const nextDepartHeading = outbound ? -Math.PI * 0.5 : Math.PI * 0.5;

    let heading: number;
    if (leg.phase === 'DOCKED_BOARDING') {
      heading = outbound ? Math.PI * 0.5 : -Math.PI * 0.5;
    } else if (leg.phase === 'DOCKED_ARRIVAL') {
      heading = lerpAngle(arriveHeading, nextDepartHeading, leg.dockTurnFraction);
    } else if (leg.phase === 'DEPARTING') {
      heading = lerpAngle(outbound ? Math.PI * 0.5 : -Math.PI * 0.5, travelHeading, smoothstep(5, 8, legMin));
    } else if (leg.phase === 'APPROACHING') {
      heading = lerpAngle(travelHeading, arriveHeading, smoothstep(22, 26, legMin));
    } else {
      heading = travelHeading;
    }

    // Scheduled departure minute for the active/upcoming sailing (every 30 game minutes at :05 and :35)
    const slotBase = Math.floor(normMin / 30) * 30;
    const departMin = (slotBase + 5) % MINUTES_PER_DAY;
    const nextDepartMin = legMin < 5 ? departMin : (slotBase + 35) % MINUTES_PER_DAY;
    const countdown = Math.max(
      0,
      Math.ceil(((nextDepartMin - normMin) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY),
    );

    return {
      id: 'ferry_harbor_express',
      label: 'Harbor Ferry',
      x: Number(x.toFixed(3)),
      z: Number(z.toFixed(3)),
      heading,
      speed: Number((leg.speedFactor * 2.4).toFixed(2)),
      docked: leg.docked,
      wakeActive: leg.wakeActive,
      phase: leg.phase,
      legProgress: Number(leg.legProgress.toFixed(4)),
      originName: outbound ? 'Pier 1 (Harborblock)' : 'Frostspire Terminal',
      destinationName: outbound ? 'Frostspire Terminal' : 'Pier 1 (Harborblock)',
      scheduledDepartureMinute: nextDepartMin,
      countdownMinutes: leg.phase === 'DOCKED_BOARDING' ? Math.max(0, Math.ceil(5 - legMin)) : countdown,
      boardStatus: leg.boardStatus,
    };
  }

  // Route 1 ("Nordic Clipper"): Channel loop passing directly beneath the Grand Suspension Bridge (x ~ 38)
  // Shifted by +15 game minutes so departures occur at :20 and :50 (every 30 game minutes)
  const shifted = normalizeMinuteOfDay(normMin + 15);
  const roundMin = shifted % 60;
  const northbound = roundMin < 30;
  const legMin = northbound ? roundMin : roundMin - 30;
  const leg = evaluateLegState(legMin);

  // Parameterize around the exact Strait channel oval (cx=38, cz=0, rx=5.4, rz=23.5)
  // Northbound sweeps theta from +PI/2 (South Pier 2: x=38, z=23.5) through 0 (east under bridge) to -PI/2 (North Buoy: x=38, z=-23.5)
  // Southbound sweeps theta from -PI/2 through -PI (west under bridge) to -3*PI/2 (= +PI/2, South Pier 2)
  const cx = 38.0;
  const cz = 0.0;
  const rx = 5.4;
  const rz = 23.5;

  const theta = northbound
    ? Math.PI * 0.5 - leg.legProgress * Math.PI
    : -Math.PI * 0.5 - leg.legProgress * Math.PI;
  const x = cx + Math.cos(theta) * rx;
  const z = cz + Math.sin(theta) * rz;

  // Tangent derivative d/d(legProgress) (dtheta = -PI)
  const vx = Math.sin(theta) * rx * Math.PI;
  const vz = -Math.cos(theta) * rz * Math.PI;
  const travelHeading = Math.atan2(vx, vz);
  const dockStartHeading = northbound ? Math.PI * 0.5 : -Math.PI * 0.5;
  const dockEndHeading = northbound ? -Math.PI * 0.5 : Math.PI * 0.5;

  let heading: number;
  if (leg.phase === 'DOCKED_BOARDING') {
    heading = dockStartHeading;
  } else if (leg.phase === 'DOCKED_ARRIVAL') {
    heading = lerpAngle(dockEndHeading, dockEndHeading, leg.dockTurnFraction);
  } else {
    heading = travelHeading;
  }

  const slotBaseShifted = Math.floor(shifted / 30) * 30;
  const rawDepartShifted = legMin < 5 ? slotBaseShifted + 5 : slotBaseShifted + 35;
  const nextDepartMin = normalizeMinuteOfDay(rawDepartShifted - 15);
  const countdown = Math.max(
    0,
    Math.ceil(((nextDepartMin - normMin) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY),
  );

  return {
    id: 'ferry_nordic_clipper',
    label: 'Nordic Clipper',
    x: Number(x.toFixed(3)),
    z: Number(z.toFixed(3)),
    heading,
    speed: Number((leg.speedFactor * 2.8).toFixed(2)),
    docked: leg.docked,
    wakeActive: leg.wakeActive,
    phase: leg.phase,
    legProgress: Number(leg.legProgress.toFixed(4)),
    originName: northbound ? 'South Channel Pier' : 'North Strait Buoy',
    destinationName: northbound ? 'Frostspire North' : 'Harborblock Pier 1',
    scheduledDepartureMinute: nextDepartMin,
    countdownMinutes: leg.phase === 'DOCKED_BOARDING' ? Math.max(0, Math.ceil(5 - legMin)) : countdown,
    boardStatus: leg.boardStatus,
  };
}

/**
 * Builds the live Pier Split-Flap Departure Board rows purely from minuteOfDay.
 */
export function computePierSplitFlapBoard(minuteOfDay: number): PierDepartureRow[] {
  const norm = normalizeMinuteOfDay(minuteOfDay);
  const now = sampleFerryPose(norm, 0);
  // The Harbor Ferry is the only boat that leaves from Pier 1. It leaves at five past every hour.
  const boarding = now.phase === 'DOCKED_BOARDING' && now.destinationName === 'Frostspire Terminal';
  const untilNext = (((5 - (norm % 60)) % 60) + 60) % 60;
  return [0, 1, 2].map((n) => {
    const minutes = untilNext + n * 60;
    const scheduledMinute = normalizeMinuteOfDay(Math.round(norm + minutes));
    return {
      id: `pier_harbor_ferry_${n}`,
      routeName: 'Harbor Ferry',
      origin: 'Pier 1 (Harborblock)',
      destination: 'Frostspire Terminal',
      scheduledMinute,
      scheduledTime: formatChronosTime(scheduledMinute),
      countdownMinutes: Math.ceil(minutes),
      status: n === 0 && boarding ? ('BOARDING' as const) : ('ON TIME' as const),
      phase: n === 0 && boarding ? ('DOCKED_BOARDING' as const) : ('CROSSING' as const),
    };
  });
}

/**
 * Lightweight pure-function self-test runnable from browser console or automated tests.
 * Verifies:
 * 1. Fast Mode exact formula ((nowMs / 1000) * 0.4) % 1440 & Live Mode formula
 * 2. Strict determinism: pos(t) === pos(t)
 * 3. All 5 state machine phases visited within one 30-min departure cycle
 * 4. Monotonic outbound leg interpolation across DEPARTING -> CROSSING -> APPROACHING
 * 5. Seamless midnight wraparound (1439.5 -> 0.0 -> 0.5) with zero discontinuity
 */
export function runChronosSelfTest(): ChronosSelfTestResult {
  const checks: ChronosSelfTestCheck[] = [];

  // 1. Chronos Clock Fast Mode exact formula
  const sampleEpoch = 1_766_560_000_000;
  const expectedFast = ((sampleEpoch / 1000) * 0.4) % 1440;
  const actualFast = computeChronosMinute(sampleEpoch, 'fast');
  const fastOk = Math.abs(actualFast - expectedFast) < 1e-9;
  checks.push({
    name: 'chronos_fast_formula',
    ok: fastOk,
    detail: `actual=${actualFast.toFixed(6)} expected=${expectedFast.toFixed(6)}`,
  });

  // 2. Chronos Clock Live Mode exact local-time formula
  const localRef = new Date(2026, 11, 24, 14, 35, 30);
  const actualLive = computeChronosMinute(localRef.getTime(), 'live');
  const expectedLive = 14 * 60 + 35 + 30 / 60;
  checks.push({
    name: 'chronos_live_formula',
    ok: Math.abs(actualLive - expectedLive) < 1e-6 && formatChronosTime(actualLive) === '14:35',
    detail: `live=${actualLive.toFixed(3)} formatted=${formatChronosTime(actualLive)}`,
  });

  // 3. Pure Determinism pos(t) === pos(t)
  const pA0 = sampleFerryPose(127.45, 0);
  const pB0 = sampleFerryPose(127.45, 0);
  const pA1 = sampleFerryPose(512.8, 1);
  const pB1 = sampleFerryPose(512.8, 1);
  const detOk =
    pA0.x === pB0.x &&
    pA0.z === pB0.z &&
    pA0.heading === pB0.heading &&
    pA0.phase === pB0.phase &&
    pA1.x === pB1.x &&
    pA1.z === pB1.z &&
    pA1.heading === pB1.heading;
  checks.push({
    name: 'ferry_determinism',
    ok: detOk,
    detail: `route0=(${pA0.x},${pA0.z}) route1=(${pA1.x},${pA1.z})`,
  });

  // 4. All 5 state machine phases reached
  const seenPhases = new Set<FerryPhase>();
  for (let m = 0; m < 30; m += 0.5) {
    seenPhases.add(sampleFerryPose(m, 0).phase);
  }
  const requiredPhases: FerryPhase[] = [
    'DOCKED_BOARDING',
    'DEPARTING',
    'CROSSING',
    'APPROACHING',
    'DOCKED_ARRIVAL',
  ];
  const phasesOk = requiredPhases.every((ph) => seenPhases.has(ph));
  checks.push({
    name: 'five_phase_state_machine',
    ok: phasesOk,
    detail: `visited=${Array.from(seenPhases).join(',')}`,
  });

  // 5. Monotonic outbound leg interpolation (Pier 1 x=28.5 -> Frostspire Terminal x=47.5)
  let monoOk = true;
  let prevX = -Infinity;
  for (let m = 5.0; m <= 26.0; m += 0.5) {
    const pose = sampleFerryPose(m, 0);
    if (pose.x < prevX - 1e-6) {
      monoOk = false;
      break;
    }
    prevX = pose.x;
  }
  checks.push({
    name: 'monotonic_leg_interpolation',
    ok: monoOk,
    detail: `finalX=${prevX.toFixed(3)}`,
  });

  // 6. Midnight wraparound (1439.5 -> 0.0 -> 0.5) with zero position jump
  const r0Before = sampleFerryPose(1439.5, 0);
  const r0AtZero = sampleFerryPose(0.0, 0);
  const r0After = sampleFerryPose(0.5, 0);
  const r0Jump = Math.hypot(r0After.x - r0Before.x, r0After.z - r0Before.z);
  const r0YawJump = Math.abs(
    ((r0After.heading - r0Before.heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI,
  );

  // Route 1 is mid-crossing at midnight: 1439.5 -> 0.5 is 1 game min step (~3.5m smooth arc)
  const r1Before = sampleFerryPose(1439.5, 1);
  const r1After = sampleFerryPose(0.5, 1);
  const r1MidStep = sampleFerryPose(1438.5, 1);
  const r1NormalDelta = Math.hypot(r1Before.x - r1MidStep.x, r1Before.z - r1MidStep.z);
  const r1WrapDelta = Math.hypot(r1After.x - r1Before.x, r1After.z - r1Before.z);
  const wrapOk =
    r0Jump < 0.05 &&
    Math.hypot(r0AtZero.x - r0Before.x, r0AtZero.z - r0Before.z) < 0.05 &&
    r0YawJump < 0.4 &&
    Math.abs(r1WrapDelta - r1NormalDelta) < 0.5;

  checks.push({
    name: 'midnight_wraparound_continuity',
    ok: wrapOk,
    detail: `r0Jump=${r0Jump.toFixed(4)}m r0Yaw=${r0YawJump.toFixed(3)}rad r1Wrap=${r1WrapDelta.toFixed(3)}m vs normal=${r1NormalDelta.toFixed(3)}m`,
  });

  return {
    passed: checks.every((c) => c.ok),
    checks,
  };
}
