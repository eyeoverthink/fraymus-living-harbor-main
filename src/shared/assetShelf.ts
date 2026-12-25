// Keeps what was brought in (models and shared things) and where it stands, in this browser, so a reload loses nothing.
// Big files do not fit in localStorage, so this uses IndexedDB.
export interface KeptAsset {
  id: string;
  name: string;
  slot: 'prop' | 'lighthouse' | 'boat' | 'tree';
  tripoFix: boolean;
  kind: 'glb' | 'thing';
  data: ArrayBuffer | string;
}
export interface KeptSpot { assetId: string; x: number; z: number; turn: number }
export interface Shelf { version: 1; assets: KeptAsset[]; spots: KeptSpot[] }
export const emptyShelf = (): Shelf => ({ version: 1, assets: [], spots: [] });

const real = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export function tidyShelf(raw: unknown): Shelf {
  const s = raw as Partial<Shelf> | null;
  if (!s || s.version !== 1 || !Array.isArray(s.assets) || !Array.isArray(s.spots)) return emptyShelf();
  const assets = s.assets.filter((a) => a && typeof a.id === 'string' && (a.kind === 'glb' ? a.data instanceof ArrayBuffer : a.kind === 'thing' && typeof a.data === 'string'));
  return { version: 1, assets, spots: s.spots.filter((p) => p && typeof p.assetId === 'string' && real(p.x) && real(p.z) && real(p.turn)) };
}

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open('harborblock-shelf', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('shelf');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((ok, no) => {
      const t = db.transaction('shelf', mode), r = work(t.objectStore('shelf'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => no(t.error ?? r.error);
    });
  } finally { db.close(); }
}
export const readShelf = async (): Promise<Shelf> => tidyShelf(await run('readonly', (s) => s.get('shelf')));
export const writeShelf = async (shelf: Shelf): Promise<void> => { await run('readwrite', (s) => s.put(shelf, 'shelf')); };
