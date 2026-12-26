// Living City: the loop that makes the city build itself.
//
// One turn of the loop:
//   1. LOOK   at what the citizens could not get since the last turn.
//   2. LEARN  whether what was built last turn helped, and trust that kind of building
//             more or less next time.
//   3. PLAN   what to build, where, and what it costs.
//   4. BUILD  as much as the town's own money allows.
//   5. WRITE  a receipt that names the receipt before it.
//
// The receipt and what was learned go into the next turn, so each turn starts from the
// end of the last one. The town can only spend tax it has collected, so the city grows
// only as fast as its people are actually using it.
import type { CityChange, CityEvent, CityState, NeedName, ShopKind } from './types.ts';
import { KIND_DEFAULTS, NEED_OF_KIND, fingerprint } from './types.ts';
import { OUTSIDE, TOWN, balanceOf, transfer } from './ledger.ts';
import { OPENING_FLOAT, addCitizen, freeNodeIds, hasPaidOpening, makeHome, makeShop, openingFloat } from './city.ts';
import { distance, walkDistances } from './sidewalks.ts';
import { applyChange } from './simulation.ts';

export type ActionKind = 'shop' | 'home' | 'sidewalk' | 'upgrade';

export interface PlannedAction {
  kind: ActionKind;
  cost: number;
  score: number;
  /** Plain words: why the city wants this. */
  why: string;
  shopKind?: ShopKind;
  need?: NeedName;
  nodeId?: string;
  shopId?: string;
  x?: number;
  z?: number;
  /** Filled in when built: the id of the new thing. */
  builtId?: string;
}

export interface Metrics {
  /** Times a citizen went without because there was no shop for it, or none near enough. */
  unmet: Record<NeedName, number>;
  /** Times a citizen went without because they could not pay. More shops do not fix this. */
  pricedOut: number;
  /** Hours of work a shop could not pay for. Its till was empty: too few customers. */
  unpaidWages: number;
  population: number;
  beds: number;
  shops: number;
  nodes: number;
  freeNodes: number;
  unemployed: number;
  openJobs: number;
  fund: number;
  avgMood: number;
}

export interface GrowthReceipt {
  cycle: number;
  parentHash: string;
  atMin: number;
  observed: Metrics;
  learned: Array<{ kind: ActionKind; helped: boolean }>;
  built: PlannedAction[];
  spent: number;
  weights: Record<ActionKind, number>;
  hash: string;
}

/** Something seen in the real world that the city might copy. */
export interface RealWorldHint {
  shopKind: ShopKind;
  x: number;
  z: number;
  note: string;
}

export interface GrowthMemory {
  cycle: number;
  parentHash: string;
  weights: Record<ActionKind, number>;
  unmetAt: Record<NeedName, Record<string, number>>;
  pricedOut: number;
  unpaidWages: number;
  visits: Record<string, number>;
  last: { built: PlannedAction[]; before: Metrics } | null;
  hints: RealWorldHint[];
  receipts: GrowthReceipt[];
}

export interface GrowthOptions {
  /** 'auto' builds. 'propose' only returns the plan, for the player to approve. */
  mode: 'auto' | 'propose';
  maxPopulation: number;
  maxNodes: number;
  /** The town never spends below this. */
  reserve: number;
}

export const DEFAULT_GROWTH: GrowthOptions = { mode: 'auto', maxPopulation: 400, maxNodes: 1500, reserve: 20 };
export const GENESIS = 'genesis';
const HOME_COST = 80;
const SIDEWALK_COST = 30;
const CATCHMENT = 40;
const KEEP_RECEIPTS = 60;

export function createGrowthMemory(): GrowthMemory {
  return {
    cycle: 0,
    parentHash: GENESIS,
    weights: { shop: 1, home: 1, sidewalk: 1, upgrade: 1 },
    unmetAt: { hunger: {}, fun: {}, energy: {} },
    pricedOut: 0,
    unpaidWages: 0,
    visits: {},
    last: null,
    hints: [],
    receipts: [],
  };
}

/** Forget what was seen since the last turn. Whoever closes a turn calls this. */
export function resetObservations(memory: GrowthMemory): void {
  memory.unmetAt = { hunger: {}, fun: {}, energy: {} };
  memory.pricedOut = 0;
  memory.unpaidWages = 0;
  memory.visits = {};
  memory.hints = [];
}

/** Feed every batch of events from stepCity in here. This is how the loop sees. */
export function recordEvents(memory: GrowthMemory, events: CityEvent[]): void {
  for (const e of events) {
    if (e.type === 'unmet' && e.cause === 'too-dear') memory.pricedOut += 1;
    else if (e.type === 'unmet') memory.unmetAt[e.need][e.nodeId] = (memory.unmetAt[e.need][e.nodeId] ?? 0) + 1;
    else if (e.type === 'unpaid') memory.unpaidWages += 1;
    else if (e.type === 'bought') memory.visits[e.shopId] = (memory.visits[e.shopId] ?? 0) + 1;
  }
}

export function observe(state: CityState, memory: GrowthMemory): Metrics {
  const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
  // Only jobs a shop can actually pay for count as open.
  const openJobs = state.shops.reduce((a, s) => a + (hasPaidOpening(state, s) ? s.jobs - s.staff.length : 0), 0);
  const mood = state.citizens.length ? state.citizens.reduce((a, c) => a + c.needs.mood, 0) / state.citizens.length : 0;
  return {
    unmet: { hunger: sum(memory.unmetAt.hunger), fun: sum(memory.unmetAt.fun), energy: sum(memory.unmetAt.energy) },
    pricedOut: memory.pricedOut,
    unpaidWages: memory.unpaidWages,
    population: state.citizens.length,
    beds: state.homes.reduce((a, h) => a + h.beds, 0),
    shops: state.shops.length,
    nodes: Object.keys(state.nodes).length,
    freeNodes: freeNodeIds(state).length,
    unemployed: state.citizens.filter((c) => !c.jobShopId).length,
    openJobs,
    fund: balanceOf(state.ledger, TOWN),
    avgMood: Math.round(mood * 10) / 10,
  };
}

function learn(memory: GrowthMemory, now: Metrics, state: CityState): Array<{ kind: ActionKind; helped: boolean }> {
  const out: Array<{ kind: ActionKind; helped: boolean }> = [];
  if (!memory.last) return out;
  const before = memory.last.before;
  for (const a of memory.last.built) {
    let helped = false;
    if (a.kind === 'shop' && a.need) helped = now.unmet[a.need] < before.unmet[a.need] || (a.builtId !== undefined && (memory.visits[a.builtId] ?? 0) > 0);
    else if (a.kind === 'home') helped = now.openJobs < before.openJobs || now.unpaidWages < before.unpaidWages || now.avgMood >= before.avgMood - 2;
    else if (a.kind === 'sidewalk') helped = before.freeNodes < 3 || (a.builtId !== undefined && (state.shops.some((s) => s.nodeId === a.builtId) || state.homes.some((h) => h.nodeId === a.builtId)));
    else if (a.kind === 'upgrade') helped = a.builtId !== undefined && (memory.visits[a.builtId] ?? 0) >= 10;
    // Trust moves slowly and stays between a half and double, so one bad turn cannot switch a kind of building off.
    memory.weights[a.kind] = Math.max(0.5, Math.min(2, Math.round(memory.weights[a.kind] * (helped ? 1.06 : 0.92) * 1000) / 1000));
    out.push({ kind: a.kind, helped });
  }
  return out;
}

function centroid(state: CityState): { x: number; z: number } {
  const ids = Object.keys(state.nodes);
  let x = 0;
  let z = 0;
  for (const id of ids) {
    x += state.nodes[id].x;
    z += state.nodes[id].z;
  }
  return ids.length ? { x: x / ids.length, z: z / ids.length } : { x: 0, z: 0 };
}

function typicalSpacing(state: CityState): number {
  const lens: number[] = [];
  for (const id of Object.keys(state.nodes)) {
    const n = state.nodes[id];
    for (const l of n.links) if (state.nodes[l] && id < l) lens.push(distance(n, state.nodes[l]));
  }
  if (lens.length === 0) return 10;
  lens.sort((a, b) => a - b);
  return Math.max(4, lens[Math.floor(lens.length / 2)]);
}

export function planSidewalk(state: CityState, nearId: string | null, why: string, score: number): PlannedAction | null {
  const ids = Object.keys(state.nodes).filter((id) => !state.nodes[id].blocked);
  if (ids.length === 0) return null;
  const c = centroid(state);
  const spacing = typicalSpacing(state);
  const reach = nearId ? walkDistances(state, nearId) : null;
  // Grow from the edge: the node with the fewest links, close to the demand if there is any.
  let from = ids[0];
  let best = Infinity;
  for (const id of ids) {
    const n = state.nodes[id];
    const far = reach ? reach[id] ?? 1e6 : -distance(n, c);
    const rank = n.links.length * 1000 + far;
    if (rank < best) {
      best = rank;
      from = id;
    }
  }
  const n = state.nodes[from];
  let dx = n.x - c.x;
  let dz = n.z - c.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  // Try straight out, then turned a little each way, and take the first spot with room.
  for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
    const x = n.x + (dx * Math.cos(turn) - dz * Math.sin(turn)) * spacing;
    const z = n.z + (dx * Math.sin(turn) + dz * Math.cos(turn)) * spacing;
    const crowded = ids.some((id) => Math.hypot(state.nodes[id].x - x, state.nodes[id].z - z) < spacing * 0.6);
    if (!crowded) return { kind: 'sidewalk', cost: SIDEWALK_COST, score, why, nodeId: from, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
  }
  return null;
}

/** Work out what the city would like to build, best first. Changes nothing. */
export function propose(state: CityState, memory: GrowthMemory, metrics: Metrics, options: GrowthOptions = DEFAULT_GROWTH): PlannedAction[] {
  const out: PlannedAction[] = [];
  const free = freeNodeIds(state);
  const w = memory.weights;
  const taken = new Set<string>();

  // Shops, where people went without.
  const needs: NeedName[] = ['hunger', 'fun', 'energy'];
  for (const need of needs) {
    const total = metrics.unmet[need];
    if (total < 3) continue;
    const hot = Object.entries(memory.unmetAt[need]).sort((a, b) => b[1] - a[1])[0];
    const kinds = (Object.keys(NEED_OF_KIND) as ShopKind[]).filter((k) => NEED_OF_KIND[k] === need);
    kinds.sort((a, b) => state.shops.filter((s) => s.kind === a).length - state.shops.filter((s) => s.kind === b).length || KIND_DEFAULTS[a].cost - KIND_DEFAULTS[b].cost);
    const kind = kinds[0];
    let bestNode: string | null = null;
    let bestCatch = 0;
    for (const id of free) {
      if (taken.has(id)) continue;
      const reach = walkDistances(state, id);
      let got = 0;
      for (const [nodeId, count] of Object.entries(memory.unmetAt[need])) if (reach[nodeId] !== undefined && reach[nodeId] <= CATCHMENT) got += count;
      if (got > bestCatch) {
        bestCatch = got;
        bestNode = id;
      }
    }
    const word = need === 'hunger' ? 'went hungry' : need === 'fun' ? 'had nothing to do' : 'ran out of energy';
    if (bestNode && bestCatch < 6) continue; // too few people near any one corner to keep a shop going
    if (bestNode) {
      taken.add(bestNode);
      out.push({ kind: 'shop', shopKind: kind, need, nodeId: bestNode, cost: KIND_DEFAULTS[kind].cost, score: bestCatch * 0.25 * w.shop, why: `People ${word} ${total} times, ${bestCatch} of them within a short walk of this corner` });
    } else if (metrics.nodes < options.maxNodes) {
      const s = planSidewalk(state, hot ? hot[0] : null, `People ${word} ${total} times and there is no empty corner near them`, total * 0.25 * w.sidewalk);
      if (s) out.push(s);
    }
  }

  // Something the real street has that the city does not.
  for (const hint of memory.hints) {
    let node: string | null = null;
    let d = Infinity;
    for (const id of free) {
      if (taken.has(id)) continue;
      const dd = Math.hypot(state.nodes[id].x - hint.x, state.nodes[id].z - hint.z);
      if (dd < d) {
        d = dd;
        node = id;
      }
    }
    if (node) {
      taken.add(node);
      out.push({ kind: 'shop', shopKind: hint.shopKind, need: NEED_OF_KIND[hint.shopKind], nodeId: node, cost: KIND_DEFAULTS[hint.shopKind].cost, score: 12 * w.shop, why: hint.note });
    }
  }

  // Homes. More people is what keeps the loop turning: they bring demand, the demand brings
  // shops, the shops bring tax, and the tax brings more homes. Three reasons to build one:
  if (metrics.population < options.maxPopulation) {
    const short = metrics.openJobs - metrics.unemployed;
    const totalUnmet = metrics.unmet.hunger + metrics.unmet.fun + metrics.unmet.energy;
    let score = 0;
    let why = '';
    if (short > 0) {
      score = short * 4;
      why = `${short} job${short === 1 ? '' : 's'} with nobody free to take ${short === 1 ? 'it' : 'them'}`;
    }
    if (metrics.unpaidWages >= 3 && metrics.unpaidWages * 0.5 > score) {
      score = metrics.unpaidWages * 0.5;
      why = `Shops could not pay ${metrics.unpaidWages} hours of wages: they need more customers`;
    }
    const comfortable = metrics.fund >= options.reserve + HOME_COST * 2 && metrics.avgMood >= 55 && totalUnmet < 3 && metrics.unemployed <= metrics.population * 0.6;
    if (comfortable && 3 > score) {
      score = 3;
      why = 'People are doing well and the town has money saved: room for more neighbours';
    }
    if (score > 0) {
      const anchor = state.shops.find((s) => hasPaidOpening(state, s)) ?? state.shops[0] ?? null;
      let node: string | null = null;
      let d = Infinity;
      for (const id of free) {
        if (taken.has(id)) continue;
        const dd = anchor ? Math.hypot(state.nodes[id].x - anchor.x, state.nodes[id].z - anchor.z) : 0;
        if (dd < d) {
          d = dd;
          node = id;
        }
      }
      if (node) {
        taken.add(node);
        out.push({ kind: 'home', nodeId: node, cost: HOME_COST, score: score * w.home, why });
      } else if (metrics.nodes < options.maxNodes) {
        const s = planSidewalk(state, anchor ? anchor.nodeId : null, `${why}, and there is no empty corner for a home`, score * w.sidewalk);
        if (s) out.push(s);
      }
    }
  }

  // A busy shop the city owns gets bigger.
  for (const s of state.shops) {
    const v = memory.visits[s.id] ?? 0;
    if (s.owner === 'city' && s.level < 5 && v > 12 * s.level) {
      out.push({ kind: 'upgrade', shopId: s.id, cost: 60 * s.level, score: (v / 4) * w.upgrade, why: `${s.name} had ${v} visits since the last look` });
    }
  }

  // Keep a little room to grow into.
  if (free.length - taken.size < 2 && metrics.nodes < options.maxNodes && !out.some((a) => a.kind === 'sidewalk')) {
    const s = planSidewalk(state, null, 'Almost every corner is in use', 5 * w.sidewalk);
    if (s) out.push(s);
  }

  return out.sort((a, b) => b.score - a.score);
}

/**
 * Pay for one planned thing out of the town fund and put it in the city. With moveIn
 * false a new home stands empty until people arrive (the City OS settles them itself).
 */
export function construct(state: CityState, a: PlannedAction, moveIn = true, beds = 2): CityEvent[] {
  if (balanceOf(state.ledger, TOWN) < a.cost) return [];
  // The price pays the builders (outside the city), less the float that goes in a new shop's till.
  const float = a.kind === 'shop' ? Math.min(OPENING_FLOAT, a.cost - 1) : 0;
  const paid = transfer(state.ledger, state.clockMin, TOWN, OUTSIDE, a.cost - float, `built: ${a.kind}${a.shopKind ? ' ' + a.shopKind : ''}`);
  if (!paid) return [];
  let change: CityChange | null = null;
  if (a.kind === 'shop' && a.shopKind && a.nodeId) {
    const shop = makeShop(state, a.shopKind, a.nodeId, 'city', 'growth');
    openingFloat(state, shop, TOWN, float);
    a.builtId = shop.id;
    change = { type: 'shop-built', shop };
  } else if (a.kind === 'home' && a.nodeId) {
    const home = makeHome(state, a.nodeId, beds, 'growth');
    a.builtId = home.id;
    const events = applyChange(state, { type: 'home-built', home });
    for (let i = 0; moveIn && i < home.beds; i++) {
      const c = addCitizen(state, home.nodeId, home.id, 30);
      events.push({ type: 'moved-in', citizenId: c.id, homeId: home.id });
    }
    return events;
  } else if (a.kind === 'sidewalk' && a.nodeId && a.x !== undefined && a.z !== undefined) {
    const id = `n${state.nextId++}`;
    a.builtId = id;
    change = { type: 'sidewalk-added', node: { id, x: a.x, z: a.z, links: [a.nodeId], blocked: false, origin: 'growth' } };
  } else if (a.kind === 'upgrade' && a.shopId) {
    const shop = state.shops.find((s) => s.id === a.shopId);
    if (shop) {
      shop.level += 1;
      shop.jobs += 1;
      a.builtId = shop.id;
    }
    return [];
  }
  return change ? applyChange(state, change) : [];
}

function sealReceipt(r: Omit<GrowthReceipt, 'hash'>): GrowthReceipt {
  return { ...r, hash: fingerprint(JSON.stringify(r)) };
}

export interface CycleResult {
  receipt: GrowthReceipt;
  /** What the city wanted, best first, whether or not it could pay for it. */
  wanted: PlannedAction[];
  events: CityEvent[];
}

/**
 * One turn of the loop. In 'auto' mode it builds what the town can pay for. In 'propose'
 * mode it changes nothing in the city and only tells you what it would build; hand the
 * ones you approve to buildApproved.
 */
export function runGrowthCycle(state: CityState, memory: GrowthMemory, options: GrowthOptions = DEFAULT_GROWTH): CycleResult {
  const observed = observe(state, memory);
  const learned = learn(memory, observed, state);
  const wanted = propose(state, memory, observed, options);
  const events: CityEvent[] = [];
  const built: PlannedAction[] = [];
  let spent = 0;
  if (options.mode === 'auto') {
    // A bigger, richer town builds more in one turn, up to eight things.
    const maxBuilds = Math.min(8, 2 + Math.floor(state.shops.length / 6) + Math.floor(observed.fund / 500));
    // Build the best thing it can pay for, then look again: each build changes what is worth
    // building next. Per turn: one of each kind of shop, up to three stretches of sidewalk, and
    // one home (more when the town has a lot saved).
    const done = new Map<string, number>();
    let plan = wanted;
    while (built.length < maxBuilds) {
      const next = plan.find((a) => {
        const key = a.kind === 'shop' ? `shop:${a.shopKind}` : a.kind === 'upgrade' ? `upgrade:${a.shopId}` : a.kind;
        const most = a.kind === 'sidewalk' ? 3 : a.kind === 'home' ? Math.min(4, 1 + Math.floor(observed.fund / 1000)) : 1;
        return (done.get(key) ?? 0) < most && balanceOf(state.ledger, TOWN) - a.cost >= options.reserve;
      });
      if (!next) break;
      const before = state.ledger.count;
      const ev = construct(state, next);
      if (state.ledger.count === before) break;
      const key = next.kind === 'shop' ? `shop:${next.shopKind}` : next.kind === 'upgrade' ? `upgrade:${next.shopId}` : next.kind;
      done.set(key, (done.get(key) ?? 0) + 1);
      events.push(...ev);
      built.push(next);
      spent += next.cost;
      plan = propose(state, memory, observed, options);
    }
  }
  return { receipt: closeCycle(state, memory, observed, learned, built, spent), wanted, events };
}

/** For 'propose' mode: build the actions the player approved, then write the receipt. */
export function buildApproved(state: CityState, memory: GrowthMemory, approved: PlannedAction[], options: GrowthOptions = DEFAULT_GROWTH): CycleResult {
  const observed = observe(state, memory);
  const learned = learn(memory, observed, state);
  const events: CityEvent[] = [];
  const built: PlannedAction[] = [];
  let spent = 0;
  for (const a of approved) {
    if (balanceOf(state.ledger, TOWN) - a.cost < options.reserve) continue;
    const before = state.ledger.count;
    const ev = construct(state, a);
    if (state.ledger.count === before) continue;
    events.push(...ev);
    built.push(a);
    spent += a.cost;
  }
  return { receipt: closeCycle(state, memory, observed, learned, built, spent), wanted: approved, events };
}

function closeCycle(
  state: CityState,
  memory: GrowthMemory,
  observed: Metrics,
  learned: Array<{ kind: ActionKind; helped: boolean }>,
  built: PlannedAction[],
  spent: number,
): GrowthReceipt {
  memory.cycle += 1;
  const receipt = sealReceipt({
    cycle: memory.cycle,
    parentHash: memory.parentHash,
    atMin: state.clockMin,
    observed,
    learned,
    built: built.map((a) => ({ ...a })),
    spent,
    weights: { ...memory.weights },
  });
  memory.parentHash = receipt.hash;
  memory.receipts.push(receipt);
  if (memory.receipts.length > KEEP_RECEIPTS) memory.receipts.splice(0, memory.receipts.length - KEEP_RECEIPTS);
  memory.last = { built: built.map((a) => ({ ...a })), before: observed };
  memory.unmetAt = { hunger: {}, fun: {}, energy: {} };
  memory.pricedOut = 0;
  memory.unpaidWages = 0;
  memory.visits = {};
  memory.hints = [];
  return receipt;
}

/**
 * Check a run of receipts: each one must be unaltered and must name the one before it.
 * Returns the cycle number of the first bad receipt, or null if they are all good.
 */
export function firstBadReceipt(receipts: GrowthReceipt[]): number | null {
  for (let i = 0; i < receipts.length; i++) {
    const { hash, ...rest } = receipts[i];
    if (fingerprint(JSON.stringify(rest)) !== hash) return receipts[i].cycle;
    if (i > 0 && receipts[i].parentHash !== receipts[i - 1].hash) return receipts[i].cycle;
  }
  return null;
}
