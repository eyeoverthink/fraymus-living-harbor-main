import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGE_SPEC,
  FROSTSPIRE_CENTER_X,
  WORLD_CITIES,
  WORLD_LANDMARKS,
  bridgeHeightAt,
  computeClimateBlend,
  computeTemperatureC,
  computeWorldLandmarkPose,
  createDefaultCityClimates,
  getCityAtPoint,
  isOnBridge,
  resolveBlendedClimate,
  sampleFerryPose,
} from './multiCityWorld.ts';
import { findOpenSpotFor, getTerrainZone, groundHeightAt, isOnLand, createStarterWorld } from './worldLogic.ts';
import { parseWorldPrompt } from './worldPromptParser.ts';
import { createHarborblockZoneTree, findLeafZoneAtPoint } from './worldData.ts';
import { buildHarborblockAIGraph } from './ai/AIGraph.ts';

test('Suspension bridge deck is flush at abutments and rises cleanly above water at mid-span', () => {
  const left = bridgeHeightAt(BRIDGE_SPEC.xStart);
  const mid = bridgeHeightAt((BRIDGE_SPEC.xStart + BRIDGE_SPEC.xEnd) / 2);
  const right = bridgeHeightAt(BRIDGE_SPEC.xEnd);

  assert.ok(Math.abs(left - BRIDGE_SPEC.baseDeckY) < 0.01);
  assert.ok(Math.abs(right - BRIDGE_SPEC.baseDeckY) < 0.01);
  assert.ok(mid >= 2.8, `Expected mid-span deck >= 2.8m for boats to pass under, got ${mid}`);
  assert.equal(isOnBridge(38, 0), true);
  assert.equal(isOnBridge(38, 5.5), false);
});

test('Multi-city terrain classifies Harborblock, Grand Bridge, Frostspire Crossing, and Strait Water accurately', () => {
  assert.equal(getTerrainZone(0, 4), 'plaza');
  assert.equal(getTerrainZone(0, 40), 'water');
  assert.equal(getTerrainZone(38, 0), 'road'); // Bridge roadway
  assert.equal(getTerrainZone(38, 10), 'water'); // Strait water alongside bridge
  assert.equal(getTerrainZone(FROSTSPIRE_CENTER_X, 4), 'plaza');
  assert.equal(getTerrainZone(FROSTSPIRE_CENTER_X + 14, 0), 'road');
  assert.equal(getTerrainZone(FROSTSPIRE_CENTER_X, 26), 'coast');
  assert.equal(getTerrainZone(FROSTSPIRE_CENTER_X, 40), 'water');

  assert.equal(isOnLand(38, 0), true);
  assert.equal(isOnLand(FROSTSPIRE_CENTER_X, 4), true);
  assert.equal(isOnLand(38, 14), false);

  assert.ok(groundHeightAt(38, 0) > 2.5, 'Mid-bridge groundHeightAt should match raised deck');
  assert.equal(groundHeightAt(FROSTSPIRE_CENTER_X, 4), 0.34);
});

test('Regional climate blending smoothly transitions from temperate Harborblock to snowy alpine Frostspire', () => {
  const climates = createDefaultCityClimates();
  assert.equal(climates.harborblock.weather, 'clear');
  assert.equal(climates.frostspire.weather, 'snow');
  assert.ok(climates.harborblock.temperatureC > 15);
  assert.ok(climates.frostspire.temperatureC <= 0);

  assert.equal(computeClimateBlend(0), 0);
  assert.equal(computeClimateBlend(38), 0.5);
  assert.equal(computeClimateBlend(76), 1);

  const inHb = resolveBlendedClimate(5, climates);
  const inFs = resolveBlendedClimate(72, climates);
  assert.equal(inHb.dominantCityId, 'harborblock');
  assert.equal(inHb.effectiveWeather, 'clear');
  assert.equal(inFs.dominantCityId, 'frostspire');
  assert.equal(inFs.effectiveWeather, 'snow');
  assert.ok(inHb.temperatureC - inFs.temperatureC >= 18);

  const warmFs = computeTemperatureC('frostspire', 'clear', 'summer', 'day');
  const coldFs = computeTemperatureC('frostspire', 'snow', 'winter', 'night');
  assert.ok(warmFs > coldFs);
  assert.equal(getCityAtPoint(10), 'harborblock');
  assert.equal(getCityAtPoint(65), 'frostspire');
});

test('Inter-city ferries shuttle across the Strait and pass under the Suspension Bridge in water', () => {
  const f0Dock = sampleFerryPose(1.0, 0);
  const f0Mid = sampleFerryPose(15.0, 0);
  assert.equal(f0Dock.docked, true);
  assert.equal(f0Dock.phase, 'DOCKED_BOARDING');
  assert.equal(f0Mid.docked, false);
  assert.equal(f0Mid.phase, 'CROSSING');
  assert.ok(f0Mid.x > f0Dock.x);

  // Channel clipper runs north-south through x ~ 38 under the bridge
  const f1 = sampleFerryPose(0, 1);
  assert.ok(Math.abs(f1.x - 38) <= 6);
  assert.ok(f1.speed > 0.5);
});

test('Starter world populates both Harborblock Bay and Frostspire Crossing with shops, trees, cars, and citizens', () => {
  const world = createStarterWorld();
  const fsShops = world.shops.filter((s) => s.x > 45);
  const fsTrees = world.trees.filter((t) => t.x > 45);
  const fsCitizens = world.citizens.filter((c) => c.x > 45);
  const fsCars = world.cars.filter((c) => c.x > 45);
  const fsLighthouses = world.lighthouses.filter((l) => l.x > 45);

  assert.ok(fsShops.length >= 3, 'Frostspire should start with at least 3 functional shops');
  assert.ok(fsTrees.length >= 6, 'Frostspire should start with alpine pines');
  assert.ok(fsCitizens.length >= 4, 'Frostspire should start with autonomous citizens');
  assert.ok(fsCars.length >= 2, 'Frostspire should start with drivable & traffic cars');
  assert.ok(fsLighthouses.length >= 1, 'Frostspire should start with a coastal lighthouse');

  // Target city placement helper
  const fsSpot = findOpenSpotFor('land', [], () => 0.42, 'frostspire');
  assert.ok(fsSpot.x > 50, `Expected Frostspire land spot x > 50, got ${fsSpot.x}`);
});

test('World prompt parser detects targetCity for Frostspire vs Harborblock', () => {
  const fsPrompt = parseWorldPrompt('sunny sunset in frostspire with 3 ferries and 2 shops');
  assert.equal(fsPrompt.matched, true);
  assert.equal(fsPrompt.targetCity, 'frostspire');
  assert.equal(fsPrompt.timeOfDay, 'sunset');

  const hbPrompt = parseWorldPrompt('stormy night in harborblock with 2 boats');
  assert.equal(hbPrompt.targetCity, 'harborblock');
});

test('Zone tree & AI Road Graph span both cities across the Grand Suspension Bridge', () => {
  const root = createHarborblockZoneTree();
  const bridgeZone = findLeafZoneAtPoint(root, 38, 2, 0);
  const fsPlazaZone = findLeafZoneAtPoint(root, 76, 1, 0);
  assert.ok(bridgeZone?.name.includes('Bridge'), `Expected Bridge zone, got ${bridgeZone?.name}`);
  assert.ok(fsPlazaZone?.name.includes('Frostspire'), `Expected Frostspire zone, got ${fsPlazaZone?.name}`);

  const graph = buildHarborblockAIGraph();
  const fsRoadNode = graph.findNearestNode(76 + 14, 0, 'Vehicle');
  assert.ok(fsRoadNode && Math.abs(fsRoadNode.x - 90) < 2, 'AI Graph should cover Frostspire ring road');

  // World landmarks cover overview, bridge, and Frostspire
  const overview = WORLD_LANDMARKS.find((l) => l.id === 'world_overview');
  assert.ok(overview);
  const pose = computeWorldLandmarkPose(overview!);
  assert.equal(pose.lookX, 38);
  assert.equal(WORLD_CITIES.frostspire.centerX, 76);
});
