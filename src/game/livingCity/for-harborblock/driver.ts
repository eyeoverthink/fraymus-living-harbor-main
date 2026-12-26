// Living City inside Harborblock: the one object DioramaEngine.ts talks to.
//
// Bobbin's engine (the files one folder up, unchanged) decides what every resident does.
// This file keeps it and Harborblock in step, so the game itself needs only a few lines:
//
//   * One clock. The city runs on the Chronos minute the sky, ferries and pier board use.
//     People always walk at the same visible pace, in Fast and in Live.
//   * Shops and residents the player adds, upgrades or removes are noticed by themselves.
//   * Everyone walks to a shop's door, not to the corner nearest to it.
//   * The profit of a shop the player owns lands in its storedCash, where it is collected as
//     before. A shop the town built keeps the town's money.
//   * Once a day the town builds what its people went without, on a free piece of land.
//   * It is saved with the city, and catches up on the time the player was away.
//
// No three.js and no DOM here, so Node can test it.
// Written by Duet for Vaughn, 2026-12-24.
import type { ShopEntity, CitizenEntity } from '../../types.ts';
import type { Citizen, CityEvent, CityState, Home, ShopKind, Weather } from '../types.ts';
import { KIND_DEFAULTS, NEED_OF_KIND } from '../types.ts';
import { addCitizen, createCity, makeHome, makeShop, openingFloat } from '../city.ts';
import { OUTSIDE, PLAYER, TOWN, balanceOf, citizenAccount, ledgerTotal, shopAccount, transfer } from '../ledger.ts';
import { addNode, linkNodes, nearestNode } from '../sidewalks.ts';
import { DAY_START_MIN, applyChange, collectShop, stepCity } from '../simulation.ts';
import { DEFAULT_GROWTH, buildApproved, createGrowthMemory, observe, propose, recordEvents } from '../growth.ts';
import type { GrowthMemory, PlannedAction } from '../growth.ts';
import { cityFromHarborblock, writeBackToHarborblock } from './adapter.ts';
import type { HbGraphNode } from './adapter.ts';

export const LIVING_CITY_STORAGE_KEY = 'harborblock_living_city_v1';
/** Game minutes in one second of Fast mode (24x). Time away is counted at this rate. */
export const FAST_MINUTES_PER_SECOND = 0.4;
/** The town adds people and buildings up to here, so the scene stays light. */
export const MAX_RESIDENTS = 30;
export const MAX_TOWN_BUILDINGS = 14;
/** What the town starts with, so the first thing goes up in the first days. */
export const FOUNDING_GRANT = 200;
/** The most time away that is played back: five days in the city, about five hours of Fast mode. */
export const MAX_CATCH_UP_MIN = 5 * 1440;
const DOOR_STEP = 2.6;
/** How tall a town home can get. Each floor is two beds. */
export const MAX_FLOORS = 4;
export const floorsOf = (home: Home): number => Math.max(1, Math.floor(home.beds / 2));

/** Where residents who came with the game sleep. Two in three have a bed; the rest are night people. */
export const HOME_BASES = [
  { id: 'base-harborblock', side: 'the Harborblock side', short: 'Harborblock', x: -5.8, z: 11.4 },
  { id: 'base-frostspire', side: 'the Frostspire side', short: 'Frostspire', x: 72, z: 17.4 },
];

export interface LivingWorld {
  savedAt?: string;
  shops: ShopEntity[];
  citizens: CitizenEntity[];
}

export interface LivingHost {
  nodes: HbGraphNode[];
  weather: Weather;
  /** Chronos minute of the day, 0 to 1440. */
  minuteOfDay: number;
  /** Game minutes that pass in one second right now: 0.4 in Fast, 1/60 in Live. */
  minutesPerSecond: number;
  /** Is there open land for a building this wide here? */
  lotIsFree(x: number, z: number, radius: number): boolean;
  /** Make a resident the way the game makes them. */
  newCitizen(x: number, z: number): CitizenEntity;
  /** People who are walking with the player, or standing still, or running. 0 stops them, 1 is normal. */
  pace(id: string): number;
  isWithPlayer(id: string): boolean;
}

/** Things the game has to put on screen after a step. They are already in world.shops / world.citizens. */
export interface LivingNews {
  shops: ShopEntity[];
  citizens: CitizenEntity[];
  message: string | null;
}

interface SavedCity {
  v: 1;
  worldStamp: string;
  savedAtMs: number;
  city: CityState;
  memory: GrowthMemory;
}

const doorId = (id: string) => `door-${id}`;

export class LivingCityDriver {
  city: CityState | null = null;
  memory: GrowthMemory = createGrowthMemory();
  private world: LivingWorld | null = null;
  private lastMinute = 0;
  private lastHour = -1;
  private inside: Record<string, { indoors: boolean }> = {};
  private events: CityEvent[] = [];
  private random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** Homes the town built. The game draws one house for each. */
  get homes(): Home[] {
    return this.city ? this.city.homes.filter((h) => h.origin === 'growth') : [];
  }

  /** Is this shop the town's? Then its money is the town's too. */
  isTownShop(id: string): boolean {
    return this.city?.shops.find((s) => s.id === id)?.owner === 'city';
  }

  /** Where a resident is. Null means the city does not know them and the game moves them itself. */
  view(id: string): { indoors: boolean } | null {
    return this.inside[id] ?? null;
  }

  /** What happened in the last step: sales, hires, wages, people running for cover. */
  get lastEvents(): CityEvent[] {
    return this.events;
  }

  /** Call once a frame. `saved` is what LIVING_CITY_STORAGE_KEY holds; it is read when the world changes. */
  step(world: LivingWorld, host: LivingHost, saved: () => string | null, nowMs: number = Date.now()): LivingNews {
    const news: LivingNews = { shops: [], citizens: [], message: null };
    if (world !== this.world || !this.city) {
      this.start(world, host, saved(), nowMs, news);
      return news;
    }
    const minutes = (((host.minuteOfDay - this.lastMinute) % 1440) + 1440) % 1440;
    this.lastMinute = host.minuteOfDay;
    this.events = [];
    this.notice(world);
    if (this.city.weather !== host.weather) applyChange(this.city, { type: 'weather', weather: host.weather });
    // Longer than a few minutes means the tab slept or the clock was switched: play it back quickly.
    // A clock that went back a little (Fast to Live, a new day set by hand) looks like almost a day; skip that.
    if (minutes > 1200) this.city.clockMin = this.alignedClock(host.minuteOfDay);
    else this.run(minutes, world, host, news, minutes > 5 ? FAST_MINUTES_PER_SECOND : host.minutesPerSecond);
    this.finish(world, host);
    return news;
  }

  /** Text for LIVING_CITY_STORAGE_KEY. `worldStamp` ties it to the city that was saved with it. */
  save(world: LivingWorld, worldStamp: string, nowMs: number = Date.now()): string | null {
    // Not yet stepped with this world (it was loaded a moment ago): these people are not its people.
    if (!this.city || world !== this.world) return null;
    const saved: SavedCity = { v: 1, worldStamp, savedAtMs: nowMs, city: this.city, memory: this.memory };
    return JSON.stringify(saved);
  }

  // --- starting ---------------------------------------------------------------------------

  private start(world: LivingWorld, host: LivingHost, raw: string | null, nowMs: number, news: LivingNews): void {
    this.world = world;
    this.lastMinute = host.minuteOfDay;
    this.lastHour = -1;
    this.inside = {};
    this.events = [];
    const kept = readSaved(raw, world.savedAt);
    if (kept) {
      this.city = kept.city;
      this.memory = kept.memory;
      this.notice(world);
      this.city.weather = host.weather;
      const away = Math.min(MAX_CATCH_UP_MIN, Math.max(0, ((nowMs - kept.savedAtMs) / 1000) * FAST_MINUTES_PER_SECOND));
      const before = { sales: this.city.shops.reduce((a, s) => a + s.visitors, 0), people: this.city.citizens.length, built: this.memory.receipts.length ? this.townBuildings() : 0 };
      // Start so that the replay ends at the minute the game's clock shows now.
      this.city.clockMin = this.alignedClock(host.minuteOfDay - away);
      this.run(away, world, host, news, FAST_MINUTES_PER_SECOND);
      const sales = this.city.shops.reduce((a, s) => a + s.visitors, 0) - before.sales;
      const people = this.city.citizens.length - before.people;
      const built = this.townBuildings() - before.built;
      if (away >= 60) {
        const parts = [`${sales} sale${sales === 1 ? '' : 's'}`];
        if (built > 0) parts.push(`${built} new building${built === 1 ? '' : 's'}`);
        if (people > 0) parts.push(`${people} new neighbour${people === 1 ? '' : 's'}`);
        news.message = `While you were away, ${Math.round(away / 60)} hours went by in the city: ${parts.join(', ')}.`;
      }
      this.finish(world, host);
      return;
    }
    // A new city: Harborblock's sidewalks, then every shop on its own doorstep.
    const city = cityFromHarborblock(host.nodes, [], [], host.weather);
    this.city = city;
    this.memory = createGrowthMemory();
    city.clockMin = 1440 + (((host.minuteOfDay % 1440) + 1440) % 1440);
    // Harborblock lists some corners twice, once per path. Join them, or the paths do not meet.
    const ids = Object.keys(city.nodes);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = city.nodes[ids[i]];
        const b = city.nodes[ids[j]];
        if (Math.hypot(a.x - b.x, a.z - b.z) < 0.6) linkNodes(city, a.id, b.id);
      }
    }
    for (const base of HOME_BASES) {
      const door = this.addDoor(base.id, base.x, base.z, 24);
      if (door) city.homes.push(makeHome(city, door, 99, 'base', base.id));
    }
    transfer(city.ledger, city.clockMin, OUTSIDE, TOWN, FOUNDING_GRANT, 'founding grant');
    this.notice(world);
    this.finish(world, host);
  }

  /** The city's running clock, moved on to the next time the day shows this minute. */
  private alignedClock(minuteOfDay: number): number {
    const now = this.city!.clockMin;
    const target = ((minuteOfDay % 1440) + 1440) % 1440;
    return now + ((((target - now) % 1440) + 1440) % 1440);
  }

  private townBuildings(): number {
    return this.homes.length + this.city!.shops.filter((s) => s.owner === 'city').length;
  }

  // --- keeping up with the player ---------------------------------------------------------

  /** A corner at someone's front door, joined to the nearest sidewalk. */
  private addDoor(ownerId: string, x: number, z: number, reach = 40): string | null {
    const city = this.city!;
    let best: string | null = null;
    let bestD = reach;
    for (const id of Object.keys(city.nodes)) {
      if (id.startsWith('door-') || city.nodes[id].blocked) continue;
      const d = Math.hypot(city.nodes[id].x - x, city.nodes[id].z - z);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    if (!best) return null;
    return addNode(city, x, z, [best], 'base', doorId(ownerId)).id;
  }

  private dropDoor(ownerId: string): void {
    const city = this.city!;
    const id = doorId(ownerId);
    const node = city.nodes[id];
    if (!node) return;
    const next = node.links.find((l) => city.nodes[l]);
    for (const l of node.links) if (city.nodes[l]) city.nodes[l].links = city.nodes[l].links.filter((x) => x !== id);
    delete city.nodes[id];
    city.graphVersion += 1;
    for (const c of city.citizens) {
      if (next && c.nodeId === id) c.nodeId = next;
      if (c.path.includes(id)) {
        c.path = next && c.path[0] === id ? [next] : c.path.slice(0, c.path.indexOf(id));
        c.plan = { kind: 'idle', targetId: null, reason: 'It has closed' };
      }
    }
  }

  private notice(world: LivingWorld): void {
    const city = this.city!;
    const known = new Map(city.shops.map((s) => [s.id, s]));
    const present = new Set<string>();
    for (const hs of world.shops) {
      present.add(hs.id);
      const s = known.get(hs.id);
      if (!s) {
        const door = this.addDoor(hs.id, hs.x + Math.sin(hs.rotation) * DOOR_STEP, hs.z + Math.cos(hs.rotation) * DOOR_STEP);
        if (!door) continue; // off the sidewalks: nobody can walk there
        const shop = makeShop(city, hs.kind, door, 'player', 'player', hs.name, hs.id);
        shop.level = hs.level;
        shop.jobs = KIND_DEFAULTS[hs.kind].jobs + hs.level - 1;
        shop.visitors = hs.visitors;
        openingFloat(city, shop);
        this.events.push(...applyChange(city, { type: 'shop-built', shop }));
      } else if (s.level !== hs.level) {
        s.jobs += hs.level - s.level;
        s.level = hs.level;
      }
    }
    if (city.shops.length > present.size || city.shops.some((s) => !present.has(s.id))) {
      for (const s of city.shops.filter((x) => !present.has(x.id))) {
        this.sweep(shopAccount(s.id), s.owner === 'city' ? TOWN : OUTSIDE, `${s.name} closed`);
        this.events.push(...applyChange(city, { type: 'shop-removed', shopId: s.id }));
        this.dropDoor(s.id);
      }
    }
    const people = new Set<string>(city.citizens.map((c) => c.id));
    const here = new Set<string>();
    for (const hc of world.citizens) {
      here.add(hc.id);
      if (!people.has(hc.id)) this.welcome(hc);
    }
    if (city.citizens.some((c) => !here.has(c.id))) {
      for (const c of city.citizens.filter((x) => !here.has(x.id))) {
        for (const s of city.shops) s.staff = s.staff.filter((id) => id !== c.id);
        this.sweep(citizenAccount(c.id), OUTSIDE, `${c.name} moved away`);
        delete this.inside[c.id];
      }
      city.citizens = city.citizens.filter((c) => here.has(c.id));
    }
  }

  private sweep(from: string, to: string, memo: string): void {
    const left = balanceOf(this.city!.ledger, from);
    if (left > 0) transfer(this.city!.ledger, this.city!.clockMin, from, to, left, memo);
  }

  private welcome(hc: CitizenEntity): void {
    const city = this.city!;
    const at = nearestNode(city, hc.x, hc.z);
    if (!at) return;
    const nth = city.citizens.length;
    const c = addCitizen(city, at.id, null, 30, hc.name, hc.id);
    c.needs = { ...hc.needs };
    this.putAt(c, hc);
    if (nth % 3 !== 2) {
      let bed: Home | null = null;
      let bestD = 45; // a home in the same city, never across the bridge
      for (const h of city.homes) {
        if (h.origin !== 'base') continue;
        const d = Math.hypot(h.x - hc.x, h.z - hc.z);
        if (d < bestD) {
          bestD = d;
          bed = h;
        }
      }
      c.homeId = bed ? bed.id : null;
    }
  }

  /** Someone was moved by the game: carry on from where they stand, by the nearest corner. */
  private putAt(c: Citizen, at: { x: number; z: number }): void {
    const node = nearestNode(this.city!, at.x, at.z);
    c.x = at.x;
    c.z = at.z;
    if (!node) return;
    c.nodeId = node.id;
    c.path = [node.id];
    c.indoors = false;
    c.busyUntilMin = 0;
    c.plan = { kind: 'idle', targetId: null, reason: 'Back on the street' };
  }

  // --- time -------------------------------------------------------------------------------

  private run(minutes: number, world: LivingWorld, host: LivingHost, news: LivingNews, perSecond: number): void {
    const city = this.city!;
    const hbById = new Map(world.citizens.map((c) => [c.id, c]));
    for (const c of city.citizens) {
      const hc = hbById.get(c.id);
      // Harborblock's speed is per second on screen; the city counts in minutes.
      if (hc) c.speed = (hc.speed * host.pace(c.id)) / perSecond;
    }
    let left = minutes;
    while (left > 1e-9) {
      const dt = Math.min(left, 2);
      left -= dt;
      const before = city.clockMin;
      const events = stepCity(city, dt, this.random);
      recordEvents(this.memory, events);
      if (this.events.length < 400) this.events.push(...events);
      const hour = Math.floor(city.clockMin / 60);
      if (hour !== this.lastHour) {
        this.lastHour = hour;
        this.payOwners(world);
      }
      if (Math.floor((before - DAY_START_MIN) / 1440) !== Math.floor((city.clockMin - DAY_START_MIN) / 1440)) this.grow(world, host, news);
    }
  }

  /** What the player's shops earned goes where the player already collects it. */
  private payOwners(world: LivingWorld): void {
    const city = this.city!;
    for (const hs of world.shops) {
      const s = city.shops.find((x) => x.id === hs.id);
      if (s) hs.storedCash += collectShop(city, s);
    }
  }

  /** Once a day: see what people went without, and build one or two things the town can pay for. */
  private grow(world: LivingWorld, host: LivingHost, news: LivingNews): void {
    const city = this.city!;
    const room = MAX_TOWN_BUILDINGS - this.townBuildings();
    const options = { ...DEFAULT_GROWTH, mode: 'propose' as const, maxPopulation: MAX_RESIDENTS - 1, maxNodes: 0 };
    const chosen: Array<{ plan: PlannedAction; x: number; z: number; rotation: number }> = [];
    let taller: PlannedAction | null = null;
    const metrics = observe(city, this.memory);
    for (const plan of [...propose(city, this.memory, metrics, options), ...this.wishes(world)]) {
      if (chosen.length >= 2) break;
      if ((plan.kind !== 'shop' && plan.kind !== 'home') || !plan.nodeId || chosen.some((c) => c.plan.kind === plan.kind)) continue;
      if (balanceOf(city.ledger, TOWN) - plan.cost < options.reserve) continue;
      // Homes go where there are fewest so far, so both sides of the strait fill up.
      const corners = plan.kind === 'home' ? this.homeCorners(world) : [plan.nodeId];
      let lot: { x: number; z: number; rotation: number } | null = null;
      if (room > chosen.length) for (const at of corners) lot ??= this.findLot(at, plan.kind === 'shop' ? 2.05 : 1.8, host);
      if (lot) chosen.push({ plan, ...lot });
      else if (plan.kind === 'home') taller ??= plan;
    }
    for (const c of chosen) {
      const key = `lot${city.nextId++}`;
      const door = this.addDoor(key, c.x + Math.sin(c.rotation) * DOOR_STEP, c.z + Math.cos(c.rotation) * DOOR_STEP);
      if (door) c.plan.nodeId = door;
    }
    const people = new Set(city.citizens.map((c) => c.id));
    const result = buildApproved(city, this.memory, chosen.map((c) => c.plan), options);
    this.events.push(...result.events);
    // The islands are nearly full. With no land left, a town home gets another floor instead.
    const low = this.homes.filter((h) => floorsOf(h) < MAX_FLOORS).sort((a, b) => a.beds - b.beds)[0];
    if (taller && low && !chosen.some((c) => c.plan.kind === 'home') && transfer(city.ledger, city.clockMin, TOWN, OUTSIDE, taller.cost, 'added a floor to a home')) {
      low.beds += 2;
      for (let i = 0; i < 2; i++) addCitizen(city, low.nodeId, low.id, 30);
      news.message = `The town added a floor to a home. ${taller.why}.`;
    }
    for (const c of chosen) {
      const id = c.plan.builtId;
      const shop = city.shops.find((s) => s.id === id);
      const home = city.homes.find((h) => h.id === id);
      if (shop) {
        // The door belongs to the shop from now on, so it goes when the shop goes.
        this.renameDoor(shop.nodeId, shop.id);
        shop.nodeId = doorId(shop.id);
        if (world.shops.some((o) => o.name === shop.name)) shop.name = `${HOME_BASES.find((b) => Math.abs(b.x - c.x) < 38)?.short ?? 'New'} ${shop.name}`;
        const entity: ShopEntity = { id: shop.id, name: shop.name, kind: shop.kind, x: c.x, z: c.z, rotation: c.rotation, level: 1, storedCash: 0, visitors: 0 };
        world.shops.push(entity);
        news.shops.push(entity);
        news.message = `The town opened ${shop.name}. ${c.plan.why}.`;
      } else if (home) {
        home.x = c.x;
        home.z = c.z;
        news.message = `The town built a home. ${c.plan.why}.`;
      }
    }
    for (const c of city.citizens) {
      if (people.has(c.id)) continue;
      const entity = host.newCitizen(c.x, c.z);
      // The game's own id and looks, so the rest of Harborblock treats them like anyone else.
      const names = new Set(world.citizens.map((x) => x.name));
      if (names.has(entity.name) && !names.has(c.name)) entity.name = c.name;
      this.rename(c, entity);
      world.citizens.push(entity);
      news.citizens.push(entity);
    }
  }

  /**
   * With money saved and nobody going without, the town still has plans: first the kind of
   * shop one side of the strait does not have yet, then room for more neighbours.
   */
  private wishes(world: LivingWorld): PlannedAction[] {
    const city = this.city!;
    const out: PlannedAction[] = [];
    if (balanceOf(city.ledger, TOWN) < 300) return out;
    for (const base of HOME_BASES) {
      const near = (p: { x: number }) => Math.abs(p.x - base.x) < 38;
      const has = new Set(world.shops.filter(near).map((s) => s.kind));
      const kind = (Object.keys(KIND_DEFAULTS) as ShopKind[]).find((k) => !has.has(k));
      const corner = Object.values(city.nodes).find((n) => near(n) && !n.id.startsWith('door-') && !n.blocked);
      if (kind && corner) {
        const what = { cafe: 'coffee', bakery: 'fresh bread', pizzeria: 'pizza', arcade: 'games', tech: 'gadgets' }[kind];
        out.push({ kind: 'shop', shopKind: kind, need: NEED_OF_KIND[kind], nodeId: corner.id, cost: KIND_DEFAULTS[kind].cost, score: 2, why: `Nobody sells ${what} on ${base.side} yet` });
      }
    }
    if (city.citizens.length < MAX_RESIDENTS - 1) {
      const corner = this.homeCorners(world)[0];
      if (corner) out.push({ kind: 'home', nodeId: corner, cost: 80, score: 1, why: 'The town has money saved, so there is room for two more neighbours' });
    }
    return out;
  }

  /** A corner on each side of the strait, the side with fewer town homes first. */
  private homeCorners(world: LivingWorld): string[] {
    const count = (x: number) => this.homes.filter((h) => Math.abs(h.x - x) < 38).length;
    return HOME_BASES.filter((b) => world.shops.some((s) => Math.abs(s.x - b.x) < 38))
      .sort((a, b) => count(a.x) - count(b.x))
      .map((b) => nearestNode(this.city!, b.x, b.z)?.id ?? '')
      .filter((id) => id !== '');
  }

  private rename(c: Citizen, entity: CitizenEntity): void {
    const city = this.city!;
    const money = balanceOf(city.ledger, citizenAccount(c.id));
    if (money > 0) transfer(city.ledger, city.clockMin, citizenAccount(c.id), citizenAccount(entity.id), money, `${entity.name} moved in`);
    c.id = entity.id;
    c.name = entity.name;
  }

  private renameDoor(from: string, ownerId: string): void {
    const city = this.city!;
    const node = city.nodes[from];
    const to = doorId(ownerId);
    if (!node || from === to) return;
    delete city.nodes[from];
    node.id = to;
    city.nodes[to] = node;
    for (const l of node.links) if (city.nodes[l]) city.nodes[l].links = city.nodes[l].links.map((x) => (x === from ? to : x));
    city.graphVersion += 1;
  }

  /** Open ground beside a corner, turned to face it. Tries the wanted corner first, then ones close by. */
  private findLot(nodeId: string, radius: number, host: LivingHost): { x: number; z: number; rotation: number } | null {
    const city = this.city!;
    const wanted = city.nodes[nodeId];
    if (!wanted) return null;
    const corners = Object.values(city.nodes)
      .filter((n) => !n.id.startsWith('door-') && !n.blocked && Math.hypot(n.x - wanted.x, n.z - wanted.z) < 26)
      .sort((a, b) => Math.hypot(a.x - wanted.x, a.z - wanted.z) - Math.hypot(b.x - wanted.x, b.z - wanted.z));
    const taken = [...city.homes, ...(this.world?.shops ?? [])];
    for (const n of corners) {
      for (let far = 4.6; far < 13; far += 0.8) {
        for (let k = 0; k < 32; k++) {
          const a = (k / 32) * Math.PI * 2;
          const x = Math.round((n.x + Math.cos(a) * far) * 100) / 100;
          const z = Math.round((n.z + Math.sin(a) * far) * 100) / 100;
          if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < radius + 3)) continue;
          if (Object.values(city.nodes).some((m) => Math.hypot(m.x - x, m.z - z) < radius + 0.4)) continue;
          if (host.lotIsFree(x, z, radius)) return { x, z, rotation: Math.atan2(n.x - x, n.z - z) };
        }
      }
    }
    return null;
  }

  // --- showing it -------------------------------------------------------------------------

  private finish(world: LivingWorld, host: LivingHost): void {
    const city = this.city!;
    const byId = new Map(city.citizens.map((c) => [c.id, c]));
    const others: CitizenEntity[] = [];
    for (const hc of world.citizens) {
      const c = byId.get(hc.id);
      if (!c) continue;
      if (host.isWithPlayer(hc.id)) {
        // Walking with the player: the game moves them, the city remembers where they are.
        this.putAt(c, hc);
        delete this.inside[hc.id];
      } else others.push(hc);
    }
    Object.assign(this.inside, writeBackToHarborblock(city, world.shops, others));
  }
}

function readSaved(raw: string | null, worldStamp: string | undefined): SavedCity | null {
  if (!raw || !worldStamp) return null;
  try {
    const s = JSON.parse(raw) as SavedCity;
    if (s.v !== 1 || s.worldStamp !== worldStamp || !Number.isFinite(s.savedAtMs)) return null;
    if (!s.city?.nodes || !Array.isArray(s.city.citizens) || !Array.isArray(s.city.shops) || !Array.isArray(s.city.homes) || !s.memory?.weights) return null;
    if (ledgerTotal(s.city.ledger) !== 0) return null; // someone changed the books
    return s;
  } catch {
    return null;
  }
}

/** The player's share so far, for a screen that wants to show it. */
export function playerEarnings(city: CityState): number {
  return balanceOf(city.ledger, PLAYER);
}
