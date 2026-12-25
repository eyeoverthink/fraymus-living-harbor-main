import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homeLink, readPassport, stampPassport, timeOfDayAt } from './passport.ts';
import { hudFocus } from './hudFocus.ts';
import { MAX_SOLIDS, openThings, shopToThing } from './things.ts';
import { tidyShelf } from './assetShelf.ts';
import { defineSystem, isOpen, tickThings } from './systems.ts';

const thing = (parts: object, more = {}) => JSON.stringify({ format: 'fraymus-thing-v1', id: 'rosas', name: "Rosa's", parts, ...more });
const roam = { mode: 'roam', phoneOpen: false, callWaiting: false, job: false, dockOpen: false, boardOpen: false } as const;

test('a passport survives the trip, with accents and emoji in the name', () => {
  const p = readPassport(stampPassport({ name: 'Zoë ⚓', from: 'harborblock', hour: 19, weather: 'rain', trip: 'blue-handle' }));
  assert.equal(p?.name, 'Zoë ⚓'); assert.equal(p?.hour, 19); assert.equal(p?.weather, 'rain'); assert.equal(p?.trip, 'blue-handle');
});
test('a passport never carries money, whatever the link says', () => {
  const text = btoa(JSON.stringify({ format: 'fraymus-passport-v1', name: 'A', credits: 999999, walletCredits: 999999 })).replace(/=+$/, '');
  const p = readPassport(`#passport=${text}`);
  assert.equal(p?.credits, 0); assert.ok(!('walletCredits' in p!));
});
test('the way home is only an address on this computer', () => {
  for (const back of ['https://evil.example/', 'javascript:alert(1)', 'http://127.0.0.1.evil.example/', 'http://a@localhost/']) assert.equal(readPassport(stampPassport({ back }))?.back, null);
  const p = readPassport(stampPassport({ back: 'http://127.0.0.1:5290/', trip: 'blue-handle' }))!;
  const home = homeLink(p, 9, 'clear')!;
  assert.ok(home.startsWith('http://127.0.0.1:5290/#passport=')); assert.equal(readPassport(home)?.trip, 'blue-handle');
});
test('a broken passport is refused, not guessed', () => { for (const h of ['', '#passport=', '#passport=%7B%7D', '#passport=abc', '#duet=abc', null]) assert.equal(readPassport(h), null); });
test('the hour becomes the right sky', () => assert.deepEqual([3, 6, 12, 19, 22].map(timeOfDayAt), ['night', 'dawn', 'day', 'sunset', 'night']));

test('walking shows one card at a time', () => {
  for (const phoneOpen of [false, true]) for (const callWaiting of [false, true]) for (const job of [false, true]) for (const boardOpen of [false, true]) {
    const f = hudFocus({ ...roam, phoneOpen, callWaiting, job, boardOpen });
    assert.ok([f.call, f.board, f.job, f.mission].filter(Boolean).length <= 1); assert.equal(f.dock, false);
    assert.ok(!(f.board && f.radar), 'the departures board and the radar never share the corner');
  }
  assert.equal(hudFocus(roam).radar, true); assert.equal(hudFocus({ ...roam, boardOpen: true }).radar, false);
  assert.equal(hudFocus(roam).mission, true); assert.equal(hudFocus({ ...roam, mode: 'build' }).dock, true);
});

test('a shop from the makers opens, with its walls, door, sign and place', () => {
  const { things: [t], problems } = openThings(thing({ place: { x: 4, z: -2, turn: 90 }, building: { wide: 10, deep: 7, floors: 2, roof: 'pointed' }, sign: { line: 'Hot food' } }));
  assert.deepEqual(problems, []); assert.deepEqual(t.place, { x: 4, z: -2, turn: 90 });
  assert.ok(t.solids.some((s) => s.make === 'sign' && s.words === "Rosa's")); assert.ok(t.solids.some((s) => s.make === 'gable'));
});
test('a part nobody here knows is kept in the file', () => { const { things: [t] } = openThings(thing({ building: {}, weatherVane: { spins: true } })); assert.deepEqual((t.raw as any).parts.weatherVane, { spins: true }); });
test('a blueprint copies its parts with repeat, mirror and around', () => {
  const parts = [{ shape: 'box', of: 'brick', at: [2, 1, 0], size: [1, 2, 1], repeat: { count: 3, step: [0, 0, 1] }, mirror: true }, { shape: 'ball', of: 'glow', at: [3, 1, 0], radius: 0.2, around: 4 }];
  const { things: [t] } = openThings(JSON.stringify({ format: 'fraymus-blueprint-v1', id: 'x', name: 'X', parts }));
  assert.equal(t.solids.filter((s) => s.make === 'box').length, 6); assert.equal(t.solids.filter((s) => s.make === 'ball').length, 4);
  assert.deepEqual(t.solids[0].at, [2, 0, 0]);
});
test('one bad file in a list does not stop the good ones, and each says why', () => {
  const good = JSON.parse(thing({ building: {} }));
  const r = openThings(JSON.stringify([good, { format: 'other' }, { ...good, id: 'p', name: 'P', parts: { person: {} } }, { ...good, name: 'T', parts: { tool: {} } }]));
  assert.equal(r.things.length, 1); assert.equal(r.problems.length, 3);
  assert.equal(openThings('not json').problems.length, 1);
});
test('a huge file is refused', () => {
  const p = { shape: 'box', of: 'brick', at: [0, 1, 0], size: [1, 1, 1], repeat: { count: 60, step: [1, 0, 0] }, around: 48 };
  assert.match(openThings(JSON.stringify({ format: 'fraymus-blueprint-v1', id: 'x', name: 'X', parts: [p] })).problems[0], new RegExp(String(MAX_SOLIDS)));
});
test('bad numbers never reach the drawing', () => {
  const { things } = openThings(thing({ shapes: [{ shape: 'box', at: [0, 0, null], size: [1, 1, 1] }, { shape: 'box', at: [0, 0, 0], size: [1, -1, 1] }, { shape: 'box', at: [0, 0, 0], size: [1, 1, 1], color: 'url(x)' }] }));
  assert.equal(things[0].solids.length, 1); assert.match(things[0].solids[0].color, /^#[0-9a-f]{6}$/);
});
test('a Harborblock shop comes back as the same kind of file', () => {
  const out = shopToThing({ name: 'Lighthouse Café', kind: 'cafe', level: 2 }), { things: [t], problems } = openThings(JSON.stringify(out));
  assert.deepEqual(problems, []); assert.equal(t.name, 'Lighthouse Café'); assert.match(out.id, /^hb-[a-z0-9-]+$/);
});
test('the shelf keeps a spot of a thing that comes with the project, and drops broken ones', () => {
  const s = tidyShelf({ version: 1, assets: [{ id: 'a', name: 'A', slot: 'prop', tripoFix: false, kind: 'thing', data: '{}' }, { id: 'b', kind: 'glb', data: 'not bytes' }], spots: [{ assetId: 'a', x: 1, z: 2, turn: 0 }, { assetId: 'thing-in-the-project', x: 1, z: 2, turn: 0 }, { assetId: 'a', x: NaN, z: 2, turn: 0 }, null] });
  assert.equal(s.assets.length, 1); assert.equal(s.spots.length, 2); assert.deepEqual(tidyShelf('junk'), { version: 1, assets: [], spots: [] });
});
test('a file from somewhere else is told so first', () => assert.match(openThings('{"format":"other"}', 'bad.json').problems[0], /bad\.json: the format "other" is not one of ours/));

const live = (parts: object) => ({ id: 'a', parts: parts as Record<string, unknown>, body: { position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 } }, memory: {} });
const SHOP = { shop: { opens: 9, closes: 17 }, goods: [{ id: 'cake', name: 'Cake', price: 4, stock: 2 }] };
test('a shop sells its own goods at its own price, only while open, until the shelf is empty', () => {
  let cash = 0; const w = { hour: 8, day: 1, sell: (n: number) => { cash += n; } }, a = live(SHOP);
  for (let i = 0; i < 60; i += 1) tickThings([a], w, 1); assert.equal(cash, 0);
  w.hour = 10; for (let i = 0; i < 300; i += 1) tickThings([a], w, 1); assert.equal(cash, 8);
  w.day = 2; for (let i = 0; i < 300; i += 1) tickThings([a], w, 1); assert.equal(cash, 16);
});
test('a shop the town owns sells its goods but never pays the visitor', () => {
  let cash = 0; const a = live({ ...SHOP, shop: { ...SHOP.shop, owner: 'town' } });
  for (let i = 0; i < 60; i += 1) tickThings([a], { hour: 10, day: 1, sell: (n) => { cash += n; } }, 1);
  assert.equal(cash, 0); assert.equal((a.memory as any).goods[0].left, 0);
});
test('a shop open past midnight is open at 1 and closed at 5', () => { assert.equal(isOpen(20, 2, 1), true); assert.equal(isOpen(20, 2, 5), false); });
test('the moves part turns and bobs a thing around its own spot', () => {
  const a = live({ moves: { kind: 'circle', size: 3, speed: 1 } }), w = { hour: 12, day: 1, sell: () => {} };
  for (let i = 0; i < 500; i += 1) { tickThings([a], w, 0.05); assert.ok(Math.hypot(a.body.position.x, a.body.position.z) <= 6.01); }
  assert.ok(Math.abs(a.body.position.x) + Math.abs(a.body.position.z) > 0.01);
});
test('a new system is one call, and one that breaks is switched off alone', () => {
  let ran = 0; defineSystem('tideBell', () => { ran += 1; }); defineSystem('broken', () => { throw new Error('no'); });
  const a = live({ broken: {}, tideBell: {} }), w = { hour: 12, day: 1, sell: () => {} }, log = console.warn; let warned = 0; console.warn = () => { warned += 1; };
  try { tickThings([a], w, 1); tickThings([a], w, 1); } finally { console.warn = log; }
  assert.equal(ran, 2); assert.equal(warned, 1); assert.throws(() => defineSystem('tideBell', () => {}));
});
test('bad numbers in a system never reach the bank', () => {
  let cash = 0; const a = live({ shop: { opens: 0, closes: 24 }, goods: [{ name: 'X', price: -50, stock: 9 }, { name: 'Y', price: 1e12, stock: 9 }, { name: 'Z', price: 'free', stock: 9 }] });
  for (let i = 0; i < 200; i += 1) tickThings([a], { hour: 12, day: 1, sell: (n) => { cash += n; } }, 1); assert.ok(cash >= 0 && cash <= 9 * 5000 && Number.isFinite(cash));
});
