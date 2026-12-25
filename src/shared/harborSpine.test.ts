import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { EventLedger } from "./eventLedger.ts";
import { chooseShop, stageVisual } from "./firstStreet.ts";
import { FIRST_STREET_SAVE_KEY, freshFirstStreetSave, readFirstStreetSave, writeFirstStreetSave } from "./firstStreetSave.ts";
import { bridgeEvents, liveFirstStreetEvents, returnPass, sleepToTomorrow, streetCaption } from "./harborSpine.ts";
import { phoneTextForEvent, phoneTextsFor, MAX_TEXTS_PER_PASS } from "./harborPhone.ts";
import { POOLING_PHONE, DOUBLE_FLIP } from "./keepYourReceiptCopy.ts";
import { tickFirstStreet, applyOfflineDouble } from "./firstStreet.ts";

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
  test("street bookkeeping never reaches CH 00 as raw text", () => {
    assert.equal(streetCaption({ from: "mateo", to: "held", amount: 20, reason: "Escrow hold for show" }), "Mateo ordered a radio show from the studio.");
    assert.equal(streetCaption({ from: "held", to: "town", amount: 5, reason: "Studio fee for radio show" }), null);
    assert.equal(streetCaption({ from: "owner-grant", to: "town", amount: 500, reason: "Opening town treasury" }), null);
    assert.equal(streetCaption({ from: "held", to: "nyx", amount: 8, reason: "Radio host pay" }), "Nyx got paid for hosting the radio show.");
    const ev = bridgeEvents({ streetLedger: [{ id: 9, at: 5, from: "mateo", to: "held", amount: 20, reason: "Escrow hold for show" }, { id: 10, at: 6, from: "held", to: "town", amount: 5, reason: "Studio fee for radio show" }] }, 100);
    assert.equal(ev.length, 1);
    assert.ok(!/escrow|fee/i.test(ev[0].caption));
  });

  test("phone texts come from phone-tagged ledger events with the pack's copy", () => {
    let s = chooseShop(freshFirstStreetSave(0, "t").firstStreet, { shopType: "soup-counter", shopName: "Corner Seat", playerContribution: 30 }, 0);
    assert.equal(s.events.map(phoneTextForEvent).filter(Boolean).length, 0, "your own pick and 30 need no text back");
    const day = tickFirstStreet(s.state, 1440 * 6, "t");
    const texts = day.events.map(phoneTextForEvent).filter(Boolean);
    for (const line of [POOLING_PHONE.minaPooled, POOLING_PHONE.piPooled, POOLING_PHONE.doublePooled, POOLING_PHONE.leased, POOLING_PHONE.framed, POOLING_PHONE.signed, POOLING_PHONE.open]) {
      assert.ok(texts.includes(line), line);
    }
    assert.ok(phoneTextsFor(day.events).length <= MAX_TEXTS_PER_PASS);
    const warn = applyOfflineDouble(day.state, { lastSeenMinute: 1440 * 6, nowMinute: 1440 * 9, seed: "t" });
    assert.equal(phoneTextForEvent(warn.events[0]), `${DOUBLE_FLIP.warning} ${DOUBLE_FLIP.warningMina}`);
    const back = returnPass({ ...freshFirstStreetSave(0, "r"), lastSeenMinute: 0 }, 100);
    assert.ok(back.events.some((e) => phoneTextForEvent(e)?.startsWith("Unknown number: Welcome back.")));
  });
});

describe("bridge: Keep Your Receipt beats, phone texts, live transit", () => {
  test("a story beat and friends' texts become ledger inputs; the spine's own texts do not", async () => {
    const { bridgeEvents, seedSeenFromLedger } = await import("./harborSpine.ts");
    const { makeEvent } = await import("./eventLedger.ts");
    const src = {
      krBeat: "mina_soup_and_key",
      phoneFriends: [{
        id: "sora", shortName: "Sora",
        messages: [
          { id: "m1", sender: "friend", text: "Ferry at six?" },
          { id: "m2", sender: "player", text: "Yes" },
          { id: "m-harbor-abc", sender: "friend", text: "14 First Street is pooling." },
        ],
      }],
    };
    const seen = new Map<string, number>();
    const out = bridgeEvents(src, 5000, seen);
    assert.deepEqual(out.map((e) => e.verb), ["story-beat", "texted"]);
    assert.equal(out[0].placeId, "mina-shop");
    assert.match(out[1].caption, /Sora texted you: "Ferry at six\?"/);
    // After a reload the same beat and text keep their minute, so their ids match and the ledger dedupes.
    const reloaded = new Map<string, number>();
    seedSeenFromLedger(out.map((e) => makeEvent(e)), reloaded);
    const again = bridgeEvents(src, 9000, reloaded);
    assert.deepEqual(again.map((e) => makeEvent(e).id), out.map((e) => makeEvent(e).id));
  });

  test("a ferry under way and a phone cab ride are live CH 00 candidates", async () => {
    const { liveTransitEvents } = await import("./harborSpine.ts");
    const none = liveTransitEvents({ ferries: [{ id: "f", label: "Dusk Ferry", docked: true, originName: "A", destinationName: "B" }], activeRide: null }, 100);
    assert.equal(none.length, 0);
    const live = liveTransitEvents({
      ferries: [{ id: "f", label: "Dusk Ferry", docked: false, originName: "Pier 1", destinationName: "the fjord" }],
      activeRide: { id: "r", serviceName: "Harbor Cab", destinationName: "First Street", carX: 2, carZ: 13.6, phase: "riding" },
    }, 100);
    assert.deepEqual(live.map((e) => e.actorId), ["ferry", "cab"]);
    assert.equal(live[1].placeId, "14-first");
  });
});

test("sleeping night by night always shows the scaffold before the shop opens", () => {
  for (const start of [10, 300, 700, 1100, 1430]) {
    let s = freshFirstStreetSave(start, "sleeper");
    s = { ...s, lastSeenMinute: start, firstStreet: { ...s.firstStreet, stage: "pooling", pooled: 30 } };
    const stages: string[] = [];
    for (let night = 0; night < 7; night++) {
      const slept = sleepToTomorrow(s, s.lastSeenMinute!);
      s = returnPass(slept.save, slept.nowMinute).save;
      // The minutes right after waking change nothing: the stage stays long enough to be looked at.
      const after = returnPass(s, slept.nowMinute + 5).save;
      assert.equal(after.firstStreet.stage, s.firstStreet.stage);
      stages.push(s.firstStreet.stage);
    }
    assert.ok(stages.includes("framed"), stages.join());
    assert.equal(stages.at(-1), "open", stages.join());
  }
});
