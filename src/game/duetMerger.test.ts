import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_FERRY_ACCOUNT,
  CROSSING_FERRY_FARE,
  DuetBoardwalkEngine,
  MAX_PASSPORT_RAW_LENGTH,
  carryPlayerWithRiverboat,
  decodeCrossWorldPassport,
  decodePassport,
  decodeTravelPacketHash,
  encodeCrossWorldPassportHash,
  encodePassport,
  encodeTravelPacketHash,
  isPointOnBoardwalkPier,
  localPassportReturnUrl,
  newTravelId,
  isPointOnRiverboatDeck,
  resolveHarborPlaceAlias,
  sampleRiverboatPose,
} from './duetMerger.ts';
import { passportStamp } from '../shared/passportStamp.ts';

describe('DuetMerger — Boardwalk Carnival, Riverboat Moving Deck & Cross-World Ferry Passport', () => {
  it('tracks Riverboat sailing pose and moving deck-floor translation accurately', () => {
    const p0 = sampleRiverboatPose(0);
    const p1 = sampleRiverboatPose(1.5);
    assert.equal(isPointOnRiverboatDeck(p0.x, p0.z, p0), true);
    assert.equal(isPointOnRiverboatDeck(p0.x + 25, p0.z + 25, p0), false);

    const carried = carryPlayerWithRiverboat(p0.x + 0.5, p0.z - 0.3, p0, p1);
    assert.ok(Math.abs(carried.x - (p1.x + 0.5)) < 1e-6);
    assert.ok(Math.abs(carried.z - (p1.z - 0.3)) < 1e-6);
    assert.equal(isPointOnRiverboatDeck(carried.x, carried.z, p1), true);
    assert.equal(isPointOnBoardwalkPier(0, 29), true);
  });

  it('routes 70% of carnival house edge into the School Fund and supports Marcus Vane skim intercepts', () => {
    const duet = new DuetBoardwalkEngine();
    const before = duet.getSnapshot();
    assert.equal(before.marcusSkimActive, true);

    const play = duet.playGame('lucky_wheel', 40, 450);
    assert.equal(play.ok, true);
    assert.ok(play.result!.schoolFundAdded > 0);
    assert.ok(duet.getSnapshot().schoolFundCurrent > before.schoolFundCurrent);

    const intercept = duet.interceptMarcusSkim();
    assert.equal(intercept.ok, true);
    assert.ok(intercept.bountyCash >= 100);
    assert.ok(intercept.recoveredToSchool >= 100);
    assert.equal(duet.getSnapshot().marcusSkimActive, false);
    assert.equal(duet.getSnapshot().skimsIntercepted, 1);
  });

  it('round-trips CommonwealthTravelPacket via canonical URL-safe base64 UTF-8 JSON #passport= and #duet=', () => {
    const duet = new DuetBoardwalkEngine();
    const { packet, hash } = duet.createTravelPacket({
      walletCredits: 1840,
      glowingShells: 19,
      timeOfDay: 'sunset',
      weather: 'clear',
      actNumber: 2,
      skyEntropyLevel: 56,
      installedApps: ['fray://jingle-studio', 'fray://showcase.app'],
    });
    assert.ok(hash.startsWith('#duet='));
    const duetPayload = hash.slice('#duet='.length);
    assert.match(duetPayload, /^[A-Za-z0-9_-]+$/); // Strictly URL-safe base64, no + / =

    const passportHash = encodeCrossWorldPassportHash(packet);
    assert.ok(passportHash.startsWith('#passport='));
    assert.match(passportHash.slice('#passport='.length), /^[A-Za-z0-9_-]+$/);
    // First Street public/passport.mjs rejects missing or incorrect format, even with version:1.
    assert.equal(decodePassport(passportHash)?.format, 'fraymus-passport-v1');
    const overrideHash = encodeCrossWorldPassportHash({ ...packet, extraFields: { format: 'wrong' } });
    assert.equal(decodePassport(overrideHash)?.format, 'fraymus-passport-v1');

    const decoded = decodeTravelPacketHash(hash);
    assert.ok(decoded);
    assert.equal(packet.walletCredits, 0);
    assert.equal(decoded!.walletCredits, 0);
    assert.equal(packet.glowingShells, 0);
    assert.equal(decoded!.glowingShells, 0);
    assert.equal(decoded!.skyEntropyLevel, 56);
    assert.deepEqual(decoded!.installedApps, packet.installedApps);
    assert.equal(decoded!.declaredCreditsUnverified, true);
    assert.equal(decodeTravelPacketHash(encodeTravelPacketHash(packet))?.actNumber, 2);
  });

  it('round-trips unicode holder names, exact street schema fields, and rejects untrusted back URLs', () => {
    const unicodeHolder = 'Old Bram ⚓ · José · 李明';
    const rawHash = encodePassport({
      version: 1,
      id: 'pass-unicode-01',
      holderName: unicodeHolder,
      from: 'fraymus_street',
      to: 'harborblock',
      door: 'pier_1',
      back: 'https://street.fraymus.example/world',
      hour: 18,
      minuteOfDay: 1110,
      weather: 'rain',
      skills: { walking: 8, carrying: 5, driving: 4, talking: 9 },
      credits: 999999,
      extras: { badge: 'lantern-keeper' },
      trip: { id: 'legacy-hop-2', origin: 'first-street' },
    });
    assert.ok(rawHash.startsWith('#passport='));

    // Approved origin preserves back URL; unapproved origin drops back URL cleanly
    const approved = decodeCrossWorldPassport(rawHash, {
      approvedBackOrigins: ['https://street.fraymus.example'],
    });
    assert.ok(approved);
    assert.equal(approved!.holderName, unicodeHolder);
    assert.equal(approved!.id, 'pass-unicode-01');
    assert.equal(approved!.originWorld, 'fraymus_street');
    assert.equal(approved!.door, 'pier_1');
    assert.equal(approved!.back, 'https://street.fraymus.example/world');
    assert.equal(approved!.hour, 18);
    assert.equal(approved!.minuteOfDay, 1110);
    assert.equal(approved!.declaredCreditsUnverified, true);
    assert.deepEqual(approved!.extras, { badge: 'lantern-keeper' });
    assert.equal(approved!.trip, 'legacy-hop-2');
    assert.equal(decodeCrossWorldPassport(encodePassport({ credits: 0, trip: { hop: 2 } })), null);

    const blockedBack = decodeCrossWorldPassport(rawHash, {
      approvedBackOrigins: ['https://other.example'],
    });
    assert.ok(blockedBack);
    assert.equal(blockedBack!.back, undefined);
    assert.equal(blockedBack!.rejectedBackUrl, true);

    // JavaScript scheme back URL must always be dropped
    const jsScheme = encodePassport({
      holderName: 'Test',
      back: 'javascript:alert(1)',
      credits: 10,
    });
    const decodedJs = decodeCrossWorldPassport(jsScheme);
    assert.ok(decodedJs);
    assert.equal(decodedJs!.back, undefined);
    assert.equal(decodedJs!.rejectedBackUrl, true);
  });

  it('rejects malformed, invalid UTF-8, and oversized passport payloads cleanly', () => {
    assert.equal(decodePassport(''), null);
    assert.equal(decodePassport('#passport=!!!not-base64!!!'), null);
    assert.equal(decodePassport('#passport=' + 'A'.repeat(MAX_PASSPORT_RAW_LENGTH + 100)), null);
    // Invalid UTF-8 byte sequence (0xFF 0xFE) base64url encoded: "__4"
    assert.equal(decodePassport('#passport=__4'), null);
  });

  it('validates destination BEFORE fare mutation, enforces idempotent travelId, and rejects unconfigured destinations', () => {
    const duet = new DuetBoardwalkEngine();

    // Unconfigured destination MUST fail before charging 4 CR
    const unconfigured = duet.departOnCrossWorldFerry({
      destinationWorld: 'fraymus_city',
      holderName: 'Old Bram',
      playerCash: 650,
      glowingShells: 5,
      timeOfDay: 'dawn',
      weather: 'clear',
      actNumber: 2,
      skyEntropyLevel: 14,
      installedApps: [],
    });
    assert.equal(unconfigured.ok, false);
    assert.equal(unconfigured.fareCharged, 0);
    assert.equal(duet.getSnapshot().civicFerryTreasury, 0);
    assert.equal(duet.getSnapshot().crossingsCompleted, 0);

    // Reject javascript: or non-http destination URL registration
    assert.equal(duet.registerApprovedDestination('fraymus_city', 'javascript:alert(1)'), false);

    // Register approved destination explicitly
    assert.equal(
      duet.registerApprovedDestination('fraymus_city', 'https://fraymus-city.example/world'),
      true,
    );

    // Insufficient credits rejected cleanly
    const tooPoor = duet.departOnCrossWorldFerry({
      destinationWorld: 'fraymus_city',
      playerCash: 2,
      glowingShells: 0,
      timeOfDay: 'sunset',
      weather: 'clear',
      actNumber: 1,
      skyEntropyLevel: 14,
      installedApps: [],
    });
    assert.equal(tooPoor.ok, false);
    assert.equal(tooPoor.fareCharged, 0);
    assert.equal(duet.getSnapshot().civicFerryTreasury, 0);

    // Valid departure collects 4 credits into canonical civic-ferry account and returns verified navigationUrl
    const dep = duet.departOnCrossWorldFerry({
      destinationWorld: 'fraymus_city',
      holderName: 'Old Bram',
      travelId: 'trv.idempotent-001',
      playerCash: 650,
      glowingShells: 5,
      timeOfDay: 'dawn',
      weather: 'clear',
      clockMinute: 480,
      actNumber: 2,
      skyEntropyLevel: 28,
      installedApps: ['fray://jingle-studio'],
    });
    assert.equal(dep.ok, true);
    assert.equal(dep.idempotentReplay, false);
    assert.equal(dep.fareCharged, CROSSING_FERRY_FARE);
    assert.equal(dep.ferryAccount, CANONICAL_FERRY_ACCOUNT);
    assert.equal(dep.packet?.walletCredits, 0);
    assert.equal(dep.receipt?.walletAfterFare, 646);
    assert.equal(decodePassport(dep.passportHash!)?.trip, 'trv.idempotent-001');
    assert.equal(decodePassport(dep.passportHash!)?.credits, 0);
    assert.ok(dep.passportHash?.startsWith('#passport='));
    assert.ok(dep.navigationUrl?.startsWith('https://fraymus-city.example/world#passport='));
    assert.equal(duet.getSnapshot().civicFerryTreasury, 4);
    assert.equal(duet.getSnapshot().crossingsCompleted, 1);

    // Double-click / retry with SAME travelId must be idempotent: 0 additional fare charged!
    const retry = duet.departOnCrossWorldFerry({
      destinationWorld: 'fraymus_city',
      holderName: 'Old Bram',
      travelId: 'trv.idempotent-001',
      playerCash: 646,
      glowingShells: 5,
      timeOfDay: 'dawn',
      weather: 'clear',
      clockMinute: 480,
      actNumber: 2,
      skyEntropyLevel: 28,
      installedApps: ['fray://jingle-studio'],
    });
    assert.equal(retry.ok, true);
    assert.equal(retry.idempotentReplay, true);
    assert.equal(retry.fareCharged, 0);
    assert.equal(retry.navigationUrl, dep.navigationUrl);
    assert.equal(duet.getSnapshot().civicFerryTreasury, 4);
    assert.equal(duet.getSnapshot().crossingsCompleted, 1);

    // Round-trip via canonical #passport= URL and legacy migration URI JSON input
    const parsedFromHash = decodeCrossWorldPassport(dep.navigationUrl!);
    assert.ok(parsedFromHash);
    assert.equal(parsedFromHash!.walletCredits, 0);
    assert.equal(parsedFromHash!.holderName, 'Old Bram');
    assert.equal(parsedFromHash!.ferryAccount, CANONICAL_FERRY_ACCOUNT);

    const legacyStreetPassport = decodeCrossWorldPassport(
      `?passport=${encodeURIComponent(
        JSON.stringify({
          name: 'Old Bram',
          credits: 612,
          from: 'fraymus_street',
          weather: 'rain',
          minuteOfDay: 540,
        }),
      )}`,
    );
    assert.ok(legacyStreetPassport);
    assert.equal(legacyStreetPassport!.holderName, 'Old Bram');
    // Cash stays in the harbor: the declared 612 is never echoed back.
    assert.equal(legacyStreetPassport!.walletCredits, 0);
    assert.equal(legacyStreetPassport!.credits, 0);
    assert.equal(legacyStreetPassport!.originWorld, 'fraymus_street');
    assert.equal(legacyStreetPassport!.weather, 'rain');
    assert.equal(legacyStreetPassport!.clockMinute, 540);
  });

  it('never emits spendable aliases even if supplied in unknown fields; keeps narrative receipts', () => {
    const duet = new DuetBoardwalkEngine();
    duet.registerApprovedDestination('fraymus_city', 'https://fraymus-city.example/world');
    const extras = { keepYourReceipt: [{ id: 'key-14', paid: true }] };
    const departure = duet.departOnCrossWorldFerry({
      destinationWorld: 'fraymus_city', playerCash: 650, freeTransitActive: true,
      glowingShells: 1, timeOfDay: 'dawn', weather: 'clear', actNumber: 2,
      skyEntropyLevel: 14, installedApps: [], extras,
      extraFields: { credits: 900, walletCredits: 900, balance: 900, cash: 900,
        wallet: { credits: 900 }, passport: { credits: 900 }, coins: 99, glowingShells: 99, badge: 'keeper' },
    });
    assert.equal(departure.ok, true);
    assert.equal(departure.fareCharged, 0);
    assert.equal(departure.receipt?.walletAfterFare, 650);
    assert.equal(duet.getSnapshot().civicFerryTreasury, 0);
    const packet = { ...departure.packet!, walletCredits: 123456, glowingShells: 99,
      extraFields: { ...departure.packet!.extraFields, balance: 123456,
        wallet: { credits: 123456 }, passport: { credits: 123456 } } };
    for (const hash of [departure.passportHash!, departure.duetHash!,
      encodeCrossWorldPassportHash(packet), encodeTravelPacketHash(packet)]) {
      const raw = decodePassport(hash)!;
      assert.equal(raw.credits, 0);
      assert.equal(raw.walletCredits, 0);
      assert.equal(raw.glowingShells, 0);
      for (const alias of ['balance', 'cash', 'wallet', 'passport', 'coins']) {
        assert.equal(Object.hasOwn(raw, alias), false);
      }
      assert.equal(raw.badge, 'keeper');
      assert.deepEqual(raw.extras, extras);
    }
  });

  it('rejects malformed and oversized trips before charging; separate trips get distinct wire IDs', () => {
    const duet = new DuetBoardwalkEngine();
    duet.registerApprovedDestination('fraymus_city', 'https://fraymus-city.example/world');
    const input = {
      destinationWorld: 'fraymus_city' as const, playerCash: 650, glowingShells: 0,
      timeOfDay: 'dawn' as const, weather: 'clear' as const, actNumber: 2,
      skyEntropyLevel: 14, installedApps: [],
    };
    for (const invalid of [
      { trip: { id: 'test' } }, { trip: 'x'.repeat(41) }, { trip: 'bad space' }, { trip: '-bad' },
      { travelId: 'a', trip: 'b' }, { extras: { story: 'x'.repeat(4000) } },
    ]) {
      const blocked = duet.departOnCrossWorldFerry({ ...input, ...invalid });
      assert.equal(blocked.ok, false);
      assert.equal(blocked.fareCharged, 0);
    }
    assert.equal(duet.getSnapshot().civicFerryTreasury, 0);
    assert.equal(duet.getSnapshot().crossingsCompleted, 0);
    const first = duet.departOnCrossWorldFerry(input);
    const second = duet.departOnCrossWorldFerry({ ...input, playerCash: 646 });
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    const trip1 = decodePassport(first.passportHash!)?.trip;
    const trip2 = decodePassport(second.passportHash!)?.trip;
    assert.equal(trip1, first.receipt?.travelId);
    assert.ok(typeof trip1 === 'string' && trip1.length <= 40);
    assert.equal(trip2, second.receipt?.travelId);
    assert.ok(typeof trip2 === 'string' && trip2.length <= 40);
    assert.notEqual(trip1, trip2);
    assert.equal(duet.getSnapshot().civicFerryTreasury, 8);
    assert.equal(second.receipt?.walletAfterFare, 642);
  });

  it('creates unique canonical attempt IDs and strips unauthorized return addresses', () => {
    const ids = Array.from({ length: 1000 }, newTravelId);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every(id => /^[A-Za-z0-9][A-Za-z0-9._:-]{0,39}$/.test(id)));
    assert.equal(localPassportReturnUrl('http://127.0.0.1:5290/game?test=sample#fragment'), 'http://127.0.0.1:5290/game');
    assert.equal(localPassportReturnUrl('https://localhost:5290/'), 'https://localhost:5290/');
    for (const invalid of ['bad url', 'https://hosted.example/', 'http://localhost.evil.test/',
      'http://test:sample@localhost:5290/', 'file:///test']) {
      assert.equal(localPassportReturnUrl(invalid), null);
    }
    const duet = new DuetBoardwalkEngine();
    const { packet } = duet.createTravelPacket({
      walletCredits: 0, glowingShells: 0, timeOfDay: 'day', weather: 'clear',
      actNumber: 1, skyEntropyLevel: 1, installedApps: [],
      back: 'https://hosted.example/', extraFields: { back: 'https://hosted.example/', badge: 'test' },
    });
    assert.equal(packet.back, undefined);
    assert.equal(decodePassport(encodeCrossWorldPassportHash(packet))?.back, undefined);
    assert.equal(decodePassport(encodeCrossWorldPassportHash({ ...packet,
      back: 'http://localhost:5290/game?test=sample#fragment' }))?.back, 'http://localhost:5290/game');
  });

  it('resolves sea, ocean, shore, and beach aliases identically so agents never stall on place vocabulary', () => {
    assert.equal(resolveHarborPlaceAlias('sea'), 'beach');
    assert.equal(resolveHarborPlaceAlias('beach'), 'beach');
    assert.equal(resolveHarborPlaceAlias('walk to the sea'), 'beach');
    assert.equal(resolveHarborPlaceAlias('ocean shore'), 'beach');
    assert.equal(resolveHarborPlaceAlias('ferry pier'), 'ferry_pier');
  });

  it('preserves incoming Fraymus City citizen skills and unknown fields losslessly across outbound Chronos passports', () => {
    const incomingUrl = `?passport=${encodeURIComponent(
      JSON.stringify({
        name: 'Old Bram',
        credits: 640,
        from: 'fraymus_city',
        weather: 'clear',
        minuteOfDay: 495,
        skills: { walking: 7, carrying: 4, driving: 2, talking: 6 },
        factionBadge: 'harbor-guild',
        duetSessionNonce: 'fx-9912',
      }),
    )}`;

    const decoded = decodeCrossWorldPassport(incomingUrl);
    assert.ok(decoded);
    assert.deepEqual(decoded!.skills, { walking: 7, carrying: 4, driving: 2, talking: 6 });
    assert.equal(decoded!.extraFields?.factionBadge, 'harbor-guild');
    assert.equal(decoded!.extraFields?.duetSessionNonce, 'fx-9912');
    assert.equal(decoded!.minuteOfDay, 495);

    const duet = new DuetBoardwalkEngine();
    duet.registerApprovedDestination('fraymus_city', 'https://fraymus-city.example/');
    duet.recordImportedPassport(decoded!);
    const outbound = duet.departOnCrossWorldFerry({
      destinationWorld: 'fraymus_city',
      holderName: decoded!.holderName,
      // The local purse pays the fare; the passport's declared 640 never becomes spendable here.
      playerCash: 640,
      glowingShells: 3,
      timeOfDay: 'day',
      weather: 'clear',
      minuteOfDay: 525,
      actNumber: 2,
      skyEntropyLevel: 20,
      installedApps: [],
    });

    assert.equal(outbound.ok, true);
    assert.equal(outbound.fareCharged, CROSSING_FERRY_FARE);
    assert.equal(outbound.packet?.minuteOfDay, 525);

    const redecoded = decodeCrossWorldPassport(outbound.passportHash);
    assert.ok(redecoded);
    assert.equal(redecoded!.walletCredits, 0);
    assert.equal(outbound.receipt?.walletAfterFare, 636);
    assert.equal(redecoded!.minuteOfDay, 525);
    assert.deepEqual(redecoded!.skills, { walking: 7, carrying: 4, driving: 2, talking: 6 });
    assert.equal(redecoded!.extraFields?.factionBadge, 'harbor-guild');
    assert.equal(redecoded!.extraFields?.duetSessionNonce, 'fx-9912');
  });
  it('gates arrivals with the passport stamp: clean Island passes, tamper and replay reject, cash zeroed', () => {
    const seen = new Set<string>();
    const island = decodeTravelPacketHash(
      encodePassport({ format: 'fraymus-passport-v1', id: 'traveler-1', name: 'Islander', from: 'island', hour: 9, credits: 50, walletCredits: 50 }),
      { seenNonces: seen },
    );
    assert.ok(island, 'clean fraymus-passport-v1 from The Island still arrives');
    assert.equal(island!.credits, 0);
    assert.equal(island!.walletCredits, 0);

    const stamped = {
      format: 'fraymus-passport-v1', id: 'traveler-2', subject: 'traveler-2', name: 'Stamped',
      issuedMinute: 100, nonce: 'n-1', stamp: passportStamp('traveler-2', 100, 'n-1'), credits: 77, walletCredits: 77,
    };
    const first = decodeTravelPacketHash(encodePassport(stamped), { seenNonces: seen });
    assert.ok(first);
    assert.equal(first!.walletCredits, 0);
    assert.equal(first!.credits, 0);
    assert.equal(first!.extraFields?.nonce, undefined, 'stamp fields are not echoed onward');
    assert.equal(decodeTravelPacketHash(encodePassport(stamped), { seenNonces: seen }), null, 'replayed nonce rejected');
    assert.equal(decodeTravelPacketHash(encodePassport({ ...stamped, nonce: 'n-2' }), { seenNonces: new Set() }), null, 'tampered stamp rejected');
  });
  it('stamps departures: issuedMinute, nonce, stamp, receipt stamp; round trip passes, tamper and replay fail, sail home works', () => {
    const duet = new DuetBoardwalkEngine();
    duet.registerApprovedDestination('fraymus_city', 'https://fraymus-city.example/');
    const out = duet.departOnCrossWorldFerry({
      destinationWorld: 'fraymus_city', holderName: 'Stamp Tester', playerCash: 50, glowingShells: 0,
      timeOfDay: 'day', weather: 'clear', minuteOfDay: 600, actNumber: 1, skyEntropyLevel: 10, installedApps: [],
      issuedMinute: 123456, receiptStamp: 'abc12345',
    });
    assert.equal(out.ok, true);
    const wire = decodePassport(out.passportHash!)!;
    assert.equal(wire.issuedMinute, 123456);
    assert.equal(wire.nonce, out.receipt!.travelId);
    assert.equal(wire.subject, out.receipt!.passportId);
    assert.equal(wire.stamp, passportStamp(String(wire.subject), 123456, String(wire.nonce)));
    assert.equal(wire.receiptStamp, 'abc12345');
    assert.equal(wire.credits, 0);
    assert.equal(wire.walletCredits, 0);

    // Sail home: the stamped passport arrives back once, and only once.
    const seen = new Set<string>();
    const home = decodeTravelPacketHash(out.passportHash!, { seenNonces: seen });
    assert.ok(home, 'stamped departure passes verifyPassportPacket on arrival');
    assert.equal(home!.walletCredits, 0);
    assert.equal(home!.credits, 0);
    assert.equal(home!.receiptStamp, 'abc12345');
    assert.equal(decodeTravelPacketHash(out.passportHash!, { seenNonces: seen }), null, 'replayed nonce rejected');
    const tampered = encodePassport({ ...wire, issuedMinute: 123457 });
    assert.equal(decodeTravelPacketHash(tampered, { seenNonces: new Set() }), null, 'tampered stamp rejected');
  });
  it('names where a traveler came from: The New Land, Ouroboros City, and an unknown world as unknown, never as Harborblock Bay', () => {
    const from = (value: unknown) => decodeTravelPacketHash(encodePassport({ format: 'fraymus-passport-v1', name: 'Traveler', from: value }))!.originWorld;
    for (const v of ['the-new-land', 'the_new_land', 'newland', 'New Land']) assert.equal(from(v), 'the_new_land', v);
    for (const v of ['ouroboros:k7', 'ouroboros-city', 'Ouroboros City']) assert.equal(from(v), 'ouroboros_city', v);
    assert.equal(from('harbor-street'), 'fraymus_street', 'the Island still lands on First Street');
    assert.equal(from('fraymus_city'), 'fraymus_city');
    for (const v of ['harborblock', 'harborblock_bay', 'harbor']) assert.equal(from(v), 'harborblock_bay', v);
    for (const v of ['atlantis', 'island', 42]) assert.equal(from(v), 'unknown_world', String(v));
    assert.equal(decodeTravelPacketHash(encodePassport({ name: 'No origin' }))!.originWorld, 'mainland_metropolis');
    // A citizen record from another world rides through untouched.
    const citizen = { format: 'fraymus-citizen-v1', uid: 'the-new-land:reddawn', name: 'RedDawn' };
    assert.deepEqual(decodeTravelPacketHash(encodePassport({ name: 'RedDawn', from: 'the-new-land', extras: { citizen } }))!.extras, { citizen });
    const duet = new DuetBoardwalkEngine();
    assert.equal(duet.getApprovedDestination('the_new_land')?.configured, false);
    assert.equal(duet.registerApprovedDestination('ouroboros_city', 'http://127.0.0.1:5190/'), true);
    assert.equal(duet.registerApprovedDestination('unknown_world', 'http://127.0.0.1:9/'), false, 'nobody sails to an unknown world');
  });
});
