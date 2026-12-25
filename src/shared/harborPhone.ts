// Phone texts come from ledger events tagged "phone". This only chooses the words; the texts land in
// the existing phone (PersonalPhoneEngine) thread through DioramaEngine.receiveHarborText.
import type { HarborEvent } from './eventLedger.ts';
import { DOUBLE_FLIP, POOLING_PHONE } from './keepYourReceiptCopy.ts';

export const MAX_TEXTS_PER_PASS = 5;

export function phoneTextForEvent(ev: HarborEvent): string | null {
  if (!ev.tags.includes('phone')) return null;
  switch (ev.verb) {
    case 'pooled-credits':
      if (ev.actorId === 'mina') return POOLING_PHONE.minaPooled;
      if (ev.actorId === 'pi') return POOLING_PHONE.piPooled;
      if (ev.actorId === 'double') return POOLING_PHONE.doublePooled;
      return null; // the player's own contribution needs no text back
    case 'leased-shop':
      return POOLING_PHONE.leased;
    case 'built-stage':
      if (/scaffold/i.test(ev.caption)) return POOLING_PHONE.framed;
      if (/sign/i.test(ev.caption)) return POOLING_PHONE.signed;
      if (/open/i.test(ev.caption)) return POOLING_PHONE.open;
      return null;
    case 'covered-shortfall':
      return POOLING_PHONE.debt;
    case 'flip-warning':
      return `${DOUBLE_FLIP.warning} ${DOUBLE_FLIP.warningMina}`;
    case 'flipped-shop':
      return `Mina: ${DOUBLE_FLIP.flipped}`;
    case 'sold':
      // Matches the receipt line: what sold and for how much.
      return `Mina: ${ev.caption} ${ev.amount} credits in the till.`;
    case 'double-nudge':
      return `Mina: ${ev.caption}`;
    case 'left-evidence':
      return `Unknown number: Welcome back. ${ev.caption}`;
    case 'forged-receipt':
      return `Unknown number: Kept your receipt. ${ev.caption}`;
    default:
      return null;
  }
}

// Newest first is what matters after a long absence; the receipt card carries the full story.
export function phoneTextsFor(events: HarborEvent[]): Array<{ key: string; text: string }> {
  const out: Array<{ key: string; text: string }> = [];
  for (const ev of [...events].sort((a, b) => a.minute - b.minute)) {
    const text = phoneTextForEvent(ev);
    if (text) out.push({ key: ev.id, text });
  }
  return out.slice(-MAX_TEXTS_PER_PASS);
}
