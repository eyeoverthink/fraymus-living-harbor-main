// What a shared thing DOES. Every part of a thing's file may have a system with the same name.
// So one file brings the look and the behaviour together, and a new behaviour is one defineSystem call.
type Bag = Record<string, unknown>;
export interface LiveThing {
  id: string;
  parts: Bag;
  // moves inside its own spot, so the place that is saved never drifts
  body: { position: { x: number; y: number; z: number }; rotation: { y: number } };
  memory: Bag;
}
export interface SystemWorld {
  hour: number; // 0 to 24
  day: number;
  sell(price: number): void; // a sale, paid into this city's own bank
}
export type System = (part: any, thing: LiveThing, world: SystemWorld, dt: number) => void;

const systems = new Map<string, System>();
const broken = new Set<string>();
export function defineSystem(part: string, run: System): void {
  if (systems.has(part)) throw new Error(`There is already a system for "${part}"`);
  systems.set(part, run);
}
export function tickThings(things: Iterable<LiveThing>, world: SystemWorld, dt: number): void {
  for (const t of things) for (const part of Object.keys(t.parts)) {
    const run = systems.get(part);
    if (!run || broken.has(part)) continue;
    try { run(t.parts[part], t, world, dt); } catch (err) {
      broken.add(part);
      console.warn(`[systems] "${part}" was switched off`, err);
    }
  }
}

const num = (v: unknown, low: number, high: number, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : or;
export const isOpen = (opens: number, closes: number, hour: number) =>
  closes - opens === 24 ? true : opens < closes ? hour >= opens && hour < closes : opens > closes && (hour >= opens || hour < closes);

// The makers' "shop" and "goods" parts: its own hours, prices and stock. One sale every 10 seconds while open.
interface Good { price: number; left: number }
defineSystem('shop', (shop, t, world, dt) => {
  const m = t.memory as { day?: number; wait?: number; goods?: Good[]; next?: number };
  if (m.day !== world.day) {
    m.day = world.day;
    m.goods = (Array.isArray(t.parts.goods) ? (t.parts.goods as Bag[]) : [])
      .map((g) => ({ price: Math.round(num(g?.price, 0, 5000, 0)), left: Math.round(num(g?.stock, 0, 999, 0)) }))
      .filter((g) => g.price > 0);
  }
  if (!isOpen(num(shop?.opens, 0, 24, 8), num(shop?.closes, 0, 24, 20), world.hour)) return;
  m.wait = (m.wait ?? 0) + dt;
  if (m.wait < 10) return;
  m.wait = 0;
  const stocked = (m.goods ?? []).filter((g) => g.left > 0);
  if (!stocked.length) return;
  m.next = (m.next ?? 0) + 1;
  const good = stocked[m.next % stocked.length];
  good.left -= 1;
  // The town keeps what its own shops earn; only the other shops pay the visitor.
  if (shop?.owner !== 'town') world.sell(good.price);
});

// "moves": { "kind": "spin" | "bob" | "circle", "speed": 1, "size": 1 }
defineSystem('moves', (p, t, _world, dt) => {
  const time = ((t.memory.time as number) ?? 0) + dt * num(p?.speed, 0, 10, 1), size = num(p?.size, 0, 30, 1);
  t.memory.time = time;
  if (p?.kind === 'spin') t.body.rotation.y = time;
  else if (p?.kind === 'bob') t.body.position.y = Math.sin(time) * size * 0.2;
  else if (p?.kind === 'circle') {
    t.body.position.x = Math.sin(time) * size;
    t.body.position.z = (Math.cos(time) - 1) * size;
    t.body.rotation.y = time + Math.PI / 2;
  }
});
