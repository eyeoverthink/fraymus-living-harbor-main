import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { EventLedger } from "./eventLedger.ts";
import { chooseShop, stageVisual } from "./firstStreet.ts";
import { FIRST_STREET_SAVE_KEY, freshFirstStreetSave, readFirstStreetSave, writeFirstStreetSave } from "./firstStreetSave.ts";
import { bridgeEvents, liveFirstStreetEvents, returnPass, sleepToTomorrow } from "./harborSpine.ts";

describe("harbor spine wiring", () => {
  test("save round-trips and refuses junk", () => {
    const save = freshFirstStreetSave(100, "subject-1");
    save.firstStreet = chooseShop(save.firstStreet, { shopType: "soup-counter", shopName: "Corner Seat", playerContribution: 30 }, 110).state;
    save.lastSeenMinute = 120;
    const back = readFirstStreetSave(writeFirstStreetSave(save), 999, "other");
    assert.equal(back.subject, "subject-1");
    assert.equal(back.firstStreet.pooled, 30);
    assert.equal(stageVisual(back.firstStreet).signText, "FOR LEASE 30 / 120");
    assert.equal(readFirstStreetSave("{not json", 5, "s").firstStreet.stage, "vacant");
    assert.equal(readFirstStreetSave(JSON.stringify({ version: 1, firstStreet: { stage: "haunted", shopType: "casino" } }), 5, "s").firstStreet.stage, "vacant");
    assert.equal(FIRST_STREET_SAVE_KEY, "harborblock_first_street_v1");
  });

  test("short absence ticks quietly, 30 minutes or more prints a receipt", () => {
    const save = { ...freshFirstStreetSave(1000, "p"), lastSeenMinute: 1000 };
    const quiet = returnPass(save, 1020);
    assert.equal(quiet.receipt, null);
    assert.equal(quiet.save.lastSeenMinute, 1020);
    const back = returnPass(save, 1040);
    assert.ok(back.receipt);
    assert.equal(back.receipt!.receiptLines[1], "WHILE YOU WERE GONE");
    assert.equal(back.save.firstStreet.flipWarningMinute, null);
    assert.equal(typeof back.skyMinute, "number");
  });

  test("Sleep to Tomorrow is deterministic and builds the shop forward", () => {
    let save = freshFirstStreetSave(0, "sleeper");
    save.firstStreet = chooseShop(save.firstStreet, { shopType: "jingle-booth", shopName: "Brass Key Radio", playerContribution: 30 }, 10).state;
    save.lastSeenMinute = 10;
    const a = sleepToTomorrow(save, 10);
    const b = sleepToTomorrow(save, 10);
    assert.equal(a.save.sleepOffsetMinutes, 1440);
    const ra = returnPass(a.save, a.nowMinute), rb = returnPass(b.save, b.nowMinute);
    assert.deepEqual(ra.receipt!.receiptLines, rb.receipt!.receiptLines);
    assert.notEqual(ra.save.firstStreet.pooled, 30); // Mina, Pi and the double pooled overnight
    let s = ra.save;
    for (let day = 0; day < 4; day++) { const n = sleepToTomorrow(s, s.lastSeenMinute!); s = returnPass(n.save, n.nowMinute).save; }
    assert.equal(s.firstStreet.stage, "open");
  });

  test("capped absence does not keep simulating past seven days", () => {
    const save = { ...freshFirstStreetSave(0, "gone"), lastSeenMinute: 0 };
    const r = returnPass(save, 30 * 1440);
    assert.equal(r.receipt!.capped, true);
    assert.equal(r.save.firstStreet.lastTickMinute, 30 * 1440);
  });

  test("bridge dedupes through the ledger and live 14 First shows up while pooling", () => {
    const ledger = new EventLedger();
    const seen = new Map<string, number>();
    const src = {
      pierBoard: [{ id: "r1", routeName: "Harbor Ferry", destination: "Mainland", scheduledMinute: 600, status: "BOARDING" }],
      streetLedger: [{ id: 1, at: 12, from: "mina", to: "town", amount: 6, reason: "Mina sold soup." }],
      receipts: [{ id: "rc1", shopName: "Mina's Dusk Soup", item: "Clam Soup", amount: 6, issuedBy: "cartoon_you", dayNumber: 1, timeLabel: "09:15 PM" }],
    };
    ledger.appendMany(bridgeEvents(src, 5000, seen));
    ledger.appendMany(bridgeEvents(src, 5001, seen));
    assert.equal(ledger.events.length, 3);
    const pooling = chooseShop(freshFirstStreetSave(0, "x").firstStreet, { shopType: "soup-counter", shopName: "A", playerContribution: 0 }, 0).state;
    assert.equal(liveFirstStreetEvents(pooling, 50)[0].placeId, "14-first");
  });
});
