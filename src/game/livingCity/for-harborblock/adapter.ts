// Living City: the join to Harborblock (eyeoverthink/harbor-city).
//
// Harborblock already draws citizens, shops and weather. This file lets the Living City
// engine drive them: it reads Harborblock's sidewalk graph, shops and citizens into a
// CityState, and after each step writes positions, moods and visit counts back.
//
// It names no Harborblock file. The shapes below are the parts of Harborblock's own types
// this needs, so its real objects fit as they are. Checked against harbor-city at b82eb0b.
// Written by Bobbin for Vaughn, 2026-12-24.
import type { CityState, ShopKind, Weather } from '../types.ts';
import { KIND_DEFAULTS } from '../types.ts';
import { addCitizen, createCity, makeShop, openingFloat } from '../city.ts';
import { addNode, linkNodes, nearestNode } from '../sidewalks.ts';

export interface HbGraphNode {
  id: number;
  type: string;
  x: number;
  z: number;
  disabled: boolean;
  connections: Array<{ id: number }>;
}
export interface HbShop {
  id: string;
  name: string;
  kind: ShopKind;
  x: number;
  z: number;
  level: number;
  visitors: number;
}
export interface HbCitizen {
  id: string;
  name: string;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  speed: number;
  needs: { mood: number; hunger: number; fun: number; energy: number };
  activity: string;
  targetShopId: string | null;
}

export const hbNodeId = (id: number) => `hb${id}`;

/**
 * Start a Living City from a Harborblock world. Sidewalks come from the 'Pedestrian' nodes
 * of its AIGraph. Each shop stands on the sidewalk corner nearest to it.
 * `savings` is what each citizen starts with (it enters the books from outside, in the open).
 */
export function cityFromHarborblock(
  graphNodes: HbGraphNode[],
  shops: HbShop[],
  citizens: HbCitizen[],
  weather: Weather,
  savings = 30,
): CityState {
  const state = createCity();
  state.weather = weather;
  const ped = graphNodes.filter((n) => n.type === 'Pedestrian');
  for (const n of ped) {
    const node = addNode(state, n.x, n.z, [], 'base', hbNodeId(n.id));
    node.blocked = n.disabled;
  }
  const known = new Set(ped.map((n) => n.id));
  for (const n of ped) for (const c of n.connections) if (known.has(c.id)) linkNodes(state, hbNodeId(n.id), hbNodeId(c.id));
  for (const s of shops) addHarborblockShop(state, s);
  for (const c of citizens) {
    const at = nearestNode(state, c.x, c.z);
    if (!at) continue;
    const made = addCitizen(state, at.id, null, savings, c.name, c.id);
    made.needs = { ...c.needs };
    // Harborblock speeds are per second of play; the city runs on game minutes.
    made.speed = c.speed * 1.5;
  }
  return state;
}

/** Call when the player places a shop. Returns false if there is no sidewalk to put it on. */
export function addHarborblockShop(state: CityState, s: HbShop): boolean {
  const at = nearestNode(state, s.x, s.z);
  if (!at) return false;
  const shop = makeShop(state, s.kind, at.id, 'player', 'player', s.name, s.id);
  shop.level = s.level;
  shop.jobs = KIND_DEFAULTS[s.kind].jobs + (s.level - 1);
  shop.visitors = s.visitors;
  state.shops.push(shop);
  openingFloat(state, shop);
  return true;
}

/**
 * After each stepCity: copy where everyone is, how they feel and what they are doing back
 * onto Harborblock's own objects, so its renderer shows it. Citizens inside a building get
 * `indoors: true` in the returned map; hide them or park them at the door.
 */
export function writeBackToHarborblock(state: CityState, shops: HbShop[], citizens: HbCitizen[]): Record<string, { indoors: boolean }> {
  const out: Record<string, { indoors: boolean }> = {};
  const byId = new Map(state.citizens.map((c) => [c.id, c]));
  for (const hc of citizens) {
    const c = byId.get(hc.id);
    if (!c) continue;
    hc.x = c.x;
    hc.z = c.z;
    const next = c.path.length > 0 ? state.nodes[c.path[0]] : null;
    hc.targetX = next ? next.x : c.x;
    hc.targetZ = next ? next.z : c.z;
    hc.needs.mood = c.needs.mood;
    hc.needs.hunger = c.needs.hunger;
    hc.needs.fun = c.needs.fun;
    hc.needs.energy = c.needs.energy;
    hc.activity = c.plan.reason;
    hc.targetShopId = c.plan.kind === 'shop' || c.plan.kind === 'work' ? c.plan.targetId : null;
    out[hc.id] = { indoors: c.indoors };
  }
  const shopById = new Map(state.shops.map((s) => [s.id, s]));
  for (const hs of shops) {
    const s = shopById.get(hs.id);
    if (s) hs.visitors = s.visitors;
  }
  return out;
}
