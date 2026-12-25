// Ported OpenRW systems: VehicleInfo/VehicleObject handling & rewards, PickupObject lifecycle,
// Weapon/ProjectileObject ballistics & splash scans, and WaterRenderer wave height formula.

import type { CarEntity } from './types';

// --- 1. Vehicle Handling & Occupant Rewards (VehicleInfo.hpp + VehicleObject.cpp) ---

export interface VehicleHandlingProfile {
  mass: number;
  maxSpeed: number;
  acceleration: number;
  brakeDeceleration: number;
  steeringLock: number; // rad/s turn authority
  maxHealth: number;
  driveType: 'Forward' | 'Rear' | 'All';
}

export const VEHICLE_HANDLING: Record<CarEntity['kind'], VehicleHandlingProfile> = {
  coupe: {
    mass: 1350,
    maxSpeed: 17.5,
    acceleration: 20.5,
    brakeDeceleration: 24.0,
    steeringLock: 2.55,
    maxHealth: 1000,
    driveType: 'Rear',
  },
  taxi: {
    mass: 1600,
    maxSpeed: 15.2,
    acceleration: 17.5,
    brakeDeceleration: 21.0,
    steeringLock: 2.35,
    maxHealth: 1100,
    driveType: 'Forward',
  },
  truck: {
    mass: 2800,
    maxSpeed: 13.0,
    acceleration: 13.5,
    brakeDeceleration: 18.0,
    steeringLock: 1.95,
    maxHealth: 1500,
    driveType: 'All',
  },
};

/**
 * Ported from VehicleObject::obstacleCheckVolume(): scales forward obstacle probe
 * dynamically with current speed ratio.
 */
export function computeVehicleObstacleLookahead(speed: number, maxSpeed: number): number {
  const ratio = Math.max(0, Math.min(1, Math.abs(speed) / Math.max(0.1, maxSpeed)));
  return 1.8 + 5.2 * ratio;
}

export interface VehicleRewardResult {
  cashBonus: number;
  armourBonus: number;
  ammoBonus: number;
  message: string | null;
}

/**
 * Ported from VehicleObject::grantOccupantRewards() — entering a fresh special vehicle
 * grants a one-time perk (Taxi fare cash, Coupe launcher ammo, Truck armour).
 */
export function grantVehicleOccupantReward(
  kind: CarEntity['kind'],
  hasSpecial: boolean,
): VehicleRewardResult {
  if (!hasSpecial) {
    return { cashBonus: 0, armourBonus: 0, ammoBonus: 0, message: null };
  }
  if (kind === 'taxi') {
    return {
      cashBonus: 25,
      armourBonus: 0,
      ammoBonus: 0,
      message: 'Taxi fare bonus: +$25!',
    };
  }
  if (kind === 'truck') {
    return {
      cashBonus: 0,
      armourBonus: 50,
      ammoBonus: 0,
      message: 'Harbor utility truck: +50 Armor!',
    };
  }
  return {
    cashBonus: 0,
    armourBonus: 0,
    ammoBonus: 5,
    message: 'Sports coupe trunk: +5 Firework rounds!',
  };
}

// --- 2. Pickups (PickupObject.hpp / PickupObject.cpp) ---

export type PickupKind = 'health' | 'armour' | 'adrenaline' | 'package' | 'money' | 'launcher';

export interface PickupEntity {
  id: string;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  colorHex: number;
  enabled: boolean;
  collected: boolean;
  respawn: boolean;
  respawnTime: number;
  enableTimer: number;
  amount: number;
}

// Corona colors ported from PickupObject.cpp colours[14]
export const PICKUP_CORONA_COLORS: Record<PickupKind, number> = {
  health: 0x22c55e,
  armour: 0x38bdf8,
  adrenaline: 0xf43f5e,
  package: 0xfef08a,
  money: 0x10b981,
  launcher: 0xf97316,
};

export function createStarterPickups(): PickupEntity[] {
  const make = (
    id: string,
    kind: PickupKind,
    x: number,
    y: number,
    z: number,
    amount = 1,
  ): PickupEntity => {
    const isCollectable = kind === 'package';
    const isMoney = kind === 'money';
    return {
      id,
      kind,
      x,
      y,
      z,
      colorHex: PICKUP_CORONA_COLORS[kind],
      enabled: true,
      collected: false,
      respawn: !isCollectable && !isMoney,
      respawnTime: kind === 'adrenaline' ? 25 : 18,
      enableTimer: 0,
      amount,
    };
  };

  return [
    // Street utility pickups
    make('pk-health-1', 'health', -4.8, 1.05, 5.2, 100),
    make('pk-armour-1', 'armour', 5.2, 1.05, -5.0, 100),
    make('pk-adren-1', 'adrenaline', -12.5, 1.05, -2.0, 10),
    make('pk-launch-1', 'launcher', 7.6, 1.05, 11.3, 8),
    make('pk-money-1', 'money', -8.0, 1.05, -13.5, 75),

    // 5 Hidden Packages (CollectablePickup) across Harborblock Island
    make('pkg-1', 'package', 26.2, 1.05, 1.2, 100),   // End of wooden pier
    make('pkg-2', 'package', 19.2, 1.05, -13.2, 100), // Near the coastal lighthouse
    make('pkg-3', 'package', -19.5, 1.05, 11.5, 100), // West park grove
    make('pkg-4', 'package', -16.5, 1.05, -17.5, 100), // North-west bluff
    make('pkg-5', 'package', 9.8, 1.05, 18.2, 100),   // South waterfront boardwalk
  ];
}

/**
 * Ported from PickupObject::tick corona pulse modulation:
 * 0.5 * (sin(t * 3.0664064) * 0.3 + 0.3), scaled to [0.35, 0.95] for crisp Three.js glow.
 */
export function computeCoronaPulse(elapsedSec: number): number {
  const raw = 0.5 * (Math.sin(elapsedSec * 3.0664064) * 0.3 + 0.3);
  return 0.35 + raw * 2.0;
}

export function stepPickupRespawn(pickup: PickupEntity, dt: number): boolean {
  if (pickup.enabled || !pickup.respawn) return false;
  pickup.enableTimer -= dt;
  if (pickup.enableTimer <= 0) {
    pickup.enabled = true;
    pickup.collected = false;
    pickup.enableTimer = 0;
    return true;
  }
  return false;
}

// --- 3. Roam Gadgets, Combat State & Ballistic Projectiles (Weapon.cpp + ProjectileObject.cpp) ---

export type GadgetId = 'firework' | 'blaster' | 'bash';

export interface GadgetSpec {
  id: GadgetId;
  label: string;
  scanType: 'Projectile' | 'HitScan' | 'Radius';
  cooldown: number;
  range: number;
  splashRadius: number;
  damage: number;
}

export const GADGET_SPECS: Record<GadgetId, GadgetSpec> = {
  firework: {
    id: 'firework',
    label: 'Firework',
    scanType: 'Projectile',
    cooldown: 0.55,
    range: 26,
    splashRadius: 5.5,
    damage: 45,
  },
  blaster: {
    id: 'blaster',
    label: 'Zapper',
    scanType: 'HitScan',
    cooldown: 0.25,
    range: 28,
    splashRadius: 1.4,
    damage: 30,
  },
  bash: {
    id: 'bash',
    label: 'Dash Bash',
    scanType: 'Radius',
    cooldown: 0.4,
    range: 2.4,
    splashRadius: 3.0,
    damage: 25,
  },
};

export const GADGET_ORDER: GadgetId[] = ['firework', 'blaster', 'bash'];

export interface PlayerCombatState {
  health: number;
  armour: number;
  activeGadget: GadgetId;
  ammo: Record<GadgetId, number>;
  hiddenPackagesCollected: number;
  hiddenPackageCount: number;
}

export function createInitialCombatState(hiddenPackageCount = 5): PlayerCombatState {
  return {
    health: 100,
    armour: 25,
    activeGadget: 'firework',
    ammo: {
      firework: 12,
      blaster: 99,
      bash: 999,
    },
    hiddenPackagesCollected: 0,
    hiddenPackageCount,
  };
}

export function applyPlayerDamage(state: PlayerCombatState, hitpoints: number): PlayerCombatState {
  let remaining = Math.max(0, hitpoints);
  let armour = state.armour;
  let health = state.health;
  if (armour > 0) {
    const absorbed = Math.min(armour, remaining);
    armour -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    health = Math.max(10, health - remaining); // keep sandbox fun (never hard-locks player)
  }
  return { ...state, health, armour };
}

export interface PickupCollectionOutcome {
  accepted: boolean;
  cashDelta: number;
  triggerAdrenaline: boolean;
  feedback: string;
}

export function applyPickupToPlayer(
  pickup: PickupEntity,
  combat: PlayerCombatState,
): PickupCollectionOutcome {
  if (!pickup.enabled) {
    return { accepted: false, cashDelta: 0, triggerAdrenaline: false, feedback: '' };
  }

  if (pickup.kind === 'health') {
    if (combat.health >= 100) {
      return { accepted: false, cashDelta: 0, triggerAdrenaline: false, feedback: '' };
    }
    combat.health = 100;
    return { accepted: true, cashDelta: 0, triggerAdrenaline: false, feedback: 'Health restored to 100%!' };
  }

  if (pickup.kind === 'armour') {
    if (combat.armour >= 100) {
      return { accepted: false, cashDelta: 0, triggerAdrenaline: false, feedback: '' };
    }
    combat.armour = 100;
    return { accepted: true, cashDelta: 0, triggerAdrenaline: false, feedback: 'Armor Shield maxed to 100%!' };
  }

  if (pickup.kind === 'adrenaline') {
    return {
      accepted: true,
      cashDelta: 0,
      triggerAdrenaline: true,
      feedback: 'Picked up Adrenaline Pill — 0.3x Slow-Mo activated!',
    };
  }

  if (pickup.kind === 'money') {
    return {
      accepted: true,
      cashDelta: pickup.amount,
      triggerAdrenaline: false,
      feedback: `Found street cash bundle (+$${pickup.amount})!`,
    };
  }

  if (pickup.kind === 'launcher') {
    combat.ammo.firework += pickup.amount;
    return {
      accepted: true,
      cashDelta: 0,
      triggerAdrenaline: false,
      feedback: `Picked up +${pickup.amount} Firework Launcher rounds!`,
    };
  }

  // CollectablePickup (Hidden Package)
  combat.hiddenPackagesCollected = Math.min(
    combat.hiddenPackageCount,
    combat.hiddenPackagesCollected + 1,
  );
  const allFound = combat.hiddenPackagesCollected >= combat.hiddenPackageCount;
  const reward = allFound ? 500 : pickup.amount;
  return {
    accepted: true,
    cashDelta: reward,
    triggerAdrenaline: false,
    feedback: allFound
      ? `All ${combat.hiddenPackageCount} Hidden Packages found! +$${reward} Grand Bonus!`
      : `Hidden Package ${combat.hiddenPackagesCollected} of ${combat.hiddenPackageCount} found (+$${reward})!`,
  };
}

export interface ProjectileEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuseTimer: number;
  splashRadius: number;
  damage: number;
  exploded: boolean;
}

/**
 * Steps a ballistic projectile (ported from ProjectileObject::tick + Weapon::fireProjectile).
 * Returns true if the projectile detonated on this frame (ground impact or fuse expiry).
 */
export function stepProjectile(
  proj: ProjectileEntity,
  dt: number,
  groundY: number,
  gravity = 19.5,
): boolean {
  if (proj.exploded) return false;
  proj.fuseTimer -= dt;
  proj.vy -= gravity * dt;
  proj.x += proj.vx * dt;
  proj.y += proj.vy * dt;
  proj.z += proj.vz * dt;

  if (proj.y <= groundY + 0.25 || proj.fuseTimer <= 0) {
    proj.y = Math.max(proj.y, groundY + 0.25);
    proj.exploded = true;
    return true;
  }
  return false;
}

export interface SplashTarget {
  id: string;
  x: number;
  z: number;
}

export interface SplashHit {
  id: string;
  distance: number;
  falloffDamage: number;
}

/**
 * Ported from ProjectileObject::explode() + WeaponScan: computes distance-attenuated splash hits.
 */
export function evaluateSplashScan(
  centerX: number,
  centerZ: number,
  radius: number,
  baseDamage: number,
  targets: SplashTarget[],
): SplashHit[] {
  const hits: SplashHit[] = [];
  for (const t of targets) {
    const dist = Math.hypot(t.x - centerX, t.z - centerZ);
    if (dist <= radius) {
      hits.push({
        id: t.id,
        distance: dist,
        falloffDamage: baseDamage / Math.max(dist, 1),
      });
    }
  }
  return hits.sort((a, b) => a.distance - b.distance);
}

// --- 4. Water Wave Formula (WaterRenderer.cpp + GameShaders::WaterHQ) ---

export function getWaveHeightAt(x: number, z: number, timeSec: number): number {
  return Math.sin(timeSec * 1.45 + (x + z) * 0.16) * 0.14;
}
