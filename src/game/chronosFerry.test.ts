import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChronosMinute,
  computePierSplitFlapBoard,
  formatChronosTime,
  runChronosSelfTest,
  sampleFerryPose,
} from './chronosFerry.ts';

describe('Deterministic Chronos Clock & Ferry Timetable State Machine', () => {
  it('computes Fast Mode and Live Mode purely from epoch timestamps without page-load drift', () => {
    const epochA = 1_766_560_123_456;
    const expectedFast = ((epochA / 1000) * 0.4) % 1440;
    assert.ok(Math.abs(computeChronosMinute(epochA, 'fast') - expectedFast) < 1e-9);
    // 1 real minute (60,000 ms) advances exactly 24 game minutes
    const afterOneRealMin = computeChronosMinute(epochA + 60_000, 'fast');
    const diff = ((afterOneRealMin - expectedFast) % 1440 + 1440) % 1440;
    assert.ok(Math.abs(diff - 24.0) < 1e-6);

    const localTime = new Date(2026, 11, 24, 9, 15, 30);
    assert.ok(Math.abs(computeChronosMinute(localTime.getTime(), 'live') - (9 * 60 + 15.5)) < 1e-6);
    assert.equal(formatChronosTime(9 * 60 + 15.5), '09:15');
  });

  it('evaluates all 5 ferry phases monotonically with wake states and smooth midnight wraparound', () => {
    assert.equal(sampleFerryPose(2.0, 0).phase, 'DOCKED_BOARDING');
    assert.equal(sampleFerryPose(2.0, 0).wakeActive, false);
    assert.equal(sampleFerryPose(6.5, 0).phase, 'DEPARTING');
    assert.equal(sampleFerryPose(6.5, 0).wakeActive, true);
    assert.equal(sampleFerryPose(15.0, 0).phase, 'CROSSING');
    assert.equal(sampleFerryPose(24.0, 0).phase, 'APPROACHING');
    assert.equal(sampleFerryPose(28.0, 0).phase, 'DOCKED_ARRIVAL');
    assert.equal(sampleFerryPose(28.0, 0).wakeActive, false);

    // Midnight wraparound 1439.5 -> 0.5 has zero jump on Route 0
    const before = sampleFerryPose(1439.5, 0);
    const after = sampleFerryPose(0.5, 0);
    assert.ok(Math.hypot(after.x - before.x, after.z - before.z) < 0.05);
  });

  it('produces live Pier Split-Flap Departure Board rows with zero real-world trademarks', () => {
    const rows = computePierSplitFlapBoard(18 * 60 + 2);
    assert.equal(rows.length, 3);
    assert.equal(rows[0].routeName, 'Harbor Ferry');
    assert.equal(rows[0].status, 'BOARDING');
    assert.match(rows[0].scheduledTime, /^\d{2}:\d{2}$/);
    const joined = rows.map((r) => `${r.routeName} ${r.destination}`).join(' ').toLowerCase();
    assert.equal(joined.includes('amtrak'), false);
  });

  it('lists only boats that leave from Pier 1, and says BOARDING only while one stands there', () => {
    for (let m = 0; m < 1440; m += 0.25) {
      const rows = computePierSplitFlapBoard(m);
      const boat = sampleFerryPose(m, 0);
      const here = boat.docked && Math.hypot(boat.x - 28.5, boat.z - 7.2) < 0.5;
      assert.equal(rows.length, 3);
      assert.ok(rows.every((r) => r.origin.startsWith('Pier 1') && r.destination === 'Frostspire Terminal'));
      assert.ok(rows.every((r) => r.scheduledMinute % 60 === 5), `${m}: ${rows.map((r) => r.scheduledTime)}`);
      assert.ok(rows.every((r) => r.countdownMinutes >= 0 && r.countdownMinutes <= 180));
      if (rows.some((r) => r.status === 'BOARDING')) assert.ok(here, `BOARDING at minute ${m}, but Pier 1 is empty`);
    }
  });

  it('passes the built-in pure-function runChronosSelfTest() verification suite', () => {
    const res = runChronosSelfTest();
    assert.equal(res.passed, true, JSON.stringify(res.checks));
    assert.ok(res.checks.length >= 6);
  });
});
