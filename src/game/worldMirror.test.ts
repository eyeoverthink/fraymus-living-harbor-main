import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WorldMirrorEngine } from './worldMirror.ts';

describe('World Mirror — AI’s Way Event Engine', () => {
  it('auto-detects Dec 24 Winter Holiday Eve with festival lanterns, free public transit, and Solstice bonus', () => {
    const dec24 = new Date(2026, 11, 24, 3, 14, 0);
    const engine = new WorldMirrorEngine(dec24);
    const snap = engine.getSnapshot();
    assert.equal(snap.activeEvent.realSignalCategory, 'holiday_calendar');
    assert.equal(snap.activeEvent.lanternsLit, true);
    assert.equal(snap.activeEvent.transitModifier.freePublicTransit, true);
    assert.equal(snap.activeEvent.economyModifier.holidayDividendBonusCr, 75);

    const firstClaim = engine.claimActiveDividendBonus();
    assert.equal(firstClaim.ok, true);
    assert.equal(firstClaim.amount, 75);
    const secondClaim = engine.claimActiveDividendBonus();
    assert.equal(secondClaim.ok, false);
  });

  it('activates Atmospheric River & Compute Rush pulses with exact transit and hustle multipliers', () => {
    const engine = new WorldMirrorEngine(new Date(2026, 6, 10, 12, 0, 0));
    assert.equal(engine.getSnapshot().activeEvent.realSignalCategory, 'tech_breakthrough');
    assert.equal(engine.getSnapshot().activeEvent.economyModifier.payoutMultiplier, 1.4);

    engine.activatePulse('live_weather');
    const stormSnap = engine.getSnapshot();
    assert.equal(stormSnap.activeEvent.transitModifier.groundAviation, true);
    assert.equal(stormSnap.activeEvent.transitModifier.rideshareDemandMultiplier, 1.5);
  });
});
