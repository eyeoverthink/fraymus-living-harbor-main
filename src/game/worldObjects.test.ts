import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VEHICLE_HANDLING,
  applyPickupToPlayer,
  applyPlayerDamage,
  computeCoronaPulse,
  computeVehicleObstacleLookahead,
  createInitialCombatState,
  createStarterPickups,
  evaluateSplashScan,
  getWaveHeightAt,
  grantVehicleOccupantReward,
  stepPickupRespawn,
  stepProjectile,
  type ProjectileEntity,
} from './worldObjects.ts';

test('Vehicle handling profiles and occupant special rewards grant one-time bonuses', () => {
  assert.ok(VEHICLE_HANDLING.coupe.maxSpeed > VEHICLE_HANDLING.truck.maxSpeed);
  assert.ok(computeVehicleObstacleLookahead(15, 15) > computeVehicleObstacleLookahead(0, 15));

  const taxiBonus = grantVehicleOccupantReward('taxi', true);
  assert.equal(taxiBonus.cashBonus, 25);
  assert.equal(grantVehicleOccupantReward('taxi', false).cashBonus, 0);

  const truckBonus = grantVehicleOccupantReward('truck', true);
  assert.equal(truckBonus.armourBonus, 50);

  const coupeBonus = grantVehicleOccupantReward('coupe', true);
  assert.equal(coupeBonus.ammoBonus, 5);
});

test('Pickups handle health/armour limits, respawn timers, and hidden package collection', () => {
  const pickups = createStarterPickups();
  const combat = createInitialCombatState(5);

  const healthPk = pickups.find((p) => p.kind === 'health')!;
  // Full health should decline health pickup just like HealthPickup::onPlayerTouch
  assert.equal(applyPickupToPlayer(healthPk, combat).accepted, false);

  const damaged = applyPlayerDamage(combat, 60); // drains 25 armour + 35 health => 65 health
  assert.equal(damaged.armour, 0);
  assert.equal(damaged.health, 65);

  const healRes = applyPickupToPlayer(healthPk, damaged);
  assert.equal(healRes.accepted, true);
  assert.equal(damaged.health, 100);

  // Respawn timer restores disabled pickup
  healthPk.enabled = false;
  healthPk.enableTimer = 5;
  assert.equal(stepPickupRespawn(healthPk, 2.5), false);
  assert.equal(stepPickupRespawn(healthPk, 3.0), true);
  assert.equal(healthPk.enabled, true);

  // Collect all 5 Hidden Packages -> final package grants grand bonus
  const packages = pickups.filter((p) => p.kind === 'package');
  assert.equal(packages.length, 5);
  let totalBonus = 0;
  for (const pkg of packages) {
    const out = applyPickupToPlayer(pkg, damaged);
    assert.equal(out.accepted, true);
    totalBonus += out.cashDelta;
  }
  assert.equal(damaged.hiddenPackagesCollected, 5);
  assert.equal(totalBonus, 400 + 500);

  // Corona pulse stays within expected bright glow bounds
  const pulse = computeCoronaPulse(1.2);
  assert.ok(pulse >= 0.35 && pulse <= 1.0);
});

test('Projectile ballistics detonate on ground impact and evaluate attenuated splash scan', () => {
  const proj: ProjectileEntity = {
    id: 'p1',
    x: 0,
    y: 2.0,
    z: 0,
    vx: 10,
    vy: 3,
    vz: 0,
    fuseTimer: 3.5,
    splashRadius: 6,
    damage: 50,
    exploded: false,
  };

  let detonated = false;
  for (let i = 0; i < 60 && !detonated; i++) {
    detonated = stepProjectile(proj, 0.05, 0.3);
  }
  assert.equal(detonated, true);
  assert.equal(proj.exploded, true);
  assert.ok(proj.x > 3);

  const hits = evaluateSplashScan(0, 0, 5.5, 50, [
    { id: 'near', x: 1, z: 0 },
    { id: 'mid', x: 4, z: 0 },
    { id: 'far', x: 9, z: 0 },
  ]);
  assert.equal(hits.length, 2);
  assert.equal(hits[0].id, 'near');
  assert.ok(hits[0].falloffDamage > hits[1].falloffDamage);

  // Wave height oscillates smoothly around zero
  const w1 = getWaveHeightAt(0, 0, 0);
  const w2 = getWaveHeightAt(0, 0, Math.PI / (2 * 1.45));
  assert.ok(Math.abs(w1) < 0.01);
  assert.ok(w2 > 0.1);
});
