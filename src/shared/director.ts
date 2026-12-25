// src/shared/director.ts
// CH 00 Living Harbor Auto-Director: scores ledger & live world events, holds shots 6/8/10s, fades chrome on idle, spawns player on 'Step off the ferry'.

import type { LedgerEvent } from './eventLedger.ts';

export interface HarborShot {
  placeId: string;
  actorId?: string;
  caption: string;
  priorityScore: number;
  holdSeconds: number;
  spawnPlaceId: string;
}

export interface DirectorState {
  currentShot: HarborShot | null;
  shotElapsedSec: number;
  idleSec: number;
  hudOpacity: number;
  lastWatchedKey: string | null;
}

export class LivingHarborDirector {
  private lastShotTime = 0;
  private watchedHistory = new Map<string, number>();

  public pickBestShot(events: readonly LedgerEvent[], liveActors: readonly { id: string; placeId: string; name: string }[]): HarborShot {
    const now = Date.now();
    
    // Default fallback shot if ledger is quiet
    const fallback: HarborShot = {
      placeId: 'ferry_slip',
      caption: 'Chronos Ferry docking at Pier 1 · The harbor wakes up slow.',
      priorityScore: 10,
      holdSeconds: 8,
      spawnPlaceId: 'ferry_slip',
    };

    if (events.length === 0 && liveActors.length === 0) {
      return fallback;
    }

    let bestShot = fallback;
    let maxScore = -9999;

    // Score live actors & recent events
    for (const actor of liveActors) {
      const historyKey = `actor:${actor.id}`;
      const lastWatched = this.watchedHistory.get(historyKey) || 0;
      const repeatDecay = (now - lastWatched) < 90000 ? -50 : 20;
      const score = 40 + repeatDecay;

      if (score > maxScore) {
        maxScore = score;
        bestShot = {
          placeId: actor.placeId,
          actorId: actor.id,
          caption: `${actor.name} is watching the harbor tide at ${actor.placeId}.`,
          priorityScore: score,
          holdSeconds: 8,
          spawnPlaceId: actor.placeId,
        };
      }
    }

    for (const ev of events.slice(-10)) {
      const historyKey = `event:${ev.id}`;
      const lastWatched = this.watchedHistory.get(historyKey) || 0;
      const repeatDecay = (now - lastWatched) < 90000 ? -60 : 30;
      const costBonus = ev.cost ? Math.min(30, ev.cost * 0.5) : 10;
      const score = 25 + costBonus + repeatDecay;

      if (score > maxScore) {
        maxScore = score;
        const place = (ev.payload.placeId as string) || '14_first_street';
        bestShot = {
          placeId: place,
          actorId: ev.actorId,
          caption: `Ledger Event: ${ev.action.toUpperCase()} (${ev.payload.reason || 'Civic Activity'})`,
          priorityScore: score,
          holdSeconds: 10,
          spawnPlaceId: place,
        };
      }
    }

    return bestShot;
  }

  public advanceDirector(
    state: DirectorState,
    dtSec: number,
    events: readonly LedgerEvent[],
    liveActors: readonly { id: string; placeId: string; name: string }[],
  ): { nextState: DirectorState; changedShot: boolean } {
    let elapsed = state.shotElapsedSec + dtSec;
    let idle = state.idleSec + dtSec;
    let shot = state.currentShot;
    let changedShot = false;

    if (!shot || elapsed >= shot.holdSeconds) {
      shot = this.pickBestShot(events, liveActors);
      elapsed = 0;
      changedShot = true;
      this.watchedHistory.set(`${shot.placeId}:${shot.actorId || 'none'}`, Date.now());
    }

    // Fade chrome to 0 between 12s - 15s idle
    let hudOpacity = 1.0;
    if (idle >= 12) {
      hudOpacity = Math.max(0, 1.0 - (idle - 12) / 3.0);
    }

    return {
      nextState: {
        currentShot: shot,
        shotElapsedSec: elapsed,
        idleSec: idle,
        hudOpacity,
        lastWatchedKey: shot.placeId,
      },
      changedShot,
    };
  }

  public resetIdle(state: DirectorState): DirectorState {
    return {
      ...state,
      idleSec: 0,
      hudOpacity: 1.0,
    };
  }
}
