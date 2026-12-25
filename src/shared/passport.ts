// The shared passport, fraymus-passport-v1: plain JSON in URL-safe base64 after "#passport=".
// The island, Fraymus City and Harborblock all read this one form. It is a note, not proof, so it never carries money:
// every world keeps its own bank, and what somebody has here waits here until they are back.
export const PASSPORT_FORMAT = 'fraymus-passport-v1';

export interface SharedPassport {
  id: string;
  name: string;
  from: string;
  door: string;
  back: string | null; // the way home, only ever an address on the visitor's own computer
  hour: number | null;
  weather: string | null;
  trip: string;
  credits: 0;
}

const SKY = ['clear', 'cloudy', 'overcast', 'rain', 'storm', 'fog', 'snow', 'heat'];
const word = (v: unknown, most = 40) =>
  typeof v === 'string' ? v.replace(/[<>\p{Cc}]/gu, '').trim().slice(0, most) : '';

export function localAddress(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  try {
    const u = new URL(v);
    const ok = /^(127\.0\.0\.1|localhost)$/.test(u.hostname) && /^https?:$/.test(u.protocol) && !u.username;
    return ok ? u.origin + u.pathname : null;
  } catch {
    return null;
  }
}

function tidy(p: Record<string, unknown>): SharedPassport {
  const hour = typeof p.hour === 'number' && p.hour >= 0 && p.hour <= 24 ? p.hour % 24 : null;
  return {
    id: word(p.id) || 'visitor',
    name: word(p.name) || 'Visitor',
    from: word(p.from),
    door: word(p.door),
    back: localAddress(p.back),
    hour,
    weather: SKY.includes(p.weather as string) ? (p.weather as string) : null,
    trip: word(p.trip),
    credits: 0,
  };
}

export function stampPassport(p: Partial<Record<keyof SharedPassport, unknown>>): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ format: PASSPORT_FORMAT, ...tidy(p) }));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return `#passport=${btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
}

export function readPassport(hash: string | null | undefined): SharedPassport | null {
  const found = /[#&?]passport=([\w-]{1,4000})(?:&|$)/.exec(hash ?? '');
  if (!found) return null;
  try {
    const raw = atob(found[1].replaceAll('-', '+').replaceAll('_', '/'));
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    return p?.format === PASSPORT_FORMAT ? tidy(p) : null;
  } catch {
    return null;
  }
}

export const timeOfDayAt = (hour: number): 'dawn' | 'day' | 'sunset' | 'night' =>
  hour < 5 || hour >= 20.5 ? 'night' : hour < 8 ? 'dawn' : hour < 17.5 ? 'day' : 'sunset';

// The link that takes a visitor home, with the same trip name they arrived with.
export const homeLink = (p: SharedPassport, hour: number | null, weather: string): string | null =>
  p.back ? p.back + stampPassport({ ...p, from: 'harborblock', door: 'mainland-ferry', back: null, hour, weather }) : null;
