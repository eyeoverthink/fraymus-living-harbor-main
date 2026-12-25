import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CommonwealthClock,
  TransitAuthorityEngine,
  computeScheduledDepartures,
  formatMinuteOfDay,
  isPointOnAmtrakTrain,
  sampleTransitPoses,
} from './transitClock.ts';

describe('Harborblock Transit & Dual-Mode Chronos Clock', () => {
  it('advances Fast Mode deterministically from epoch time and locks to Live Mode including Holiday Eve detection', () => {
    const baseMs = 1_766_560_000_000;
    const clock = new CommonwealthClock(new Date(baseMs));
    const startMin = clock.minuteOfDay;
    clock.step(0, new Date(baseMs + 60_000)); // 1 real minute = 24 game minutes from epoch ms
    const delta = ((clock.minuteOfDay - startMin) % 1440 + 1440) % 1440;
    assert.ok(Math.abs(delta - 24) < 0.01);

    // Dec 24, 2026 03:15 AM
    const dec24 = new Date(2026, 11, 24, 3, 15, 0);
    clock.setSyncMode('live_wall_mirror', dec24);
    assert.equal(formatMinuteOfDay(clock.minuteOfDay), '03:15');
    assert.equal(clock.isHolidayEve, true);
    assert.ok(clock.dayLabel.includes('Dec 24'));
  });

  it('computes deterministic transit poses across Strait Zephyr Bridge rail, Under-Grid Subway, Gold Tram, and parabolic Seaplane', () => {
    const posesA = sampleTransitPoses(489, 'clear'); // 08:09 (Zephyr on bridge, Seaplane airborne)
    const posesB = sampleTransitPoses(489, 'clear');
    assert.deepEqual(posesA, posesB);

    const zephyr = posesA.find((p) => p.mode === 'amtrak_zephyr');
    const subway = posesA.find((p) => p.mode === 'subway_red');
    const seaplane = posesA.find((p) => p.mode === 'seaplane_air');
    assert.ok(zephyr && subway && seaplane);
    assert.equal(subway.y, -8.0);
    assert.ok(seaplane.y > 5.0, 'Seaplane should climb along parabolic flight arc in clear weather');
    assert.equal(isPointOnAmtrakTrain(zephyr.x, zephyr.z, zephyr), true);
  });

  it('grounds Seaplane Flight HB-402 on WEATHER_HOLD during storm/fog and triggers stranded commuter reroute', () => {
    const engine = new TransitAuthorityEngine();
    const depsClear = computeScheduledDepartures(480, 'clear', false);
    const flightClear = depsClear.find((d) => d.mode === 'seaplane_air');
    assert.ok(flightClear && flightClear.status !== 'WEATHER_HOLD');

    const res = engine.step(0.5, 'storm');
    assert.equal(res.aviationJustGrounded, true);
    assert.ok(res.strandedCommuterPost?.caption.includes('CommonsRide'));

    const snap = engine.getSnapshot('storm');
    assert.equal(snap.aviationGrounded, true);
    const flightStorm = snap.departures.find((d) => d.mode === 'seaplane_air');
    assert.equal(flightStorm?.status, 'WEATHER_HOLD');
    const boardRes = engine.boardTransit('seaplane_air', 'storm', 500);
    assert.equal(boardRes.ok, false);
  });

  it('routes Strait Zephyr fares to Town Treasury and honors free public transit modifier', () => {
    const engine = new TransitAuthorityEngine();
    const paid = engine.boardTransit('amtrak_zephyr', 'clear', 100);
    assert.equal(paid.ok, true);
    assert.equal(paid.farePaid, 4);
    assert.equal(engine.getSnapshot('clear').totalFaresToTreasury, 4);

    engine.setWorldMirrorFlags(true, false);
    const free = engine.boardTransit('amtrak_zephyr', 'clear', 0);
    assert.equal(free.ok, true);
    assert.equal(free.farePaid, 0);
  });
});
