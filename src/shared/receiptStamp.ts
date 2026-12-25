// The receipt stamp a departing passport carries: hashChain over this harbor's event ledger.
// The App registers the live ledger once it loads; the ferry desk (duetMerger) reads it when stamping.
// Kept as a tiny module seam so the engine does not have to carry the ledger.
import { hashChain, type HarborEvent } from './eventLedger.ts';

let source: () => HarborEvent[] = () => [];

export function setReceiptStampSource(events: () => HarborEvent[]): void {
  source = events;
}

export function currentReceiptStamp(): string {
  return hashChain(source());
}
