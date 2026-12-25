// Ported from OpenRW dynamics/HitTest + CollisionInstance + RaycastCallbacks

export interface CollisionBody {
  id: string;
  kind: 'vehicle' | 'citizen' | 'player' | 'static';
  x: number;
  y: number;
  z: number;
  halfX: number;
  halfY: number;
  halfZ: number;
  heading: number; // Y-axis rotation in radians
  isStatic?: boolean;
}

export interface HitResult {
  body: CollisionBody;
  distanceSq: number;
}

/**
 * Spatial overlap queries (sphereTest & oriented 2D/3D boxTest) with self-exclusion
 * mirroring OpenRW HitTest + ClosestNotMeRayResultCallback.
 */
export class HitTest {
  private bodies: CollisionBody[];
  constructor(bodies: CollisionBody[]) {
    this.bodies = bodies;
  }

  public sphereTest(
    centerX: number,
    centerY: number,
    centerZ: number,
    radius: number,
    ignoreId?: string,
  ): HitResult[] {
    const hits: HitResult[] = [];
    for (const body of this.bodies) {
      if (ignoreId && body.id === ignoreId) continue;
      const bodyRadius = Math.hypot(body.halfX, body.halfZ);
      const dx = body.x - centerX;
      const dy = body.y - centerY;
      const dz = body.z - centerZ;
      const distSq = dx * dx + dy * dy + dz * dz;
      const maxDist = radius + bodyRadius;
      if (distSq <= maxDist * maxDist) {
        hits.push({ body, distanceSq: distSq });
      }
    }
    return hits.sort((a, b) => a.distanceSq - b.distanceSq);
  }

  /**
   * Oriented box overlap test in XZ + vertical Y overlap check, used by AI vehicles
   * to detect obstacles directly ahead in their lane.
   */
  public boxTest(
    centerX: number,
    centerY: number,
    centerZ: number,
    halfX: number,
    halfY: number,
    halfZ: number,
    headingRad: number,
    ignoreId?: string,
  ): HitResult[] {
    const cosH = Math.cos(-headingRad);
    const sinH = Math.sin(-headingRad);
    const hits: HitResult[] = [];

    for (const body of this.bodies) {
      if (ignoreId && body.id === ignoreId) continue;

      const dy = Math.abs(body.y - centerY);
      if (dy > halfY + body.halfY) continue;

      const relX = body.x - centerX;
      const relZ = body.z - centerZ;
      // Rotate into tester's local frame (where +Z is forward)
      const localX = relX * cosH - relZ * sinH;
      const localZ = relX * sinH + relZ * cosH;

      const bodyPad = Math.max(body.halfX, body.halfZ);
      if (Math.abs(localX) <= halfX + bodyPad && Math.abs(localZ) <= halfZ + bodyPad) {
        hits.push({ body, distanceSq: relX * relX + relZ * relZ });
      }
    }

    return hits.sort((a, b) => a.distanceSq - b.distanceSq);
  }
}

/**
 * Checks whether any non-static actor (pedestrian, player, or other vehicle)
 * lies inside a vehicle's forward obstacle detection volume.
 */
export function checkVehicleObstacles(
  vehicle: { id: string; x: number; y: number; z: number; heading: number },
  bodies: CollisionBody[],
): boolean {
  const forwardX = Math.sin(vehicle.heading);
  const forwardZ = Math.cos(vehicle.heading);
  const probeDist = 3.1;
  const centerX = vehicle.x + forwardX * probeDist;
  const centerZ = vehicle.z + forwardZ * probeDist;

  const hitTest = new HitTest(bodies);
  const hits = hitTest.boxTest(
    centerX,
    vehicle.y + 0.6,
    centerZ,
    1.15,
    1.2,
    1.85,
    vehicle.heading,
    vehicle.id,
  );
  return hits.some((h) => !h.body.isStatic);
}
