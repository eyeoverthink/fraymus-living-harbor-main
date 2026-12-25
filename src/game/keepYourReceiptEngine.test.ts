import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KeepYourReceiptEngine } from './keepYourReceiptEngine.ts';

describe('Keep Your Receipt — Parallel Dusk Universe, Shop Memory, AI Cartoon You & 14 First Street', () => {
  it('plays the exact First Ten Minutes arc in order: Mina soup+key -> Two Pis -> 14 First Street basement wall', () => {
    const engine = new KeepYourReceiptEngine(null, 1_700_000_000_000);
    engine.setActive(true);
    engine.setNewcomerName('Vaughn');

    // Beat 1: Dusk ferry arrival ("Same as yesterday?")
    let snap = engine.getSnapshot();
    assert.equal(snap.beat, 'ferry_dusk_arrival');
    assert.ok(snap.activeDialogue?.lines.some((l) => l.includes('Same as yesterday?')));

    // Locked before getting key from Mina's receipt
    const lockedAttempt = engine.unlockAndEnter14FirstStreet();
    assert.equal(lockedAttempt.ok, false);

    // Beat 2: Buy soup at Mina's -> remembers purchase AND surprises you with Key #14 bill
    const soupRes = engine.buySoupAtMina('18:55');
    assert.equal(soupRes.ok, true);
    assert.equal(soupRes.grantedKey14, true);
    assert.equal(soupRes.receiptsAdded.length, 2);
    snap = engine.getSnapshot();
    assert.equal(snap.hasKey14, true);
    assert.equal(snap.boughtSoupCount, 1);
    assert.equal(snap.beat, 'street_two_pis');

    // Buying soup again proves Mina remembers every past bowl
    const secondBowl = engine.buySoupAtMina('19:02');
    assert.equal(secondBowl.grantedKey14, false);
    assert.equal(engine.getSnapshot().boughtSoupCount, 2);

    // Beat 3: Cartoon Pi asks about holes in skin -> Real Pi walks up
    const pisCard = engine.triggerTwoPisEncounter();
    assert.ok(pisCard.lines.some((l) => l.includes('holes in their skin')));
    assert.ok(pisCard.lines.some((l) => l.includes('REAL Pi')));
    snap = engine.getSnapshot();
    assert.equal(snap.metCartoonPi, true);
    assert.equal(snap.realPiArrived, true);
    assert.equal(snap.beat, 'unlock_14_first_street');

    // Beat 4: Unlock 14 First Street and descend into subterranean wall of receipts
    const enterRes = engine.unlockAndEnter14FirstStreet();
    assert.equal(enterRes.ok, true);
    assert.equal(engine.getSnapshot().inBasement, true);
    assert.equal(engine.getSnapshot().beat, 'basement_wall_revealed');

    const wallCard = engine.inspectReceiptWall();
    assert.ok(wallCard.lines.some((l) => l.includes('thermal receipts pinned')));
    assert.equal(engine.getSnapshot().beat, 'ongoing_cat_and_mouse');
  });

  it('runs autonomous AI Cartoon You cat-and-mouse movement, evasion on sighting, and away-time receipt forging', () => {
    const startMs = 1_700_000_000_000;
    const engine = new KeepYourReceiptEngine(null, startMs);
    engine.setActive(true);
    engine.setNewcomerName('Vaughn');

    const beforePos = { ...engine.getSnapshot().cartoonYou };
    // Step AI while player is far away -> Cartoon You roams toward target
    engine.stepCartoonAi(1.0, 20, 20, '19:10');
    const afterRoam = engine.getSnapshot().cartoonYou;
    assert.ok(
      afterRoam.x !== beforePos.x || afterRoam.z !== beforePos.z,
      'Cartoon You should move autonomously',
    );

    // Move player right next to Cartoon You -> logs sighting & triggers evasion
    const sightRes = engine.stepCartoonAi(0.2, afterRoam.x + 1.0, afterRoam.z + 1.0, '19:12');
    assert.equal(sightRes.spottedNow, true);
    assert.equal(engine.getSnapshot().sightingsLogged, 1);
    assert.equal(engine.getSnapshot().cartoonYou.mode, 'evading_sightline');

    // Persist and reopen 16 hours later -> AI Cartoon You automatically forged a new receipt while player was away!
    const saved = engine.serialize(startMs);
    const laterMs = startMs + 16 * 60 * 60 * 1000;
    const reopened = new KeepYourReceiptEngine(saved, laterMs);
    const laterSnap = reopened.getSnapshot();
    assert.equal(laterSnap.dayNumber, 2);
    assert.ok(laterSnap.awayDiscoveries.length >= 1);
    assert.ok(laterSnap.receipts[0].issuedBy === 'cartoon_you');
  });
});
