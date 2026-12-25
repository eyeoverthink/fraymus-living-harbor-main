// src/shared/all3.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventLedger } from './eventLedger.ts';
import { LivingHarborDirector } from './director.ts';
import { createInitialFirstStreetState, chooseShopType, tickFirstStreet, makeFirstStreetThing } from './firstStreet.ts';
import { runReturnCatchup } from './returnReceipt.ts';

test('EventLedger appends events, deduplicates by id, and validates hashChain integrity', () => {
  const ledger = new EventLedger(100);
  const ev1 = ledger.append('construct', { structure: 'soup-shop', x: 14, z: 1 }, 'player', 24, 'ev-test-1');
  const ev2 = ledger.append('construct', { structure: 'soup-shop', x: 14, z: 1 }, 'player', 24, 'ev-test-1'); // Duplicate
  assert.equal(ev1.id, ev2.id);
  assert.equal(ledger.getEvents().length, 1);

  const ev3 = ledger.append('sale', { amount: 6 }, 'mina', 0, 'ev-test-2');
  assert.equal(ledger.getEvents().length, 2);
  assert.equal(ledger.verifyIntegrity(), true);
});

test('LivingHarborDirector picks shots and fades HUD idle opacity', () => {
  const director = new LivingHarborDirector();
  const shot = director.pickBestShot([], [{ id: 'tamsin', placeId: 'ferry_slip', name: 'Tamsin' }]);
  assert.equal(shot.placeId, 'ferry_slip');

  const { nextState } = director.advanceDirector(
    { currentShot: shot, shotElapsedSec: 2, idleSec: 13, hudOpacity: 1.0, lastWatchedKey: null },
    1,
    [],
    [{ id: 'tamsin', placeId: 'ferry_slip', name: 'Tamsin' }]
  );
  assert.ok(nextState.hudOpacity < 1.0);
});

test('14 First Street leasing workflow & makeFirstStreetThing thing JSON generator', () => {
  let state = createInitialFirstStreetState();
  assert.equal(state.stage, 'pooling');

  state = chooseShopType(state, 'soup_counter', 75);
  assert.equal(state.stage, 'leased');

  const thing = makeFirstStreetThing(state);
  assert.equal(thing.format, 'fraymus-thing-v1');
  assert.equal(typeof thing.parts, 'object');
});

test('Return receipt catchup calculates elapsed days and thermal receipt lines', () => {
  const catchup = runReturnCatchup(1000, 1000 + 3 * 1440, 'Resident');
  assert.equal(catchup.daysAway, 3);
  assert.ok(catchup.receiptLines.length >= 5);
});
