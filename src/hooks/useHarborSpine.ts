// The All-3 spine, wired: event ledger, CH 00 director, 14 First Street, return receipt, Chronos sky,
// Ferry Desk stamps. Decisions come from src/shared; DioramaEngine only gets its three hooks
// (focusCamera, renderStageVisual, setSkyMinute) plus the existing thing import for stamped places.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { DioramaEngine } from '../game/DioramaEngine';
import type { HudSnapshot } from '../game/types';
import { minuteOfDayToSkyPhase } from '../game/transitClock';
import {
  EventLedger,
  loadLedgerIndexedDB,
  minuteOfDay,
  saveLedgerIndexedDB,
  type HarborEventInput,
} from '../shared/eventLedger.ts';
import {
  advanceDirector,
  candidatesFromLedger,
  hudOpacity,
  type DirectorState,
  type Shot,
} from '../shared/director.ts';
import { chooseShop, makeFirstStreetThing, stageVisual, type ShopType } from '../shared/firstStreet.ts';
import {
  FIRST_STREET_SAVE_KEY,
  harborMinute,
  readFirstStreetSave,
  writeFirstStreetSave,
  type FirstStreetSave,
} from '../shared/firstStreetSave.ts';
import { bridgeEvents, liveFirstStreetEvents, liveTransitEvents, returnPass, seedSeenFromLedger, sleepToTomorrow } from '../shared/harborSpine.ts';
import { nextLot, outpostFromBlueprint } from '../shared/fjordPlace.ts';
import { FIRST_STREET_THING_PLACE, ferryDeskKioskPlace, harborPlace, markSpinePlaced } from '../shared/harborPlaces.ts';
import { CH00_CAPTIONS, FERRY_DESK_DROP } from '../shared/keepYourReceiptCopy.ts';
import { blueprintFromPhotoBlob, type PhotoBlueprint } from '../shared/photoBlueprint.ts';
import type { ReturnResult } from '../shared/returnReceipt.ts';
import { phoneTextsFor } from '../shared/harborPhone.ts';
import { setReceiptStampSource } from '../shared/receiptStamp.ts';
import { chargeSavedCity } from '../shared/walletSave.ts';
import { SAVE_STORAGE_KEY } from '../game/worldLogic.ts';

const SUBJECT_KEY = 'harborblock_subject_v1';
const DIRECTOR_TICK_MS = 500;
const HARBOR_TICK_MS = 5000;
const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

function localSubject(visitorId?: string | null): string {
  if (visitorId) return visitorId.slice(0, 80);
  try {
    const kept = window.localStorage.getItem(SUBJECT_KEY);
    if (kept) return kept;
    const made = `local-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(SUBJECT_KEY, made);
    return made;
  } catch {
    return 'local-guest';
  }
}

export type HarborSpine = ReturnType<typeof useHarborSpine>;

export function useHarborSpine(
  engineRef: RefObject<DioramaEngine | null>,
  opts: { hud: HudSnapshot; phase: string; visitorId?: string | null },
) {
  const { hud, phase } = opts;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const subject = useRef(localSubject(opts.visitorId)).current;
  const saveRef = useRef<FirstStreetSave>(
    readFirstStreetSave(
      typeof window === 'undefined' ? null : window.localStorage.getItem(FIRST_STREET_SAVE_KEY),
      harborMinute(Date.now(), 0),
      subject,
    ),
  );
  const ledgerRef = useRef(new EventLedger());
  const ledgerDirty = useRef(false);
  const ledgerReady = useRef(false);
  const directorRef = useRef<DirectorState>({ current: null, startedAtMs: 0, history: [] });
  const lastInputMs = useRef(Date.now());
  const bridgeSeen = useRef(new Map<string, number>());
  const counterObjectRef = useRef<string | null>(null);
  const skyPhaseRef = useRef<string | null>(null);
  // A sky the player typed into the prompt rules for the rest of the session; Chronos stops repainting it.
  const skyLockedRef = useRef(false);

  const [firstStreet, setFirstStreet] = useState(saveRef.current.firstStreet);
  const [shot, setShot] = useState<Shot | null>(null);
  const [hudAlpha, setHudAlpha] = useState(1);
  const [receipt, setReceipt] = useState<ReturnResult | null>(null);

  const now = () => harborMinute(Date.now(), saveRef.current.sleepOffsetMinutes);

  const persist = useCallback((next: FirstStreetSave) => {
    saveRef.current = next;
    setFirstStreet(next.firstStreet);
    try {
      window.localStorage.setItem(FIRST_STREET_SAVE_KEY, writeFirstStreetSave(next));
    } catch {
      /* private mode: the harbor still runs, it just forgets on reload */
    }
  }, []);

  // New ledger events tagged "phone" also arrive as texts in the existing phone thread.
  const appendEvents = useCallback((events: HarborEventInput[]) => {
    if (!events.length) return;
    const known = new Set(ledgerRef.current.events.map((e) => e.id));
    const added = ledgerRef.current.appendMany(events).filter((e) => !known.has(e.id));
    if (!added.length) return;
    ledgerDirty.current = true;
    const engine = engineRef.current;
    if (engine && ledgerReady.current) {
      for (const t of phoneTextsFor(added)) engine.receiveHarborText(t.key, t.text);
    }
  }, [engineRef]);

  const flushLedger = useCallback(() => {
    if (!ledgerReady.current || !ledgerDirty.current) return;
    ledgerDirty.current = false;
    void saveLedgerIndexedDB(ledgerRef.current).catch(() => {
      ledgerDirty.current = true;
    });
  }, []);

  const applySky = useCallback((minute: number, force = false) => {
    const engine = engineRef.current;
    if (!engine || skyLockedRef.current || hudRef.current.keepReceipt.active) return;
    const phaseNow = minuteOfDayToSkyPhase(minuteOfDay(minute));
    if (!force && phaseNow === skyPhaseRef.current) return;
    skyPhaseRef.current = phaseNow;
    engine.setSkyMinute(minuteOfDay(minute));
  }, [engineRef]);

  // 14 First Street on screen: the dressed storefront always, and once it opens, the shop itself as a
  // fraymus-thing-v1 through the normal thing import (it then lives on the visitor's shelf).
  const showStreet = useCallback((forceThing = false) => {
    const engine = engineRef.current;
    if (!engine) return;
    const save = saveRef.current;
    const fs = save.firstStreet;
    engine.renderStageVisual({ ...stageVisual(fs), counterObject: counterObjectRef.current });
    engine.showOutposts(save.blueprints.flatMap((b) => (b.outpost ? [b.outpost] : [])));
    if (fs.stage === 'open' && (forceThing || save.openThingShop !== fs.shopType)) {
      const thing = makeFirstStreetThing(fs, FIRST_STREET_THING_PLACE);
      void engine
        .importGlbFile(new File([JSON.stringify(markSpinePlaced(thing))], '14-first-street.json', { type: 'application/json' }), 'prop', false)
        .then(() => persist({ ...saveRef.current, openThingShop: fs.shopType }))
        .catch((err) => console.warn('[14 First] the open shop could not be placed', err));
    }
  }, [engineRef, persist]);

  // The load and return pass: 30 Chronos minutes away or more prints a receipt and leaves an object.
  const runReturn = useCallback((nowMinute: number) => {
    const pass = returnPass(saveRef.current, nowMinute);
    appendEvents(pass.events);
    if (pass.receipt) {
      counterObjectRef.current = pass.receipt.counterObject;
      setReceipt(pass.receipt);
    }
    persist(pass.save);
    showStreet();
    applySky(pass.receipt ? pass.skyMinute : nowMinute, !!pass.receipt);
    flushLedger();
  }, [appendEvents, applySky, flushLedger, persist, showStreet]);

  // Load: ledger from IndexedDB, then the return pass against the saved lastSeenMinute.
  useEffect(() => {
    let cancelled = false;
    loadLedgerIndexedDB()
      .catch(() => new EventLedger())
      .then((loaded) => {
        if (cancelled) return;
        // Anything appended before the load finished joins the saved history.
        loaded.appendMany(ledgerRef.current.events);
        ledgerRef.current = loaded;
        seedSeenFromLedger(loaded.events, bridgeSeen.current);
        // Departing passports carry hashChain(ledger) as their receipt stamp.
        setReceiptStampSource(() => ledgerRef.current.events);
        ledgerReady.current = true;
        runReturn(now());
      });
    // The shelf restores kept things asynchronously; re-place the open shop once so a copy restored
    // from the shelf and a copy placed now do not stand on the same lot twice.
    const heal = window.setTimeout(() => {
      if (saveRef.current.firstStreet.stage === 'open') showStreet(true);
    }, 6000);
    return () => {
      cancelled = true;
      window.clearTimeout(heal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving: remember the Chronos minute; coming back after 30 or more runs the return pass.
  useEffect(() => {
    const leave = () => {
      persist({ ...saveRef.current, lastSeenMinute: now() });
      flushLedger();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') leave();
      else if (ledgerReady.current) runReturn(now());
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flushLedger, persist, runReturn]);

  // Harbor tick: 14 First Street keeps its own time, existing happenings flow into the ledger, the sky follows.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!ledgerReady.current || document.hidden) return;
      const minute = now();
      const h = hudRef.current;
      appendEvents(
        bridgeEvents(
          {
            pierBoard: h.transit.pierBoard,
            streetLedger: h.streetEconomy.recentLedger,
            receipts: h.keepReceipt.receipts,
            krBeat: h.keepReceipt.active ? h.keepReceipt.beat : undefined,
            phoneFriends: h.phone.friends,
          },
          minute,
          bridgeSeen.current,
        ),
      );
      const before = saveRef.current.firstStreet.stage;
      runReturn(minute);
      if (saveRef.current.firstStreet.stage !== before) flushLedger();
    }, HARBOR_TICK_MS);
    const flush = window.setInterval(flushLedger, 10000);
    return () => {
      window.clearInterval(id);
      window.clearInterval(flush);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appendEvents, flushLedger, runReturn]);

  // Input resets the CH 00 fade clock.
  useEffect(() => {
    const touch = () => {
      lastInputMs.current = Date.now();
    };
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, touch));
  }, []);

  // CH 00 director, every 500 ms: ledger plus live 14 First, one shot, one caption line.
  useEffect(() => {
    const id = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine || phaseRef.current !== 'title' || hudRef.current.homeTv.channel !== 0) {
        setHudAlpha(1);
        return;
      }
      const nowMs = Date.now();
      const h = hudRef.current;
      const live = [
        ...liveFirstStreetEvents(saveRef.current.firstStreet, now()),
        ...liveTransitEvents({ ferries: h.transit.ferries, activeRide: h.phone.activeRide }, now()),
      ];
      const step = advanceDirector(directorRef.current, candidatesFromLedger(ledgerRef.current.events, live), nowMs);
      directorRef.current = step.state;
      engine.focusCamera(step.shot.placeId, step.shot.actorId);
      if (step.changed) setShot(step.shot);
      setHudAlpha(hudOpacity('CH00', lastInputMs.current, nowMs));
    }, DIRECTOR_TICK_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineRef]);

  /** Step off the ferry: the act starts where the shot was, facing its actor or sign. */
  const stepOff = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const current = directorRef.current.current;
    engine.startActOne();
    if (current) engine.focusCamera(current.spawnPlaceId, current.spawnFacingId, true);
  }, [engineRef]);

  /** Basement scene, beat 5: pick the shop, put credits in, stamp it. */
  // The credits put in come out of the player's real wallet first; the ledger event shows the same amount.
  const stampShopChoice = useCallback((shopType: ShopType, shopName: string, contribution: number): { ok: boolean; error?: string } => {
    const engine = engineRef.current;
    const fs = saveRef.current.firstStreet;
    if (fs.stage !== 'vacant' && fs.stage !== 'pooling') return { ok: false, error: '14 First Street already has a shop.' };
    const amount = Math.max(0, Math.round(contribution));
    if (amount > 0) {
      const cash = Math.floor(hudRef.current.cash);
      if (!engine || !engine.spendCredits(amount)) {
        return { ok: false, error: `You have ${cash} credits. Put in less, or just pick.` };
      }
      // Charge the same city save the wallet already lives in, so a reload can't refund the contribution.
      try {
        const charged = chargeSavedCity(window.localStorage.getItem(SAVE_STORAGE_KEY), amount);
        if (charged) window.localStorage.setItem(SAVE_STORAGE_KEY, charged);
      } catch {
        /* private mode: no saved city to refund from either */
      }
    }
    const minute = now();
    const result = chooseShop(fs, { shopType, shopName, playerContribution: amount }, minute);
    appendEvents(result.events);
    persist({ ...saveRef.current, firstStreet: result.state, lastSeenMinute: minute });
    showStreet();
    flushLedger();
    return { ok: true };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appendEvents, engineRef, flushLedger, persist, showStreet]);

  /** Test hook: harbor time moves a whole day, then the return pass runs and prints its receipt. */
  const sleepUntilTomorrow = useCallback(() => {
    const slept = sleepToTomorrow(saveRef.current, now());
    persist(slept.save);
    runReturn(slept.nowMinute);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persist, runReturn]);

  useEffect(() => {
    const w = window as unknown as { harborSleepToTomorrow?: () => void };
    w.harborSleepToTomorrow = sleepUntilTomorrow;
    return () => {
      delete w.harborSleepToTomorrow;
    };
  }, [sleepUntilTomorrow]);

  /** Ferry Desk: read a photo into a blueprint. The photo itself is never stored. */
  const readPhoto = useCallback(async (file: File): Promise<{ ok: true; blueprint: PhotoBlueprint } | { ok: false; error: string }> => {
    if (!file.type.startsWith('image/')) return { ok: false, error: FERRY_DESK_DROP.errors.notImage };
    if (file.size > MAX_PHOTO_BYTES) return { ok: false, error: FERRY_DESK_DROP.errors.tooBig };
    try {
      return { ok: true, blueprint: await blueprintFromPhotoBlob(file, 'CH08') };
    } catch {
      return { ok: false, error: FERRY_DESK_DROP.errors.unreadable };
    }
  }, []);

  /** Ferry Desk: stamp the blueprint's kiosk onto a CH 08 lot and keep only the blueprint. */
  const stampBlueprint = useCallback(async (bp: PhotoBlueprint) => {
    const engine = engineRef.current;
    if (!engine) return false;
    const save = saveRef.current;
    const kiosk = bp.things[0];
    const lot = nextLot(save.blueprints, bp.id);
    const placed = {
      ...kiosk,
      parts: { ...kiosk.parts, place: ferryDeskKioskPlace(lot, kiosk.parts.place.turn) },
    };
    // Four lots: a new stamp takes the place of whatever stood on its lot, kiosk and all.
    const evicted = save.blueprints.filter((b) => b.id !== bp.id && b.outpost?.lot === lot);
    for (const old of evicted) engine.removeGlbAsset(`thing-${old.id}-kiosk`);
    await engine.importGlbFile(new File([JSON.stringify(markSpinePlaced(placed))], `${bp.id}.json`, { type: 'application/json' }), 'prop', false);
    const minute = now();
    persist({
      ...saveRef.current,
      blueprints: [
        ...saveRef.current.blueprints
          .filter((b) => b.id !== bp.id)
          .map((b) => (evicted.includes(b) ? { ...b, outpost: undefined } : b)),
        { id: bp.id, name: bp.name, channel: bp.channel, palette: bp.palette, receiptLines: bp.receiptLines, outpost: outpostFromBlueprint(bp, lot) },
      ].slice(-12),
    });
    showStreet();
    ledgerRef.current.append({
      minute, actorId: 'ferry-desk', actorName: 'Ferry Desk', verb: 'stamped',
      placeId: 'ch08-fjord', placeName: 'CH 08 Fjord', caption: CH00_CAPTIONS.blueprint,
      priority: 3, motion: 0.4, tags: ['blueprint'], evidence: bp.id,
    });
    ledgerDirty.current = true;
    flushLedger();
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineRef, flushLedger, persist, showStreet]);

  const lockSky = useCallback(() => {
    skyLockedRef.current = true;
  }, []);

  return {
    firstStreet,
    receipt,
    dismissReceipt: () => setReceipt(null),
    ch00: {
      caption: shot?.caption ?? CH00_CAPTIONS.ferry,
      placeName: shot ? shot.placeName || harborPlace(shot.placeId).name : harborPlace('pier-1').name,
      hudAlpha,
      onStepOff: stepOff,
    },
    stampShopChoice,
    sleepUntilTomorrow,
    readPhoto,
    stampBlueprint,
    lockSky,
  };
}
