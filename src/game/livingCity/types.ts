// Living City: shared shapes. No rendering, no network, no three.js.
// Names and value ranges match Harborblock's src/game/types.ts so the two fit together.
// Written by Bobbin for Vaughn, 2026-12-24.

export type ShopKind = 'cafe' | 'bakery' | 'pizzeria' | 'arcade' | 'tech';
export type Weather = 'clear' | 'rain' | 'storm' | 'snow' | 'fog' | 'rainbow';
export type TimeOfDay = 'dawn' | 'day' | 'sunset' | 'night';
export type NeedName = 'hunger' | 'fun' | 'energy';
export type Origin = 'base' | 'player' | 'scan' | 'growth';

/** 0 to 100, higher is better. Same meaning as Harborblock's CitizenNeeds. */
export interface Needs {
  mood: number;
  hunger: number;
  fun: number;
  energy: number;
}

export interface SidewalkNode {
  id: string;
  x: number;
  z: number;
  links: string[];
  blocked: boolean;
  origin: Origin;
}

export interface Shop {
  id: string;
  name: string;
  kind: ShopKind;
  nodeId: string;
  x: number;
  z: number;
  level: number;
  /** What one visit costs a citizen. */
  price: number;
  /** What one hour of work pays, out of the shop's own till. */
  wage: number;
  jobs: number;
  staff: string[];
  visitors: number;
  owner: 'player' | 'city';
  origin: Origin;
  openedAtMin: number;
  /** Shut for now: damaged and cordoned off, or without power. Nobody shops or works there. */
  closed?: boolean;
}

export interface Home {
  id: string;
  nodeId: string;
  x: number;
  z: number;
  beds: number;
  origin: Origin;
}

export type PlanKind = 'idle' | 'shop' | 'work' | 'home' | 'stroll' | 'shelter';

export interface Plan {
  kind: PlanKind;
  /** A shop id, a home id or a sidewalk node id, depending on kind. */
  targetId: string | null;
  /** Plain words for the screen: why this citizen is doing this. */
  reason: string;
}

export interface Citizen {
  id: string;
  name: string;
  x: number;
  z: number;
  /** The sidewalk node the citizen last stood on. */
  nodeId: string;
  /** Sidewalk nodes still to walk, in order. */
  path: string[];
  speed: number;
  needs: Needs;
  homeId: string | null;
  jobShopId: string | null;
  plan: Plan;
  /** Inside a building until this minute. */
  busyUntilMin: number;
  indoors: boolean;
  hoursWorkedToday: number;
  /** Wages actually received since the morning. */
  earnedToday: number;
  unpaidHours: number;
  /** A shop this citizen walked out of today because it could not pay them. */
  quitShopId: string | null;
  /** When this citizen last reported going without, per need. Keeps the reports to one an hour. */
  lastUnmetMin: Record<NeedName, number>;
  visited: string[];
}

export interface LedgerEntry {
  atMin: number;
  from: string;
  to: string;
  amount: number;
  memo: string;
}

/**
 * Double entry. Every credit that moves has a sender and a receiver, so all balances
 * always add up to zero. Only the account "outside" (the world beyond the city) may go
 * below zero: that is how money enters and leaves the city, in the open.
 */
export interface Ledger {
  balances: Record<string, number>;
  recent: LedgerEntry[];
  count: number;
}

export interface CityState {
  clockMin: number;
  weather: Weather;
  nodes: Record<string, SidewalkNode>;
  shops: Shop[];
  homes: Home[];
  citizens: Citizen[];
  ledger: Ledger;
  nextId: number;
  /** Goes up whenever the sidewalks change, so worked-out walking distances can be reused until then. */
  graphVersion: number;
  /** Corners taken by something that is not a shop or a home (a solar field, a park...). */
  reservedNodeIds?: string[];
}

export type CityEvent =
  | { type: 'bought'; citizenId: string; shopId: string; amount: number }
  | { type: 'cannot-afford'; citizenId: string; shopId: string }
  | { type: 'unmet'; citizenId: string; need: NeedName; nodeId: string; cause: 'no-shop' | 'too-far' | 'too-dear' }
  | { type: 'hired'; citizenId: string; shopId: string }
  | { type: 'laid-off'; citizenId: string; shopId: string }
  | { type: 'paid'; citizenId: string; shopId: string; amount: number }
  | { type: 'unpaid'; citizenId: string; shopId: string }
  | { type: 'quit'; citizenId: string; shopId: string }
  | { type: 'took-cover'; citizenId: string; where: string }
  | { type: 'rerouted'; citizenId: string; because: string }
  | { type: 'noticed-new-shop'; citizenId: string; shopId: string }
  | { type: 'moved-in'; citizenId: string; homeId: string };

export type CityChange =
  | { type: 'weather'; weather: Weather }
  | { type: 'shop-built'; shop: Shop }
  | { type: 'shop-removed'; shopId: string }
  | { type: 'node-blocked'; nodeId: string; blocked: boolean }
  | { type: 'sidewalk-added'; node: SidewalkNode }
  | { type: 'home-built'; home: Home };

export const NEED_OF_KIND: Record<ShopKind, NeedName> = {
  cafe: 'energy',
  bakery: 'hunger',
  pizzeria: 'hunger',
  arcade: 'fun',
  tech: 'fun',
};

/** Build costs match Harborblock's build tools where it has them. */
export const KIND_DEFAULTS: Record<ShopKind, { cost: number; price: number; wage: number; jobs: number; restores: number }> = {
  cafe: { cost: 100, price: 4, wage: 5, jobs: 1, restores: 28 },
  bakery: { cost: 110, price: 5, wage: 5, jobs: 1, restores: 38 },
  pizzeria: { cost: 130, price: 7, wage: 6, jobs: 2, restores: 44 },
  arcade: { cost: 150, price: 6, wage: 6, jobs: 1, restores: 40 },
  tech: { cost: 180, price: 9, wage: 7, jobs: 1, restores: 30 },
};

export function timeOfDayAt(clockMin: number): TimeOfDay {
  const m = ((clockMin % 1440) + 1440) % 1440;
  if (m < 300) return 'night';
  if (m < 420) return 'dawn';
  if (m < 1080) return 'day';
  if (m < 1200) return 'sunset';
  return 'night';
}

/** Small seeded random source, so a run can be repeated exactly. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A short repeatable fingerprint of any text (cyrb53). Not a secret, not a signature. */
export function fingerprint(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}
