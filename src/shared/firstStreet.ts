
// 14 First Street: one visible lease to open vertical slice.
// Logic lives here. DioramaEngine only renders stageVisual(state).
import { makeEvent, seededRng, type HarborEvent } from "./eventLedger.ts";

export type Stage = "vacant" | "pooling" | "leased" | "framed" | "signed" | "open";
export type ShopType = "soup-counter" | "lantern-repair" | "jingle-booth";

export const SHOP_TYPES: Record<ShopType, { label: string; item: string; price: number; baseSales: number; wall: string; awning: string; look: string; need: string }> = {
  "soup-counter": { label: "Soup Counter", item: "Harbor Soup", price: 6, baseSales: 42, wall: "#e8d5b5", awning: "#2f8178", look: "meal", need: "food" },
  "lantern-repair": { label: "Lantern Repair", item: "Paper Lantern", price: 9, baseSales: 36, wall: "#d98a5b", awning: "#c8493f", look: "lamp", need: "fun" },
  "jingle-booth": { label: "Jingle Booth", item: "Synth Jingle", price: 8, baseSales: 39, wall: "#4a2d5e", awning: "#58b6c0", look: "radio", need: "fun" },
};

export type FirstStreetState = {
  stage: Stage;
  shopType: ShopType;
  shopName: string;
  leaseCost: number;
  pooled: number;
  contributors: Record<string, number>;
  stageStartedMinute: number;
  lastTickMinute: number;
  balance: number;
  salesTotal: number;
  rentPerDay: number;
  debtToMina: number;
  doubleNudges?: string[];
  flipWarningMinute?: number | null;
  flippedFrom?: ShopType | null;
  priceDelta?: number;
};

export function initialFirstStreet(minute: number): FirstStreetState {
  return {
    stage: "vacant",
    shopType: "soup-counter",
    shopName: "14 First",
    leaseCost: 120,
    pooled: 0,
    contributors: {},
    stageStartedMinute: minute,
    lastTickMinute: minute,
    balance: 0,
    salesTotal: 0,
    rentPerDay: 12,
    debtToMina: 0,
    doubleNudges: [],
    flipWarningMinute: null,
    flippedFrom: null,
    priceDelta: 0,
  };
}

function ev(minute: number, actorId: string, actorName: string, verb: string, caption: string, amount = 0, priority = 3): HarborEvent {
  return makeEvent({
    minute, actorId, actorName, verb,
    placeId: "14-first", placeName: "14 First Street",
    caption, amount, priority, motion: 0.7, tags: ["first-street", "phone"],
    evidence: "14 First Street sign",
  });
}

export function chooseShop(
  state: FirstStreetState,
  choice: { shopType: ShopType; shopName: string; playerContribution: number },
  minute: number
): { state: FirstStreetState; events: HarborEvent[] } {
  if (state.stage !== "vacant" && state.stage !== "pooling") return { state, events: [] };
  const next: FirstStreetState = {
    ...state,
    stage: "pooling",
    shopType: choice.shopType,
    shopName: choice.shopName.trim() || "14 First",
    stageStartedMinute: minute,
    lastTickMinute: minute,
    contributors: { ...state.contributors },
  };
  const events: HarborEvent[] = [
    ev(minute, "player", "You", "chose-shop", "You picked " + next.shopName + " for 14 First Street.", 0, 4),
  ];
  if (choice.playerContribution > 0) {
    const r = contribute(next, "player", "You", choice.playerContribution, minute);
    return { state: r.state, events: [...events, ...r.events] };
  }
  return { state: next, events };
}

export function contribute(
  state: FirstStreetState,
  contributorId: string,
  contributorName: string,
  amount: number,
  minute: number
): { state: FirstStreetState; events: HarborEvent[] } {
  if (state.stage !== "pooling" || amount <= 0) return { state, events: [] };
  const next: FirstStreetState = {
    ...state,
    pooled: state.pooled + amount,
    contributors: { ...state.contributors, [contributorId]: (state.contributors[contributorId] ?? 0) + amount },
  };
  const events = [ev(minute, contributorId, contributorName, "pooled-credits",
    contributorName + " put " + amount + " credits toward the 14 First lease.", amount, 3)];
  if (next.pooled >= next.leaseCost) {
    next.stage = "leased";
    next.stageStartedMinute = minute;
    next.balance = next.pooled - next.leaseCost;
    events.push(ev(minute, "mina", "Mina", "leased-shop",
      "The lease is paid. " + next.shopName + " has the keys to 14 First Street.", next.leaseCost, 5));
  }
  return { state: next, events };
}

const STAGE_MINUTES: Partial<Record<Stage, number>> = { leased: 240, framed: 240, signed: 120 };
const NEXT_STAGE: Partial<Record<Stage, Stage>> = { leased: "framed", framed: "signed", signed: "open" };
const STAGE_CAPTION: Partial<Record<Stage, string>> = {
  framed: "Scaffolding is up at 14 First Street.",
  signed: "The new sign went up at 14 First Street.",
  open: "14 First Street is open for business.",
};

export function tickFirstStreet(
  input: FirstStreetState,
  toMinute: number,
  seed: string,
  holdAt?: Stage // building waits at this stage, however long the wait
): { state: FirstStreetState; events: HarborEvent[] } {
  let state: FirstStreetState = { ...input, contributors: { ...input.contributors } };
  const events: HarborEvent[] = [];
  if (toMinute <= state.lastTickMinute) return { state, events };

  // Day boundary work: pooling, sales, rent. Coarse and deterministic.
  let cursor = state.lastTickMinute;
  while (cursor < toMinute) {
    const nextDay = (Math.floor(cursor / 1440) + 1) * 1440;
    const stepEnd = Math.min(toMinute, nextDay);

    // Stage timers can complete inside the step.
    const need = STAGE_MINUTES[state.stage];
    const nextStage = NEXT_STAGE[state.stage];
    if (need && nextStage && state.stage !== holdAt && stepEnd - state.stageStartedMinute >= need) {
      const doneMinute = state.stageStartedMinute + need;
      state = { ...state, stage: nextStage, stageStartedMinute: doneMinute };
      events.push(ev(doneMinute, "citizens", "Neighbors", "built-stage",
        (STAGE_CAPTION[nextStage] ?? "14 First Street changed.") + " " + state.shopName + ".", 0, 5));
    }

    if (stepEnd === nextDay) {
      const day = Math.floor(nextDay / 1440);
      const rng = seededRng(seed + "|first-street|" + day);
      if (state.stage === "pooling") {
        for (const [id, name, amt] of [["mina", "Mina", 18], ["pi", "Pi", 12], ["double", "Your double", 15]] as const) {
          const r = contribute(state, id, name, amt, nextDay - 1);
          state = r.state;
          events.push(...r.events);
          if (state.stage !== "pooling") break;
        }
      } else if (state.stage === "open") {
        const spec = SHOP_TYPES[state.shopType];
        const sales = Math.round(spec.baseSales * (0.75 + rng() * 0.7));
        const maintenance = Math.min(6, Math.round(sales * 0.15));
        let balance = state.balance + sales - state.rentPerDay - maintenance;
        let debt = state.debtToMina;
        if (balance < 0) {
          debt += -balance;
          balance = 0;
          events.push(ev(nextDay - 1, "mina", "Mina", "covered-shortfall",
            "Mina covered the shortfall at " + state.shopName + ". You owe her, again.", debt, 4));
        }
        state = { ...state, balance, debtToMina: debt, salesTotal: state.salesTotal + sales };
        events.push(ev(nextDay - 1, "double", "Your double", "sold",
          state.shopName + " sold " + spec.item + " while the harbor slept.", sales, 3));
      }
    }
    cursor = stepEnd;
  }
  state.lastTickMinute = toMinute;
  return { state, events };
}

/** You are back, and a building stage is overdue: it finishes in front of you and the next one starts now.
 *  Without this the scaffold, the sign and the opening would all go by in the first few seconds. */
export function finishStageOnArrival(input: FirstStreetState, nowMinute: number): { state: FirstStreetState; events: HarborEvent[] } {
  const need = STAGE_MINUTES[input.stage];
  const nextStage = NEXT_STAGE[input.stage];
  if (!need || !nextStage || nowMinute - input.stageStartedMinute < need) return { state: input, events: [] };
  return {
    state: { ...input, stage: nextStage, stageStartedMinute: nowMinute },
    events: [ev(nowMinute, "citizens", "Neighbors", "built-stage",
      (STAGE_CAPTION[nextStage] ?? "14 First Street changed.") + " " + input.shopName + ".", 0, 5)],
  };
}

export function stageVisual(state: FirstStreetState) {
  const progress = state.stage === "pooling" ? Math.min(1, state.pooled / state.leaseCost) : 1;
  const scaffold = state.stage === "framed" ? 3 : state.stage === "signed" ? 1 : 0;
  const signText =
    state.stage === "vacant" ? "FOR LEASE " + state.pooled + " / " + state.leaseCost :
    state.stage === "pooling" ? "FOR LEASE " + state.pooled + " / " + state.leaseCost :
    state.stage === "open" ? state.shopName.toUpperCase() + " OPEN" :
    state.shopName.toUpperCase() + " COMING SOON";
  return { stage: state.stage, signText, scaffoldLevel: scaffold, progress01: progress,
    props: state.stage === "open" ? ["counter", "menu-board", "lantern"] : scaffold ? ["scaffold", "crates", "ladder"] : ["lease-sign"] };
}

export function makeFirstStreetThing(state: FirstStreetState, place = { x: -8.5, z: 6.5, turn: 0 }) {
  const spec = SHOP_TYPES[state.shopType];
  return {
    format: "fraymus-thing-v1",
    id: "14-first-" + state.shopType,
    name: state.shopName,
    parts: {
      place,
      building: {
        wide: 9, deep: 7, floors: 1, roof: "flat", awning: "striped", door: "middle",
        colors: { wall: spec.wall, trim: "#fbeed3", roof: "#3a2a35", awning: spec.awning, door: "#2c2440" },
      },
      sign: { text: state.shopName, line: spec.label, board: "#17142a", ink: "#fff1d6" },
      shop: { kind: state.shopType, owner: "14-first-coop", opens: 8, closes: 22, till: 100 },
      goods: [{ id: state.shopType + "-good", name: spec.item, price: spec.price, stock: 40, look: spec.look, use: { need: spec.need, amount: 20 } }],
    },
  };
}


const DOUBLE_NUDGE_LINES = [
  "Your double added a chair facing the door. For waiting, he said.",
  "Your double raised the price by 1. Confidence, he called it.",
  "Your double lowered the price by 1. Mercy, he called it.",
  "Your double painted the sign edge brass. Key 14 brass.",
  "Your double left your face on the menu board, smaller this time.",
];
const SHOP_ORDER: ShopType[] = ["soup-counter", "lantern-repair", "jingle-booth"];

// Offline double: nudge after a day gone, warn after two days gone,
// flip only on a later return window after that warning. Name always kept.
export function applyOfflineDouble(
  input: FirstStreetState,
  opts: { lastSeenMinute: number; nowMinute: number; seed: string }
): { state: FirstStreetState; events: HarborEvent[] } {
  const elapsed = opts.nowMinute - opts.lastSeenMinute;
  if (input.stage !== "open" || elapsed < 1440) return { state: input, events: [] };
  const state: FirstStreetState = { ...input, contributors: { ...input.contributors }, doubleNudges: [...(input.doubleNudges ?? [])] };
  const events: HarborEvent[] = [];

  if (state.flipWarningMinute != null && opts.nowMinute - state.flipWarningMinute >= 1440) {
    const from = state.shopType;
    state.shopType = SHOP_ORDER[(SHOP_ORDER.indexOf(from) + 1) % SHOP_ORDER.length];
    state.flippedFrom = from;
    state.flipWarningMinute = null;
    events.push(ev(opts.nowMinute, "double", "Your double", "flipped-shop",
      "Your double changed " + state.shopName + " while you were gone. Menu crossed out, name kept.", 0, 5));
    return { state, events };
  }

  if (elapsed >= 2880 && state.flipWarningMinute == null) {
    state.flipWarningMinute = opts.nowMinute;
    events.push(ev(opts.nowMinute, "double", "Your double", "flip-warning",
      "Unknown number: If you stay gone, I am changing the shop. Last chance to argue.", 0, 5));
    return { state, events };
  }

  const day = Math.floor(opts.nowMinute / 1440);
  const rng = seededRng(opts.seed + "|double-nudge|" + day);
  const line = DOUBLE_NUDGE_LINES[Math.floor(rng() * DOUBLE_NUDGE_LINES.length)];
  state.doubleNudges = [...(state.doubleNudges ?? []), line].slice(-5);
  if (line.includes("raised the price")) state.priceDelta = (state.priceDelta ?? 0) + 1;
  if (line.includes("lowered the price")) state.priceDelta = (state.priceDelta ?? 0) - 1;
  events.push(ev(opts.nowMinute, "double", "Your double", "double-nudge", line, 0, 4));
  return { state, events };
}

// Player showed up, so the flip warning clock resets.
export function markPlayerSeen(state: FirstStreetState): FirstStreetState {
  return { ...state, flipWarningMinute: null };
}
