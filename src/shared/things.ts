// Reads the files every maker and agent saves, and turns them into simple solids to draw.
//   fraymus-thing-v1      buildings, shops, vehicles and scenes from the makers and Fraymus City
//   fraymus-blueprint-v1  buildings and boats from the island
// Nothing in a file is ever run, and nothing here draws. See drawThing.ts for that.
export type Triple = [number, number, number];
export type Make = 'box' | 'post' | 'ball' | 'dome' | 'ring' | 'gable' | 'hip' | 'ramp' | 'poly' | 'sign';
export interface Solid {
  make: Make;
  at: Triple; // the middle of its foot. For ring and sign, the middle
  size: Triple; // width, height, depth in metres
  color: string;
  look?: 'glow' | 'glass' | 'metal';
  top?: number; // post: the top width as a part of the bottom width
  turn?: Triple; // degrees, around the solid's own middle, applied in the order y, x, z
  corners?: Triple[];
  words?: string;
  ink?: string;
}
export interface SharedThing {
  id: string;
  name: string;
  format: 'fraymus-thing-v1' | 'fraymus-blueprint-v1';
  solids: Solid[];
  place: { x: number; z: number; turn: number } | null;
  raw: unknown; // the whole file, kept as it was, so nothing another tool wrote is lost
}
export interface Opened {
  things: SharedThing[];
  problems: string[];
}

type Bag = Record<string, any>;
export const MAX_SOLIDS = 1500;
const MAX_LETTERS = 2_000_000;
const isBag = (v: unknown): v is Bag => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, low: number, high: number, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : or;
const triple = (v: unknown): Triple | null =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 500)
    ? [v[0], v[1], v[2]]
    : null;
const color = (v: unknown, or: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : or);
const words = (v: unknown, most: number) =>
  typeof v === 'string' ? v.replace(/[<>\p{Cc}]/gu, ' ').trim().slice(0, most) : '';
const slug = (v: unknown) =>
  words(v, 80).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

// ---- The island's materials, as plain colours
const MATERIAL: Record<string, string> = {
  brick: '#b5654a', 'red-brick': '#9c4a3c', tile: '#c9b79a', planks: '#8a5f42', shingles: '#5d4356', 'metal-roof': '#57606f',
  stone: '#a59c94', paving: '#b9b0a4', cream: '#f3e4c8', white: '#e9e4dc', sand: '#dcc596', gold: '#dcae4e', brass: '#d9a441',
  iron: '#2b2a3c', wood: '#7a5236', 'dark-wood': '#3d2a3a', red: '#d5503f', cloth: '#a8323f', coral: '#f08a6c', pink: '#f0a5a0',
  plum: '#4a2d5e', navy: '#232a4a', blue: '#3f66b0', cyan: '#58b6c0', teal: '#2f8178', green: '#6aa862', leaf: '#3f7a4c',
  water: '#3d7f9c', glow: '#ffc46e', neon: '#ffb877',
};
const GLASS = '#6f8fb0';
const LIT = '#ffc46e';

// ---- Shapes from the makers
function fromShape(s: Bag): Solid[] {
  const at = triple(s.at);
  const size = triple(s.size);
  if (!at || !size || size.some((n) => n <= 0)) return [];
  const [lean = 0, turn = 0, roll = 0] = Array.isArray(s.turn) ? s.turn.map((n: unknown) => num(n, -720, 720, 0)) : [];
  const base = { at, size, turn: [lean, turn, roll] as Triple, color: color(s.color, '#b9b0a4') };
  const look = s.of === 'glow' ? 'glow' : s.of === 'glass' ? 'glass' : s.of === 'metal' ? 'metal' : undefined;
  switch (s.shape) {
    case 'box': case 'ball': case 'post': case 'ramp': return [{ ...base, look, make: s.shape }];
    case 'cone': return [{ ...base, look, make: 'post', top: 0 }];
    case 'roof': return [{ ...base, look, make: 'gable' }];
    case 'ring': return [{ ...base, look, make: 'ring', at: [at[0], at[1] + size[1] / 2, at[2]] }];
    case 'wheel': return [{ ...base, make: 'post', color: '#23222a', size: [size[1], size[0], size[1]], at: [at[0], at[1] + size[1] / 2 - size[0] / 2, at[2]], turn: [0, turn, 90] }];
    case 'window': return [{ ...base, make: 'box' }, { ...base, make: 'box', look: 'glow', color: LIT, size: [size[0] * 0.8, size[1] * 0.8, size[2] * 1.3], at: [at[0], at[1] + size[1] * 0.1, at[2]] }];
    case 'door': return [{ ...base, make: 'box' }];
    case 'lamp': return [{ ...base, make: 'ball', look: 'glow' }];
    case 'sign': return [{ ...base, make: 'sign', at: [at[0], at[1] + size[1] / 2, at[2]], words: words(s.which, 40), ink: color(s.second, '#fff1d6') }];
    case 'plant': return [
      { ...base, make: 'post', color: '#6b4a34', size: [0.3, 1.6, 0.3] }, { ...base, make: 'ball', color: '#4f8a4c', size: [2.2, 2.4, 2.2], at: [at[0], at[1] + 1.2, at[2]] }];
    case 'car': return [
      { ...base, make: 'box', size: [1.8, 0.8, 4.2], at: [at[0], at[1] + 0.3, at[2]] }, { ...base, make: 'box', color: GLASS, size: [1.5, 0.6, 2], at: [at[0], at[1] + 1.1, at[2]] }];
    default: return []; // people and props are drawn by the world itself
  }
}

// ---- The makers' "building" part: walls, roof, door, windows, awning and the name over the door
function fromBuilding(b: Bag, sign: Bag, name: string): Solid[] {
  const w = num(b.wide, 6, 16, 9), d = num(b.deep, 5, 14, 7), floors = Math.round(num(b.floors, 1, 4, 1)), h = floors * 3.2 + 0.4;
  const c = isBag(b.colors) ? b.colors : {}, trim = color(c.trim, '#f3e4c8'), roof = color(c.roof, '#4a3046'), front = d / 2;
  const doorX = b.door === 'left' ? -w / 2 + 1.5 : b.door === 'right' ? w / 2 - 1.5 : 0;
  const out: Solid[] = [
    { make: 'box', at: [0, 0, 0], size: [w + 0.3, 0.3, d + 0.3], color: '#b9b0a4' },
    { make: 'box', at: [0, 0.3, 0], size: [w, h - 0.3, d], color: color(c.wall, '#c96f4a') },
    { make: 'box', at: [doorX, 0.3, front], size: [1.3, 2.3, 0.2], color: color(c.door, '#2f5d62') },
    { make: 'sign', at: [0, 3.15, front + 0.14], size: [Math.min(w - 1, 6), 0.7, 0.16], color: color(sign.board, '#17142a'), ink: color(sign.ink, '#fff1d6'), words: words(sign.text, 28) || name },
  ];
  const panes = Math.max(2, Math.floor(w / 2.6));
  for (let f = 0; f < floors; f += 1) for (let i = 0; i < panes; i += 1) {
    const x = -w / 2 + (w / panes) * (i + 0.5);
    if (f === 0 && Math.abs(x - doorX) < 1.6) continue;
    const y = f * 3.2 + (f ? 1.3 : 0.9);
    out.push({ make: 'box', at: [x, y, front], size: [1.7, 1.6, 0.14], color: trim }, { make: 'box', at: [x, y + 0.13, front], size: [1.44, 1.34, 0.2], color: LIT, look: 'glow' });
  }
  if (b.awning !== 'none') {
    const stripes = b.awning === 'striped' ? Math.max(4, Math.round(w / 0.8)) : 1, each = (w - 0.6) / stripes;
    for (let i = 0; i < stripes; i += 1) out.push({ make: 'box', at: [-w / 2 + 0.3 + each * (i + 0.5), 2.62, front + 0.62], size: [each, 0.12, 1.3], turn: [14, 0, 0], color: i % 2 ? '#fbeed3' : color(c.awning, '#a03a3f') });
  }
  if (b.roof === 'pointed') out.push({ make: 'gable', at: [0, h, 0], size: [w + 0.7, Math.min(3, d * 0.36), d + 0.7], color: roof });
  else if (b.roof === 'sloped') out.push({ make: 'ramp', at: [0, h, 0], size: [w + 0.5, 1.4, d + 0.5], turn: [0, 180, 0], color: roof });
  else out.push({ make: 'box', at: [0, h, 0], size: [w + 0.4, 0.45, d + 0.4], color: trim }, { make: 'box', at: [0, h + 0.4, 0], size: [w - 0.3, 0.1, d - 0.3], color: roof });
  return out;
}

// ---- The island's blueprints. Copies first (repeat, mirror, around), then one solid or two for each part
function copies(p: Bag): Bag[] {
  const move = (q: Bag, f: (v: Triple) => Triple): Bag => {
    const n = { ...q };
    for (const k of ['at', 'from', 'to']) { const v = triple(q[k]); if (v) n[k] = f(v); }
    if (Array.isArray(q.corners)) n.corners = q.corners.map((v) => { const t = triple(v); return t ? f(t) : v; });
    return n;
  };
  const { repeat, mirror, around, ...one } = p;
  let all: Bag[] = [one];
  const step = isBag(repeat) ? triple(repeat.step) : null;
  if (step) all = Array.from({ length: Math.round(num(repeat.count, 1, 60, 1)) }, (_, i) => move(one, (v) => [v[0] + step[0] * i, v[1] + step[1] * i, v[2] + step[2] * i]));
  if (mirror === true) all = all.flatMap((q) => [q, { ...move(q, ([x, y, z]) => [-x, y, z]), ...(q.face === 'left' ? { face: 'right' } : q.face === 'right' ? { face: 'left' } : {}) }]);
  if (typeof around === 'number') {
    const n = Math.round(num(around, 1, 48, 1));
    all = all.flatMap((q) => Array.from({ length: n }, (_, i) => { const a = (i * Math.PI * 2) / n, c = Math.cos(a), s = Math.sin(a); return move(q, ([x, y, z]) => [x * c - z * s, y, x * s + z * c]); }));
  }
  return all;
}

function fromPart(p: Bag): Solid[] {
  const of = String(p.of ?? ''), c = MATERIAL[of] ?? '#b9b0a4', at = triple(p.at), size = triple(p.size), r = num(p.radius, 0.01, 200, 0.5);
  const look = of === 'glow' || of === 'neon' ? ('glow' as const) : of === 'iron' || of === 'brass' ? ('metal' as const) : undefined;
  if (p.shape === 'beam') {
    const a = triple(p.from), b = triple(p.to), t = num(p.thick, 0.01, 20, 0.2);
    if (!a || !b) return [];
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz), deg = 180 / Math.PI;
    if (!long) return [];
    return [{ make: 'box', at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - t / 2, (a[2] + b[2]) / 2], size: [t, t, long], turn: [-Math.atan2(dy, flat) * deg, Math.atan2(dx, dz) * deg, 0], color: c, look }];
  }
  if (p.shape === 'panel') {
    const corners = Array.isArray(p.corners) ? p.corners.map(triple).filter((v): v is Triple => v !== null) : [];
    return corners.length > 2 ? [{ make: 'poly', at: [0, 0, 0], size: [1, 1, 1], corners, color: c, look }] : [];
  }
  if (!at) return [];
  const [x, y, z] = at;
  switch (p.shape) {
    case 'box': return size ? [{ make: 'box', at: [x, y - size[1] / 2, z], size, color: c, look }] : [];
    case 'post': { const low = num(p.bottom, 0, 100, 0.2), top = num(p.top, 0, 100, low), wide = Math.max(low, top, 0.01) * 2; return low ? [{ make: 'post', at, size: [low * 2, num(p.height, 0.01, 200, 1), low * 2], top: top / low, color: c, look }] : [{ make: 'post', at, size: [wide, num(p.height, 0.01, 200, 1), wide], color: c, look }]; }
    case 'ball': return [{ make: 'ball', at: [x, y - r, z], size: [r * 2, r * 2, r * 2], color: c, look }];
    case 'dome': return [{ make: 'dome', at, size: [r * 2, num(p.rise, 0.01, 200, r), r * 2], color: c, look }];
    case 'disc': return [{ make: 'post', at: [x, y - 0.02, z], size: [r * 2, 0.04, r * 2], turn: [90, 0, 0], color: c, look }];
    case 'ring': return [{ make: 'ring', at, size: [r * 2, r * 2, num(p.thick, 0.01, 50, 0.1) * 2], color: c, look }];
    case 'wheel': { const t = num(p.thick, 0.01, 20, 0.2); return [{ make: 'post', at: [x, y - t / 2, z], size: [r * 2, t, r * 2], turn: [0, 0, 90], color: '#23222a' }]; }
    case 'roof': return size ? [{ make: p.kind === 'gable' ? 'gable' : 'hip', at, size, color: c }] : [];
    case 'awning': return size ? [{ make: 'box', at: [x, y - size[1] / 2, z + size[2] / 2], size: [size[0], 0.1, Math.hypot(size[1], size[2])], turn: [(Math.atan2(size[1], size[2]) * 180) / Math.PI, 0, 0], color: c }] : [];
    case 'door': { const [w, h] = Array.isArray(p.size) ? p.size : []; return [{ make: 'box', at, size: [num(w, 0.1, 20, 1), num(h, 0.1, 20, 2), 0.2], color: c }]; }
    case 'window': {
      const [a, b] = Array.isArray(p.size) ? p.size : [], w = num(a, 0.1, 40, 1), h = num(b, 0.1, 40, 1), side = p.face === 'left' || p.face === 'right';
      const slab = (grow: number, deep: number): Triple => (side ? [deep, h + grow, w + grow] : [w + grow, h + grow, deep]);
      return [{ make: 'box', at: [x, y - h / 2 - 0.07, z], size: slab(0.14, 0.1), color: MATERIAL[String(p.frame)] ?? '#f3e4c8' }, { make: 'box', at: [x, y - h / 2, z], size: slab(0, 0.16), color: LIT, look: 'glow' }];
    }
    case 'lamp': return [{ make: 'ball', at: [x, y - 0.17, z], size: [0.34, 0.34, 0.34], color: LIT, look: 'glow' }];
    default: return [];
  }
}

function openOne(raw: unknown, file: string): { thing?: SharedThing; problem?: string } {
  if (!isBag(raw)) return { problem: `${file}: this is not a saved thing.` };
  if (raw.format !== 'fraymus-thing-v1' && raw.format !== 'fraymus-blueprint-v1') return { problem: `${file}: the format "${words(raw.format, 40) || 'none'}" is not one of ours.` };
  const name = words(raw.name, 40) || 'Untitled', id = slug(raw.id) || slug(raw.name);
  if (!id) return { problem: `${file}: it needs an id or a name.` };
  let solids: Solid[] = [], place: SharedThing['place'] = null;
  if (raw.format === 'fraymus-blueprint-v1') {
    if (!Array.isArray(raw.parts)) return { problem: `${name}: the blueprint has no parts.` };
    for (const p of raw.parts) { if (isBag(p)) for (const q of copies(p)) { solids.push(...fromPart(q)); if (solids.length > MAX_SOLIDS) break; } if (solids.length > MAX_SOLIDS) break; }
    const s = isBag(raw.sign) ? raw.sign : null, at = s ? triple(s.at) : null;
    if (s && at) solids.push({ make: 'sign', at: [at[0], at[1], at[2] + 0.08], size: [num(s.width, 1, 8, 2), 0.6, 0.12], color: '#17142a', ink: '#fff1d6', words: name });
  } else {
    const parts = isBag(raw.parts) ? raw.parts : {};
    if (isBag(parts.tool)) return { problem: `${name} is a tool. Open it in the makers, and bring in what it makes.` };
    if (Array.isArray(parts.shapes)) solids = parts.shapes.slice(0, MAX_SOLIDS).flatMap((s: unknown) => (isBag(s) ? fromShape(s) : []));
    else if (isBag(parts.building)) solids = fromBuilding(parts.building, isBag(parts.sign) ? parts.sign : {}, name);
    if (isBag(parts.place) && typeof parts.place.x === 'number' && typeof parts.place.z === 'number') place = { x: num(parts.place.x, -5000, 5000, 0), z: num(parts.place.z, -5000, 5000, 0), turn: num(parts.place.turn, -360, 360, 0) };
  }
  if (solids.length > MAX_SOLIDS) return { problem: `${name} has too many pieces. The most is ${MAX_SOLIDS}.` };
  if (!solids.length) return { problem: `${name} has nothing to draw here. A person or a persona needs a .glb.` };
  return { thing: { id, name, format: raw.format, solids, place, raw } };
}

// Opens one file. It may hold one thing or a list of them. A bad one is explained and never stops the others.
export function openThings(text: string, file = 'file.json'): Opened {
  if (text.length > MAX_LETTERS) return { things: [], problems: [`${file} is too big.`] };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { things: [], problems: [`${file} is not a JSON file.`] }; }
  const things: SharedThing[] = [], problems: string[] = [];
  for (const one of (Array.isArray(raw) ? raw : [raw]).slice(0, 200)) {
    const r = openOne(one, file);
    if (r.thing) things.push(r.thing); else if (r.problem) problems.push(r.problem);
  }
  return { things, problems };
}

// ---- The way out: a Harborblock shop as a file that Fraymus City opens and trades in
const SHOPS: Record<string, { kind: string; wall: string; awning: string; goods: Array<[string, number, string, string, number]> }> = {
  cafe: { kind: 'cafe', wall: '#e8d5b5', awning: '#2f8178', goods: [['Coffee', 3, 'coffee', 'energy', 20], ['Cake', 4, 'cake', 'food', 15]] },
  bakery: { kind: 'bakery', wall: '#d98a5b', awning: '#c8493f', goods: [['Bread', 4, 'bread', 'food', 25], ['Cake', 5, 'cake', 'food', 18]] },
  pizzeria: { kind: 'food', wall: '#c96f4a', awning: '#6aa862', goods: [['Pizza', 9, 'meal', 'food', 45], ['Lemonade', 3, 'bottle', 'energy', 10]] },
  arcade: { kind: 'toys', wall: '#4a2d5e', awning: '#58b6c0', goods: [['Game token', 2, 'toy', 'fun', 20], ['Prize', 8, 'toy', 'gift', 20]] },
  tech: { kind: 'tech', wall: '#8fa3b8', awning: '#3f66b0', goods: [['Phone', 60, 'phone', 'style', 30], ['Radio', 25, 'radio', 'fun', 25]] },
};
export function shopToThing(shop: { name: string; kind: string; level: number }) {
  const k = SHOPS[shop.kind] ?? SHOPS.cafe, name = words(shop.name, 40) || 'Harbor Shop';
  return {
    format: 'fraymus-thing-v1' as const, id: `hb-${slug(name) || 'shop'}`.slice(0, 40).replace(/-+$/, ''), name, about: 'Made in Harborblock City.',
    parts: {
      building: { wide: 9, deep: 7, floors: Math.round(num(shop.level, 1, 3, 1)), walls: 'plain', roof: 'flat', awning: 'striped', door: 'middle', colors: { wall: k.wall, trim: '#fbeed3', roof: '#3a2a35', awning: k.awning, door: '#2c2440' }, front: ['planters'] },
      sign: { line: 'Straight from the harbor', letters: 'bold', board: '#17142a', ink: '#fff1d6' },
      shop: { kind: k.kind, owner: 'town', opens: 8, closes: 20, till: 100 },
      goods: k.goods.map(([n, price, look, need, amount]) => ({ id: slug(n), name: n, price, stock: 30, look, use: { need, amount } })),
      jobs: [{ title: 'Shopkeeper', people: 1, pay: 9, from: 8, to: 20 }],
    },
  };
}
