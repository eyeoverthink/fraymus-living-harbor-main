import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ChaseCoordinator,
  PedThreat,
  WeatherCondition,
  applyImpactToDynamicProp,
  closestNotMeRayHit,
  createDynamicPropBody,
  createHarborblockTourCutscene,
  createHarborblockWeatherTable,
  createHarborblockZoneTree,
  createStarterVehicleGenerators,
  evaluatePedReaction,
  findLeafZoneAtPoint,
  generateHarborLoopChaseKeyframes,
  getActiveCutsceneCaption,
  getCutscenePositionAt,
  getCutsceneZoomAt,
  interpolateWeatherTable,
  stepDynamicProp,
  stepVehicleGenerators,
  threatFromName,
} from './worldData.ts';

describe('OpenRW data & dynamics systems', () => {
  it('interpolates 24-hour weather smoothly across hours and weather conditions', () => {
    const table = createHarborblockWeatherTable();
    assert.equal(table.length, 96);

    const noonSunny = interpolateWeatherTable(table, WeatherCondition.Sunny, WeatherCondition.Sunny, 1, 13.0);
    const midnightSunny = interpolateWeatherTable(table, WeatherCondition.Sunny, WeatherCondition.Sunny, 1, 0.0);
    assert.ok(noonSunny.sunBrightness > midnightSunny.sunBrightness);

    const blended = interpolateWeatherTable(table, WeatherCondition.Sunny, WeatherCondition.Rainy, 0.5, 13.0);
    const noonRainy = interpolateWeatherTable(table, WeatherCondition.Rainy, WeatherCondition.Rainy, 1, 13.0);
    assert.ok(blended.fogStart < noonSunny.fogStart && blended.fogStart > noonRainy.fogStart);
  });

  it('resolves nested ZoneData leaf districts accurately', () => {
    const tree = createHarborblockZoneTree();

    // Central Fountain Plaza is nested inside Harbor Boulevard inside Harborblock Island
    const plaza = findLeafZoneAtPoint(tree, 0, 1, 0);
    assert.equal(plaza?.name, 'Central Fountain Plaza');
    assert.equal(plaza?.parent?.name, 'Harbor Boulevard');

    const blvd = findLeafZoneAtPoint(tree, 14, 1, 0);
    assert.equal(blvd?.name, 'Harbor Boulevard');

    const marina = findLeafZoneAtPoint(tree, 26, 1, 6);
    assert.equal(marina?.name, 'Boardwalk Pier & Marina');

    const skyline = findLeafZoneAtPoint(tree, 0, 1, -24);
    assert.equal(skyline?.name, 'Skyline Business Row');
  });

  it('interpolates CutsceneData tracks and captions across duration', () => {
    const tour = createHarborblockTourCutscene();
    const posStart = getCutscenePositionAt(tour, 0);
    const posMid = getCutscenePositionAt(tour, 3);
    assert.deepEqual(posStart, [34, 15, 28]);
    assert.ok(posMid[2] < posStart[2]);

    const zoomMid = getCutsceneZoomAt(tour, 3);
    assert.ok(zoomMid > 38 && zoomMid < 44);
    assert.ok(getActiveCutsceneCaption(tour, 1.5)?.includes('Harborblock'));
    assert.equal(getActiveCutsceneCaption(tour, 23.9), null);
  });

  it('replays 30fps ChaseCoordinator vehicle loop keyframes', () => {
    const frames = generateHarborLoopChaseKeyframes(15.2, 10);
    assert.equal(frames.length, 300);

    const chase = new ChaseCoordinator();
    chase.addChaseVehicle('chase_1', frames);
    chase.start();

    const p1 = chase.update(0.5).get('chase_1');
    const p2 = chase.update(0.5).get('chase_1');
    assert.ok(p1 && p2);
    assert.ok(Math.hypot(p2.x - p1.x, p2.z - p1.z) > 1.0);
  });

  it('spawns cars from VehicleGenerator pads only when clear and cooled down', () => {
    const gens = createStarterVehicleGenerators();
    // Blocked on pad 1
    const req1 = stepVehicleGenerators(gens, [{ x: -14.2, z: 9.0 }], 0, 8);
    assert.equal(req1.some((r) => r.generatorId === 1), false);
    assert.equal(req1.length, 2);

    // Cooldown prevents immediate respawn on pads 2 & 3
    const req2 = stepVehicleGenerators(gens, [], 5, 8);
    assert.equal(req2.length, 1);
    assert.equal(req2[0].generatorId, 1);
  });

  it('evaluates PedData threat reactions, uproots dynamic props, and ignores self in raycast', () => {
    assert.equal(threatFromName('EXPLOSION'), PedThreat.EXPLOSION);

    const flee = evaluatePedReaction(
      2,
      2,
      { name: 'cautious', fleeDistance: 10, fear: 80, temper: 10, lawful: 90, avoidFlags: PedThreat.EXPLOSION },
      0,
      0,
      PedThreat.EXPLOSION
    );
    assert.equal(flee.reaction, 'flee');
    assert.equal(flee.cycle, 'SprintPanic');

    const cheer = evaluatePedReaction(
      2,
      2,
      { name: 'fan', fleeDistance: 10, fear: 20, temper: 20, lawful: 80, avoidFlags: PedThreat.FAST_CAR },
      0,
      0,
      PedThreat.EXPLOSION
    );
    assert.equal(cheer.reaction, 'cheer');
    assert.equal(cheer.cycle, 'CheerWave');

    // Uprootable streetlamp
    const lamp = createDynamicPropBody('lamp_1', 10, 0, 4.0);
    assert.equal(applyImpactToDynamicProp(lamp, 2.0, 9, 0), false);
    assert.equal(applyImpactToDynamicProp(lamp, 5.5, 9, 0), true);
    stepDynamicProp(lamp, 0.5);
    assert.ok(lamp.tiltAngle > 0.5);
    stepDynamicProp(lamp, 12.0);
    assert.equal(lamp.uprooted, false);

    // ClosestNotMeRayResultCallback
    const hit = closestNotMeRayHit('player', 0, 0, 1, 0, 20, [
      { id: 'player', x: 0, z: 0, radius: 1 },
      { id: 'far_car', x: 12, z: 0, radius: 1 },
      { id: 'near_car', x: 5, z: 0, radius: 1 },
    ]);
    assert.equal(hit?.id, 'near_car');
  });
});
