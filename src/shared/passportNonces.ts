// Passport nonces already used at this harbor, kept in localStorage next to the 14 First Street save,
// so replay protection survives a reload. Capped: the oldest nonces drop off first.
export const PASSPORT_NONCES_KEY = 'harborblock_passport_nonces_v1';
export const PASSPORT_NONCES_CAP = 512;

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

function browserStore(): KeyValueStore | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export class PersistentNonceSet extends Set<string> {
  private ready = false;
  private store: KeyValueStore | null;
  private cap: number;

  constructor(store: KeyValueStore | null = browserStore(), cap = PASSPORT_NONCES_CAP) {
    super();
    this.store = store;
    this.cap = cap;
    try {
      const saved = JSON.parse(store?.getItem(PASSPORT_NONCES_KEY) ?? '[]');
      if (Array.isArray(saved)) for (const n of saved.slice(-cap)) if (typeof n === 'string') super.add(n);
    } catch {
      /* unreadable: start empty */
    }
    this.ready = true;
  }

  override add(nonce: string): this {
    if (this.has(nonce)) return this;
    super.add(nonce);
    if (!this.ready) return this;
    while (this.size > this.cap) this.delete(this.values().next().value as string);
    try {
      this.store?.setItem(PASSPORT_NONCES_KEY, JSON.stringify([...this]));
    } catch {
      /* private mode: replay protection lasts until reload */
    }
    return this;
  }
}
