// Living City: moving time forward, and reacting when the city or the weather changes.
import type { CityChange, CityEvent, CityState, Citizen, Shop } from './types.ts';
import { KIND_DEFAULTS, NEED_OF_KIND, timeOfDayAt } from './types.ts';
import { OUTSIDE, PLAYER, TOWN, balanceOf, citizenAccount, shopAccount, transfer } from './ledger.ts';
import { distance, findRoute, linkNodes, setBlocked, walkDistances } from './sidewalks.ts';
import { WALK_SPEED, decide } from './mind.ts';

/** Share of every sale that goes to the town. The town spends it on growth. */
export const TAX_RATE = 0.2;
/** What a day's work outside the city pays. Nobody in the city ends a day with less than this earned. */
export const OUTSIDE_DAY_PAY = 26;
/** What each resident pays the town each morning, if they have it. */
export const RATES_PER_DAY = 2;
/** Share of every sale a shop spends on stock, bought from outside the city. */
export const STOCK_RATE = 0.3;
/** What the town pays each day to look after what it built itself: per corner, per home, per shop. */
export const UPKEEP = { sidewalk: 1, home: 3, shop: 4 };
export const DAY_START_MIN = 6 * 60;
const SHOP_VISIT_MIN = 20;
const SHIFT_MIN = 60;
const QUIT_AFTER_UNPAID_HOURS = 3;

const clampNeed = (v: number) => Math.max(0, Math.min(100, v));
const isIdle = (c: Citizen) => c.plan.kind === 'idle';

/**
 * Plan the walk to a node. A citizen who is part-way along a sidewalk first finishes that
 * stretch or walks back to its start, so they never cut across the road.
 */
function setRoute(state: CityState, c: Citizen, targetNodeId: string): boolean {
  const route = findRoute(state, c.nodeId, targetNodeId);
  if (!route) return false;
  const heading = c.path[0];
  const last = state.nodes[c.nodeId];
  const between = last ? distance(c, last) > 1e-6 : false;
  if (between && route.steps[0] !== heading && last && !last.blocked) c.path = [c.nodeId, ...route.steps];
  else c.path = route.steps;
  return true;
}

function targetNodeOf(state: CityState, c: Citizen): string | null {
  const p = c.plan;
  if (!p.targetId) return null;
  if (p.kind === 'stroll') return state.nodes[p.targetId] ? p.targetId : null;
  const shop = state.shops.find((s) => s.id === p.targetId);
  if (shop) return shop.nodeId;
  const home = state.homes.find((h) => h.id === p.targetId);
  return home ? home.nodeId : null;
}

/** Stop what you are doing. A citizen part-way along a sidewalk keeps the stretch they are on. */
function makeIdle(c: Citizen, reason: string): void {
  c.plan = { kind: 'idle', targetId: null, reason };
  c.path = c.path.slice(0, 1);
}

function arrive(state: CityState, c: Citizen, events: CityEvent[]): void {
  const p = c.plan;
  const now = state.clockMin;
  if (p.kind === 'stroll') {
    c.needs.fun = clampNeed(c.needs.fun + 0.5);
    c.needs.mood = clampNeed(c.needs.mood + 1);
    makeIdle(c, 'Finished a walk');
    return;
  }
  if (p.kind === 'home') {
    c.indoors = true;
    const tod = timeOfDayAt(now);
    if (tod === 'night') {
      const m = now % 1440;
      c.busyUntilMin = now + (m < DAY_START_MIN ? DAY_START_MIN - m : 1440 - m + DAY_START_MIN);
      c.plan = { kind: 'home', targetId: p.targetId, reason: 'Asleep at home' };
    } else {
      c.busyUntilMin = now + 60;
      c.plan = { kind: 'home', targetId: p.targetId, reason: 'Resting at home' };
    }
    return;
  }
  const shop = state.shops.find((s) => s.id === p.targetId);
  if (p.kind === 'shelter') {
    c.indoors = true;
    c.busyUntilMin = now + 15;
    return;
  }
  if (!shop) {
    makeIdle(c, 'It has closed');
    return;
  }
  if (shop.closed) {
    makeIdle(c, `${shop.name} is shut`);
    c.busyUntilMin = now + 10;
    return;
  }
  if (p.kind === 'work') {
    c.indoors = true;
    c.busyUntilMin = now + SHIFT_MIN;
    return;
  }
  if (p.kind === 'shop') {
    const paid = transfer(state.ledger, now, citizenAccount(c.id), shopAccount(shop.id), shop.price, `bought at ${shop.name}`);
    if (!paid) {
      events.push({ type: 'cannot-afford', citizenId: c.id, shopId: shop.id });
      c.needs.mood = clampNeed(c.needs.mood - 6);
      c.busyUntilMin = now + 10;
      c.indoors = false;
      c.plan = { kind: 'idle', targetId: null, reason: `Could not afford ${shop.name}` };
      return;
    }
    const tax = Math.max(1, Math.round(shop.price * TAX_RATE));
    transfer(state.ledger, now, shopAccount(shop.id), TOWN, tax, `sales tax from ${shop.name}`);
    transfer(state.ledger, now, shopAccount(shop.id), OUTSIDE, Math.round(shop.price * STOCK_RATE), `stock for ${shop.name}`);
    const need = NEED_OF_KIND[shop.kind];
    const lift = KIND_DEFAULTS[shop.kind].restores * (1 + (shop.level - 1) * 0.15);
    c.needs[need] = clampNeed(c.needs[need] + lift);
    c.needs.mood = clampNeed(c.needs.mood + 15);
    shop.visitors += 1;
    if (!c.visited.includes(shop.id)) c.visited.push(shop.id);
    c.indoors = true;
    c.busyUntilMin = now + SHOP_VISIT_MIN;
    c.plan = { kind: 'shop', targetId: shop.id, reason: `Inside ${shop.name}` };
    events.push({ type: 'bought', citizenId: c.id, shopId: shop.id, amount: shop.price });
  }
}

/** Called when the time inside a building is up. */
function leave(state: CityState, c: Citizen, events: CityEvent[]): void {
  const p = c.plan;
  const now = state.clockMin;
  c.indoors = false;
  if (p.kind === 'work') {
    const shop = state.shops.find((s) => s.id === p.targetId);
    if (shop) {
      c.hoursWorkedToday += 1;
      c.needs.energy = clampNeed(c.needs.energy - 5);
      const paid = transfer(state.ledger, now, shopAccount(shop.id), citizenAccount(c.id), shop.wage, `wage from ${shop.name}`);
      if (paid) {
        c.earnedToday += shop.wage;
        c.unpaidHours = 0;
        events.push({ type: 'paid', citizenId: c.id, shopId: shop.id, amount: shop.wage });
      } else {
        c.unpaidHours += 1;
        events.push({ type: 'unpaid', citizenId: c.id, shopId: shop.id });
        if (c.unpaidHours >= QUIT_AFTER_UNPAID_HOURS) {
          shop.staff = shop.staff.filter((id) => id !== c.id);
          c.jobShopId = null;
          c.unpaidHours = 0;
          c.quitShopId = shop.id;
          events.push({ type: 'quit', citizenId: c.id, shopId: shop.id });
        }
      }
    }
    makeIdle(c, 'Finished an hour of work');
    return;
  }
  if (p.kind === 'home') {
    c.needs.energy = clampNeed(p.reason === 'Asleep at home' ? 95 : c.needs.energy + 20);
    makeIdle(c, 'Leaving home');
    return;
  }
  if (p.kind === 'shelter') {
    if (state.weather === 'storm') {
      c.indoors = true;
      c.busyUntilMin = now + 15;
      return;
    }
    makeIdle(c, 'The storm has passed');
    return;
  }
  makeIdle(c, 'Back on the street');
}

function walk(state: CityState, c: Citizen, dtMin: number, events: CityEvent[]): void {
  let left = c.speed * WALK_SPEED[state.weather] * dtMin;
  let reroutes = 0;
  while (left > 0 && c.path.length > 0) {
    const next = state.nodes[c.path[0]];
    if (!next || next.blocked) {
      const target = targetNodeOf(state, c);
      reroutes += 1;
      c.path = [];
      if (reroutes > 2 || !target || !setRoute(state, c, target)) {
        events.push({ type: 'rerouted', citizenId: c.id, because: 'the way is blocked' });
        makeIdle(c, 'The way is blocked');
        return;
      }
      events.push({ type: 'rerouted', citizenId: c.id, because: 'the way is blocked' });
      continue;
    }
    const d = distance(c, next);
    if (d <= left) {
      c.x = next.x;
      c.z = next.z;
      c.nodeId = next.id;
      c.path.shift();
      left -= d;
    } else {
      c.x += ((next.x - c.x) / d) * left;
      c.z += ((next.z - c.z) / d) * left;
      left = 0;
    }
  }
}

/**
 * Move the whole city forward by dtMin minutes. Returns what happened, for the screen and
 * for the growth loop. Keep dtMin small (5 or less) so nobody walks past their stop.
 */
export function stepCity(state: CityState, dtMin: number, rng: () => number): CityEvent[] {
  const events: CityEvent[] = [];
  const before = state.clockMin;
  state.clockMin += dtMin;
  const now = state.clockMin;
  const newDay = Math.floor((before - DAY_START_MIN) / 1440) !== Math.floor((now - DAY_START_MIN) / 1440);

  if (newDay) {
    // A shop the city owns keeps a float for wages and hands the rest to the town.
    for (const s of state.shops) {
      if (s.owner !== 'city') continue;
      const surplus = balanceOf(state.ledger, shopAccount(s.id)) - s.wage * Math.max(1, s.jobs) * 8;
      if (surplus > 0) transfer(state.ledger, now, shopAccount(s.id), TOWN, surplus, `profit of ${s.name} to the town`);
    }
    // The town looks after what it built. It pays what it can; it never goes into debt.
    const grown = (list: Array<{ origin: string }>) => list.filter((x) => x.origin === 'growth').length;
    const due = grown(Object.values(state.nodes)) * UPKEEP.sidewalk + grown(state.homes) * UPKEEP.home + grown(state.shops) * UPKEEP.shop;
    const pay = Math.min(due, balanceOf(state.ledger, TOWN));
    if (pay > 0) transfer(state.ledger, now, TOWN, OUTSIDE, pay, 'upkeep of what the town built');
  }

  for (const c of state.citizens) {
    if (newDay) {
      c.hoursWorkedToday = 0;
      c.quitShopId = null;
      transfer(state.ledger, now, citizenAccount(c.id), TOWN, RATES_PER_DAY, 'town rates');
      // Whoever earned less in the city yesterday than a day outside pays makes up the rest outside.
      const topUp = OUTSIDE_DAY_PAY - c.earnedToday;
      if (topUp > 0) transfer(state.ledger, now, OUTSIDE, citizenAccount(c.id), topUp, 'work outside the city');
      c.earnedToday = 0;
    }
    const asleep = c.indoors && c.plan.reason === 'Asleep at home';
    if (!asleep) {
      c.needs.hunger = clampNeed(c.needs.hunger - 0.085 * dtMin);
      c.needs.fun = clampNeed(c.needs.fun - 0.065 * dtMin);
      c.needs.energy = clampNeed(c.needs.energy - 0.045 * dtMin);
      // Mood follows the average of the needs and the worst of them, half and half.
      const avg = (c.needs.hunger + c.needs.fun + c.needs.energy) / 3;
      const feel = (avg + Math.min(c.needs.hunger, c.needs.fun, c.needs.energy)) / 2;
      c.needs.mood = clampNeed(c.needs.mood + (feel - c.needs.mood) * Math.min(1, dtMin * 0.01));
    }

    if (c.busyUntilMin > now) continue;
    if (c.indoors) {
      leave(state, c, events);
      if (c.indoors) continue;
    }

    if (c.plan.kind === 'idle') {
      if (c.path.length > 0) {
        // Finish the stretch of sidewalk they are on before choosing what to do next.
        walk(state, c, dtMin, events);
        if (c.path.length > 0) continue;
      }
      const d = decide(state, c, rng);
      events.push(...d.events);
      c.plan = d.plan;
      const target = targetNodeOf(state, c);
      if (c.plan.kind === 'idle') {
        c.busyUntilMin = now + 10;
        continue;
      }
      if (!target || !setRoute(state, c, target)) {
        makeIdle(c, 'No way to get there');
        c.busyUntilMin = now + 10;
        continue;
      }
    }

    walk(state, c, dtMin, events);
    // walk() may have stopped them (a blocked way), so look at the plan afresh.
    if (!isIdle(c) && c.path.length === 0) arrive(state, c, events);
  }
  return events;
}

/**
 * Tell the city that something changed: the weather, a shop built or taken away, a
 * sidewalk blocked. The same door is used by the player, by the growth loop and by a
 * real-world scan, so citizens react the same way whoever made the change.
 */
export function applyChange(state: CityState, change: CityChange): CityEvent[] {
  const events: CityEvent[] = [];
  const now = state.clockMin;

  if (change.type === 'weather') {
    const was = state.weather;
    state.weather = change.weather;
    if (change.weather === 'storm' && was !== 'storm') {
      for (const c of state.citizens) if (!c.indoors) makeIdle(c, 'A storm is coming');
    }
    if (was === 'storm' && change.weather !== 'storm') {
      for (const c of state.citizens) if (c.indoors && c.plan.kind === 'shelter') c.busyUntilMin = now;
    }
    if ((change.weather === 'rain' || change.weather === 'snow') && was !== change.weather) {
      for (const c of state.citizens) if (!c.indoors && c.plan.kind === 'stroll') makeIdle(c, change.weather === 'rain' ? 'It started to rain' : 'It started to snow');
    }
    return events;
  }

  if (change.type === 'sidewalk-added') {
    const links = change.node.links.slice();
    state.nodes[change.node.id] = { ...change.node, links: [] };
    state.graphVersion += 1;
    for (const other of links) linkNodes(state, change.node.id, other);
    return events;
  }

  if (change.type === 'home-built') {
    state.homes.push(change.home);
    return events;
  }

  if (change.type === 'shop-built') {
    state.shops.push(change.shop);
    const near = walkDistances(state, change.shop.nodeId);
    for (const c of state.citizens) {
      if (c.indoors || near[c.nodeId] === undefined || near[c.nodeId] > 45) continue;
      events.push({ type: 'noticed-new-shop', citizenId: c.id, shopId: change.shop.id });
      if (c.plan.kind === 'stroll' || c.plan.kind === 'idle') {
        makeIdle(c, `Noticed ${change.shop.name} opening`);
        c.busyUntilMin = now;
      }
    }
    return events;
  }

  if (change.type === 'shop-removed') {
    const shop = state.shops.find((s) => s.id === change.shopId);
    if (!shop) return events;
    for (const c of state.citizens) {
      if (c.jobShopId === shop.id) {
        c.jobShopId = null;
        events.push({ type: 'laid-off', citizenId: c.id, shopId: shop.id });
      }
      if (c.plan.targetId === shop.id) {
        if (c.indoors) {
          c.indoors = false;
          c.busyUntilMin = now;
        } else {
          events.push({ type: 'rerouted', citizenId: c.id, because: `${shop.name} is gone` });
        }
        makeIdle(c, `${shop.name} is gone`);
      }
    }
    const till = balanceOf(state.ledger, shopAccount(shop.id));
    if (till > 0) transfer(state.ledger, now, shopAccount(shop.id), shop.owner === 'player' ? PLAYER : TOWN, till, `till of ${shop.name} when it closed`);
    state.shops = state.shops.filter((s) => s.id !== shop.id);
    return events;
  }

  if (change.type === 'node-blocked') {
    const node = state.nodes[change.nodeId];
    if (!node) return events;
    setBlocked(state, node.id, change.blocked);
    if (!change.blocked) return events;
    for (const c of state.citizens) {
      if (c.indoors || !c.path.includes(node.id)) continue;
      const target = targetNodeOf(state, c);
      if (target && target !== node.id && setRoute(state, c, target)) {
        events.push({ type: 'rerouted', citizenId: c.id, because: 'a sidewalk was closed' });
      } else {
        events.push({ type: 'rerouted', citizenId: c.id, because: 'a sidewalk was closed and there is no other way' });
        makeIdle(c, 'The sidewalk is closed');
      }
    }
    return events;
  }
  return events;
}

/**
 * The player empties a shop they own. A float stays in the till so staff can still be
 * paid. Returns how much was collected.
 */
export function collectShop(state: CityState, shop: Shop): number {
  if (shop.owner !== 'player') return 0;
  const float = shop.wage * Math.max(1, shop.staff.length) * 2;
  const take = balanceOf(state.ledger, shopAccount(shop.id)) - float;
  if (take <= 0) return 0;
  return transfer(state.ledger, state.clockMin, shopAccount(shop.id), PLAYER, take, `collected from ${shop.name}`) ? take : 0;
}
