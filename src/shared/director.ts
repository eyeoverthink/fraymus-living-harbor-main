
// CH 00 Living Harbor director: picks focal events, not random orbits.
import type { HarborEvent } from "./eventLedger.ts";

export type ShotCandidate = {
  placeId: string;
  placeName: string;
  actorId: string;
  caption: string;
  priority: number;
  motion: number;
  amount: number;
  scenic: boolean;
  eventId: string;
};

export type Shot = ShotCandidate & { score: number; holdMs: number; spawnPlaceId: string; spawnFacingId: string; spawnFacingKind: "actor" | "sign" };
export type ShotHistory = { actorId: string; placeId: string; endedAtMs: number };

export const SCENIC_FALLBACKS: ShotCandidate[] = [
  { placeId: "pier-1", placeName: "Pier 1", actorId: "ferry", caption: "The ferry is keeping harbor time.", priority: 1, motion: 0.6, amount: 0, scenic: true, eventId: "" },
  { placeId: "lighthouse", placeName: "Lighthouse", actorId: "lighthouse", caption: "The light turns whether anyone watches or not.", priority: 1, motion: 0.4, amount: 0, scenic: true, eventId: "" },
  { placeId: "14-first", placeName: "14 First Street", actorId: "storefront", caption: "14 First Street is waiting for its next life.", priority: 1.2, motion: 0.1, amount: 0, scenic: true, eventId: "" },
];

export const CAPTION_MAX = 72;

/** One line of plain words. A long one ends at a whole word with an ellipsis, never in the middle of a name. */
export function oneLine(text: string, max = CAPTION_MAX): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const atWord = cut.lastIndexOf(" ") > max * 0.5 ? cut.slice(0, cut.lastIndexOf(" ")) : cut;
  const open = (atWord.match(/"/g) ?? []).length % 2 === 1;
  return atWord.replace(/[\s,;:.!?(-]+$/, "") + (open ? '…"' : "…");
}

export function candidateFromEvent(ev: HarborEvent): ShotCandidate {
  return {
    placeId: ev.placeId,
    placeName: ev.placeName,
    actorId: ev.actorId,
    caption: oneLine(ev.caption),
    priority: ev.priority,
    motion: ev.motion,
    amount: ev.amount,
    scenic: false,
    eventId: ev.id,
  };
}

export function scoreCandidate(c: ShotCandidate, history: ShotHistory[], nowMs: number): number {
  let score = c.priority * 10 + c.motion * 6 + Math.min(8, Math.abs(c.amount) / 3);
  if (!c.scenic) score += 8;
  for (const h of history.slice(-6)) {
    const ageSec = Math.max(0, (nowMs - h.endedAtMs) / 1000);
    const decay = Math.max(0, 1 - ageSec / 90);
    if (h.actorId === c.actorId && c.actorId) score -= 10 * decay;
    if (h.placeId === c.placeId) score -= 6 * decay;
  }
  return Math.round(score * 100) / 100;
}

export function holdMsForScore(score: number): number {
  if (score >= 28) return 10000;
  if (score >= 20) return 8000;
  return 6000;
}

export function pickNextShot(candidates: ShotCandidate[], history: ShotHistory[], nowMs: number): Shot {
  const pool = candidates.length ? candidates : SCENIC_FALLBACKS;
  const scored = pool
    .map((c) => ({ ...c, score: scoreCandidate(c, history, nowMs) }))
    .sort((a, b) => b.score - a.score);
  const best = scored[0];
  return { ...best, holdMs: holdMsForScore(best.score), spawnPlaceId: best.placeId, spawnFacingId: best.scenic ? best.placeId : best.actorId, spawnFacingKind: best.scenic ? "sign" : "actor" };
}

export type DirectorState = { current: Shot | null; startedAtMs: number; history: ShotHistory[] };

export function advanceDirector(
  state: DirectorState,
  candidates: ShotCandidate[],
  nowMs: number
): { state: DirectorState; shot: Shot; changed: boolean } {
  if (state.current && nowMs - state.startedAtMs < state.current.holdMs) {
    return { state, shot: state.current, changed: false };
  }
  const history = state.current
    ? [...state.history, { actorId: state.current.actorId, placeId: state.current.placeId, endedAtMs: nowMs }].slice(-12)
    : state.history;
  const shot = pickNextShot(candidates, history, nowMs);
  return { state: { current: shot, startedAtMs: nowMs, history }, shot, changed: true };
}

export function hudOpacity(channel: string, lastInputMs: number, nowMs: number): number {
  if (channel !== "CH00") return 1;
  const idle = nowMs - lastInputMs;
  if (idle < 12000) return 1;
  if (idle >= 15000) return 0;
  return 1 - (idle - 12000) / 3000;
}


// Merge recent ledger events with live world events, deduped by event id.
export function candidatesFromLedger(events: HarborEvent[], live: HarborEvent[] = [], limit = 24): ShotCandidate[] {
  const byId = new Map<string, HarborEvent>();
  for (const ev of [...events.slice(-limit), ...live]) byId.set(ev.id, ev);
  return [...byId.values()].sort((a, b) => a.minute - b.minute).map(candidateFromEvent);
}
