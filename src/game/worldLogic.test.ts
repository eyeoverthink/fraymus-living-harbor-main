import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBlockStackY,
  createCitizen,
  createStarterWorld,
  deserializeWorld,
  findOpenSpotFor,
  getShopIncomePerTick,
  getShopUpgradeCost,
  getTerrainZone,
  groundHeightAt,
  newestCity,
  serializeWorld,
  stepCitizenNeeds,
} from './worldLogic.ts';

test('terrain classification separates plaza, road, coast, and ocean water', () => {
  assert.equal(getTerrainZone(0, 0), 'road'); // central cross avenue
  assert.equal(getTerrainZone(0, 4), 'plaza');
  assert.equal(getTerrainZone(14, 0), 'road');
  assert.equal(getTerrainZone(25, 0), 'road'); // Grand Strait Suspension Bridge span
  assert.equal(getTerrainZone(25, 7.2), 'water'); // eastern harbor ferry bay
  assert.equal(getTerrainZone(36, 12), 'water');
  assert.ok(groundHeightAt(0, 4) > groundHeightAt(36, 12));
});

test('block stacking computes exact vertical stack height', () => {
  const base = groundHeightAt(-3, -4.5);
  const y0 = computeBlockStackY([], -3, -4.5, 1.5);
  assert.equal(y0, Number(base.toFixed(3)));

  const y1 = computeBlockStackY([{ x: -3, y: y0, z: -4.5 }], -3, -4.5, 1.5);
  assert.equal(y1, Number((base + 1.5).toFixed(3)));
});

test('shop income and upgrade costs scale with business level', () => {
  const lvl1 = getShopIncomePerTick({ kind: 'cafe', level: 1 });
  const lvl3 = getShopIncomePerTick({ kind: 'cafe', level: 3 });
  assert.ok(lvl3 > lvl1);
  assert.ok(getShopUpgradeCost(2) > getShopUpgradeCost(1));
});

test('citizen needs decay over time and recover when visiting a shop', () => {
  const citizen = createCitizen('c1', 0, 0, 0);
  const tired = stepCitizenNeeds(citizen, 10, null);
  assert.ok(tired.needs.hunger < citizen.needs.hunger);

  const fed = stepCitizenNeeds(tired, 0.1, 'bakery');
  assert.ok(fed.needs.hunger > tired.needs.hunger);
  assert.equal(fed.activity, 'Enjoying pastry');
});

test('world save and load serialization preserves city data cleanly', () => {
  const starter = createStarterWorld();
  starter.cash = 980;
  starter.atmosphere.weather = 'rain';
  starter.atmosphere.timeOfDay = 'sunset';

  const serialized = serializeWorld(starter);
  const restored = deserializeWorld(serialized);
  assert.ok(restored);
  assert.equal(restored.cash, 980);
  assert.equal(restored.atmosphere.weather, 'rain');
  assert.equal(restored.atmosphere.timeOfDay, 'sunset');
  assert.equal(restored.shops.length, starter.shops.length);
  assert.equal(restored.lighthouses.length, starter.lighthouses.length);

  assert.equal(deserializeWorld('not valid json'), null);
});

test('findOpenSpotFor respects land, coast, and water zones', () => {
  const waterSpot = findOpenSpotFor('water', []);
  assert.equal(getTerrainZone(waterSpot.x, waterSpot.z), 'water');

  const coastSpot = findOpenSpotFor('coast', []);
  assert.equal(getTerrainZone(coastSpot.x, coastSpot.z), 'coast');

  const landSpot = findOpenSpotFor('land', []);
  const landZone = getTerrainZone(landSpot.x, landSpot.z);
  assert.ok(landZone === 'city_lot' || landZone === 'plaza');
});

test('after a reload the city goes on from the newest save, by hand or by itself', () => {
  const city = (cash: number, savedAt: string) => JSON.stringify({ ...createStarterWorld(), cash, savedAt });
  const early = city(100, '2026-12-25T10:00:00.000Z');
  const late = city(200, '2026-12-25T11:00:00.000Z');
  assert.equal(newestCity(early, late)?.cash, 200);
  assert.equal(newestCity(late, early)?.cash, 200);
  assert.equal(newestCity(null, early)?.cash, 100);
  assert.equal(newestCity(early, 'broken')?.cash, 100);
  assert.equal(newestCity(null, null), null);
});
