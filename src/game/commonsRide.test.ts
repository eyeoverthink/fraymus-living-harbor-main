import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CommonsRideEngine, computeCoopFareSplit } from './commonsRide.ts';

describe('CommonsRideEngine — 95/5 Co-op Rideshare & Back-Seat Cast Dialogue', () => {
  it('computes exact 95% driver / 5% road fund split with tips', () => {
    const split = computeCoopFareSplit(120, 20);
    assert.equal(split.roadFundCut, 6);
    assert.equal(split.driverTake, 134);
  });

  it('handles full Driver Online -> Curb Pickup -> Back-Seat Dialogue -> Dropoff Payout flow', () => {
    const ride = new CommonsRideEngine();
    const on = ride.toggleDriverOnline();
    assert.equal(on.online, true);
    assert.ok(on.offer);

    // Arrive at pickup curb
    const pickupRes = ride.updateDriverPosition(on.offer!.pickupX, on.offer!.pickupZ, 0.5);
    assert.ok(pickupRes.pickedUp);
    assert.ok(pickupRes.newLine && pickupRes.newLine.length > 5);
    assert.equal(ride.getSnapshot().status, 'in_transit');

    // Advance back-seat dialogue while driving
    const midRes = ride.updateDriverPosition(on.offer!.pickupX + 6, on.offer!.pickupZ, 5.0);
    assert.ok(midRes.newLine);

    // Arrive at dropoff curb
    const dropRes = ride.updateDriverPosition(on.offer!.dropoffX, on.offer!.dropoffZ, 0.5);
    assert.ok(dropRes.completed);
    assert.equal(dropRes.completed!.rating, 5);
    assert.ok(dropRes.completed!.driverTake > 100);
    assert.ok(dropRes.completed!.roadFundCut >= 4);

    const snap = ride.getSnapshot();
    assert.equal(snap.completedRides, 1);
    assert.ok(snap.totalEarned >= dropRes.completed!.driverTake);
    assert.equal(snap.status, 'pickup', 'Should automatically queue next waiting citizen');
  });

  it('supports Passenger Chauffeur mode lifecycle cleanly', () => {
    const ride = new CommonsRideEngine();
    ride.startPassengerChauffeur('Frostspire Clocktower', 76, 0);
    assert.equal(ride.getSnapshot().status, 'passenger_ride');
    assert.equal(ride.getSnapshot().passengerTargetName, 'Frostspire Clocktower');

    ride.finishPassengerChauffeur();
    assert.equal(ride.getSnapshot().status, 'offline');
  });
});
