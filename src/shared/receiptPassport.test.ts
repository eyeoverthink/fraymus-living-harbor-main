import test from 'node:test';
import assert from 'node:assert/strict';
import { RECEIPT_BYTES_MAX, receiptExtras, type HeldReceipt } from './receiptPassport.ts';
import { KeepYourReceiptEngine } from '../game/keepYourReceiptEngine.ts';
import { DuetBoardwalkEngine, decodePassport } from '../game/duetMerger.ts';

const r = (n: number, over: Partial<HeldReceipt> = {}): HeldReceipt => ({
  shopName: "Mina's Dusk Soup", item: `Harbor Clam Soup ${n}`, amount: 6, issuedBy: 'player', dayNumber: n, timeLabel: '18:50', ...over,
});

test('the pass carries the last eight receipts, newest last, in the shared shape', () => {
  const kept = Array.from({ length: 12 }, (_, i) => r(12 - i)); // newest first, like the engine
  const x = receiptExtras(kept, 'Rowan');
  assert.deepEqual(Object.keys(x), ['v', 'face', 'head', 'last']);
  assert.equal(x.v, 1);
  assert.equal(x.face, 'Rowan');
  assert.match(x.head, /^[0-9a-f]{8}$/);
  assert.equal(x.last.length, 8);
  assert.deepEqual(x.last.map((l) => l.day), [5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(x.last[7], { shop: "Mina's Dusk Soup", buyer: 'you', item: 'Harbor Clam Soup 12', price: 6, day: 12, minute: 1130, paid: true });
  assert.equal(receiptExtras([], '').head, 'start');
});

test('changing any old receipt changes the head', () => {
  const kept = Array.from({ length: 12 }, (_, i) => r(12 - i));
  const forged = [...kept.slice(0, 11), r(1, { amount: 7 })];
  assert.notEqual(receiptExtras(kept, 'Rowan').head, receiptExtras(forged, 'Rowan').head);
});

test('long names never push the receipts past 2200 bytes', () => {
  const kept = Array.from({ length: 20 }, (_, i) => r(i, { shopName: '港'.repeat(90), item: '蛤蜊湯'.repeat(60) }));
  const x = receiptExtras(kept, '名'.repeat(80));
  assert.ok(new TextEncoder().encode(JSON.stringify(x)).length <= RECEIPT_BYTES_MAX);
  assert.ok(x.last.length >= 1);
});

test('a full story sails: receipts fit the pass and no money goes with them', () => {
  const kr = new KeepYourReceiptEngine();
  kr.setNewcomerName('Rowan');
  for (let i = 0; i < 9; i++) kr.buySoupAtMina('18:50');
  for (let i = 0; i < 5; i++) kr.simulateWhileAway(1);
  const ferry = new DuetBoardwalkEngine();
  assert.ok(ferry.registerApprovedDestination('fraymus_city', 'http://localhost:4000/'));
  const dep = ferry.departOnCrossWorldFerry({
    destinationWorld: 'fraymus_city', playerCash: 650, glowingShells: 9, timeOfDay: 'sunset', weather: 'fog',
    actNumber: 1, skyEntropyLevel: 14, installedApps: [], extras: { keepYourReceipt: receiptExtras(kr.getSnapshot().receipts, 'Rowan') },
  });
  assert.equal(dep.ok, true, dep.error);
  const wire = decodePassport(dep.passportHash!) as { credits: number; walletCredits: number; extras: { keepYourReceipt: { last: unknown[] } } };
  assert.equal(wire.credits, 0);
  assert.equal(wire.walletCredits, 0);
  assert.equal(wire.extras.keepYourReceipt.last.length, 8);
});
