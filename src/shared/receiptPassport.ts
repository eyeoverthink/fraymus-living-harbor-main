// The last receipts, as they travel on the ferry pass: extras.keepYourReceipt = { v: 1, face, head, last }.
// The same shape and the same chain as Fraymus City and Bobbin's receipt book, so any of the worlds can show
// them. A note to show, never proof and never money.
export const RECEIPT_LINES_MAX = 8;
export const RECEIPT_BYTES_MAX = 2200;

export type ReceiptLine = {
  shop: string;
  buyer: 'you' | 'double';
  item: string;
  price: number;
  day: number;
  minute: number;
  paid: boolean;
};
export type ReceiptExtras = { v: 1; face: string; head: string; last: ReceiptLine[] };

export type HeldReceipt = {
  shopName: string;
  item: string;
  amount: number;
  issuedBy: string; // 'player' or 'cartoon_you'
  dayNumber: number;
  timeLabel: string;
  isAnomaly?: boolean;
};

const words = (v: unknown, most: number) =>
  typeof v === 'string' ? v.replace(/[<>\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, most).trim() : '';
const whole = (v: unknown, lo: number, hi: number, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or;

function minuteOf(label: string): number {
  const m = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(label);
  if (!m) return 0;
  const half = m[3]?.toUpperCase();
  const h = (Number(m[1]) % (half ? 12 : 24)) + (half === 'PM' ? 12 : 0);
  return Math.min(1439, h * 60 + Math.min(59, Number(m[2])));
}

function chain(prev: string, id: number, face: string, r: ReceiptLine): string {
  const text = [prev, id, r.shop, r.buyer, face, r.item, r.price, r.day, r.minute].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length;

/** `newestFirst` is how KeepYourReceiptEngine keeps them. The pass lists them newest last. */
export function receiptExtras(newestFirst: readonly HeldReceipt[], faceName: string): ReceiptExtras {
  const face = words(faceName, 40) || 'Newcomer';
  const lines = [...newestFirst].reverse().map((r): ReceiptLine => {
    const double = r.issuedBy === 'cartoon_you';
    return {
      shop: words(r.shopName, 48) || 'A shop',
      buyer: double ? 'double' : 'you',
      item: words(r.item, 64) || 'Something',
      price: whole(r.amount, 1, 5000, 1),
      day: whole(r.dayNumber, 0, 100000, 0),
      minute: minuteOf(r.timeLabel ?? ''),
      // The key for 14 First is on the bill, and nobody has paid for it.
      paid: !/^brass key/i.test(r.item),
    };
  });
  let head = 'start';
  lines.forEach((r, i) => { head = chain(head, i + 1, face, r); });
  const out: ReceiptExtras = { v: 1, face, head, last: lines.slice(-RECEIPT_LINES_MAX) };
  while (out.last.length > 1 && bytes(out) > RECEIPT_BYTES_MAX) out.last.shift();
  return out;
}
