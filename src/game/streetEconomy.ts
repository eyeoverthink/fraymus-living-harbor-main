// Pure-logic Street Radio, Studio Production & Double-Entry Ledger Economy
// Ported from Fraymus World modules:
// - ledger.mjs (append-only double-entry transfers, idempotent keys, town & held escrow accounts)
// - orders.mjs (escrow lifecycle: open -> delivered -> settled / refunded)
// - decisions.mjs (townPayout surplus distribution, jingleBuyer fairness rotation, occasionFor)
// - broadcast.mjs (on-air show scheduling, segment tracking, rerun rotation)
// - studio.mjs (production queue for jingles, ads, and radio shows)
// - music.mjs (deterministic mulberry32 seeded pentatonic instrumental sequence)
// - writer.mjs & profiles.mjs (public/brand-safe script line filter & show banter generator)

export const CAST_IDS = ['ikenna', 'mateo', 'nyx', 'pi'] as const;
export type CastId = (typeof CAST_IDS)[number];
export type LedgerAccount = CastId | 'town' | 'held';
export type OrderKind = 'ad' | 'airtime' | 'jingle' | 'show';
export type OrderState = 'open' | 'delivered' | 'settled' | 'refunded';

export interface EconomyPrices {
  start: number;
  town: number;
  jingle: number;
  studioFee: number;
  airtime: number;
  hostPay: number;
}

export const DEFAULT_PRICES: EconomyPrices = {
  start: 40,
  town: 260,
  jingle: 12,
  studioFee: 4,
  airtime: 8,
  hostPay: 6,
};

export interface CastMember {
  id: CastId;
  name: string;
  role: string;
  home: 'station' | 'studio' | 'pi-shop';
  occasions: string[];
  accentColor: string;
}

export const STREET_CAST: readonly CastMember[] = [
  {
    id: 'ikenna',
    name: 'Ikenna',
    role: 'Street Radio Co-Host',
    home: 'station',
    occasions: ['Morning Harbor Coffee', 'Sunset Pier Groove', 'Friday Plaza Jam'],
    accentColor: '#38bdf8',
  },
  {
    id: 'mateo',
    name: 'Mateo',
    role: 'Station Owner',
    home: 'station',
    occasions: ['Station Anniversary', 'Harbor Traffic Report', 'Weekend Special'],
    accentColor: '#f59e0b',
  },
  {
    id: 'nyx',
    name: 'Nyx',
    role: 'Street Radio Co-Host',
    home: 'station',
    occasions: ['Midnight Lighthouse Chill', 'Arcade High Score', 'Neon Boardwalk'],
    accentColor: '#c084fc',
  },
  {
    id: 'pi',
    name: 'Pi',
    role: 'Jingle Shopkeeper',
    home: 'pi-shop',
    occasions: ['Fresh Bakery Drop', 'Custom Street Jingle', 'Harbor Grand Opening'],
    accentColor: '#34d399',
  },
];

// ---------------------------------------------------------------------------
// 1. Append-Only Double-Entry Ledger (ledger.mjs)
// ---------------------------------------------------------------------------

export interface LedgerEntry {
  id: number;
  at: number;
  from: LedgerAccount | 'owner-grant';
  to: LedgerAccount;
  amount: number;
  key: string;
  reason: string;
}

const ACCOUNTS: readonly LedgerAccount[] = [...CAST_IDS, 'town', 'held'];

export class StreetLedger {
  private entriesList: LedgerEntry[] = [];
  private seenKeys = new Set<string>();
  private nextId = 1;

  balance(account: LedgerAccount): number {
    let sum = 0;
    for (const e of this.entriesList) {
      if (e.to === account) sum += e.amount;
      if (e.from === account) sum -= e.amount;
    }
    return sum;
  }

  total(): number {
    return ACCOUNTS.reduce((acc, a) => acc + this.balance(a), 0);
  }

  transfer(params: {
    from: LedgerAccount | 'owner-grant';
    to: LedgerAccount;
    amount: number;
    key: string;
    reason: string;
    now: number;
  }): boolean {
    const { from, to, amount, key, reason, now } = params;
    if (!Number.isInteger(amount) || amount < 1) {
      throw new Error('amount must be a whole number above zero');
    }
    if (from === to) {
      throw new Error('cannot pay the same account');
    }
    if (this.seenKeys.has(key)) return false;
    if (from !== 'owner-grant' && this.balance(from) < amount) {
      throw new Error(`not enough credits: ${from} has ${this.balance(from)}, needs ${amount}`);
    }
    this.seenKeys.add(key);
    this.entriesList.push({
      id: this.nextId++,
      at: now,
      from,
      to,
      amount,
      key,
      reason,
    });
    return true;
  }

  open(prices: EconomyPrices, now: number): void {
    for (const id of CAST_IDS) {
      this.transfer({
        from: 'owner-grant',
        to: id,
        amount: prices.start,
        key: `open:${id}`,
        reason: 'Opening balance',
        now,
      });
    }
    this.transfer({
      from: 'owner-grant',
      to: 'town',
      amount: prices.town,
      key: 'open:town',
      reason: 'Opening town treasury',
      now,
    });
  }

  grant(amount: number, grantId: number, now: number): boolean {
    return this.transfer({
      from: 'owner-grant',
      to: 'town',
      amount,
      key: `grant:${grantId}`,
      reason: 'City treasury grant',
      now,
    });
  }

  entries(limit = 30): LedgerEntry[] {
    return this.entriesList.slice(-limit).reverse();
  }
}

// ---------------------------------------------------------------------------
// 2. Plain Economic Decisions (decisions.mjs)
// ---------------------------------------------------------------------------

const TOWN_KEEPS = 200;
const BUYER_THRESHOLDS: Record<'ikenna' | 'mateo' | 'nyx', number> = {
  ikenna: 20,
  mateo: 35,
  nyx: 20,
};

export function computeTownPayout(
  getBalance: (a: LedgerAccount) => number,
): { to: CastId; amount: number } | null {
  const surplus = getBalance('town') - TOWN_KEEPS;
  if (surplus <= 0) return null;
  const to = [...CAST_IDS].sort((a, b) => getBalance(a) - getBalance(b) || (a < b ? -1 : 1))[0];
  return { to, amount: surplus };
}

export function pickJingleBuyer(
  getBalance: (a: LedgerAccount) => number,
  pastJingles: readonly StreetOrder[],
): CastId | null {
  const lastId = (id: CastId) =>
    pastJingles.find((o) => o.buyer === id && o.state !== 'refunded')?.id ?? 0;
  const eligible = (Object.keys(BUYER_THRESHOLDS) as Array<'ikenna' | 'mateo' | 'nyx'>).filter(
    (id) => getBalance(id) >= BUYER_THRESHOLDS[id],
  );
  eligible.sort((a, b) => lastId(a) - lastId(b) || (a < b ? -1 : 1));
  return eligible[0] ?? null;
}

// ---------------------------------------------------------------------------
// 3. Public-Terms & Script Filter Guard (profiles.mjs & writer.mjs)
// ---------------------------------------------------------------------------

const PRIVATE_TERMS = ['password', 'secret key', 'ssn', 'bank pin', 'private address'];
const ALCOHOL_RE =
  /\b(beers?|wines?|whisk(e)?y|vodka|gin|cocktails?|alcohol|drunk|booze|pubs?)\b|\bat (the|a) bar\b/i;
const LINK_RE = /https?:|www\.|\.com\b/i;

export function isPublicText(text: string): boolean {
  const clean = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  return !PRIVATE_TERMS.some((term) => clean.includes(term));
}

export interface ScriptLine {
  speaker: CastId;
  text: string;
}

export function filterBroadcastLines(lines: readonly ScriptLine[]): {
  kept: ScriptLine[];
  dropped: Array<{ text: string; why: string }>;
} {
  const seen = new Set<string>();
  const kept: ScriptLine[] = [];
  const dropped: Array<{ text: string; why: string }> = [];

  for (const line of lines) {
    const text = line.text
      .replace(/\*[^*]*\*|\[[^\]]*\]|[*_#]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const words = text.split(/\s+/).filter(Boolean).length;
    const norm = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

    let why: string | null = null;
    if (words < 4) why = 'too short';
    else if (words > 48) why = 'too long';
    else if (!/[.!?]$/.test(text)) why = 'unfinished';
    else if (seen.has(norm)) why = 'repeated';
    else if (!isPublicText(text)) why = 'private';
    else if (ALCOHOL_RE.test(text)) why = 'mentions alcohol';
    else if (LINK_RE.test(text)) why = 'link';

    if (why) {
      dropped.push({ text, why });
    } else {
      seen.add(norm);
      kept.push({ speaker: line.speaker, text });
    }
  }
  return { kept, dropped };
}

// ---------------------------------------------------------------------------
// 4. Seeded Pentatonic Instrumental Composer (music.mjs::instrumental)
// ---------------------------------------------------------------------------

export function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeededMelodyNote {
  freq: number;
  bassFreq: number;
  durationSec: number;
}

export interface SeededInstrumentalScore {
  seed: number;
  bpm: number;
  rootFreq: number;
  notes: SeededMelodyNote[];
}

const PENTATONIC_SCALES: readonly (readonly number[])[] = [
  [0, 2, 4, 7, 9],
  [0, 3, 5, 7, 10],
  [0, 2, 3, 7, 8],
];

export function composeSeededInstrumental(seed: number, stepCount = 12): SeededInstrumentalScore {
  const rand = createMulberry32(seed);
  const scale = PENTATONIC_SCALES[Math.floor(rand() * PENTATONIC_SCALES.length)];
  const rootFreq = 220 * Math.pow(2, Math.floor(rand() * 5) / 12);
  const bpm = 76 + Math.floor(rand() * 38);
  const beatSec = 60 / bpm;

  const noteAt = (step: number) =>
    rootFreq * Math.pow(2, scale[step % scale.length] / 12 + Math.floor(step / scale.length));

  let pos = 5;
  const notes: SeededMelodyNote[] = [];
  for (let i = 0; i < stepCount; i++) {
    pos = Math.max(0, Math.min(9, pos + Math.floor(rand() * 5) - 2));
    notes.push({
      freq: Math.round(noteAt(pos) * 100) / 100,
      bassFreq: Math.round((rootFreq * 0.5) * 100) / 100,
      durationSec: Math.round(beatSec * 0.85 * 100) / 100,
    });
  }

  return { seed, bpm, rootFreq: Math.round(rootFreq * 100) / 100, notes };
}

// ---------------------------------------------------------------------------
// 5. Escrow Orders, Studio Queue & Live Street Radio Broadcast
//    (orders.mjs + studio.mjs + broadcast.mjs + world.mjs)
// ---------------------------------------------------------------------------

export interface StreetOrder {
  id: number;
  kind: OrderKind;
  buyer: LedgerAccount;
  seller: LedgerAccount;
  occasion: string;
  state: OrderState;
  held: number;
  createdAt: number;
  mediaId: number | null;
}

export interface StudioJob {
  orderId: number;
  kind: OrderKind;
  step: string;
  progress: number; // 0..1
}

export interface BroadcastMedia {
  id: number;
  kind: 'jingle' | 'ad' | 'show';
  title: string;
  seed: number;
  orderId: number;
  durationSec: number;
  lines: ScriptLine[];
  airedCount: number;
}

export interface OnAirState {
  state: 'preparing' | 'on-air';
  mediaId: number | null;
  kind: 'jingle' | 'ad' | 'show' | null;
  title: string;
  seed: number;
  rerun: boolean;
  elapsedSec: number;
  durationSec: number;
  currentSpeaker: string | null;
  currentLine: string | null;
}

export interface StreetEconomySnapshot {
  townBalance: number;
  heldBalance: number;
  ledgerTotal: number;
  onAir: OnAirState;
  studioBusy: boolean;
  studioStep: string | null;
  queueLength: number;
  residents: Array<{
    id: CastId;
    name: string;
    role: string;
    balance: number;
    doing: string;
    accentColor: string;
  }>;
  recentMedia: Array<{
    id: number;
    kind: 'jingle' | 'ad' | 'show';
    title: string;
    seed: number;
    airedCount: number;
  }>;
  recentLedger: LedgerEntry[];
}

const SHOW_TOPICS = [
  'Harbor Lighthouse Sunset',
  'Central Plaza Coffee Rush',
  'Boardwalk Arcade Championship',
  'Marina Pier Boat Parade',
  'Skyline Rooftop Jazz',
];

export class StreetEconomy {
  public readonly ledger = new StreetLedger();
  public readonly prices: EconomyPrices;
  private orders: StreetOrder[] = [];
  private mediaList: BroadcastMedia[] = [];
  private queue: StudioJob[] = [];
  private currentJob: StudioJob | null = null;
  private activeBroadcast: { mediaId: number; elapsedSec: number; rerun: boolean } | null = null;

  private nextOrderId = 1;
  private nextMediaId = 1;
  private nextGrantId = 1;
  private simTimeMs = 1_700_000_000_000;
  private autoShowTimer = 0;

  constructor(prices: EconomyPrices = DEFAULT_PRICES) {
    this.prices = { ...prices };
    this.ledger.open(this.prices, this.simTimeMs);
    // Seed an initial live broadcast show so Street Radio starts alive right away
    this.seedInitialShow();
  }

  private holdAmount(kind: OrderKind): number {
    switch (kind) {
      case 'ad':
        return this.prices.studioFee;
      case 'airtime':
        return this.prices.airtime;
      case 'jingle':
        return this.prices.jingle;
      case 'show':
        return this.prices.studioFee + 2 * this.prices.hostPay;
    }
  }

  private seedInitialShow(): void {
    const order = this.placeOrder('show', 'mateo', 'town', SHOW_TOPICS[0]);
    this.deliverOrder(order, 'Harborblock Live: Lighthouse Sunset');
    const first = this.mediaList[0];
    if (first) {
      this.activeBroadcast = { mediaId: first.id, elapsedSec: 0, rerun: false };
    }
  }

  public placeOrder(
    kind: OrderKind,
    buyer: LedgerAccount,
    seller: LedgerAccount,
    occasion: string,
  ): StreetOrder {
    const held = this.holdAmount(kind);
    const id = this.nextOrderId++;
    this.ledger.transfer({
      from: buyer,
      to: 'held',
      amount: held,
      key: `order:${id}:hold`,
      reason: `Escrow hold for ${kind}`,
      now: this.simTimeMs,
    });
    const order: StreetOrder = {
      id,
      kind,
      buyer,
      seller,
      occasion,
      state: 'open',
      held,
      createdAt: this.simTimeMs,
      mediaId: null,
    };
    this.orders.push(order);
    return order;
  }

  public commissionJingle(occasionRaw: string, buyer: LedgerAccount = 'town'): StreetOrder {
    const occasion = occasionRaw.replace(/\s+/g, ' ').trim();
    if (!occasion || occasion.length > 120) {
      throw new Error('Describe the jingle occasion in 1 to 120 characters.');
    }
    if (!isPublicText(occasion)) {
      throw new Error('That occasion contains private text and cannot go on air.');
    }
    const order = this.placeOrder('jingle', buyer, 'pi', occasion);
    this.queue.push({
      orderId: order.id,
      kind: 'jingle',
      step: 'Writing melody',
      progress: 0,
    });
    return order;
  }

  public queueNewShow(): StreetOrder {
    const topic = SHOW_TOPICS[(this.nextMediaId - 1) % SHOW_TOPICS.length];
    const order = this.placeOrder('show', 'mateo', 'town', topic);
    this.queue.push({
      orderId: order.id,
      kind: 'show',
      step: 'Drafting show banter',
      progress: 0,
    });
    return order;
  }

  public grantTownCredits(amount: number): void {
    if (!Number.isInteger(amount) || amount < 1 || amount > 1000) {
      throw new Error('Choose a whole number between 1 and 1000.');
    }
    this.ledger.grant(amount, this.nextGrantId++, this.simTimeMs);
    const payout = computeTownPayout((a) => this.ledger.balance(a));
    if (payout) {
      this.ledger.transfer({
        from: 'town',
        to: payout.to,
        amount: payout.amount,
        key: `payout:${this.nextGrantId}`,
        reason: 'Town surplus payout',
        now: this.simTimeMs,
      });
    }
  }

  private buildScriptFor(order: StreetOrder): ScriptLine[] {
    if (order.kind === 'jingle') {
      const raw: ScriptLine[] = [
        {
          speaker: 'pi',
          text: `Fresh from the Harborblock Studio, a custom street jingle for ${order.occasion}!`,
        },
        {
          speaker: 'pi',
          text: `Made to order at Pi's Shop and spinning live across Harborblock Pier!`,
        },
      ];
      return filterBroadcastLines(raw).kept;
    }
    const raw: ScriptLine[] = [
      {
        speaker: 'ikenna',
        text: `Welcome back to Street Radio as we cruise into ${order.occasion} across Harborblock.`,
      },
      {
        speaker: 'nyx',
        text: `The lighthouse beam is sweeping the bay and boats are rolling past Marina Pier.`,
      },
      {
        speaker: 'ikenna',
        text: `Stop by Pi's Studio near the plaza if you want a custom street jingle on air!`,
      },
    ];
    return filterBroadcastLines(raw).kept;
  }

  private deliverOrder(order: StreetOrder, forcedTitle?: string): BroadcastMedia {
    const id = this.nextMediaId++;
    const seed = 1000 + id * 137 + order.occasion.length * 19;
    const lines = this.buildScriptFor(order);
    const title =
      forcedTitle ??
      (order.kind === 'jingle' ? `Jingle: ${order.occasion}` : `Street Show: ${order.occasion}`);
    const media: BroadcastMedia = {
      id,
      kind: order.kind === 'airtime' ? 'ad' : order.kind,
      title,
      seed,
      orderId: order.id,
      durationSec: order.kind === 'jingle' ? 12 : 24,
      lines,
      airedCount: 0,
    };
    this.mediaList.push(media);
    order.mediaId = id;

    // Settle escrow exactly per orders.mjs
    if (order.kind === 'jingle') {
      this.ledger.transfer({
        from: 'held',
        to: order.seller,
        amount: this.prices.jingle,
        key: `order:${order.id}:price`,
        reason: `Jingle delivered (${order.occasion})`,
        now: this.simTimeMs,
      });
      this.ledger.transfer({
        from: order.seller,
        to: 'town',
        amount: this.prices.studioFee,
        key: `order:${order.id}:fee`,
        reason: 'Studio fee for jingle',
        now: this.simTimeMs,
      });
      order.state = 'settled';
    } else if (order.kind === 'show') {
      this.ledger.transfer({
        from: 'held',
        to: 'town',
        amount: this.prices.studioFee,
        key: `order:${order.id}:fee`,
        reason: 'Studio fee for radio show',
        now: this.simTimeMs,
      });
      order.state = 'delivered';
    }
    return media;
  }

  private settleAiredShow(media: BroadcastMedia): void {
    const order = this.orders.find((o) => o.id === media.orderId);
    if (!order || order.state === 'settled' || order.kind !== 'show') return;
    for (const host of ['ikenna', 'nyx'] as const) {
      this.ledger.transfer({
        from: 'held',
        to: host,
        amount: this.prices.hostPay,
        key: `order:${order.id}:host:${host}`,
        reason: 'Radio host pay',
        now: this.simTimeMs,
      });
    }
    order.state = 'settled';
  }

  /**
   * Advances Studio production and Street Radio broadcast playback by dt seconds.
   * Returns newly aired media if a fresh jingle or show just went on air.
   */
  public step(dtSec: number): { wentOnAir: BroadcastMedia | null; delivered: BroadcastMedia | null } {
    this.simTimeMs += Math.round(dtSec * 1000);
    let delivered: BroadcastMedia | null = null;
    let wentOnAir: BroadcastMedia | null = null;

    // 1. Studio job production (1 job at a time, ~3.5s per job for crisp interactive feedback)
    if (!this.currentJob && this.queue.length > 0) {
      this.currentJob = this.queue.shift()!;
    }
    if (this.currentJob) {
      this.currentJob.progress += dtSec / 3.2;
      if (this.currentJob.progress < 0.4) {
        this.currentJob.step =
          this.currentJob.kind === 'jingle' ? 'Composing pentatonic jingle' : 'Writing host script';
      } else if (this.currentJob.progress < 0.85) {
        this.currentJob.step = 'Recording & mastering track';
      } else {
        this.currentJob.step = 'Final loudness check';
      }
      if (this.currentJob.progress >= 1) {
        const order = this.orders.find((o) => o.id === this.currentJob!.orderId);
        if (order && order.state === 'open') {
          delivered = this.deliverOrder(order);
          // Immediately air freshly delivered jingles so the player hears their creation right away!
          if (delivered.kind === 'jingle') {
            delivered.airedCount += 1;
            this.activeBroadcast = { mediaId: delivered.id, elapsedSec: 0, rerun: false };
            wentOnAir = delivered;
          }
        }
        this.currentJob = null;
      }
    }

    // 2. Broadcast clock & show rotation
    if (this.activeBroadcast) {
      const cur = this.mediaList.find((m) => m.id === this.activeBroadcast!.mediaId);
      if (cur) {
        this.activeBroadcast.elapsedSec += dtSec;
        if (this.activeBroadcast.elapsedSec >= cur.durationSec) {
          if (!this.activeBroadcast.rerun) {
            cur.airedCount += 1;
            this.settleAiredShow(cur);
          }
          // Pick next unaired show or least-aired rerun
          const unaired = this.mediaList.find((m) => m.airedCount === 0);
          const next =
            unaired ??
            [...this.mediaList].sort((a, b) => a.airedCount - b.airedCount || a.id - b.id)[0];
          if (next) {
            const isRerun = next.airedCount > 0;
            if (!isRerun) next.airedCount += 1;
            this.activeBroadcast = { mediaId: next.id, elapsedSec: 0, rerun: isRerun };
            wentOnAir = next;
          }
        }
      }
    }

    // 3. Autonomous town economy tick (residents occasionally commission jingles when flush)
    this.autoShowTimer += dtSec;
    if (this.autoShowTimer >= 42) {
      this.autoShowTimer = 0;
      const buyer = pickJingleBuyer(
        (a) => this.ledger.balance(a),
        this.orders.filter((o) => o.kind === 'jingle').reverse(),
      );
      if (buyer && this.queue.length < 2) {
        const member = STREET_CAST.find((c) => c.id === buyer)!;
        const occ = member.occasions[this.orders.length % member.occasions.length];
        try {
          this.commissionJingle(occ, buyer);
        } catch {
          // Ignore if credits dropped right before order
        }
      }
    }

    return { wentOnAir, delivered };
  }

  public getOnAir(): OnAirState {
    if (!this.activeBroadcast) {
      return {
        state: 'preparing',
        mediaId: null,
        kind: null,
        title: 'Preparing broadcast...',
        seed: 1001,
        rerun: false,
        elapsedSec: 0,
        durationSec: 20,
        currentSpeaker: null,
        currentLine: null,
      };
    }
    const media = this.mediaList.find((m) => m.id === this.activeBroadcast!.mediaId);
    if (!media) {
      return {
        state: 'preparing',
        mediaId: null,
        kind: null,
        title: 'Preparing broadcast...',
        seed: 1001,
        rerun: false,
        elapsedSec: 0,
        durationSec: 20,
        currentSpeaker: null,
        currentLine: null,
      };
    }
    const lineIdx =
      media.lines.length > 0
        ? Math.min(
            media.lines.length - 1,
            Math.floor((this.activeBroadcast.elapsedSec / media.durationSec) * media.lines.length),
          )
        : -1;
    const activeLine = lineIdx >= 0 ? media.lines[lineIdx] : null;
    const speakerName = activeLine
      ? STREET_CAST.find((c) => c.id === activeLine.speaker)?.name ?? activeLine.speaker
      : null;

    return {
      state: 'on-air',
      mediaId: media.id,
      kind: media.kind,
      title: media.title,
      seed: media.seed,
      rerun: this.activeBroadcast.rerun,
      elapsedSec: this.activeBroadcast.elapsedSec,
      durationSec: media.durationSec,
      currentSpeaker: speakerName,
      currentLine: activeLine?.text ?? null,
    };
  }

  public getSnapshot(): StreetEconomySnapshot {
    const onAir = this.getOnAir();
    const residents = STREET_CAST.map((c) => {
      let doing = 'Strolling the promenade';
      if (c.id === 'pi') {
        doing =
          this.currentJob && this.currentJob.kind === 'jingle'
            ? `Recording a jingle (${this.currentJob.step})`
            : 'Minding Pi’s Jingle Shop';
      } else if (c.id === 'mateo') {
        doing = onAir.state === 'on-air' ? (onAir.rerun ? 'Running station reruns' : 'Broadcasting live') : 'Prepping tower';
      } else {
        doing =
          this.currentJob && this.currentJob.kind === 'show'
            ? 'Recording a show at the Studio'
            : onAir.state === 'on-air'
              ? 'On air at Street Radio'
              : 'Off air';
      }
      return {
        id: c.id,
        name: c.name,
        role: c.role,
        balance: this.ledger.balance(c.id),
        doing,
        accentColor: c.accentColor,
      };
    });

    return {
      townBalance: this.ledger.balance('town'),
      heldBalance: this.ledger.balance('held'),
      ledgerTotal: this.ledger.total(),
      onAir,
      studioBusy: this.currentJob !== null,
      studioStep: this.currentJob?.step ?? null,
      queueLength: this.queue.length,
      residents,
      recentMedia: this.mediaList
        .slice(-6)
        .reverse()
        .map((m) => ({
          id: m.id,
          kind: m.kind,
          title: m.title,
          seed: m.seed,
          airedCount: m.airedCount,
        })),
      recentLedger: this.ledger.entries(14),
    };
  }
}
