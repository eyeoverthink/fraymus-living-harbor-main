// The local save for 14 First Street and the return receipt, beside the city save in localStorage.
// The city save is rebuilt by the engine's serializer (it keeps only world fields), so this rides
// its own key, written on every change and on pagehide. Photos are never saved: only blueprints.
import { chronosAbsoluteMinute } from './eventLedger.ts';
import { tidyOutpost, type FjordOutpost } from './fjordPlace.ts';
import { SHOP_TYPES, initialFirstStreet, type FirstStreetState, type ShopType, type Stage } from './firstStreet.ts';

export const FIRST_STREET_SAVE_KEY = 'harborblock_first_street_v1';

export type SavedBlueprint = {
  id: string;
  name: string;
  channel: string;
  palette: { sky: string; water: string; land: string; cabin: string };
  receiptLines: string[];
  outpost?: FjordOutpost; // what stands on the CH 08 shore; stamps from before the fjord have none
};

export type FirstStreetSave = {
  version: 1;
  subject: string; // seeds the return receipt; the passport subject when one arrived
  lastSeenMinute: number | null; // chronosAbsoluteMinute plus the sleep offset
  sleepOffsetMinutes: number; // Sleep to Tomorrow moves harbor time forward a day at a time
  firstStreet: FirstStreetState;
  openThingShop: ShopType | null; // which open shop was already stamped into the thing pipeline
  blueprints: SavedBlueprint[];
};

const STAGES: Stage[] = ['vacant', 'pooling', 'leased', 'framed', 'signed', 'open'];
const finite = (v: unknown, or: number) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const isShop = (v: unknown): v is ShopType => typeof v === 'string' && v in SHOP_TYPES;

export function harborMinute(nowMs: number, sleepOffsetMinutes: number): number {
  return chronosAbsoluteMinute(nowMs) + sleepOffsetMinutes;
}

export function freshFirstStreetSave(nowMinute: number, subject: string): FirstStreetSave {
  return {
    version: 1,
    subject,
    lastSeenMinute: null,
    sleepOffsetMinutes: 0,
    firstStreet: initialFirstStreet(nowMinute),
    openThingShop: null,
    blueprints: [],
  };
}

function tidyFirstStreet(raw: unknown, nowMinute: number): FirstStreetState {
  const base = initialFirstStreet(nowMinute);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const contributors: Record<string, number> = {};
  if (r.contributors && typeof r.contributors === 'object') {
    for (const [k, v] of Object.entries(r.contributors as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) contributors[k.slice(0, 40)] = v;
    }
  }
  return {
    ...base,
    stage: STAGES.includes(r.stage as Stage) ? (r.stage as Stage) : base.stage,
    shopType: isShop(r.shopType) ? r.shopType : base.shopType,
    shopName: typeof r.shopName === 'string' && r.shopName.trim() ? r.shopName.trim().slice(0, 40) : base.shopName,
    leaseCost: finite(r.leaseCost, base.leaseCost),
    pooled: finite(r.pooled, 0),
    contributors,
    stageStartedMinute: finite(r.stageStartedMinute, nowMinute),
    lastTickMinute: finite(r.lastTickMinute, nowMinute),
    balance: finite(r.balance, 0),
    salesTotal: finite(r.salesTotal, 0),
    rentPerDay: finite(r.rentPerDay, base.rentPerDay),
    debtToMina: finite(r.debtToMina, 0),
    doubleNudges: Array.isArray(r.doubleNudges) ? r.doubleNudges.filter((n): n is string => typeof n === 'string').slice(-5) : [],
    flipWarningMinute: typeof r.flipWarningMinute === 'number' && Number.isFinite(r.flipWarningMinute) ? r.flipWarningMinute : null,
    flippedFrom: isShop(r.flippedFrom) ? r.flippedFrom : null,
    priceDelta: finite(r.priceDelta, 0),
  };
}

export function readFirstStreetSave(raw: string | null, nowMinute: number, subject: string): FirstStreetSave {
  if (!raw) return freshFirstStreetSave(nowMinute, subject);
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    if (!p || p.version !== 1) return freshFirstStreetSave(nowMinute, subject);
    return {
      version: 1,
      subject: typeof p.subject === 'string' && p.subject ? p.subject.slice(0, 80) : subject,
      lastSeenMinute: typeof p.lastSeenMinute === 'number' && Number.isFinite(p.lastSeenMinute) ? p.lastSeenMinute : null,
      sleepOffsetMinutes: Math.max(0, finite(p.sleepOffsetMinutes, 0)),
      firstStreet: tidyFirstStreet(p.firstStreet, nowMinute),
      openThingShop: isShop(p.openThingShop) ? p.openThingShop : null,
      blueprints: Array.isArray(p.blueprints)
        ? (p.blueprints as SavedBlueprint[]).filter((b) => b && typeof b.id === 'string' && typeof b.name === 'string')
            .slice(-12)
            .map((b) => ({ ...b, outpost: tidyOutpost(b.outpost) }))
        : [],
    };
  } catch {
    return freshFirstStreetSave(nowMinute, subject);
  }
}

export function writeFirstStreetSave(save: FirstStreetSave): string {
  return JSON.stringify(save);
}
