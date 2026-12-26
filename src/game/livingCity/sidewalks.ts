// Living City: the sidewalk network and finding a way along it.
import type { CityState, SidewalkNode, Origin } from './types.ts';

export function distance(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function addNode(state: CityState, x: number, z: number, linkTo: string[], origin: Origin, id?: string): SidewalkNode {
  const nodeId = id ?? `n${state.nextId++}`;
  const node: SidewalkNode = { id: nodeId, x, z, links: [], blocked: false, origin };
  state.nodes[nodeId] = node;
  state.graphVersion += 1;
  for (const other of linkTo) linkNodes(state, nodeId, other);
  return node;
}

export function linkNodes(state: CityState, a: string, b: string): void {
  const na = state.nodes[a];
  const nb = state.nodes[b];
  if (!na || !nb || a === b) return;
  if (!na.links.includes(b)) na.links.push(b);
  if (!nb.links.includes(a)) nb.links.push(a);
  state.graphVersion += 1;
}

/** Close or reopen a sidewalk corner. Always use this, so remembered distances are thrown away. */
export function setBlocked(state: CityState, nodeId: string, blocked: boolean): void {
  const node = state.nodes[nodeId];
  if (!node) return;
  node.blocked = blocked;
  state.graphVersion += 1;
}

const distanceCache = new WeakMap<CityState, { version: number; from: Map<string, Record<string, number>> }>();

export function nearestNode(state: CityState, x: number, z: number, allowBlocked = false): SidewalkNode | null {
  let best: SidewalkNode | null = null;
  let bestD = Infinity;
  for (const id of Object.keys(state.nodes)) {
    const n = state.nodes[id];
    if (n.blocked && !allowBlocked) continue;
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export interface Route {
  /** Node ids to walk after the start node, in order. Empty if already there. */
  steps: string[];
  length: number;
}

/**
 * Shortest way along the sidewalks from one node to another, never crossing a blocked
 * node. Returns null if there is no way. Dijkstra, fine for a few thousand nodes.
 */
export function findRoute(state: CityState, fromId: string, toId: string): Route | null {
  const nodes = state.nodes;
  if (!nodes[fromId] || !nodes[toId]) return null;
  if (fromId === toId) return { steps: [], length: 0 };
  if (nodes[toId].blocked) return null;
  const dist: Record<string, number> = { [fromId]: 0 };
  const prev: Record<string, string> = {};
  const done = new Set<string>();
  const open: string[] = [fromId];
  while (open.length > 0) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur === toId) break;
    if (done.has(cur)) continue;
    done.add(cur);
    for (const next of nodes[cur].links) {
      const nn = nodes[next];
      if (!nn || nn.blocked || done.has(next)) continue;
      const d = dist[cur] + distance(nodes[cur], nn);
      if (dist[next] === undefined || d < dist[next]) {
        dist[next] = d;
        prev[next] = cur;
        open.push(next);
      }
    }
  }
  if (dist[toId] === undefined) return null;
  const steps: string[] = [];
  let at = toId;
  while (at !== fromId) {
    steps.unshift(at);
    at = prev[at];
  }
  return { steps, length: dist[toId] };
}

/** Walking distance from one node to every node it can reach. */
export function walkDistances(state: CityState, fromId: string): Record<string, number> {
  let cache = distanceCache.get(state);
  if (!cache || cache.version !== state.graphVersion) {
    cache = { version: state.graphVersion, from: new Map() };
    distanceCache.set(state, cache);
  }
  const known = cache.from.get(fromId);
  if (known) return known;
  const nodes = state.nodes;
  const dist: Record<string, number> = {};
  cache.from.set(fromId, dist);
  if (!nodes[fromId]) return dist;
  dist[fromId] = 0;
  const open: string[] = [fromId];
  const done = new Set<string>();
  while (open.length > 0) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (done.has(cur)) continue;
    done.add(cur);
    for (const next of nodes[cur].links) {
      const nn = nodes[next];
      if (!nn || nn.blocked || done.has(next)) continue;
      const d = dist[cur] + distance(nodes[cur], nn);
      if (dist[next] === undefined || d < dist[next]) {
        dist[next] = d;
        open.push(next);
      }
    }
  }
  return dist;
}
