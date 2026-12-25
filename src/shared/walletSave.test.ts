import { test } from "node:test";
import assert from "node:assert/strict";
import { chargeSavedCity } from "./walletSave.ts";

test("a lease contribution is charged to the saved wallet and nothing else changes", () => {
  const saved = JSON.stringify({ version: 1, cash: 644, shops: [1], trees: [] });
  const after = JSON.parse(chargeSavedCity(saved, 30)!);
  assert.equal(after.cash, 614);
  assert.deepEqual(after.shops, [1]);
  assert.equal(chargeSavedCity(null, 30), null, "no save yet: nothing to charge");
  assert.equal(chargeSavedCity("junk", 30), null);
  assert.equal(JSON.parse(chargeSavedCity(saved, 9999)!).cash, 0);
});
