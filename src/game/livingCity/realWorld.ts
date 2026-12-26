// Living City: reading a real place into the city, and keeping up with it.
//
// SCAN     turn public map data for a small area into sidewalks and shops.
// TRACK    scan the same area again later and list what opened, closed or changed.
// WEATHER  turn the real weather right now into the city's weather.
//
// What this reads: OpenStreetMap (streets, paths, shops) and Open-Meteo (weather). Both are
// public and need no key. What this never reads: people, phones, cameras, addresses of
// homes, or where the player is unless the player types a place in.
//
// Map data is (c) OpenStreetMap contributors, under the Open Database License. A game that
// shows a scanned city must show that credit: use OSM_CREDIT.
import type { CityState, ShopKind, TimeOfDay, Weather } from './types.ts';
import type { RealWorldHint } from './growth.ts';
import { createCity, makeShop, openingFloat } from './city.ts';
import { addNode, distance, linkNodes, nearestNode } from './sidewalks.ts';

export const OSM_CREDIT = 'Map data (c) OpenStreetMap contributors, ODbL';
export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

/** south, west, north, east, in degrees. */
export interface Bounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

/** A scan is kept to about one square kilometre, to be gentle on the free map servers. */
export const MAX_SPAN_DEGREES = 0.012;

export function boundsAround(lat: number, lon: number, metres = 300): Bounds {
  const dLat = metres / 111_320;
  const dLon = metres / (111_320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return { south: lat - dLat, west: lon - dLon, north: lat + dLat, east: lon + dLon };
}

export function checkBounds(b: Bounds): string | null {
  if (![b.south, b.west, b.north, b.east].every(Number.isFinite)) return 'The area has a number missing';
  if (b.south >= b.north || b.west >= b.east) return 'The area is inside out';
  if (b.south < -90 || b.north > 90 || b.west < -180 || b.east > 180) return 'The area is off the map';
  if (b.north - b.south > MAX_SPAN_DEGREES || b.east - b.west > MAX_SPAN_DEGREES * 2) return 'The area is too big: keep it to about a kilometre across';
  return null;
}

const WALKABLE = 'footway|pedestrian|path|living_street|residential|service|tertiary|secondary|unclassified|steps';

export function overpassQuery(b: Bounds): string {
  const box = `(${b.south},${b.west},${b.north},${b.east})`;
  return (
    `[out:json][timeout:25];(` +
    `way["highway"~"^(${WALKABLE})$"]${box};` +
    `node["shop"]${box};` +
    `node["amenity"~"^(cafe|restaurant|fast_food|food_court|bar|pub|ice_cream|cinema|theatre)$"]${box};` +
    `node["leisure"~"^(amusement_arcade|bowling_alley)$"]${box};` +
    `);out body;>;out skel qt;`
  );
}

export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  tags?: Record<string, string>;
}

export interface OverpassResponse {
  elements: OsmElement[];
}

/** Which kind of city shop a real place becomes. Returns null for places the city has no shop for. */
export function shopKindFromTags(tags: Record<string, string> | undefined): ShopKind | null {
  if (!tags) return null;
  const a = tags.amenity;
  const s = tags.shop;
  const l = tags.leisure;
  if (a === 'cafe' || a === 'ice_cream' || s === 'coffee' || s === 'tea') return 'cafe';
  if (s === 'bakery' || s === 'pastry' || s === 'confectionery') return 'bakery';
  if (a === 'restaurant' || a === 'fast_food' || a === 'food_court' || s === 'deli') return 'pizzeria';
  if (l === 'amusement_arcade' || l === 'bowling_alley' || a === 'cinema' || a === 'theatre' || a === 'bar' || a === 'pub' || s === 'games' || s === 'video_games' || s === 'toys') return 'arcade';
  if (s === 'electronics' || s === 'computer' || s === 'mobile_phone' || s === 'hifi' || s === 'camera') return 'tech';
  return null;
}

export interface ScannedPlace {
  osmId: number;
  kind: ShopKind;
  x: number;
  z: number;
  /** The real name, kept so a re-scan can tell a rename. Not shown unless useRealNames is on. */
  realName: string;
}

export interface CitySeed {
  bounds: Bounds;
  /** Sidewalk points: id, position, and which points each joins. */
  nodes: Array<{ id: string; x: number; z: number; links: string[] }>;
  places: ScannedPlace[];
  skippedPlaces: number;
  credit: string;
}

export interface ScanOptions {
  /** The scan is scaled so its longer side is this many game units. */
  worldSize: number;
  /** Sidewalk points closer than this are thinned out, except where paths meet. */
  minSpacing: number;
}

export const DEFAULT_SCAN: ScanOptions = { worldSize: 120, minSpacing: 6 };

/**
 * Turn an Overpass answer into a city seed. Pure: no network. North is up (smaller z).
 */
export function seedFromOverpass(data: OverpassResponse, bounds: Bounds, options: ScanOptions = DEFAULT_SCAN): CitySeed {
  const midLat = (bounds.south + bounds.north) / 2;
  const midLon = (bounds.west + bounds.east) / 2;
  const mPerLat = 111_320;
  const mPerLon = 111_320 * Math.cos((midLat * Math.PI) / 180);
  const widthM = (bounds.east - bounds.west) * mPerLon;
  const heightM = (bounds.north - bounds.south) * mPerLat;
  const scale = options.worldSize / Math.max(widthM, heightM, 1);
  const project = (lat: number, lon: number) => ({
    x: Math.round((lon - midLon) * mPerLon * scale * 100) / 100,
    z: Math.round(-(lat - midLat) * mPerLat * scale * 100) / 100,
  });

  const points = new Map<number, { lat: number; lon: number }>();
  const ways: OsmElement[] = [];
  const pois: OsmElement[] = [];
  for (const e of data.elements ?? []) {
    if (e.type === 'node' && e.lat !== undefined && e.lon !== undefined) {
      points.set(e.id, { lat: e.lat, lon: e.lon });
      if (e.tags && (e.tags.shop || e.tags.amenity || e.tags.leisure)) pois.push(e);
    } else if (e.type === 'way' && e.nodes && e.tags && e.tags.highway) {
      ways.push(e);
    }
  }

  // A point used by two or more paths, or at the end of one, is a corner and is always kept.
  const uses = new Map<number, number>();
  for (const w of ways) {
    const ns = w.nodes ?? [];
    ns.forEach((id, i) => uses.set(id, (uses.get(id) ?? 0) + (i === 0 || i === ns.length - 1 ? 2 : 1)));
  }

  const nodes = new Map<string, { id: string; x: number; z: number; links: string[] }>();
  const keep = (osmId: number) => {
    const key = `osm${osmId}`;
    if (!nodes.has(key)) {
      const p = points.get(osmId);
      if (!p) return null;
      nodes.set(key, { id: key, ...project(p.lat, p.lon), links: [] });
    }
    return nodes.get(key) ?? null;
  };
  const join = (a: string, b: string) => {
    if (a === b) return;
    const na = nodes.get(a);
    const nb = nodes.get(b);
    if (!na || !nb) return;
    if (!na.links.includes(b)) na.links.push(b);
    if (!nb.links.includes(a)) nb.links.push(a);
  };
  for (const w of ways) {
    let prev: { id: string; x: number; z: number } | null = null;
    for (const osmId of w.nodes ?? []) {
      const p = points.get(osmId);
      if (!p) continue;
      const here = project(p.lat, p.lon);
      const corner = (uses.get(osmId) ?? 0) >= 2;
      if (prev && !corner && Math.hypot(here.x - prev.x, here.z - prev.z) < options.minSpacing) continue;
      const node = keep(osmId);
      if (!node) continue;
      if (prev) join(prev.id, node.id);
      prev = node;
    }
  }

  const places: ScannedPlace[] = [];
  let skipped = 0;
  for (const e of pois) {
    const kind = shopKindFromTags(e.tags);
    if (!kind || e.lat === undefined || e.lon === undefined) {
      skipped += 1;
      continue;
    }
    places.push({ osmId: e.id, kind, ...project(e.lat, e.lon), realName: e.tags?.name ?? '' });
  }
  places.sort((a, b) => a.osmId - b.osmId);
  return { bounds, nodes: [...nodes.values()], places, skippedPlaces: skipped, credit: OSM_CREDIT };
}

export interface BuildFromSeedOptions {
  /** Off by default: shops get made-up names, so no real business is shown in a made-up economy. */
  useRealNames: boolean;
  /** A real place further than this from any sidewalk is left out. */
  maxSnap: number;
}

/**
 * Start a city from a scan. Each real place becomes a city-owned shop on the nearest free
 * sidewalk point. Returns the city and which scanned place became which shop.
 */
export function cityFromSeed(seed: CitySeed, options: BuildFromSeedOptions = { useRealNames: false, maxSnap: 25 }): { state: CityState; shopOfPlace: Record<number, string> } {
  const state = createCity();
  for (const n of seed.nodes) addNode(state, n.x, n.z, [], 'scan', n.id);
  for (const n of seed.nodes) for (const l of n.links) linkNodes(state, n.id, l);
  const used = new Set<string>();
  const shopOfPlace: Record<number, string> = {};
  for (const p of seed.places) {
    let best: string | null = null;
    let d = Infinity;
    for (const id of Object.keys(state.nodes)) {
      if (used.has(id)) continue;
      const dd = Math.hypot(state.nodes[id].x - p.x, state.nodes[id].z - p.z);
      if (dd < d) {
        d = dd;
        best = id;
      }
    }
    if (!best || d > options.maxSnap) continue;
    used.add(best);
    const shop = makeShop(state, p.kind, best, 'city', 'scan', options.useRealNames && p.realName ? p.realName : undefined);
    state.shops.push(shop);
    openingFloat(state, shop);
    shopOfPlace[p.osmId] = shop.id;
  }
  return { state, shopOfPlace };
}

export interface ScanDiff {
  opened: ScannedPlace[];
  closed: ScannedPlace[];
  changedKind: Array<{ before: ScannedPlace; after: ScannedPlace }>;
  renamed: Array<{ before: ScannedPlace; after: ScannedPlace }>;
}

/** TRACK: what is different between an older scan and a newer scan of the same area. */
export function diffScans(older: CitySeed, newer: CitySeed): ScanDiff {
  const a = new Map(older.places.map((p) => [p.osmId, p]));
  const b = new Map(newer.places.map((p) => [p.osmId, p]));
  const diff: ScanDiff = { opened: [], closed: [], changedKind: [], renamed: [] };
  for (const [id, p] of b) {
    const was = a.get(id);
    if (!was) diff.opened.push(p);
    else if (was.kind !== p.kind) diff.changedKind.push({ before: was, after: p });
    else if (was.realName !== p.realName) diff.renamed.push({ before: was, after: p });
  }
  for (const [id, p] of a) if (!b.has(id)) diff.closed.push(p);
  return diff;
}

/**
 * Turn what changed on the real street into hints for the growth loop. A place that
 * opened becomes a hint to build one. Closures are returned separately: closing a shop in
 * the game is the player's call, so nothing is removed here.
 */
export function hintsFromDiff(diff: ScanDiff): { hints: RealWorldHint[]; closedPlaceIds: number[] } {
  const hints: RealWorldHint[] = [];
  for (const p of diff.opened) hints.push({ shopKind: p.kind, x: p.x, z: p.z, note: `A ${p.kind} opened on the real street` });
  for (const c of diff.changedKind) hints.push({ shopKind: c.after.kind, x: c.after.x, z: c.after.z, note: `A place on the real street became a ${c.after.kind}` });
  return { hints, closedPlaceIds: diff.closed.map((p) => p.osmId) };
}

export interface OpenMeteoCurrent {
  current?: { weather_code?: number; is_day?: number; wind_speed_10m?: number; precipitation?: number; time?: string };
}

/** WEATHER: the World Meteorological Organization code Open-Meteo gives, as city weather. */
export function weatherFromOpenMeteo(data: OpenMeteoCurrent): { weather: Weather; isDay: boolean } | null {
  const c = data.current;
  if (!c || typeof c.weather_code !== 'number') return null;
  const code = c.weather_code;
  let weather: Weather = 'clear';
  if (code === 45 || code === 48) weather = 'fog';
  else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) weather = 'rain';
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) weather = 'snow';
  else if (code >= 95) weather = 'storm';
  if ((c.wind_speed_10m ?? 0) >= 62) weather = 'storm';
  return { weather, isDay: c.is_day !== 0 };
}

export function openMeteoUrl(lat: number, lon: number): string {
  // Two decimal places is about a kilometre: enough for weather, and no more exact than it needs to be.
  return `${OPEN_METEO_URL}?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=weather_code,is_day,wind_speed_10m,precipitation`;
}

type Fetcher = (url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

/** SCAN, over the network. Runs in the player's browser. Throws with a plain reason if it cannot. */
export async function scanArea(bounds: Bounds, fetcher: Fetcher, options: ScanOptions = DEFAULT_SCAN): Promise<CitySeed> {
  const problem = checkBounds(bounds);
  if (problem) throw new Error(problem);
  const res = await fetcher(OVERPASS_URL, {
    method: 'POST',
    body: 'data=' + encodeURIComponent(overpassQuery(bounds)),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  if (!res.ok) throw new Error(`The map server answered ${res.status}`);
  return seedFromOverpass((await res.json()) as OverpassResponse, bounds, options);
}

/** WEATHER, over the network. Returns null if the answer is not usable. */
export async function realWeather(lat: number, lon: number, fetcher: Fetcher): Promise<{ weather: Weather; isDay: boolean } | null> {
  const res = await fetcher(openMeteoUrl(lat, lon));
  if (!res.ok) return null;
  return weatherFromOpenMeteo((await res.json()) as OpenMeteoCurrent);
}

/** Which part of the day to show for a real "is it day" answer. */
export function timeOfDayFromReal(isDay: boolean): TimeOfDay {
  return isDay ? 'day' : 'night';
}

/** The sidewalk point nearest a spot, for putting a scanned thing into a running city. */
export function snapToSidewalk(state: CityState, x: number, z: number, maxSnap = 25): string | null {
  const n = nearestNode(state, x, z);
  return n && distance(n, { x, z }) <= maxSnap ? n.id : null;
}
