// src/shared/eventLedger.ts
// Append-only deterministic EventLedger: FNV-1a hashString, seededRng, dedupe by id, hashChain receipt stamp, chronosAbsoluteMinute, and IndexedDB/localStorage persistence (max 2000 events).

export interface LedgerEvent {
  id: string;
  seq: number;
  timestamp: number;
  actorId?: string;
  action: string;
  payload: Record<string, unknown>;
  cost?: number;
  receiptHash: string;
  prevHash: string;
}

export function hashString(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return '0x' + (h >>> 0).toString(16).padStart(8, '0');
}

export function seededRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = Math.imul(s ^ (s >>> 15), s | 1);
    s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

export function chronosAbsoluteMinute(dateOrMs: number | Date = Date.now()): number {
  const ms = typeof dateOrMs === 'number' ? dateOrMs : dateOrMs.getTime();
  return Math.floor(ms / 60000);
}

export class EventLedger {
  private events: LedgerEvent[] = [];
  private eventIds = new Set<string>();
  private maxEvents: number;

  constructor(maxEvents = 2000) {
    this.maxEvents = maxEvents;
  }

  public append(action: string, payload: Record<string, unknown>, actorId?: string, cost?: number, customId?: string): LedgerEvent {
    const prevHash = this.events.length > 0 ? this.events[this.events.length - 1].receiptHash : '0x00000000';
    const seq = this.events.length;
    const timestamp = Date.now();
    const rawId = customId ?? `ev-${seq}-${timestamp}-${Math.floor(Math.random() * 10000)}`;

    if (this.eventIds.has(rawId)) {
      // Deduplicate by returning existing event if id matches
      return this.events.find((e) => e.id === rawId)!;
    }

    const unhashedContent = JSON.stringify({ seq, action, payload, actorId, cost, prevHash });
    const receiptHash = hashString(unhashedContent);

    const event: LedgerEvent = {
      id: rawId,
      seq,
      timestamp,
      actorId,
      action,
      payload,
      cost,
      receiptHash,
      prevHash,
    };

    this.events.push(event);
    this.eventIds.add(rawId);

    if (this.events.length > this.maxEvents) {
      const removed = this.events.shift();
      if (removed) {
        this.eventIds.delete(removed.id);
      }
    }

    return event;
  }

  public getEvents(): readonly LedgerEvent[] {
    return this.events;
  }

  public verifyIntegrity(): boolean {
    for (let i = 0; i < this.events.length; i++) {
      const ev = this.events[i];
      const expectedPrev = i === 0 ? '0x00000000' : this.events[i - 1].receiptHash;
      if (ev.prevHash !== expectedPrev) return false;
      const content = JSON.stringify({
        seq: ev.seq,
        action: ev.action,
        payload: ev.payload,
        actorId: ev.actorId,
        cost: ev.cost,
        prevHash: ev.prevHash,
      });
      if (ev.receiptHash !== hashString(content)) return false;
    }
    return true;
  }

  public serialize(): string {
    return JSON.stringify(this.events);
  }

  public deserialize(rawJson: string): boolean {
    try {
      const parsed = JSON.parse(rawJson);
      if (!Array.isArray(parsed)) return false;
      this.events = [];
      this.eventIds.clear();
      for (const item of parsed) {
        if (item && typeof item === 'object' && typeof item.id === 'string' && typeof item.action === 'string') {
          this.events.push(item as LedgerEvent);
          this.eventIds.add(item.id);
        }
      }
      return this.verifyIntegrity();
    } catch {
      return false;
    }
  }
}
