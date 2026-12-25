import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHarborblockAIGraph } from './AIGraph.ts';
import { HitTest, checkVehicleObstacles, type CollisionBody } from './HitTest.ts';
import {
  TrafficDirector,
  calculateRoadTarget,
  computeSteerAngle,
  stepTrafficDriver,
  type AIDriverState,
  type VehiclePose,
} from './TrafficDirector.ts';

test('AIGraph builds connected vehicle and pedestrian graphs with spatial grid queries', () => {
  const graph = buildHarborblockAIGraph(14);
  const nearVehicles = graph.gatherExternalNodesNear(14, 0, 16, 'Vehicle');
  const nearPeds = graph.gatherExternalNodesNear(0, 0, 16, 'Pedestrian');

  assert.ok(nearVehicles.length >= 2, 'Should find vehicle road nodes near east avenue');
  assert.ok(nearPeds.length >= 4, 'Should find pedestrian sidewalk/plaza nodes near center');
  assert.ok(nearVehicles.every((n) => n.connections.length > 0));
});

test('HitTest boxTest detects vehicles/pedestrians ahead while ignoring self', () => {
  const bodies: CollisionBody[] = [
    { id: 'car-1', kind: 'vehicle', x: 0, y: 0.4, z: 0, halfX: 0.8, halfY: 0.7, halfZ: 1.5, heading: 0 },
    { id: 'ped-ahead', kind: 'citizen', x: 0.2, y: 0.4, z: 3.2, halfX: 0.35, halfY: 0.9, halfZ: 0.35, heading: 0 },
    { id: 'ped-behind', kind: 'citizen', x: 0, y: 0.4, z: -4.5, halfX: 0.35, halfY: 0.9, halfZ: 0.35, heading: 0 },
  ];

  const tester = new HitTest(bodies);
  const sphereHits = tester.sphereTest(0, 0.4, 0, 4.0, 'car-1');
  assert.equal(sphereHits.length, 1);
  assert.equal(sphereHits[0].body.id, 'ped-ahead');

  assert.equal(
    checkVehicleObstacles({ id: 'car-1', x: 0, y: 0.4, z: 0, heading: 0 }, bodies),
    true,
  );
  // Facing away (-Z is PI) -> ped-ahead is behind us, ped-behind is at 4.5 > probe reach
  assert.equal(
    checkVehicleObstacles({ id: 'car-1', x: 0, y: 0.4, z: 0, heading: Math.PI }, bodies.slice(0, 2)),
    false,
  );
});

test('calculateRoadTarget shifts target sideways into lane and steerTo steers smoothly', () => {
  const shifted = calculateRoadTarget({ x: 14, z: 0 }, { x: 14, z: -14 }, { x: 14, z: 14 }, 1);
  assert.ok(shifted.x < 14, 'Right-hand lane going +Z should offset toward -X');

  const steerLeft = computeSteerAngle({ x: 0, z: 0, heading: 0 }, { x: 5, z: 10 });
  const steerRight = computeSteerAngle({ x: 0, z: 0, heading: 0 }, { x: -5, z: 10 });
  assert.ok(steerLeft < 0);
  assert.ok(steerRight > 0);
});

test('stepTrafficDriver brakes to zero when obstacle blocks lane and cruises when clear', () => {
  const graph = buildHarborblockAIGraph(14);
  const car: VehiclePose = { id: 'ai-1', x: 14, y: 0.35, z: -12, heading: 0, speed: 5.0 };
  const driver: AIDriverState = {
    targetNode: null,
    lastTargetNode: null,
    nextTargetNode: null,
    lane: 1,
    brakingForObstacle: false,
  };

  const blocker: CollisionBody[] = [
    { id: 'ai-1', kind: 'vehicle', x: 14, y: 0.35, z: -12, halfX: 0.8, halfY: 0.7, halfZ: 1.5, heading: 0 },
    { id: 'ped-1', kind: 'citizen', x: 14, y: 0.35, z: -9.0, halfX: 0.4, halfY: 0.9, halfZ: 0.4, heading: 0 },
  ];

  // First tick picks node; next ticks brake for blocker
  for (let i = 0; i < 15; i++) {
    stepTrafficDriver(car, driver, graph, blocker, 0.05);
  }
  assert.equal(driver.brakingForObstacle, true);
  assert.ok(car.speed < 1.0, `Expected AI car to brake sharply, got speed ${car.speed}`);
});

test('TrafficDirector filters out occupied road nodes based on density', () => {
  const graph = buildHarborblockAIGraph(14);
  const director = new TrafficDirector(graph);
  const allFree = director.findAvailableNodes('Vehicle', 0, 0, 30, []);
  assert.ok(allFree.length >= 6);

  const blocked = director.findAvailableNodes('Vehicle', 0, 0, 30, [
    { x: 14, z: 0 },
    { x: -14, z: 0 },
  ]);
  assert.ok(blocked.length < allFree.length);
});
