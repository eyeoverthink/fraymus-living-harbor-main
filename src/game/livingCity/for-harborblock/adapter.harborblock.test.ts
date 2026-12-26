// Runs only inside harbor-city, with this folder copied to src/game/livingCity/.
//   node --test src/game/livingCity/for-harborblock/adapter.harborblock.test.ts
// It proves the engine runs on Harborblock's real sidewalk graph and real object shapes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHarborblockAIGraph } from '../../ai/AIGraph.ts';
import { createCitizen } from '../../worldLogic.ts';
import type { CitizenEntity, ShopEntity } from '../../types.ts';
import { makeRng } from '../types.ts';
import { ledgerTotal } from '../ledger.ts';
import { stepCity, applyChange } from '../simulation.ts';
import { createGrowthMemory, recordEvents, runGrowthCycle } from '../growth.ts';
import { addHarborblockShop, cityFromHarborblock, writeBackToHarborblock } from './adapter.ts';

test('the Living City runs on Harborblock’s own sidewalks, shops and citizens', () => {
  const graph = buildHarborblockAIGraph();
  const ped = graph.nodes.filter((n) => n.type === 'Pedestrian');
  assert.equal(ped.length > 0, true, 'Harborblock has sidewalk nodes');
  const shops: ShopEntity[] = [
    { id: 'shop-a', name: 'Harbor Roast Cafe', kind: 'cafe', x: ped[0].x, z: ped[0].z, rotation: 0, level: 1, storedCash: 0, visitors: 0 },
    { id: 'shop-b', name: 'Golden Crumb Bakery', kind: 'bakery', x: ped[3].x, z: ped[3].z, rotation: 0, level: 1, storedCash: 0, visitors: 0 },
  ];
  const citizens: CitizenEntity[] = Array.from({ length: 6 }, (_, i) => createCitizen(`cit-${i}`, ped[(i * 2) % ped.length].x, ped[(i * 2) % ped.length].z, i));
  const city = cityFromHarborblock(graph.nodes, shops, citizens, 'clear');
  assert.equal(Object.keys(city.nodes).length, ped.length);
  assert.equal(city.shops.length, 2);
  assert.equal(city.citizens.length, 6);
  for (const c of city.citizens) c.needs.hunger = 30;

  const rng = makeRng(3);
  const memory = createGrowthMemory();
  let bought = 0;
  for (let t = 0; t < 600; t += 2) {
    const ev = stepCity(city, 2, rng);
    recordEvents(memory, ev);
    bought += ev.filter((e) => e.type === 'bought').length;
    const where = writeBackToHarborblock(city, shops, citizens);
    assert.equal(Object.keys(where).length, 6);
  }
  assert.equal(bought > 0, true, 'citizens walked to the shops and paid');
  assert.equal(shops[0].visitors + shops[1].visitors, bought, 'visit counts reach Harborblock’s shops');
  assert.equal(citizens.every((c) => Number.isFinite(c.x) && Number.isFinite(c.z) && c.activity.length > 0), true);

  // The player places a new shop; a storm rolls in; the growth loop takes a turn.
  const arcade: ShopEntity = { id: 'shop-c', name: 'Star Coin Arcade', kind: 'arcade', x: ped[5].x, z: ped[5].z, rotation: 0, level: 1, storedCash: 0, visitors: 0 };
  assert.equal(addHarborblockShop(city, arcade), true);
  applyChange(city, { type: 'weather', weather: 'storm' });
  for (let t = 0; t < 60; t += 2) stepCity(city, 2, rng);
  assert.equal(city.citizens.filter((c) => c.indoors).length >= 4, true, 'most people got under a roof');
  const result = runGrowthCycle(city, memory);
  assert.equal(result.receipt.cycle, 1);
  assert.equal(ledgerTotal(city.ledger), 0);
});
