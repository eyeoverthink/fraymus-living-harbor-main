// Where CH 08's fjord lies: its own shore in the water north-west of the city. Pure numbers, so the terrain,
// the camera, the Ferry Desk and the models agree on it.
export const FJORD = { x: -46, z: -46 };
const SHORE = { rx: 23, rz: 7.5 };

/** The flat shore people can stand on. */
export function isOnFjordShore(x: number, z: number): boolean {
  return ((x - FJORD.x) / SHORE.rx) ** 2 + ((z - FJORD.z) / SHORE.rz) ** 2 <= 1;
}
export const FJORD_SHORE = SHORE;

// Lot 0 is in the middle of the picture, so a phone in portrait shows the first stamp too.
const LOT_X = [0, 9, -9, 17];
export function fjordLot(index: number): { x: number; z: number } {
  return { x: FJORD.x + LOT_X[((index % 4) + 4) % 4], z: FJORD.z + 1 };
}

/** What is kept of a stamped photo: numbers and colors, never the picture. */
export interface FjordOutpost {
  id: string;
  lot: number;
  palette: { sky: string; water: string; land: string; cabin: string };
  cabins: number;
  boats: number;
  pierLengthM: number;
  mountainHeightM: number;
  snowline01: number;
  lighthouse: boolean;
  snowRoofs: boolean;
}

/** The lot a stamp takes: its own again if it was stamped before, else the one after the newest stamp. */
export function nextLot(kept: readonly { id: string; outpost?: FjordOutpost }[], id: string): number {
  const again = kept.find((b) => b.id === id)?.outpost;
  if (again) return again.lot;
  const newest = [...kept].reverse().find((b) => b.outpost)?.outpost;
  return newest ? (newest.lot + 1) % 4 : 0;
}

const clamp = (v: unknown, lo: number, hi: number, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or;
const color = (v: unknown, or: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : or);

/** Reads an outpost back from a save: anything odd falls to a plain value, never to an error. */
export function tidyOutpost(raw: unknown): FjordOutpost | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.lot !== 'number') return undefined;
  const p = (r.palette ?? {}) as Record<string, unknown>;
  return {
    id: r.id.slice(0, 60),
    lot: Math.round(clamp(r.lot, 0, 3, 0)),
    palette: {
      sky: color(p.sky, '#b8c9d6'),
      water: color(p.water, '#31566b'),
      land: color(p.land, '#4b5a4a'),
      cabin: color(p.cabin, '#a63a2e'),
    },
    cabins: Math.round(clamp(r.cabins, 1, 7, 2)),
    boats: Math.round(clamp(r.boats, 0, 5, 1)),
    pierLengthM: clamp(r.pierLengthM, 8, 50, 16),
    mountainHeightM: clamp(r.mountainHeightM, 35, 180, 90),
    snowline01: clamp(r.snowline01, 0, 1, 0.6),
    lighthouse: r.lighthouse === true,
    snowRoofs: r.snowRoofs === true,
  };
}

/** The outpost a photo blueprint asks for, on the given lot. */
export function outpostFromBlueprint(
  bp: {
    id: string;
    palette: FjordOutpost['palette'];
    terrain: { mountainHeightM: number; snowline01: number };
    parts: readonly { kind: string; lengthM?: number; roof?: string }[];
  },
  lot: number,
): FjordOutpost {
  const count = (kind: string) => bp.parts.filter((p) => p.kind === kind).length;
  return tidyOutpost({
    id: bp.id,
    lot,
    palette: bp.palette,
    cabins: count('cabin'),
    boats: count('boat'),
    pierLengthM: bp.parts.find((p) => p.kind === 'pier')?.lengthM,
    mountainHeightM: bp.terrain.mountainHeightM,
    snowline01: bp.terrain.snowline01,
    lighthouse: count('lighthouse') > 0,
    snowRoofs: bp.parts.some((p) => p.kind === 'cabin' && p.roof === 'snow'),
  })!;
}
