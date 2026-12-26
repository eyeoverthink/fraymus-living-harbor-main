// Living City tests. Run: node --test livingCity.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeRng, timeOfDayAt } from './types.ts';
import type { CityEvent, CityState } from './types.ts';
import { OUTSIDE, PLAYER, TOWN, balanceOf, citizenAccount, createLedger, ledgerTotal, shopAccount, transfer } from './ledger.ts';
import { addNode, findRoute, setBlocked } from './sidewalks.ts';
import { addCitizen, createCity, makeHome, makeShop, openingFloat } from './city.ts';
import { decide } from './mind.ts';
import { applyChange, collectShop, stepCity } from './simulation.ts';
import { buildApproved, createGrowthMemory, firstBadReceipt, recordEvents, runGrowthCycle } from './growth.ts';
import { boundsAround, checkBounds, cityFromSeed, diffScans, hintsFromDiff, overpassQuery, seedFromOverpass, shopKindFromTags, weatherFromOpenMeteo } from './realWorld.ts';

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));

/** A street of `n` corners, 10 apart, in a line: s0 - s1 - ... */
function street(n: number): CityState {
  const city = createCity(9 * 60);
  for (let i = 0; i < n; i++) addNode(city, i * 10, 0, i > 0 ? [`s${i - 1}`] : [], 'base', `s${i}`);
  return city;
}

function run(city: CityState, minutes: number, rng: () => number, onEvents?: (e: CityEvent[]) => void): CityEvent[] {
  const all: CityEvent[] = [];
  for (let t = 0; t < minutes; t += 2) {
    const ev = stepCity(city, 2, rng);
    all.push(...ev);
    onEvents?.(ev);
  }
  return all;
}

test('ledger: money only moves, it is never made', () => {
  const l = createLedger();
  assert.equal(transfer(l, 0, OUTSIDE, 'a', 50, 'in'), true);
  assert.equal(transfer(l, 0, 'a', 'b', 20, 'pay'), true);
  assert.equal(transfer(l, 0, 'b', 'a', 21, 'too much'), false, 'cannot spend more than you have');
  assert.equal(transfer(l, 0, 'a', 'b', 1.5, 'fraction'), false, 'whole credits only');
  assert.equal(transfer(l, 0, 'a', 'b', -5, 'negative'), false);
  assert.equal(balanceOf(l, 'a'), 30);
  assert.equal(balanceOf(l, 'b'), 20);
  assert.equal(ledgerTotal(l), 0);
});

test('sidewalks: citizens route around a blocked corner, or learn there is no way', () => {
  const city = createCity();
  addNode(city, 0, 0, [], 'base', 'a');
  addNode(city, 10, 0, ['a'], 'base', 'b');
  addNode(city, 20, 0, ['b'], 'base', 'c');
  addNode(city, 10, 10, ['a', 'c'], 'base', 'd');
  assert.deepEqual(findRoute(city, 'a', 'c')?.steps, ['b', 'c']);
  setBlocked(city, 'b', true);
  assert.deepEqual(findRoute(city, 'a', 'c')?.steps, ['d', 'c']);
  setBlocked(city, 'd', true);
  assert.equal(findRoute(city, 'a', 'c'), null);
});

test('a hungry citizen walks the sidewalk to a player-built shop, pays, and feels better', () => {
  const city = street(4);
  const shop = makeShop(city, 'bakery', 's3', 'player', 'player');
  shop.jobs = 0;
  applyChange(city, { type: 'shop-built', shop });
  const c = addCitizen(city, 's0', null, 40);
  c.needs.hunger = 20;
  const seen = new Set<string>();
  const events = run(city, 40, makeRng(1), () => seen.add(c.nodeId));
  const bought = events.filter((e) => e.type === 'bought');
  assert.equal(bought.length >= 1, true, 'they bought something');
  assert.deepEqual(['s1', 's2', 's3'].every((id) => seen.has(id)), true, 'they walked every corner on the way');
  assert.equal(c.needs.hunger > 20, true);
  assert.equal(balanceOf(city.ledger, citizenAccount(c.id)), 40 - shop.price * bought.length);
  assert.equal(balanceOf(city.ledger, TOWN), Math.round(shop.price * 0.2) * bought.length, 'the town took its tax');
  assert.equal(balanceOf(city.ledger, shopAccount(shop.id)), (shop.price - Math.round(shop.price * 0.2) - Math.round(shop.price * 0.3)) * bought.length, 'the shop keeps what is left after tax and stock');
  assert.equal(ledgerTotal(city.ledger), 0);
});

test('a citizen with no money cannot buy, and the city hears about it', () => {
  const city = street(3);
  const shop = makeShop(city, 'bakery', 's2', 'player', 'player');
  shop.jobs = 0;
  applyChange(city, { type: 'shop-built', shop });
  const c = addCitizen(city, 's0', null, 0);
  c.needs.hunger = 20;
  const events = run(city, 30, makeRng(1));
  assert.equal(events.some((e) => e.type === 'bought'), false);
  assert.equal(events.some((e) => e.type === 'unmet' && e.cause === 'too-dear'), true);
  assert.equal(shop.visitors, 0);
});

test('a citizen takes a job at a shop and is paid from the till, never from nowhere', () => {
  const city = street(3);
  const shop = makeShop(city, 'cafe', 's2', 'player', 'player');
  applyChange(city, { type: 'shop-built', shop });
  const worker = addCitizen(city, 's0', null, 0);
  // An empty till: the shop cannot pay, so it does not hire, and no money appears.
  let events = run(city, 120, makeRng(2));
  assert.equal(events.some((e) => e.type === 'hired'), false, 'no till, no job');
  assert.equal(balanceOf(city.ledger, citizenAccount(worker.id)), 0);
  // The till gets its opening float. Now the job is real and so are the wages.
  openingFloat(city, shop);
  events = run(city, 150, makeRng(2));
  assert.equal(events.filter((e) => e.type === 'hired').length, 1);
  const paid = events.filter((e) => e.type === 'paid').length;
  assert.equal(paid >= 1, true);
  assert.equal(balanceOf(city.ledger, citizenAccount(worker.id)), paid * shop.wage);
  assert.equal(balanceOf(city.ledger, shopAccount(shop.id)), 20 - paid * shop.wage, 'every wage came out of the till');
  // The till runs dry: hours go unpaid, and after three in a row the worker walks out.
  events = run(city, 1500, makeRng(2));
  assert.equal(events.filter((e) => e.type === 'unpaid').length >= 3, true);
  assert.equal(events.some((e) => e.type === 'quit'), true, 'unpaid staff leave');
  assert.equal(events.some((e) => e.type === 'hired'), false, 'and are not hired back by a shop that cannot pay');
  assert.equal(worker.jobShopId, null);
  assert.equal(balanceOf(city.ledger, shopAccount(shop.id)) >= 0, true, 'a till never goes below zero');
  assert.equal(ledgerTotal(city.ledger), 0);
});

test('weather: a storm sends everyone indoors; rain puts people off a long walk', () => {
  const city = street(8);
  const home = makeHome(city, 's0', 2, 'base');
  applyChange(city, { type: 'home-built', home });
  const far = makeShop(city, 'bakery', 's7', 'player', 'player');
  far.jobs = 0;
  applyChange(city, { type: 'shop-built', shop: far });
  const c = addCitizen(city, 's2', home.id, 50);
  c.needs.hunger = 50;
  // Clear: 50 away is within reach.
  assert.equal(decide(city, c, makeRng(1)).plan.targetId, far.id);
  // Rain: the same walk counts as more than twice as far, so they stay in.
  applyChange(city, { type: 'weather', weather: 'rain' });
  const wet = decide(city, c, makeRng(1));
  assert.notEqual(wet.plan.kind, 'shop');
  assert.equal(wet.plan.kind, 'home');
  // Storm: straight to the nearest roof.
  applyChange(city, { type: 'weather', weather: 'clear' });
  run(city, 4, makeRng(1));
  assert.equal(c.indoors, false);
  const events = applyChange(city, { type: 'weather', weather: 'storm' });
  const after = [...events, ...run(city, 30, makeRng(1))];
  assert.equal(after.some((e) => e.type === 'took-cover'), true);
  assert.equal(c.indoors, true, 'under a roof during the storm');
  applyChange(city, { type: 'weather', weather: 'clear' });
  run(city, 10, makeRng(1));
  assert.equal(c.plan.kind !== 'shelter', true, 'back out when it clears');
});

test('landscape: a new shop draws people in; a removed shop lays off staff and turns walkers around', () => {
  const city = street(5);
  const a = addCitizen(city, 's0', null, 30);
  const b = addCitizen(city, 's1', null, 30);
  run(city, 6, makeRng(3));
  const shop = makeShop(city, 'arcade', 's4', 'player', 'player');
  openingFloat(city, shop);
  const noticed = applyChange(city, { type: 'shop-built', shop });
  assert.equal(noticed.filter((e) => e.type === 'noticed-new-shop').length, 2);
  const events = run(city, 60, makeRng(3));
  assert.equal(events.some((e) => e.type === 'hired'), true, 'someone took the job');
  assert.equal(events.some((e) => e.type === 'bought'), true, 'someone tried the new place');
  // Give the till something, then knock the shop down.
  const till = balanceOf(city.ledger, shopAccount(shop.id));
  const gone = applyChange(city, { type: 'shop-removed', shopId: shop.id });
  assert.equal(gone.some((e) => e.type === 'laid-off'), true);
  assert.equal(city.shops.length, 0);
  assert.equal([a, b].every((c) => c.jobShopId === null && c.plan.targetId !== shop.id), true);
  assert.equal(balanceOf(city.ledger, PLAYER), till, 'the owner gets the till');
  assert.equal(ledgerTotal(city.ledger), 0);
  run(city, 30, makeRng(3)); // nobody crashes walking to a shop that is gone
});

test('landscape: closing a sidewalk makes walkers find another way without leaving the path', () => {
  const city = createCity(9 * 60);
  addNode(city, 0, 0, [], 'base', 'a');
  addNode(city, 10, 0, ['a'], 'base', 'b');
  addNode(city, 20, 0, ['b'], 'base', 'c');
  addNode(city, 10, 10, ['a', 'c'], 'base', 'd');
  const shop = makeShop(city, 'bakery', 'c', 'player', 'player');
  shop.jobs = 0;
  applyChange(city, { type: 'shop-built', shop });
  const cit = addCitizen(city, 'a', null, 30);
  cit.needs.hunger = 10;
  stepCity(city, 1, makeRng(1)); // sets off towards b, part-way along
  assert.deepEqual(cit.path, ['b', 'c']);
  const ev = applyChange(city, { type: 'node-blocked', nodeId: 'b', blocked: true });
  assert.equal(ev.some((e) => e.type === 'rerouted'), true);
  assert.deepEqual(cit.path, ['a', 'd', 'c'], 'walks back to the corner, then round');
  const events = run(city, 30, makeRng(1));
  assert.equal(events.some((e) => e.type === 'bought'), true);
});

test('the player can collect from a shop they own, leaving wages in the till', () => {
  const city = street(2);
  const shop = makeShop(city, 'cafe', 's1', 'player', 'player');
  applyChange(city, { type: 'shop-built', shop });
  transfer(city.ledger, 0, OUTSIDE, shopAccount(shop.id), 100, 'sales');
  const got = collectShop(city, shop);
  assert.equal(got, 100 - shop.wage * 2);
  assert.equal(balanceOf(city.ledger, PLAYER), got);
  assert.equal(collectShop(city, shop), 0, 'nothing more to take');
});

function seedTown(): CityState {
  // A 4 by 4 grid of corners, two homes, one cafe. Nowhere to eat or play.
  const city = createCity(8 * 60);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      const links: string[] = [];
      if (c > 0) links.push(`g${r}_${c - 1}`);
      if (r > 0) links.push(`g${r - 1}_${c}`);
      addNode(city, c * 10, r * 10, links, 'base', `g${r}_${c}`);
    }
  for (const id of ['g0_0', 'g3_3']) {
    const home = makeHome(city, id, 3, 'base');
    applyChange(city, { type: 'home-built', home });
    for (let i = 0; i < 3; i++) addCitizen(city, id, home.id, 40);
  }
  const cafe = makeShop(city, 'cafe', 'g1_1', 'player', 'player');
  openingFloat(city, cafe);
  applyChange(city, { type: 'shop-built', shop: cafe });
  return city;
}

test('the city builds itself: it sees what people lack, builds it with its own tax money, and keeps going', () => {
  const city = seedTown();
  const memory = createGrowthMemory();
  const rng = makeRng(7);
  const start = { shops: city.shops.length, people: city.citizens.length, nodes: Object.keys(city.nodes).length };
  const kinds = new Set<string>();
  for (let day = 0; day < 40; day++) {
    run(city, 1440, rng, (ev) => recordEvents(memory, ev));
    const result = runGrowthCycle(city, memory);
    recordEvents(memory, result.events);
    for (const b of result.receipt.built) kinds.add(b.kind + (b.shopKind ? ':' + b.shopKind : ''));
    assert.equal(ledgerTotal(city.ledger), 0, `books balance on day ${day}`);
    assert.equal(balanceOf(city.ledger, TOWN) >= 0, true, 'the town never overspends');
  }
  assert.equal(city.shops.length > start.shops + 1, true, `more shops (${start.shops} -> ${city.shops.length})`);
  assert.equal(city.citizens.length > start.people, true, `more people (${start.people} -> ${city.citizens.length})`);
  assert.equal(Object.keys(city.nodes).length > start.nodes, true, 'it laid new sidewalk when it ran out of corners');
  const late = memory.receipts.slice(-15).reduce((a, r) => a + r.built.length, 0);
  assert.equal(late > 0, true, 'still building in the last 15 days: it does not stall');
  assert.equal([...kinds].some((k) => k.startsWith('shop:bakery') || k.startsWith('shop:pizzeria')), true, 'it built somewhere to eat, because people went hungry');
  assert.equal(city.shops.every((s) => city.nodes[s.nodeId] !== undefined), true);
  assert.equal(memory.receipts.length, 40);
  assert.equal(firstBadReceipt(memory.receipts), null, 'every receipt names the one before it');
  for (const c of city.citizens) assert.equal(balanceOf(city.ledger, citizenAccount(c.id)) >= 0, true);
});

test('the loop feeds on itself: each receipt carries the last one, and a changed receipt is caught', () => {
  const city = seedTown();
  const memory = createGrowthMemory();
  const rng = makeRng(11);
  for (let day = 0; day < 14; day++) {
    run(city, 1440, rng, (ev) => recordEvents(memory, ev));
    runGrowthCycle(city, memory);
  }
  const r = memory.receipts;
  assert.equal(r[0].parentHash, 'genesis');
  for (let i = 1; i < r.length; i++) assert.equal(r[i].parentHash, r[i - 1].hash);
  assert.equal(firstBadReceipt(r), null);
  const forged = r.map((x) => ({ ...x }));
  forged[2] = { ...forged[2], spent: forged[2].spent + 1000 };
  assert.equal(firstBadReceipt(forged), 3);
  assert.equal(r.some((x) => x.learned.length > 0), true, 'it judged what it built before');
});

test('the same seed gives the same city, every time', () => {
  const once = () => {
    const city = seedTown();
    const memory = createGrowthMemory();
    const rng = makeRng(42);
    for (let day = 0; day < 8; day++) {
      run(city, 1440, rng, (ev) => recordEvents(memory, ev));
      runGrowthCycle(city, memory);
    }
    return memory.parentHash + ':' + city.shops.length + ':' + city.citizens.length;
  };
  assert.equal(once(), once());
});

test('propose mode changes nothing until the player approves', () => {
  const city = seedTown();
  const memory = createGrowthMemory();
  const rng = makeRng(7);
  for (let day = 0; day < 6; day++) run(city, 1440, rng, (ev) => recordEvents(memory, ev));
  transfer(city.ledger, city.clockMin, OUTSIDE, TOWN, 500, 'a grant, so the town can afford the plan');
  const shops = city.shops.length;
  const fund = balanceOf(city.ledger, TOWN);
  // Look without closing the cycle: propose via a copy of the memory.
  const peek = runGrowthCycle(city, structuredClone(memory), { mode: 'propose', maxPopulation: 400, maxNodes: 1500, reserve: 20 });
  assert.equal(city.shops.length, shops);
  assert.equal(balanceOf(city.ledger, TOWN), fund);
  assert.equal(peek.wanted.length > 0, true, 'it has ideas');
  assert.equal(peek.wanted.every((a) => a.why.length > 0), true, 'and a reason for each');
  const done = buildApproved(city, memory, [peek.wanted[0]]);
  assert.equal(done.receipt.built.length, 1);
  assert.equal(balanceOf(city.ledger, TOWN), fund - peek.wanted[0].cost);
});

test('real world: a map answer becomes sidewalks and shops', () => {
  const bounds = { south: 39.998, west: -100.0045, north: 40.002, east: -99.9975 };
  const seed = seedFromOverpass(fixture('overpass-handmade.json'), bounds);
  assert.equal(seed.nodes.length, 8);
  assert.equal(seed.places.length, 4, 'cafe, bakery, diner, arcade');
  assert.equal(seed.skippedPlaces, 1, 'the city has no shop for a hair salon, so it is left out');
  const byId = Object.fromEntries(seed.nodes.map((n) => [n.id, n]));
  assert.deepEqual(byId.osm2.links.sort(), ['osm1', 'osm3', 'osm5', 'osm6']);
  assert.equal(byId.osm5.z < byId.osm2.z, true, 'north is up');
  assert.equal(byId.osm4.x > byId.osm1.x, true, 'east is right');
  const span = Math.max(...seed.nodes.map((n) => n.x)) - Math.min(...seed.nodes.map((n) => n.x));
  assert.equal(span > 50 && span <= 120, true, 'scaled to the game world');
  const { state, shopOfPlace } = cityFromSeed(seed);
  assert.equal(state.shops.length, 4);
  assert.equal(Object.keys(shopOfPlace).length, 4);
  assert.equal(state.shops.some((s) => s.name.includes('Made-up')), false, 'real names are not shown unless asked for');
  assert.equal(findRoute(state, 'osm1', 'osm8') !== null, true, 'the streets join up');
  // People can live in it straight away.
  const c = addCitizen(state, 'osm1', null, 40);
  c.needs.hunger = 20;
  const events = run(state, 120, makeRng(5));
  assert.equal(events.some((e) => e.type === 'bought'), true);
});

test('real world: scanning again shows what opened and closed, and the city follows', () => {
  const bounds = { south: 39.998, west: -100.0045, north: 40.002, east: -99.9975 };
  const first = fixture('overpass-handmade.json');
  const later = structuredClone(first);
  later.elements = later.elements.filter((e: { id: number }) => e.id !== 104);
  later.elements.push({ type: 'node', id: 106, lat: 39.9986, lon: -100.0021, tags: { shop: 'electronics', name: 'Made-up Gadgets' } });
  const a = seedFromOverpass(first, bounds);
  const b = seedFromOverpass(later, bounds);
  const diff = diffScans(a, b);
  assert.deepEqual(diff.opened.map((p) => p.kind), ['tech']);
  assert.deepEqual(diff.closed.map((p) => p.osmId), [104]);
  const { hints, closedPlaceIds } = hintsFromDiff(diff);
  assert.deepEqual(closedPlaceIds, [104]);
  const { state } = cityFromSeed(a);
  transfer(state.ledger, state.clockMin, OUTSIDE, TOWN, 400, 'a grant');
  const memory = createGrowthMemory();
  memory.hints.push(...hints);
  const result = runGrowthCycle(state, memory);
  assert.equal(result.receipt.built.some((x) => x.shopKind === 'tech'), true, 'the city built what the real street got');
  assert.equal(state.shops.length, 4 + result.receipt.built.filter((x) => x.kind === 'shop').length, 'nothing is torn down without the player');
});

test('real world: weather codes become city weather', () => {
  assert.deepEqual(weatherFromOpenMeteo(fixture('open-meteo-sample.json')), { weather: 'clear', isDay: false });
  const w = (code: number, wind = 5) => weatherFromOpenMeteo({ current: { weather_code: code, wind_speed_10m: wind, is_day: 1 } })?.weather;
  assert.equal(w(0), 'clear');
  assert.equal(w(45), 'fog');
  assert.equal(w(63), 'rain');
  assert.equal(w(81), 'rain');
  assert.equal(w(73), 'snow');
  assert.equal(w(95), 'storm');
  assert.equal(w(2, 80), 'storm', 'a gale counts as a storm');
  assert.equal(weatherFromOpenMeteo({}), null);
});

test('real world: the scan stays small, and only asks for streets and shops', () => {
  assert.equal(checkBounds(boundsAround(47.61, -122.34, 300)), null);
  assert.match(checkBounds(boundsAround(47.61, -122.34, 5000)) ?? '', /too big/);
  assert.match(checkBounds({ south: 1, west: 1, north: 0, east: 2 }) ?? '', /inside out/);
  const q = overpassQuery(boundsAround(47.61, -122.34, 300));
  assert.equal(/building|addr|residential"\]\[/.test(q), false, 'no homes, no addresses');
  assert.equal(shopKindFromTags({ amenity: 'cafe' }), 'cafe');
  assert.equal(shopKindFromTags({ shop: 'electronics' }), 'tech');
  assert.equal(shopKindFromTags({ amenity: 'bank' }), null);
  assert.equal(timeOfDayAt(13 * 60), 'day');
  assert.equal(timeOfDayAt(23 * 60), 'night');
});
