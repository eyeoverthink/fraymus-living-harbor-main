import { test } from "node:test";
import assert from "node:assert/strict";
import { PASSPORT_NONCES_KEY, PersistentNonceSet } from "./passportNonces.ts";

function memoryStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

test("used passport nonces survive a reload and stay capped", () => {
  const store = memoryStore();
  const first = new PersistentNonceSet(store, 3);
  for (const n of ["a", "b", "c", "d"]) first.add(n);
  assert.deepEqual([...first], ["b", "c", "d"]);
  const reloaded = new PersistentNonceSet(store, 3);
  assert.ok(reloaded.has("d"));
  assert.ok(!reloaded.has("a"));
  store.m.set(PASSPORT_NONCES_KEY, "junk");
  assert.equal(new PersistentNonceSet(store, 3).size, 0);
});
