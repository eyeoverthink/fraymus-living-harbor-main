import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ClearView } from './clearView.ts';

const usual = new THREE.Vector3(8.5, 4.9, 9.5);
const me = new THREE.Vector3(0, 1.8, 0);

function city(...boxes: Array<[number, number, number, number, number]>) {
  const scene = new THREE.Scene();
  for (const [x, z, w, h, d] of boxes) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
    m.position.set(x, h / 2, z);
    scene.add(m);
  }
  scene.updateMatrixWorld(true);
  return scene;
}
const look = (scene: THREE.Scene) => new ClearView().offset(scene, new THREE.Group(), me, usual, 0, new THREE.Vector3());

test('an open street keeps the usual camera', () => {
  assert.deepEqual(look(city()).toArray(), usual.toArray());
  assert.deepEqual(look(city([-6, -6, 4, 6, 4])).toArray(), usual.toArray());
});

test('a shop between you and the camera makes the camera rise until it sees you', () => {
  const scene = city([3.4, 3.8, 4, 4, 3]);
  const at = look(scene);
  assert.ok(at.y > usual.y && at.x < usual.x);
  const eye = me.clone().add(at);
  const ray = new THREE.Raycaster(me, at.clone().normalize(), 0, me.distanceTo(eye));
  assert.equal(ray.intersectObjects(scene.children).length, 0);
});

test('people, cars and glass never move the camera', () => {
  const scene = city([2, 2, 1, 1.8, 1]);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(4, 8, 4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2 }));
  glass.position.set(4, 2, 4);
  scene.add(glass);
  scene.updateMatrixWorld(true);
  assert.deepEqual(look(scene).toArray(), usual.toArray());
});
