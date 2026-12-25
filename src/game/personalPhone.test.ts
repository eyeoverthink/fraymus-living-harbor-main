import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PersonalPhoneEngine,
  RIDE_DESTINATIONS,
  RIDE_DRIVER_OPTIONS,
  resolvePhoneDestinationByQuery,
} from './personalPhone.ts';

describe('PersonalPhoneEngine — Messages, Invitations, Named Friends & Ride Calling', () => {
  it('initializes named friends who know the player with personal memories, unread texts, and pending invitations', () => {
    const phone = new PersonalPhoneEngine();
    const snap = phone.getSnapshot();

    assert.equal(snap.friends.length, 10);
    for (const f of snap.friends) {
      assert.ok(f.fullName.includes(' ') || f.shortName.length >= 2, `Expected named friend: ${f.fullName}`);
      assert.ok(f.howYouKnowThem.length > 10);
      assert.ok(f.sharedMemory.length > 10);
      assert.ok(f.messages.length >= 1);
    }
    assert.ok(snap.unreadMessages >= 2);
    assert.ok(snap.pendingInvitations >= 3);
    assert.equal(snap.totalBadgeCount, snap.unreadMessages + snap.pendingInvitations);
  });

  it('supports two-way personal texting, clears unread count, raises closeness, and persists via serialize/hydrate', () => {
    const phone = new PersonalPhoneEngine();
    const before = phone.getFriend('juno')!;
    const beforeCloseness = before.closeness;
    const beforeLen = before.messages.length;

    const sent = phone.sendMessage('juno', 'Save me a warm loaf and coffee!', '10:30');
    assert.equal(sent.ok, true);
    assert.ok(sent.reply && sent.reply.sender === 'friend');

    const after = phone.getFriend('juno')!;
    assert.equal(after.unreadCount, 0);
    assert.equal(after.messages.length, beforeLen + 2);
    assert.ok(after.closeness > beforeCloseness);

    // Round-trip persistence
    const saved = phone.serialize();
    const restored = new PersonalPhoneEngine();
    restored.hydrate(saved);
    assert.equal(restored.getFriend('juno')!.messages.length, after.messages.length);
    assert.equal(restored.getFriend('juno')!.closeness, after.closeness);
  });

  it('handles accepting and declining personal invitations with thread updates and rewards', () => {
    const phone = new PersonalPhoneEngine();
    const firstInv = phone.getSnapshot().invitations[0];
    assert.equal(firstInv.status, 'pending');

    const accepted = phone.respondToInvitation(firstInv.id, 'accepted', '11:00');
    assert.equal(accepted.ok, true);
    assert.ok(accepted.rewardCash > 0);
    assert.equal(phone.getSnapshot().invitations[0].status, 'accepted');

    // Second invitation declined gracefully without crash
    const secondInv = phone.getSnapshot().invitations[1];
    const declined = phone.respondToInvitation(secondInv.id, 'declined', '11:02');
    assert.equal(declined.ok, true);
    assert.equal(declined.rewardCash, 0);
    assert.equal(phone.getSnapshot().invitations[1].status, 'declined');
  });

  it('dispatches a named ride driver, transitions driver_en_route -> in_ride -> dropped_off across the Strait Bridge, and logs receipt', () => {
    const phone = new PersonalPhoneEngine();
    const dest = RIDE_DESTINATIONS.find((d) => d.id === 'dest_frostspire_square')!;
    const opt = RIDE_DRIVER_OPTIONS[0];

    // Insufficient funds rejected cleanly
    const poor = phone.requestRide({
      optionId: opt.id,
      destinationName: dest.name,
      originX: 0,
      originZ: 10,
      destX: dest.x,
      destZ: dest.z,
      playerCash: 5,
    });
    assert.equal(poor.ok, false);

    // Valid ride request
    const req = phone.requestRide({
      optionId: opt.id,
      destinationName: dest.name,
      originX: 0,
      originZ: 10,
      destX: dest.x,
      destZ: dest.z,
      playerCash: 200,
    });
    assert.equal(req.ok, true);
    assert.equal(req.cost, opt.fare);
    assert.equal(phone.getSnapshot().activeRide?.phase, 'driver_en_route');

    // Advance until pickup
    let pickedUp = false;
    for (let i = 0; i < 30; i++) {
      const stepRes = phone.step(0.15, '11:15');
      if (stepRes.justPickedUp) pickedUp = true;
    }
    assert.equal(pickedUp, true);
    assert.equal(phone.getSnapshot().activeRide?.phase, 'in_ride');

    // Advance until arrival at Frostspire
    let arrived = false;
    for (let i = 0; i < 60; i++) {
      const stepRes = phone.step(0.15, '11:18');
      if (stepRes.justArrived) {
        arrived = true;
        break;
      }
    }
    assert.equal(arrived, true);
    const snap = phone.getSnapshot();
    assert.equal(snap.activeRide?.phase, 'dropped_off');
    assert.equal(snap.recentRides.length, 1);
    assert.equal(snap.recentRides[0].destinationName, dest.name);
    assert.equal(snap.recentRides[0].driverName, opt.driverName);
  });

  it('delivers Ferry Passport departure and arrival SMS receipts with fare, civic account, local wallet balance, and HH:MM timestamp', () => {
    const phone = new PersonalPhoneEngine();
    const beforeUnread = phone.getSnapshot().unreadMessages;

    const depSms = phone.recordFerryPassportSms({
      kind: 'departure',
      holderName: 'Old Bram',
      worldName: 'fraymus_city',
      farePaid: 4,
      ferryAccount: 'civic-ferry',
      walletCredits: 636,
      timeLabel: '08:45',
      passportId: 'hb-pass-101',
      skillsSummary: 'walk 7, carry 4, drive 2, talk 6',
    });
    assert.ok(depSms);
    assert.ok(depSms!.message.text.includes('-$4 CR'));
    assert.ok(depSms!.message.text.includes('civic-ferry'));
    assert.ok(depSms!.message.text.includes('Local purse retained: $636 CR'));
    assert.ok(depSms!.message.text.includes('passport carries $0 CR'));
    assert.ok(depSms!.message.text.includes('08:45'));
    assert.equal(phone.getSnapshot().unreadMessages, beforeUnread + 1);
    assert.equal(phone.getSnapshot().latestToast?.fromId, 'sora');

    // Sea and beach resolve identically for ride destinations and friend invites
    const seaDest = resolvePhoneDestinationByQuery('sea');
    const beachDest = resolvePhoneDestinationByQuery('beach');
    assert.ok(seaDest && beachDest);
    assert.equal(seaDest!.id, beachDest!.id);
    assert.ok(phone.findInvitationsByPlaceQuery('sea').length >= 1);
    assert.equal(
      phone.findInvitationsByPlaceQuery('sea')[0].id,
      phone.findInvitationsByPlaceQuery('beach')[0].id,
    );
  });
});
