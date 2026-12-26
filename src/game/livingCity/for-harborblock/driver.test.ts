// The driver on Harborblock's own starter world. Run from the repository root:
//   node --test src/game/livingCity/for-harborblock/driver.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildHarborblockAIGraph } from '../../ai/AIGraph.ts';
import { createCitizen, createStarterWorld, getTerrainZone } from '../../worldLogic.ts';
import type { WorldSaveData } from '../../types.ts';
import { makeRng } from '../types.ts';
import type { Weather } from '../types.ts';
import { PLAYER, TOWN, balanceOf, ledgerTotal } from '../ledger.ts';
import { LivingCityDriver, MAX_FLOORS, MAX_RESIDENTS, MAX_TOWN_BUILDINGS, floorsOf } from './driver.ts';
import type { LivingHost } from './driver.ts';

const nodes = buildHarborblockAIGraph(14).nodes;
let made = 0;
function hostFor(world: WorldSaveData): LivingHost {
  return {
    nodes,
    weather: 'clear' as Weather,
    minuteOfDay: 480,
    minutesPerSecond: 0.4,
    lotIsFree: (x, z, r) =>
      [[0, 0], [r, r], [r, -r], [-r, r], [-r, -r]].every(([dx, dz]) => getTerrainZone(x + dx, z + dz) === 'city_lot'),
    newCitizen: (x, z) => createCitizen(`cit-new-${++made}`, x, z, world.citizens.length),
    pace: () => 1,
    isWithPlayer: () => false,
  };
}
/** Play `days` days at `perFrame` game minutes a frame. */
function play(d: LivingCityDriver, world: WorldSaveData, host: LivingHost, days: number, perFrame = 2) {
  const messages: string[] = [];
  let bought = 0;
  for (let i = 0; i < (days * 1440) / perFrame; i++) {
    host.minuteOfDay = (host.minuteOfDay + perFrame) % 1440;
    const n = d.step(world, host, () => null);
    bought += d.lastEvents.filter((e) => e.type === 'bought').length;
    if (n.message) messages.push(n.message);
  }
  return { messages, bought };
}

describe('Living City inside Harborblock', () => {
  it('knows every shop and resident, and every shop can be walked to from its own city', () => {
    const world = createStarterWorld();
    const d = new LivingCityDriver(makeRng(1));
    d.step(world, hostFor(world), () => null);
    assert.equal(d.city!.shops.length, world.shops.length);
    assert.equal(d.city!.citizens.length, world.citizens.length);
    for (const c of world.citizens) assert.ok(d.view(c.id));
    for (const s of world.shops) {
      const at = d.city!.shops.find((x) => x.id === s.id)!;
      assert.ok(Math.hypot(at.x - s.x, at.z - s.z) < 2.7, `${s.name}: its door is at the shop`);
    }
  });

  it('people pay for what they buy, the player collects the profit, and the books add up', () => {
    const world = createStarterWorld();
    for (const s of world.shops) s.storedCash = 0;
    const d = new LivingCityDriver(makeRng(2));
    const { bought } = play(d, world, hostFor(world), 3);
    const collected = world.shops.reduce((a, s) => a + s.storedCash, 0);
    assert.ok(bought > 30, `${bought} sales in 3 days`);
    assert.ok(collected > 0);
    assert.equal(collected, balanceOf(d.city!.ledger, PLAYER), 'every credit in storedCash left the books to the player');
    assert.equal(ledgerTotal(d.city!.ledger), 0);
  });

  it('nobody walks into the sea, jumps, or crosses to the other city', () => {
    const world = createStarterWorld();
    const d = new LivingCityDriver(makeRng(3));
    const host = hostFor(world);
    d.step(world, host, () => null);
    const side = new Map(world.citizens.map((c) => [c.id, c.x > 38]));
    for (let i = 0; i < 60 * 60; i++) {
      const was = world.citizens.map((c) => ({ x: c.x, z: c.z, s: c.speed }));
      host.minuteOfDay = (host.minuteOfDay + 0.4) % 1440; // one second of Fast mode
      d.step(world, host, () => null);
      was.forEach((w, k) => {
        const c = world.citizens[k];
        assert.ok(Math.hypot(c.x - w.x, c.z - w.z) <= w.s * 1.6 + 0.01, `${c.name} jumped`);
      });
    }
    for (const c of world.citizens) {
      assert.notEqual(getTerrainZone(c.x, c.z), 'water', `${c.name} stands in the water`);
      if (side.has(c.id)) assert.equal(c.x > 38, side.get(c.id));
    }
  });

  it('walks at the same visible pace in Live as in Fast', () => {
    const pace = (perSecond: number) => {
      const world = createStarterWorld();
      const d = new LivingCityDriver(makeRng(4));
      const host = { ...hostFor(world), minutesPerSecond: perSecond };
      d.step(world, host, () => null);
      let most = 0;
      for (let i = 0; i < 40; i++) {
        const was = world.citizens.map((c) => ({ x: c.x, z: c.z }));
        host.minuteOfDay += perSecond;
        d.step(world, host, () => null);
        was.forEach((w, k) => { most = Math.max(most, Math.hypot(world.citizens[k].x - w.x, world.citizens[k].z - w.z) / world.citizens[k].speed); });
      }
      return most;
    };
    assert.ok(Math.abs(pace(0.4) - pace(1 / 60)) < 0.05);
  });

  it('grows day by day on open land, within its limits, and tells you why', () => {
    const world = createStarterWorld();
    const d = new LivingCityDriver(makeRng(5));
    const before = { shops: world.shops.length, people: world.citizens.length };
    const { messages } = play(d, world, hostFor(world), 40);
    const homes = d.homes;
    const grown = homes.length + world.shops.length - before.shops;
    assert.ok(homes.every((h) => floorsOf(h) <= MAX_FLOORS));
    assert.ok(grown >= 4, `${grown} buildings in 40 days`);
    assert.ok(grown <= MAX_TOWN_BUILDINGS);
    assert.ok(world.citizens.length > before.people && world.citizens.length <= MAX_RESIDENTS);
    assert.equal(new Set(world.citizens.map((c) => c.id)).size, world.citizens.length);
    assert.ok(messages.length >= 4 && messages.every((m) => /^The town (built|opened|added)/.test(m)));
    const all = [...homes, ...world.shops];
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 4, 'buildings overlap')));
    for (const h of homes) assert.equal(getTerrainZone(h.x, h.z), 'city_lot');
    for (const s of world.shops) if (d.isTownShop(s.id)) assert.equal(s.storedCash, 0, 'the town keeps its own money');
    assert.ok(balanceOf(d.city!.ledger, TOWN) >= 0);
    assert.equal(ledgerTotal(d.city!.ledger), 0);
  });

  it('builds up when there is no land left', () => {
    const world = createStarterWorld();
    const d = new LivingCityDriver(makeRng(12));
    let lots = 2;
    const host = { ...hostFor(world), lotIsFree: () => lots-- > 0 };
    play(d, world, host, 40);
    assert.ok(d.homes.length >= 1 && d.homes.length <= 2);
    assert.ok(d.homes.every((h) => floorsOf(h) === MAX_FLOORS), d.homes.map(floorsOf).join());
    assert.equal(world.citizens.length, 11 + d.homes.length * MAX_FLOORS * 2);
    assert.equal(ledgerTotal(d.city!.ledger), 0);
  });

  it('notices what the player adds, upgrades and removes', () => {
    const world = createStarterWorld();
    const d = new LivingCityDriver(makeRng(6));
    const host = hostFor(world);
    play(d, world, host, 0.5);
    world.shops.push({ id: 'shop-mine', name: 'My Pizza', kind: 'pizzeria', x: 9, z: -17.5, rotation: 0, level: 1, storedCash: 0, visitors: 0 });
    world.shops[0].level = 3;
    world.citizens.push(createCitizen('cit-mine', 1, 6, 0));
    play(d, world, host, 0.1);
    assert.ok(d.city!.shops.some((s) => s.id === 'shop-mine') && d.view('cit-mine'));
    assert.equal(d.city!.shops.find((s) => s.id === world.shops[0].id)!.level, 3);
    const closed = world.shops[1].id;
    world.shops = world.shops.filter((s) => s.id !== closed && s.id !== 'shop-mine');
    world.citizens = world.citizens.filter((c) => c.id !== 'cit-mine' && c.id !== 'cit-1');
    play(d, world, host, 2);
    assert.ok(!d.city!.shops.some((s) => s.id === closed || s.id === 'shop-mine'));
    assert.ok(!d.city!.nodes[`door-${closed}`]);
    assert.equal(d.view('cit-mine'), null);
    assert.ok(d.city!.shops.every((s) => s.staff.every((id) => world.citizens.some((c) => c.id === id))));
    assert.equal(ledgerTotal(d.city!.ledger), 0);
  });

  it('a friend walking with the player is left to the game, and carries on from there after', () => {
    const world = createStarterWorld();
    const d = new LivingCityDriver(makeRng(7));
    let withPlayer = 'cit-2';
    const host = { ...hostFor(world), isWithPlayer: (id: string) => id === withPlayer };
    d.step(world, host, () => null);
    const friend = world.citizens.find((c) => c.id === 'cit-2')!;
    friend.x = 3; friend.z = 9;
    play(d, world, host, 0.05);
    assert.equal(d.view('cit-2'), null);
    assert.deepEqual([friend.x, friend.z], [3, 9]);
    withPlayer = '';
    host.minuteOfDay += 0.01;
    d.step(world, host, () => null);
    assert.ok(d.view('cit-2') && Math.hypot(friend.x - 3, friend.z - 9) < 1);
  });

  it('is saved with the city, catches up on time away, and starts afresh with another city', () => {
    const world = createStarterWorld();
    const d = new LivingCityDriver(makeRng(8));
    const host = hostFor(world);
    play(d, world, host, 3);
    const raw = d.save(world, 'stamp-1', 1_000_000)!;
    const back: WorldSaveData = JSON.parse(JSON.stringify({ ...world, savedAt: 'stamp-1' }));
    const e = new LivingCityDriver(makeRng(9));
    const threeHours = 1_000_000 + 3 * 3600 * 1000;
    const news = e.step(back, hostFor(back), () => raw, threeHours);
    assert.match(news.message!, /^While you were away, 72 hours went by in the city: \d+ sales/);
    assert.ok(e.city!.clockMin - d.city!.clockMin >= 3 * 1440 - 1);
    assert.equal(((e.city!.clockMin % 1440) + 1440) % 1440, 480, 'the clocks agree after catching up');
    assert.equal(ledgerTotal(e.city!.ledger), 0);
    assert.equal(e.save(world, 'x'), null, 'never saves one city under the name of another');
    // Money made by editing the save is not believed.
    const forged = JSON.parse(raw);
    forged.city.ledger.balances.player = 1e9;
    for (const bad of [null, 'nonsense', '{}', JSON.stringify(forged)]) {
      const f = new LivingCityDriver(makeRng(9));
      const w: WorldSaveData = JSON.parse(JSON.stringify(back));
      assert.equal(f.step(w, hostFor(w), () => bad, threeHours).message, null);
    }
    const fresh = createStarterWorld();
    assert.equal(e.step(fresh, hostFor(fresh), () => raw, threeHours).message, null, 'a reset city does not inherit the old one');
    assert.equal(e.homes.length, 0);
  });

  it('five days away take less than a second to play back', () => {
    const world = createStarterWorld();
    const d = new LivingCityDriver(makeRng(10));
    play(d, world, hostFor(world), 30);
    const raw = d.save(world, 's', 0)!;
    const w: WorldSaveData = JSON.parse(JSON.stringify({ ...world, savedAt: 's' }));
    const t = performance.now();
    new LivingCityDriver(makeRng(11)).step(w, hostFor(w), () => raw, 1e12);
    assert.ok(performance.now() - t < 1000, `${Math.round(performance.now() - t)} ms`);
  });
});
