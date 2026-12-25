
// Return receipt: deterministic offline catch up, capped, human copy.
import { hashChain, makeEvent, minuteOfDay, seededRng, type HarborEvent } from "./eventLedger.ts";
import { applyOfflineDouble, finishStageOnArrival, tickFirstStreet, type FirstStreetState } from "./firstStreet.ts";
import { RETURN_RECEIPTS } from "./keepYourReceiptCopy.ts";

const MYSTERY = [
  "Your double left a brass key on the counter, warm.",
  "Your double drew your face again, better this time.",
  "Your double paid for soup and asked Mina not to tell you.",
  "Your double taught Pi a jingle with your name hidden in it.",
];
const WAITING = ["a paper lantern", "a brass key", "a folded receipt", "a synth jingle on a card"];
const SOCIAL = [
  "Pi argued with the HarborCab driver, then tipped him.",
  "Mina saved you the corner seat, then gave it away.",
  "Two neighbors split a lantern and called it a date.",
  "The ferry crew chalked your name on the board, then wiped it off.",
];

const CASH_STAYS = "CASH STAYS IN THE HARBOR";

export type ReturnResult = {
  elapsedMinutes: number;
  capped: boolean;
  events: HarborEvent[];
  firstStreet: FirstStreetState;
  receiptLines: string[];
  physicalChange: string;
  waitingObject: string;
  counterObject: string;
  footer: string;
  skyMinute: number;
  stamp: string;
};

// What a stage change looks like from the street, in plain words.
export const STAGE_WORDS: Record<string, string> = {
  vacant: "14 First Street is empty again.",
  pooling: "Neighbors are pooling money for 14 First Street.",
  leased: "Someone signed the lease on 14 First Street.",
  framed: "The frame is up at 14 First Street.",
  signed: "14 First Street has its sign up.",
  open: "14 First Street is open for business.",
};

export function runReturnCatchup(input: {
  subject: string;
  lastSeenMinute: number;
  nowMinute: number;
  firstStreet: FirstStreetState;
}): ReturnResult {
  const rawElapsed = Math.max(0, input.nowMinute - input.lastSeenMinute);
  const cap = 7 * 1440;
  const elapsed = Math.min(rawElapsed, cap);
  const effectiveNow = input.lastSeenMinute + elapsed;
  const rng = seededRng(input.subject + "|" + input.lastSeenMinute + "|" + effectiveNow);

  // After a night away the scaffold is still up, so nobody misses it. After longer the building has moved on.
  const beforeScaffold = ["vacant", "pooling", "leased"].includes(input.firstStreet.stage);
  const holdAt = beforeScaffold && elapsed <= 2 * 1440 ? "framed" : undefined;
  const ticked = tickFirstStreet(input.firstStreet, effectiveNow, input.subject, holdAt);
  const arrived = holdAt === ticked.state.stage
    ? { state: { ...ticked.state, stageStartedMinute: effectiveNow }, events: [] }
    : finishStageOnArrival(ticked.state, effectiveNow);
  const doubled = applyOfflineDouble(arrived.state, {
    lastSeenMinute: input.lastSeenMinute, nowMinute: effectiveNow, seed: input.subject,
  });
  const firstStreet = doubled.state;
  const events: HarborEvent[] = [...ticked.events, ...arrived.events, ...doubled.events];

  if (elapsed >= 30) {
    const mystery = MYSTERY[Math.floor(rng() * MYSTERY.length)];
    events.push(makeEvent({
      minute: effectiveNow - 5, actorId: "double", actorName: "Your double", verb: "left-evidence",
      placeId: "14-first", placeName: "14 First Street", caption: mystery,
      priority: 5, motion: 0.5, tags: ["mystery", "phone"], evidence: "counter",
    }));
    const days = Math.max(1, Math.floor(elapsed / 1440));
    for (let d = 0; d < Math.min(days, 3); d++) {
      const line = SOCIAL[Math.floor(rng() * SOCIAL.length)];
      events.push(makeEvent({
        minute: input.lastSeenMinute + (d + 1) * 720, actorId: "neighbors", actorName: "Neighbors",
        verb: "lived", placeId: "pier-1", placeName: "Pier 1", caption: line,
        priority: 2, motion: 0.4, tags: ["social"],
      }));
    }
  }

  events.sort((a, b) => a.minute - b.minute);
  const waitingObject = WAITING[Math.floor(rng() * WAITING.length)];
  const stageChanged = firstStreet.stage !== input.firstStreet.stage;
  const flipped = events.some((e) => e.verb === "flipped-shop");
  const physicalChange = flipped
    ? "Shop changed while gone. Name kept, menu crossed out."
    : stageChanged
    ? (STAGE_WORDS[firstStreet.stage] ?? "14 First Street changed while you were gone.")
    : elapsed >= 30
      ? "Something is waiting on the counter: " + waitingObject + "."
      : "The harbor kept your seat warm.";
  const stamp = hashChain(events);
  // This line is on every receipt already, so it can't be the footer as well.
  const footers = RETURN_RECEIPTS.footers.filter((f) => f !== CASH_STAYS);
  const footer = footers[[...stamp].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % footers.length];
  const money = events.reduce((sum, e) => sum + Math.abs(e.amount), 0);
  const receiptLines = elapsed < 30
    ? ["HARBORBLOCK CITY", "You were barely gone.", physicalChange, "STAMP " + stamp]
    : [
        "HARBORBLOCK CITY",
        "WHILE YOU WERE GONE",
        // The same thing told twice reads like a printer fault, so each line appears once.
        ...new Set([...events.map((e) => e.caption).filter((c) => c !== physicalChange)].slice(-5)),
        physicalChange,
        "MONEY MOVED " + money + " CREDITS",
        CASH_STAYS,
        footer,
        "STAMP " + stamp,
      ];

  return {
    elapsedMinutes: elapsed,
    capped: rawElapsed > cap,
    events,
    firstStreet,
    receiptLines,
    physicalChange,
    waitingObject,
    counterObject: waitingObject,
    footer,
    skyMinute: minuteOfDay(effectiveNow),
    stamp,
  };
}
