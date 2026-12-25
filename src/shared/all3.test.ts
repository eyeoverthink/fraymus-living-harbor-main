
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { EventLedger, LEDGER_CAP, hashChain, makeEvent } from "./eventLedger.ts";
import { advanceDirector, candidateFromEvent, hudOpacity, pickNextShot } from "./director.ts";
import { applyOfflineDouble, chooseShop, initialFirstStreet, makeFirstStreetThing, stageVisual, tickFirstStreet } from "./firstStreet.ts";
import { AFTER_STAMP, BASEMENT_SCENE } from "./keepYourReceiptCopy.ts";
import { passportStamp, verifyPassportPacket } from "./passportStamp.ts";
import { runReturnCatchup } from "./returnReceipt.ts";
import { openThings } from "./things.ts";
import { analyzePixels, blueprintFromPhoto } from "./photoBlueprint.ts";

describe("all 3 spine", () => {
  test("ledger dedupes and hash chain notices tampering", () => {
    const ledger = new EventLedger();
    const input = { minute: 10, actorId: "mina", actorName: "Mina", verb: "sold", placeId: "mina-shop", placeName: "Mina shop", caption: "Mina sold soup.", amount: 6 };
    ledger.append(input); ledger.append(input);
    assert.equal(ledger.events.length, 1);
    const tampered = [{ ...ledger.events[0], amount: 600 }];
    assert.notEqual(hashChain(ledger.events), hashChain(tampered));
  });

  test("CH00 picks focal money event and HUD fades", () => {
    const ev = makeEvent({ minute: 20, actorId: "mina", actorName: "Mina", verb: "sold", placeId: "mina-shop", placeName: "Mina shop", caption: "Mina sold soup to your double.", amount: 12, priority: 4, motion: 0.8 });
    const shot = pickNextShot([candidateFromEvent(ev)], [], 1000);
    assert.equal(shot.actorId, "mina");
    assert.equal(shot.spawnPlaceId, "mina-shop");
    assert.equal(hudOpacity("CH00", 0, 16000), 0);
    const a = advanceDirector({ current: null, startedAtMs: 0, history: [] }, [candidateFromEvent(ev)], 1000);
    assert.equal(a.changed, true);
  });

  test("14 First pools, builds, opens, emits real thing schema", () => {
    let s = initialFirstStreet(0);
    s = chooseShop(s, { shopType: "soup-counter", shopName: "Same As Yesterday", playerContribution: 30 }, 10).state;
    assert.match(stageVisual(s).signText, /30 \/ 120/);
    s = tickFirstStreet(s, 1440 * 5, "test-subject").state;
    assert.equal(s.stage, "open");
    const thing = makeFirstStreetThing(s);
    assert.equal(thing.format, "fraymus-thing-v1");
    assert.equal(thing.parts.shop.owner, "14-first-coop");
    assert.equal(thing.parts.goods[0].name, "Harbor Soup");
    assert.match(stageVisual(s).signText, /OPEN/);
  });

  test("return catchup is deterministic and guarantees a receipt", () => {
    const start = chooseShop(initialFirstStreet(0), { shopType: "jingle-booth", shopName: "Holes In Skin", playerContribution: 30 }, 10).state;
    const a = runReturnCatchup({ subject: "player-1", lastSeenMinute: 10, nowMinute: 1440 * 4, firstStreet: start });
    const b = runReturnCatchup({ subject: "player-1", lastSeenMinute: 10, nowMinute: 1440 * 4, firstStreet: start });
    assert.deepEqual(a.receiptLines, b.receiptLines);
    assert.equal(a.stamp, b.stamp);
    assert.equal(a.receiptLines[1], "WHILE YOU WERE GONE");
    assert.ok(a.physicalChange.length > 10);
    assert.equal(typeof a.skyMinute, "number");
    assert.ok(a.footer.length > 3);
    assert.equal(a.counterObject, a.waitingObject);
  });

  test("return catchup caps long absences", () => {
    const r = runReturnCatchup({ subject: "x", lastSeenMinute: 0, nowMinute: 999999, firstStreet: initialFirstStreet(0) });
    assert.equal(r.capped, true);
    assert.equal(r.elapsedMinutes, 7 * 1440);
  });

  test("ledger caps at 2000 events", () => {
    const ledger = new EventLedger();
    for (let i = 0; i < LEDGER_CAP + 5; i++) {
      ledger.append({ minute: i, actorId: "a", actorName: "A", verb: "lived", placeId: "pier-1", placeName: "Pier 1", caption: "Event " + i });
    }
    assert.equal(ledger.events.length, LEDGER_CAP);
    assert.equal(ledger.events[0].minute, 5);
  });

  test("basement scene script has all 5 beats", () => {
    assert.equal(BASEMENT_SCENE.length, 5);
    const text = JSON.stringify(BASEMENT_SCENE) + JSON.stringify(AFTER_STAMP);
    assert.match(text, /Same as yesterday\?/);
    assert.match(text, /holes in their skin/);
    assert.match(text, /FOR LEASE 0 \/ 120/);
    assert.match(text, /penciled almost right/);
    assert.match(text, /See you yesterday/);
    assert.equal(stageVisual(initialFirstStreet(0)).signText, "FOR LEASE 0 / 120");
  });

  test("double flip is warning gated and keeps the name", () => {
    let s = chooseShop(initialFirstStreet(0), { shopType: "soup-counter", shopName: "Same As Yesterday", playerContribution: 30 }, 10).state;
    s = tickFirstStreet(s, 1440 * 5, "flip-test").state;
    assert.equal(s.stage, "open");
    const warned = applyOfflineDouble(s, { lastSeenMinute: 1440 * 5, nowMinute: 1440 * 8, seed: "flip-test" });
    assert.equal(warned.state.shopType, "soup-counter");
    assert.ok(warned.state.flipWarningMinute != null);
    const flipped = applyOfflineDouble(warned.state, { lastSeenMinute: 1440 * 5, nowMinute: 1440 * 9, seed: "flip-test" });
    assert.notEqual(flipped.state.shopType, "soup-counter");
    assert.equal(flipped.state.shopName, "Same As Yesterday");
    assert.equal(flipped.state.flippedFrom, "soup-counter");
  });

  test("passport clean compat, tamper and replay rejection, cash zeroed", () => {
    const clean = verifyPassportPacket({ subject: "traveler-1", credits: 50, walletCredits: 50 });
    assert.equal(clean.ok, true);
    assert.equal(clean.walletCredits, 0);
    const seen = new Set<string>();
    const packet = { subject: "traveler-1", issuedMinute: 100, nonce: "n-1", stamp: passportStamp("traveler-1", 100, "n-1"), walletCredits: 99 };
    assert.equal(verifyPassportPacket(packet, seen).ok, true);
    assert.equal(verifyPassportPacket(packet, seen).reason, "replayed-nonce");
    assert.equal(verifyPassportPacket({ ...packet, nonce: "n-2" }, new Set()).reason, "tampered-stamp");
  });
  test("real openThings accepts the 14 First thing and the Ferry Desk kiosk", () => {
    let s = chooseShop(initialFirstStreet(0), { shopType: "lantern-repair", shopName: "Paper Moon", playerContribution: 10 }, 10).state;
    s = tickFirstStreet(s, 1440 * 6, "things-test").state;
    assert.equal(s.stage, "open");
    const shop = openThings(JSON.stringify(makeFirstStreetThing(s, { x: -12.6, z: 1.9, turn: 0 })));
    assert.deepEqual(shop.problems, []);
    assert.equal(shop.things.length, 1);
    assert.deepEqual(shop.things[0].place, { x: -12.6, z: 1.9, turn: 0 });

    const px = new Uint8ClampedArray(96 * 96 * 4).map((_, i) => [40, 90, 160, 255][i % 4]);
    const kiosk = blueprintFromPhoto(analyzePixels(px, 96, 96)).things[0];
    const opened = openThings(JSON.stringify(kiosk));
    assert.deepEqual(opened.problems, []);
    // The exact case that used to slip through: roof "gable" is not in openThings' words and drew flat.
    assert.equal(kiosk.parts.building.roof, "pointed");
    assert.ok(opened.things[0].solids.some((solid) => solid.make === "gable"));
  });
});

test("a night's receipt never prints the same line twice", () => {
  for (let i = 0; i < 200; i += 1) {
    const { receiptLines } = runReturnCatchup({ subject: `visitor-${i}`, lastSeenMinute: 1000, nowMinute: 2440, firstStreet: initialFirstStreet(1000) });
    assert.equal(new Set(receiptLines).size, receiptLines.length, receiptLines.join(" / "));
  }
});
