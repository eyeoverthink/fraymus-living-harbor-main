
// Fraymus Living Harbor: event ledger, the spine for CH 00, 14 First, and return receipts.
// Pure logic, no engine imports. DioramaEngine renders, this decides.

export type HarborEvent = {
  id: string;
  minute: number;
  actorId: string;
  actorName: string;
  verb: string;
  placeId: string;
  placeName: string;
  amount: number;
  caption: string;
  evidence: string;
  priority: number;
  motion: number;
  tags: string[];
};

export type HarborEventInput = Omit<HarborEvent, "id" | "amount" | "evidence" | "priority" | "motion" | "tags"> &
  Partial<Pick<HarborEvent, "amount" | "evidence" | "priority" | "motion" | "tags">>;

export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function seededRng(seed: string): () => number {
  let a = hashString(seed) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeEvent(input: HarborEventInput): HarborEvent {
  const amount = input.amount ?? 0;
  const key = [input.minute, input.actorId, input.verb, input.placeId, amount, input.caption].join("|");
  return {
    ...input,
    amount,
    evidence: input.evidence ?? "",
    priority: input.priority ?? 1,
    motion: input.motion ?? 0.3,
    tags: input.tags ?? [],
    id: "ev-" + hashString(key).toString(16).padStart(8, "0"),
  };
}

export const LEDGER_CAP = 2000;

export function capEvents(events: HarborEvent[], cap = LEDGER_CAP): HarborEvent[] {
  return [...events].sort((a, b) => a.minute - b.minute).slice(-cap);
}

export class EventLedger {
  events: HarborEvent[] = [];
  private ids = new Set<string>();

  append(input: HarborEventInput): HarborEvent {
    const ev = makeEvent(input);
    if (!this.ids.has(ev.id)) {
      this.ids.add(ev.id);
      this.events.push(ev);
      this.events.sort((a, b) => a.minute - b.minute);
      if (this.events.length > LEDGER_CAP) {
        this.events = this.events.slice(-LEDGER_CAP);
        this.ids = new Set(this.events.map((e) => e.id));
      }
    }
    return ev;
  }

  appendMany(inputs: HarborEventInput[]): HarborEvent[] {
    return inputs.map((i) => this.append(i));
  }

  since(minute: number): HarborEvent[] {
    return this.events.filter((e) => e.minute > minute);
  }

  recent(n: number): HarborEvent[] {
    return this.events.slice(-n);
  }

  serialize(): string {
    return JSON.stringify(capEvents(this.events));
  }

  static deserialize(json: string): EventLedger {
    const ledger = new EventLedger();
    const parsed = JSON.parse(json) as HarborEvent[];
    for (const ev of parsed) {
      if (!ledger.ids.has(ev.id)) {
        ledger.ids.add(ev.id);
        ledger.events.push(ev);
      }
    }
    ledger.events = capEvents(ledger.events);
    ledger.ids = new Set(ledger.events.map((e) => e.id));
    return ledger;
  }
}

export function hashChain(events: HarborEvent[]): string {
  let h = "fraymus-receipt-v1";
  for (const ev of events) h = hashString(h + "|" + ev.id + "|" + ev.amount).toString(16);
  return h.padStart(8, "0");
}

export function chronosAbsoluteMinute(nowMs: number): number {
  return Math.floor((nowMs / 1000) * 0.4);
}

export function minuteOfDay(absoluteMinute: number): number {
  return ((absoluteMinute % 1440) + 1440) % 1440;
}


// IndexedDB persistence, browser only, capped at LEDGER_CAP events.
// Returns false or an empty ledger outside the browser instead of throwing.
function openLedgerDb(dbName: string, storeName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(storeName); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLedgerIndexedDB(
  ledger: EventLedger,
  dbName = "harborblock-city",
  storeName = "ledger",
  key = "events"
): Promise<boolean> {
  if (typeof indexedDB === "undefined") return false;
  const db = await openLedgerDb(dbName, storeName);
  return new Promise((resolve) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(ledger.serialize(), key);
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); resolve(false); };
  });
}

export async function loadLedgerIndexedDB(
  dbName = "harborblock-city",
  storeName = "ledger",
  key = "events"
): Promise<EventLedger> {
  if (typeof indexedDB === "undefined") return new EventLedger();
  const db = await openLedgerDb(dbName, storeName);
  return new Promise((resolve) => {
    const req = db.transaction(storeName, "readonly").objectStore(storeName).get(key);
    req.onsuccess = () => {
      db.close();
      resolve(typeof req.result === "string" ? EventLedger.deserialize(req.result) : new EventLedger());
    };
    req.onerror = () => { db.close(); resolve(new EventLedger()); };
  });
}
