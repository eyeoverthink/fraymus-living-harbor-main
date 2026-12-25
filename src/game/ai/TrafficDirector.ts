// Ported from OpenRW ai/TrafficDirector + CharacterController DriveTo/steerTo + DefaultAIController

import type { AIGraph, AIGraphNode, AINodeType } from './AIGraph.ts';
import { checkVehicleObstacles, type CollisionBody } from './HitTest.ts';

export interface AIDriverState {
  targetNode: AIGraphNode | null;
  lastTargetNode: AIGraphNode | null;
  nextTargetNode: AIGraphNode | null;
  lane: number;
  brakingForObstacle: boolean;
}

export interface VehiclePose {
  id: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
}

const LANE_WIDTH = 1.65;
const REACH_DISTANCE = 2.6;
const MAX_CRUISE_SPEED = 6.8;
const INTERSECTION_SPEED = 3.4;

/**
 * Shifts a road node target sideways into the vehicle's assigned lane,
 * mirroring CharacterController::calculateRoadTarget.
 */
export function calculateRoadTarget(
  target: { x: number; z: number },
  start: { x: number; z: number },
  end: { x: number; z: number },
  lane = 1,
): { x: number; z: number } {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const len = Math.hypot(dx, dz) || 1;
  const dirX = dx / len;
  const dirZ = dz / len;
  // Right-hand perpendicular in XZ plane (with +Y up)
  const rightX = -dirZ;
  const rightZ = dirX;
  const offset = (LANE_WIDTH * 0.55) + LANE_WIDTH * Math.max(0, lane - 1);
  return {
    x: target.x + rightX * offset,
    z: target.z + rightZ * offset,
  };
}

/**
 * Signed lateral offset of target relative to vehicle's forward heading (+Z at heading 0).
 */
export function signedSideOffset(
  vehicle: { x: number; z: number; heading: number },
  target: { x: number; z: number },
): number {
  const rx = target.x - vehicle.x;
  const rz = target.z - vehicle.z;
  const rightX = Math.cos(vehicle.heading);
  const rightZ = -Math.sin(vehicle.heading);
  return rx * rightX + rz * rightZ;
}

export function signedForwardOffset(
  vehicle: { x: number; z: number; heading: number },
  target: { x: number; z: number },
): number {
  const rx = target.x - vehicle.x;
  const rz = target.z - vehicle.z;
  const fwdX = Math.sin(vehicle.heading);
  const fwdZ = Math.cos(vehicle.heading);
  return rx * fwdX + rz * fwdZ;
}

/**
 * Computes normalized steering angle [-1, 1] matching CharacterController::steerTo
 * with gentle deadband damping near alignment to prevent oscillation.
 */
export function computeSteerAngle(
  vehicle: { x: number; z: number; heading: number },
  target: { x: number; z: number },
): number {
  const side = signedSideOffset(vehicle, target);
  const fwd = signedForwardOffset(vehicle, target);
  if (fwd < -0.5) {
    // Target behind us — turn hard toward its side
    return side >= 0 ? -1 : 1;
  }
  let deviation = Math.abs(side) / 3.6;
  if (deviation < 0.35) deviation *= 0.45;
  deviation = Math.min(1, Math.max(0, deviation));
  return side >= 0 ? -deviation : deviation;
}

/**
 * Advances an AI-driven traffic vehicle one simulation step along the AIGraph,
 * choosing branches at intersections, adjusting speed, and braking for obstacles via HitTest.
 */
export function stepTrafficDriver(
  vehicle: VehiclePose,
  driver: AIDriverState,
  graph: AIGraph,
  collisionBodies: CollisionBody[],
  dt: number,
  rng: () => number = Math.random,
): void {
  // Pick initial target node ahead of vehicle if unset
  if (!driver.targetNode) {
    let best: AIGraphNode | null = null;
    let bestDist = Infinity;
    for (const node of graph.nodes) {
      if (node.type !== 'Vehicle' || node.disabled) continue;
      const fwd = signedForwardOffset(vehicle, node);
      if (fwd < -1.0) continue;
      const d = Math.hypot(node.x - vehicle.x, node.z - vehicle.z);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    driver.targetNode = best ?? graph.findNearestNode(vehicle.x, vehicle.z, 'Vehicle');
    if (!driver.targetNode) return;
  }

  const potentialNodes = driver.targetNode.connections.filter(
    (n) => n !== driver.lastTargetNode && !n.disabled && Math.max(n.leftLanes, n.rightLanes) > 0,
  );

  let roadTarget: { x: number; z: number } = driver.targetNode;

  if (potentialNodes.length === 1) {
    const start = driver.lastTargetNode ?? vehicle;
    roadTarget = calculateRoadTarget(driver.targetNode, start, potentialNodes[0], driver.lane);
  } else if (potentialNodes.length > 1) {
    if (!driver.nextTargetNode || !potentialNodes.includes(driver.nextTargetNode)) {
      driver.nextTargetNode = potentialNodes[Math.floor(rng() * potentialNodes.length)];
    }
    const start = driver.lastTargetNode ?? vehicle;
    roadTarget = calculateRoadTarget(driver.targetNode, start, driver.nextTargetNode, driver.lane);
  }

  // Reached target node? Advance along graph!
  const distToTarget = Math.hypot(vehicle.x - roadTarget.x, vehicle.z - roadTarget.z);
  if (distToTarget <= REACH_DISTANCE) {
    driver.lastTargetNode = driver.targetNode;
    if (driver.nextTargetNode) {
      driver.targetNode = driver.nextTargetNode;
      driver.nextTargetNode = null;
    } else if (potentialNodes.length > 0) {
      driver.targetNode = potentialNodes[Math.floor(rng() * potentialNodes.length)];
    } else if (driver.targetNode.connections.length > 0) {
      driver.targetNode = driver.targetNode.connections[0];
    }
    return;
  }

  // Speed policy: slow at intersections, stop for obstacles via HitTest
  let desiredSpeed = potentialNodes.length > 1 ? INTERSECTION_SPEED : MAX_CRUISE_SPEED;
  driver.brakingForObstacle = checkVehicleObstacles(vehicle, collisionBodies);
  if (driver.brakingForObstacle) {
    desiredSpeed = 0;
  }

  // Smooth acceleration / handbrake deceleration
  const accelRate = desiredSpeed < vehicle.speed ? 13.5 : 5.5;
  vehicle.speed += (desiredSpeed - vehicle.speed) * Math.min(1, dt * accelRate);
  if (Math.abs(vehicle.speed) < 0.05 && desiredSpeed === 0) vehicle.speed = 0;

  // Steer toward lane-offset road target
  if (vehicle.speed > 0.15) {
    const steer = computeSteerAngle(vehicle, roadTarget);
    // Turning rate proportional to steering angle
    vehicle.heading -= steer * 2.35 * dt;
    vehicle.x += Math.sin(vehicle.heading) * vehicle.speed * dt;
    vehicle.z += Math.cos(vehicle.heading) * vehicle.speed * dt;
  }
}

/**
 * Ported OpenRW TrafficDirector: manages pedestrian & vehicle spawn density,
 * population limits, and available unoccupied AIGraph spawn nodes.
 */
export class TrafficDirector {
  public pedDensity = 1.0;
  public carDensity = 1.0;
  public maximumPedestrians = 16;
  public maximumCars = 6;
  private graph: AIGraph;

  constructor(graph: AIGraph) {
    this.graph = graph;
  }

  public setDensity(type: AINodeType, density: number) {
    const clamped = Math.max(0.25, Math.min(2.5, density));
    if (type === 'Vehicle') this.carDensity = clamped;
    else this.pedDensity = clamped;
  }

  public setPopulationLimits(maxPeds: number, maxCars: number) {
    this.maximumPedestrians = Math.max(1, maxPeds);
    this.maximumCars = Math.max(1, maxCars);
  }

  public findAvailableNodes(
    type: AINodeType,
    centerX: number,
    centerZ: number,
    radius: number,
    occupiedPositions: Array<{ x: number; z: number }>,
  ): AIGraphNode[] {
    const candidates = this.graph.gatherExternalNodesNear(centerX, centerZ, radius, type);
    const density = type === 'Vehicle' ? this.carDensity : this.pedDensity;
    const minDist = (type === 'Vehicle' ? 8.5 : 4.2) / density;
    const minDist2 = minDist * minDist;

    return candidates.filter((node) => {
      for (const occ of occupiedPositions) {
        const dx = node.x - occ.x;
        const dz = node.z - occ.z;
        if (dx * dx + dz * dz <= minDist2) return false;
      }
      return true;
    });
  }
}
