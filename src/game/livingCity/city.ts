// Living City: making a city and putting things in it.
import type { CityState, Citizen, Home, Origin, Shop, ShopKind } from './types.ts';
import { KIND_DEFAULTS } from './types.ts';
import { OUTSIDE, citizenAccount, createLedger, shopAccount, transfer } from './ledger.ts';

/** What a new shop starts with in its till, so the first wages are real money. */
export const OPENING_FLOAT = 20;

/**
 * Put the opening float in a shop's till. For a shop the player bought, this is part of
 * the price they already paid in the game, so it comes in from outside the city's books.
 */
export function openingFloat(state: CityState, shop: Shop, from: string = OUTSIDE, amount: number = OPENING_FLOAT): boolean {
  return transfer(state.ledger, state.clockMin, from, shopAccount(shop.id), amount, `opening float for ${shop.name}`);
}

export function createCity(startMin = 8 * 60): CityState {
  return {
    clockMin: startMin,
    weather: 'clear',
    nodes: {},
    shops: [],
    homes: [],
    citizens: [],
    ledger: createLedger(),
    nextId: 1,
    graphVersion: 0,
  };
}

const SHOP_NAMES: Record<ShopKind, string[]> = {
  cafe: ['Corner Cafe', 'Lantern Coffee', 'First Cup'],
  bakery: ['Morning Loaf', 'Warm Crumb Bakery', 'Oven Door'],
  pizzeria: ['Slice House', 'Brick Oven Pizza', 'Late Slice'],
  arcade: ['Coin Drop Arcade', 'Bright Buttons', 'High Score Hall'],
  tech: ['Signal Shop', 'Spare Parts', 'Bench and Wire'],
};

export function makeShop(
  state: CityState,
  kind: ShopKind,
  nodeId: string,
  owner: 'player' | 'city',
  origin: Origin,
  name?: string,
  id?: string,
): Shop {
  const node = state.nodes[nodeId];
  if (!node) throw new Error(`No sidewalk node ${nodeId} to put a shop on`);
  const d = KIND_DEFAULTS[kind];
  const count = state.shops.filter((s) => s.kind === kind).length;
  const base = SHOP_NAMES[kind][count % SHOP_NAMES[kind].length];
  return {
    id: id ?? `shop${state.nextId++}`,
    name: name ?? (count >= SHOP_NAMES[kind].length ? `${base} ${count + 1}` : base),
    kind,
    nodeId,
    x: node.x,
    z: node.z,
    level: 1,
    price: d.price,
    wage: d.wage,
    jobs: d.jobs,
    staff: [],
    visitors: 0,
    owner,
    origin,
    openedAtMin: state.clockMin,
  };
}

export function makeHome(state: CityState, nodeId: string, beds: number, origin: Origin, id?: string): Home {
  const node = state.nodes[nodeId];
  if (!node) throw new Error(`No sidewalk node ${nodeId} to put a home on`);
  return { id: id ?? `home${state.nextId++}`, nodeId, x: node.x, z: node.z, beds, origin };
}

const FIRST_NAMES = ['Ada', 'Bo', 'Cleo', 'Dev', 'Esme', 'Finn', 'Gia', 'Hal', 'Ines', 'Jun', 'Kit', 'Lena', 'Milo', 'Noor', 'Otis', 'Pia', 'Quin', 'Rae', 'Sol', 'Tess'];

/**
 * A new citizen. Any savings they arrive with come from outside the city and are
 * written in the ledger, so the books still add up.
 */
export function addCitizen(state: CityState, nodeId: string, homeId: string | null, savings: number, name?: string, id?: string): Citizen {
  const node = state.nodes[nodeId];
  if (!node) throw new Error(`No sidewalk node ${nodeId} for a citizen to stand on`);
  const n = state.citizens.length;
  const citizen: Citizen = {
    id: id ?? `cit${state.nextId++}`,
    name: name ?? FIRST_NAMES[n % FIRST_NAMES.length] + (n >= FIRST_NAMES.length ? ` ${Math.floor(n / FIRST_NAMES.length) + 1}` : ''),
    x: node.x,
    z: node.z,
    nodeId,
    path: [],
    speed: 3 + (n % 3) * 0.4,
    needs: { mood: 75, hunger: 70 - (n % 4) * 5, fun: 72 - (n % 3) * 6, energy: 85 - (n % 5) * 3 },
    homeId,
    jobShopId: null,
    plan: { kind: 'idle', targetId: null, reason: 'Just arrived' },
    busyUntilMin: 0,
    indoors: false,
    hoursWorkedToday: 0,
    earnedToday: 0,
    unpaidHours: 0,
    quitShopId: null,
    lastUnmetMin: { hunger: -1e9, fun: -1e9, energy: -1e9 },
    visited: [],
  };
  state.citizens.push(citizen);
  if (savings > 0) transfer(state.ledger, state.clockMin, OUTSIDE, citizenAccount(citizen.id), Math.floor(savings), 'arrived with savings');
  return citizen;
}

/** Can this shop take on one more person and pay them for at least two hours? */
export function hasPaidOpening(state: CityState, shop: Shop): boolean {
  return !shop.closed && shop.staff.length < shop.jobs && (state.ledger.balances[shopAccount(shop.id)] ?? 0) >= shop.wage * (shop.staff.length + 1) * 2;
}

/** Sidewalk nodes that have no shop and no home on them. */
export function freeNodeIds(state: CityState): string[] {
  const used = new Set<string>();
  for (const s of state.shops) used.add(s.nodeId);
  for (const h of state.homes) used.add(h.nodeId);
  for (const id of state.reservedNodeIds ?? []) used.add(id);
  return Object.keys(state.nodes).filter((id) => !used.has(id) && !state.nodes[id].blocked);
}
