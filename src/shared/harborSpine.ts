// The All-3 spine as plain functions the App calls: the load and return pass, the per-minute tick,
// CH 00's live candidates, and the bridge that turns existing harbor happenings into ledger events.
// No React, no engine. App.tsx owns the timers and hands results to DioramaEngine's three hooks.
import { makeEvent, minuteOfDay, type HarborEvent, type HarborEventInput } from './eventLedger.ts';
import { markPlayerSeen, tickFirstStreet, type FirstStreetState } from './firstStreet.ts';
import { CH00_CAPTIONS } from './keepYourReceiptCopy.ts';
import { runReturnCatchup, type ReturnResult } from './returnReceipt.ts';
import type { FirstStreetSave } from './firstStreetSave.ts';

export const RETURN_THRESHOLD_MINUTES = 30;

export type ReturnPass = {
  save: FirstStreetSave;
  events: HarborEvent[];
  receipt: ReturnResult | null;
  skyMinute: number;
};

// On load (and on coming back to the tab): if the player was gone 30 Chronos minutes or more, run the
// capped catch-up and hand back a receipt; otherwise just tick 14 First Street up to now.
export function returnPass(save: FirstStreetSave, nowMinute: number): ReturnPass {
  const lastSeen = save.lastSeenMinute;
  if (lastSeen != null && nowMinute - lastSeen >= RETURN_THRESHOLD_MINUTES) {
    const receipt = runReturnCatchup({ subject: save.subject, lastSeenMinute: lastSeen, nowMinute, firstStreet: save.firstStreet });
    let firstStreet = markPlayerSeen(receipt.firstStreet);
    if (receipt.capped) {
      // Past the seven day cap the harbor does not keep simulating: skip the rest, keep stage timers fair.
      const skipped = nowMinute - (lastSeen + receipt.elapsedMinutes);
      firstStreet = { ...firstStreet, lastTickMinute: nowMinute, stageStartedMinute: firstStreet.stageStartedMinute + skipped };
    }
    return {
      save: { ...save, firstStreet, lastSeenMinute: nowMinute },
      events: receipt.events,
      receipt,
      skyMinute: receipt.capped ? minuteOfDay(nowMinute) : receipt.skyMinute,
    };
  }
  const ticked = tickFirstStreet(save.firstStreet, nowMinute, save.subject);
  return {
    save: { ...save, firstStreet: ticked.state, lastSeenMinute: nowMinute },
    events: ticked.events,
    receipt: null,
    skyMinute: minuteOfDay(nowMinute),
  };
}

// Sleep to Tomorrow test hook: harbor time jumps a day, then the normal return pass runs.
export function sleepToTomorrow(save: FirstStreetSave, nowMinuteBefore: number): { save: FirstStreetSave; nowMinute: number } {
  return {
    save: { ...save, lastSeenMinute: nowMinuteBefore, sleepOffsetMinutes: save.sleepOffsetMinutes + 1440 },
    nowMinute: nowMinuteBefore + 1440,
  };
}

// What CH 00 can see happening at 14 First Street right now, beside the ledger's recent events.
export function liveFirstStreetEvents(fs: FirstStreetState, nowMinute: number): HarborEvent[] {
  const at = { minute: nowMinute, placeId: '14-first', placeName: '14 First Street', tags: ['live'] };
  if (fs.stage === 'pooling') {
    return [makeEvent({ ...at, actorId: 'storefront', actorName: '14 First', verb: 'pooling', caption: CH00_CAPTIONS.pooling, priority: 2, motion: 0.3 })];
  }
  if (fs.stage === 'leased' || fs.stage === 'framed' || fs.stage === 'signed') {
    return [makeEvent({ ...at, actorId: 'citizens', actorName: 'Neighbors', verb: 'building', caption: CH00_CAPTIONS.scaffold, priority: 2.4, motion: 0.6 })];
  }
  if (fs.stage === 'open') {
    return [makeEvent({ ...at, actorId: 'storefront', actorName: fs.shopName, verb: 'open', caption: CH00_CAPTIONS.open, priority: 2, motion: 0.5 })];
  }
  return [];
}

// Existing harbor happenings, as ledger inputs with stable minutes so the ledger dedupes them.
export type BridgeSources = {
  pierBoard?: Array<{ id: string; routeName: string; destination: string; scheduledMinute: number; status: string }>;
  streetLedger?: Array<{ id: number; at: number; from: string; to: string; amount: number; reason: string }>;
  receipts?: Array<{ id: string; shopName: string; item: string; amount: number; issuedBy: string; dayNumber: number; timeLabel: string }>;
};

function labelToMinute(label: string): number {
  const m = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(label);
  if (!m) return 0;
  let h = Number(m[1]) % 24;
  const ampm = m[3]?.toUpperCase();
  if (ampm === 'PM' && h < 12) h += 12;
  if (ampm === 'AM' && h === 12) h = 0;
  return h * 60 + Number(m[2]);
}

// Street-economy ledger lines are bookkeeping ("Escrow hold for show", "Studio fee for jingle").
// CH 00 only shows people doing things, so each line becomes a plain one-liner or is left out.
function who(account: string): string {
  if (account === 'town') return 'The town';
  return account.split(/[_-]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
const ORDER_WORDS: Record<string, string> = { jingle: 'a jingle', ad: 'an ad', show: 'a radio show', airtime: 'some airtime' };

export function streetCaption(entry: { from: string; to: string; amount: number; reason: string }): string | null {
  const { from, to, reason } = entry;
  if (from === 'owner-grant' || /^Studio fee/i.test(reason)) return null;
  const hold = /^Escrow hold for (\w+)/i.exec(reason);
  if (hold) return from === 'town' ? null : `${who(from)} ordered ${ORDER_WORDS[hold[1]] ?? 'something'} from the studio.`;
  if (/^Jingle delivered/i.test(reason)) return `${who(to)} finished a new jingle.`;
  if (/^Radio host pay/i.test(reason)) return `${who(to)} got paid for hosting the radio show.`;
  if (/^Town surplus payout/i.test(reason)) return `The town shared its spare credits with ${who(to)}.`;
  if (from === 'held' || to === 'held') return null;
  return `${who(from)} paid ${to === 'town' ? 'the town' : who(to)} ${entry.amount} credits.`;
}

// seenAt keeps the first minute a non-clock entry was seen, so repeat bridging appends it once.
export function bridgeEvents(src: BridgeSources, nowMinute: number, seenAt: Map<string, number> = new Map()): HarborEventInput[] {
  const out: HarborEventInput[] = [];
  const dayStart = Math.floor(nowMinute / 1440) * 1440;
  for (const row of src.pierBoard ?? []) {
    if (row.status !== 'BOARDING') continue;
    out.push({
      minute: dayStart + Math.round(row.scheduledMinute), actorId: 'ferry', actorName: 'The ferry', verb: 'boarding',
      placeId: 'pier-1', placeName: 'Pier 1', caption: `The ${row.routeName} is boarding for ${row.destination}.`,
      priority: 2, motion: 0.8, tags: ['ferry'],
    });
  }
  for (const entry of (src.streetLedger ?? []).slice(-8)) {
    if (!(entry.amount > 0)) continue;
    const caption = streetCaption(entry);
    if (!caption) continue;
    const seenKey = 'street-' + entry.id;
    if (!seenAt.has(seenKey)) seenAt.set(seenKey, nowMinute);
    const minute = entry.at > 1e11 ? Math.floor((entry.at / 1000) * 0.4) : seenAt.get(seenKey)!;
    out.push({
      minute, actorId: String(entry.from), actorName: who(String(entry.from)), verb: 'paid',
      placeId: 'first-street', placeName: 'First Street', caption,
      amount: entry.amount, priority: 2.5, motion: 0.5, tags: ['sale'],
    });
  }
  for (const r of src.receipts ?? []) {
    const double = r.issuedBy === 'cartoon_you';
    out.push({
      minute: r.dayNumber * 1440 + labelToMinute(r.timeLabel), actorId: double ? 'double' : 'player',
      actorName: double ? 'Your double' : 'You', verb: double ? 'forged-receipt' : 'paid',
      placeId: /mina/i.test(r.shopName) ? 'mina-shop' : '14-first', placeName: r.shopName,
      caption: double ? `Your double printed a receipt at ${r.shopName}: ${r.item}.` : `You paid for ${r.item} at ${r.shopName}.`,
      amount: r.amount, priority: double ? 3.5 : 2.5, motion: 0.4, tags: double ? ['receipt', 'phone'] : ['receipt'], evidence: r.id,
    });
  }
  return out;
}
