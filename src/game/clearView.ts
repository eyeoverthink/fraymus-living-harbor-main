// The walking camera follows from a fixed side, so a shop, a roof or a tree can stand between it and you.
// ClearView keeps a list of the tall things in the city and says how far the camera has to rise to see over them.
import * as THREE from 'three';

const REFRESH_S = 4;
const STEPS = 7;

export class ClearView {
  private boxes: THREE.Box3[] = [];
  private builtAt = -Infinity;
  private ray = new THREE.Ray();
  private hit = new THREE.Vector3();
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private waist = new THREE.Vector3(); // seeing only a hat over a roof is not seeing somebody

  /** Boxes around every solid thing taller than a person; people, cars, glass and light beams don't count. */
  private refresh(scene: THREE.Object3D, skip: THREE.Object3D) {
    this.boxes = [];
    const size = new THREE.Vector3();
    const walk = (o: THREE.Object3D) => {
      if (!o.visible || o === skip) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && mesh.geometry) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        if (!mats.some((m) => m?.transparent)) {
          if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
          const box = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
          box.getSize(size);
          const wide = Math.max(size.x, size.z);
          if (box.max.y > 2.4 && size.y > 0.15 && wide > 0.7 && wide < 15) this.boxes.push(box);
        }
      }
      for (const c of o.children) walk(c);
    };
    walk(scene);
  }

  private blocked(target: THREE.Vector3, eye: THREE.Vector3): boolean {
    const far = target.distanceTo(eye);
    this.ray.set(target, this.to.subVectors(eye, target).normalize());
    return this.boxes.some((b) => {
      if (b.containsPoint(target)) return false;
      const at = this.ray.intersectBox(b, this.hit);
      return !!at && at.distanceTo(target) < far;
    });
  }

  /** Writes into `out` the lowest camera offset that sees the target, starting from the usual one. */
  offset(scene: THREE.Object3D, skip: THREE.Object3D, target: THREE.Vector3, usual: THREE.Vector3, nowS: number, out: THREE.Vector3): THREE.Vector3 {
    if (nowS - this.builtAt > REFRESH_S || nowS < this.builtAt) {
      this.refresh(scene, skip);
      this.builtAt = nowS;
    }
    for (let i = 0; i <= STEPS; i++) {
      const lift = i / STEPS;
      out.set(usual.x * (1 - 0.72 * lift), usual.y + 8.5 * lift, usual.z * (1 - 0.72 * lift));
      this.from.copy(target).add(out);
      if (!this.blocked(target, this.from) && !this.blocked(this.waist.copy(target).setY(target.y - 0.7), this.from)) return out;
    }
    return out;
  }
}
