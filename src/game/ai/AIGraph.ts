// Ported from OpenRW ai/AIGraph + ai/AIGraphNode architecture for Harborblock City

export type AINodeType = 'Vehicle' | 'Pedestrian';

export const AI_NODE_FLAG_NONE = 0;
export const AI_NODE_FLAG_CROSSES_ROAD = 1;

export interface AIGraphNode {
  id: number;
  type: AINodeType;
  x: number;
  y: number;
  z: number;
  size: number;
  leftLanes: number;
  rightLanes: number;
  external: boolean;
  flags: number;
  disabled: boolean;
  connections: AIGraphNode[];
}

export interface PathNodeDef {
  x: number;
  y: number;
  z: number;
  next: number;
  external: boolean;
  leftLanes: number;
  rightLanes: number;
  size?: number;
  flags?: number;
}

const WORLD_GRID_SIZE = 260;
const WORLD_CELL_SIZE = 12;
const WORLD_GRID_WIDTH = Math.ceil(WORLD_GRID_SIZE / WORLD_CELL_SIZE);

export class AIGraph {
  public nodes: AIGraphNode[] = [];
  public externalNodes: AIGraphNode[] = [];
  private gridNodes: Map<number, AIGraphNode[]> = new Map();
  private nextId = 1;

  private gridIndex(x: number, z: number): number {
    const lower = -WORLD_GRID_SIZE / 2;
    const gx = Math.floor((x - lower) / WORLD_CELL_SIZE);
    const gz = Math.floor((z - lower) / WORLD_CELL_SIZE);
    if (gx < 0 || gz < 0 || gx >= WORLD_GRID_WIDTH || gz >= WORLD_GRID_WIDTH) {
      return -1;
    }
    return gx * WORLD_GRID_WIDTH + gz;
  }

  public createPathNodes(type: AINodeType, defs: PathNodeDef[]): AIGraphNode[] {
    const pathNodes: AIGraphNode[] = [];

    for (const def of defs) {
      let existing: AIGraphNode | null = null;
      if (def.external) {
        for (const ext of this.externalNodes) {
          if (ext.type !== type) continue;
          const dx = ext.x - def.x;
          const dz = ext.z - def.z;
          if (dx * dx + dz * dz < 1.0) {
            existing = ext;
            break;
          }
        }
      }

      if (existing) {
        pathNodes.push(existing);
        continue;
      }

      const node: AIGraphNode = {
        id: this.nextId++,
        type,
        x: def.x,
        y: def.y,
        z: def.z,
        size: def.size ?? 3.5,
        leftLanes: def.leftLanes,
        rightLanes: def.rightLanes,
        external: def.external,
        flags: def.flags ?? AI_NODE_FLAG_NONE,
        disabled: false,
        connections: [],
      };
      this.nodes.push(node);
      pathNodes.push(node);

      if (node.external) {
        this.externalNodes.push(node);
        const idx = this.gridIndex(node.x, node.z);
        if (idx >= 0) {
          const bucket = this.gridNodes.get(idx);
          if (bucket) bucket.push(node);
          else this.gridNodes.set(idx, [node]);
        }
      }
    }

    for (let i = 0; i < defs.length; i++) {
      const nextIdx = defs[i].next;
      if (nextIdx >= 0 && nextIdx < pathNodes.length) {
        const a = pathNodes[i];
        const b = pathNodes[nextIdx];
        if (!a.connections.includes(b)) a.connections.push(b);
        if (!b.connections.includes(a)) b.connections.push(a);
      }
    }

    return pathNodes;
  }

  public gatherExternalNodesNear(
    centerX: number,
    centerZ: number,
    radius: number,
    type: AINodeType,
  ): AIGraphNode[] {
    const lower = -WORLD_GRID_SIZE / 2;
    const minGx = Math.max(0, Math.floor((centerX - radius - lower) / WORLD_CELL_SIZE));
    const maxGx = Math.min(WORLD_GRID_WIDTH - 1, Math.floor((centerX + radius - lower) / WORLD_CELL_SIZE));
    const minGz = Math.max(0, Math.floor((centerZ - radius - lower) / WORLD_CELL_SIZE));
    const maxGz = Math.min(WORLD_GRID_WIDTH - 1, Math.floor((centerZ + radius - lower) / WORLD_CELL_SIZE));

    const r2 = radius * radius;
    const out: AIGraphNode[] = [];

    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const bucket = this.gridNodes.get(gx * WORLD_GRID_WIDTH + gz);
        if (!bucket) continue;
        for (const node of bucket) {
          if (node.disabled || node.type !== type) continue;
          const dx = node.x - centerX;
          const dz = node.z - centerZ;
          if (dx * dx + dz * dz < r2) {
            out.push(node);
          }
        }
      }
    }

    return out;
  }

  public findNearestNode(x: number, z: number, type: AINodeType): AIGraphNode | null {
    let best: AIGraphNode | null = null;
    let bestD2 = Infinity;
    for (const n of this.nodes) {
      if (n.disabled || n.type !== type) continue;
      const dx = n.x - x;
      const dz = n.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = n;
      }
    }
    return best;
  }
}

/**
 * Constructs Harborblock City's complete Vehicle Road Graph (outer ring road +
 * West-East cross avenue with multi-branch intersections) and Pedestrian Sidewalk Graph.
 */
export function buildHarborblockAIGraph(roadRadius = 14): AIGraph {
  const graph = new AIGraph();
  const R = roadRadius;
  const yRoad = 0.35;

  // Vehicle graph: outer ring with 8 perimeter nodes + central cross avenue
  // Perimeter loop (clockwise): NW -> N -> NE -> E -> SE -> S -> SW -> W -> NW
  const ring: PathNodeDef[] = [
    { x: -R, y: yRoad, z: -R, next: 1, external: true, leftLanes: 1, rightLanes: 1 },
    { x: 0, y: yRoad, z: -R, next: 2, external: true, leftLanes: 1, rightLanes: 1 },
    { x: R, y: yRoad, z: -R, next: 3, external: true, leftLanes: 1, rightLanes: 1 },
    { x: R, y: yRoad, z: 0, next: 4, external: true, leftLanes: 1, rightLanes: 1 },
    { x: R, y: yRoad, z: R, next: 5, external: true, leftLanes: 1, rightLanes: 1 },
    { x: 0, y: yRoad, z: R, next: 6, external: true, leftLanes: 1, rightLanes: 1 },
    { x: -R, y: yRoad, z: R, next: 7, external: true, leftLanes: 1, rightLanes: 1 },
    { x: -R, y: yRoad, z: 0, next: 0, external: true, leftLanes: 1, rightLanes: 1 },
  ];
  graph.createPathNodes('Vehicle', ring);

  // West-East cross avenue connecting (-R, 0) -> (0, 0) -> (R, 0)
  graph.createPathNodes('Vehicle', [
    { x: -R, y: yRoad, z: 0, next: 1, external: true, leftLanes: 1, rightLanes: 1 },
    { x: 0, y: yRoad, z: 0, next: 2, external: false, leftLanes: 1, rightLanes: 1 },
    { x: R, y: yRoad, z: 0, next: -1, external: true, leftLanes: 1, rightLanes: 1 },
  ]);

  // Pedestrian sidewalk loop around inner blocks + plaza + pier promenade
  const S = 10.6;
  const yPed = 0.34;
  graph.createPathNodes('Pedestrian', [
    { x: -S, y: yPed, z: -S, next: 1, external: true, leftLanes: 0, rightLanes: 0 },
    { x: 0, y: yPed, z: -S, next: 2, external: true, leftLanes: 0, rightLanes: 0 },
    { x: S, y: yPed, z: -S, next: 3, external: true, leftLanes: 0, rightLanes: 0 },
    { x: S, y: yPed, z: 0, next: 4, external: true, leftLanes: 0, rightLanes: 0, flags: AI_NODE_FLAG_CROSSES_ROAD },
    { x: S, y: yPed, z: S, next: 5, external: true, leftLanes: 0, rightLanes: 0 },
    { x: 0, y: yPed, z: S, next: 6, external: true, leftLanes: 0, rightLanes: 0 },
    { x: -S, y: yPed, z: S, next: 7, external: true, leftLanes: 0, rightLanes: 0 },
    { x: -S, y: yPed, z: 0, next: 0, external: true, leftLanes: 0, rightLanes: 0, flags: AI_NODE_FLAG_CROSSES_ROAD },
  ]);

  // Plaza inner ring & pier walkway
  graph.createPathNodes('Pedestrian', [
    { x: 0, y: yPed, z: -S, next: 1, external: true, leftLanes: 0, rightLanes: 0 },
    { x: 0, y: yPed, z: -5.2, next: 2, external: true, leftLanes: 0, rightLanes: 0 },
    { x: 5.2, y: yPed, z: 0, next: 3, external: true, leftLanes: 0, rightLanes: 0 },
    { x: 0, y: yPed, z: 5.2, next: 4, external: true, leftLanes: 0, rightLanes: 0 },
    { x: -5.2, y: yPed, z: 0, next: 1, external: true, leftLanes: 0, rightLanes: 0 },
  ]);

  graph.createPathNodes('Pedestrian', [
    { x: S, y: yPed, z: 0, next: 1, external: true, leftLanes: 0, rightLanes: 0 },
    { x: 18.2, y: yPed, z: 7.2, next: 2, external: true, leftLanes: 0, rightLanes: 0 },
    { x: 25.5, y: yPed, z: 7.2, next: -1, external: true, leftLanes: 0, rightLanes: 0 },
  ]);

  // Inter-City Grand Suspension Bridge highway connecting Harborblock (R, 0) <-> Frostspire (76 - R, 0)
  const FX = 76;
  graph.createPathNodes('Vehicle', [
    { x: R, y: yRoad, z: 0, next: 1, external: true, leftLanes: 1, rightLanes: 1 },
    { x: 27.5, y: 1.5, z: 0, next: 2, external: true, leftLanes: 1, rightLanes: 1 },
    { x: 38.0, y: 2.85, z: 0, next: 3, external: true, leftLanes: 1, rightLanes: 1 },
    { x: 48.5, y: 1.5, z: 0, next: 4, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX - R, y: yRoad, z: 0, next: -1, external: true, leftLanes: 1, rightLanes: 1 },
  ]);

  // Frostspire Crossing Vehicle Ring Road (centered at x = 76)
  graph.createPathNodes('Vehicle', [
    { x: FX - R, y: yRoad, z: -R, next: 1, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX, y: yRoad, z: -R, next: 2, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX + R, y: yRoad, z: -R, next: 3, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX + R, y: yRoad, z: 0, next: 4, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX + R, y: yRoad, z: R, next: 5, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX, y: yRoad, z: R, next: 6, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX - R, y: yRoad, z: R, next: 7, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX - R, y: yRoad, z: 0, next: 0, external: true, leftLanes: 1, rightLanes: 1 },
  ]);

  // Frostspire West-East Cross Avenue
  graph.createPathNodes('Vehicle', [
    { x: FX - R, y: yRoad, z: 0, next: 1, external: true, leftLanes: 1, rightLanes: 1 },
    { x: FX, y: yRoad, z: 0, next: 2, external: false, leftLanes: 1, rightLanes: 1 },
    { x: FX + R, y: yRoad, z: 0, next: -1, external: true, leftLanes: 1, rightLanes: 1 },
  ]);

  // Frostspire Pedestrian Sidewalk Loop
  graph.createPathNodes('Pedestrian', [
    { x: FX - S, y: yPed, z: -S, next: 1, external: true, leftLanes: 0, rightLanes: 0 },
    { x: FX, y: yPed, z: -S, next: 2, external: true, leftLanes: 0, rightLanes: 0 },
    { x: FX + S, y: yPed, z: -S, next: 3, external: true, leftLanes: 0, rightLanes: 0 },
    { x: FX + S, y: yPed, z: 0, next: 4, external: true, leftLanes: 0, rightLanes: 0, flags: AI_NODE_FLAG_CROSSES_ROAD },
    { x: FX + S, y: yPed, z: S, next: 5, external: true, leftLanes: 0, rightLanes: 0 },
    { x: FX, y: yPed, z: S, next: 6, external: true, leftLanes: 0, rightLanes: 0 },
    { x: FX - S, y: yPed, z: S, next: 7, external: true, leftLanes: 0, rightLanes: 0 },
    { x: FX - S, y: yPed, z: 0, next: 0, external: true, leftLanes: 0, rightLanes: 0, flags: AI_NODE_FLAG_CROSSES_ROAD },
  ]);

  return graph;
}
