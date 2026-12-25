// Deterministic Sky Prompt SceneOps Planner & Revision/Replay Audit Ledger.
// Translates natural-language Sky Prompts into previewable, validated SceneOps diffs
// with ZERO eval, ZERO dynamic code execution, and explicit user apply + audit trail.

import { parseWorldPrompt } from './worldPromptParser.ts';
import type { BoatKind, SeasonType, ShopKind, TimeOfDay, TreeKind, WeatherType } from './types.ts';
import type { CityId } from './multiCityWorld.ts';

export type SceneOp =
  | {
      kind: 'set_climate';
      city: CityId;
      weather?: WeatherType;
      timeOfDay?: TimeOfDay;
      season?: SeasonType;
    }
  | {
      kind: 'focus_city';
      city: CityId;
    }
  | {
      kind: 'spawn_trees';
      city: CityId;
      treeKind: TreeKind;
      count: number;
    }
  | {
      kind: 'spawn_lighthouses';
      city: CityId;
      count: number;
    }
  | {
      kind: 'spawn_boats';
      city: CityId;
      boatKind: BoatKind;
      count: number;
    }
  | {
      kind: 'spawn_shops';
      city: CityId;
      shopKind: ShopKind;
      count: number;
    }
  | {
      kind: 'spawn_citizens';
      city: CityId;
      count: number;
    }
  | {
      kind: 'spawn_cars';
      city: CityId;
      count: number;
    }
  | {
      kind: 'spawn_arcade';
      city: CityId;
      warpPipes: number;
      questionBlocks: number;
      coins: number;
    };

export interface SceneOpsPlan {
  planId: string;
  baseRevision: number;
  nextRevision: number;
  prompt: string;
  matched: boolean;
  targetCity: CityId;
  summary: string;
  ops: SceneOp[];
  digest: string;
  createdAtIso: string;
}

export interface SceneOpsAuditEntry {
  revision: number;
  planId: string;
  prompt: string;
  summary: string;
  opCount: number;
  digest: string;
  appliedAtIso: string;
  replayed?: boolean;
}

export interface SceneOpsSnapshot {
  revision: number;
  history: SceneOpsAuditEntry[];
}

// Pure deterministic FNV-1a 64-bit-like hex digest (sync & zero external deps) for SceneOps audit replay
function deterministicPlanDigest(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  );
}

/**
 * Deterministically plans Sky Prompt edits as a validated SceneOps preview without mutating scene state.
 * Never evaluates arbitrary code or invokes remote models.
 */
export function planSkyPromptSceneOps(
  rawPrompt: string,
  currentRevision: number,
  activeCity: CityId = 'harborblock',
): SceneOpsPlan {
  const prompt = rawPrompt.trim().slice(0, 240);
  const parsed = parseWorldPrompt(prompt);
  const targetCity: CityId = parsed.targetCity ?? activeCity;
  const ops: SceneOp[] = [];

  if (parsed.matched) {
    if (parsed.targetCity && parsed.targetCity !== activeCity) {
      ops.push({ kind: 'focus_city', city: parsed.targetCity });
    }
    if (parsed.weather || parsed.timeOfDay || parsed.season) {
      ops.push({
        kind: 'set_climate',
        city: targetCity,
        weather: parsed.weather,
        timeOfDay: parsed.timeOfDay,
        season: parsed.season,
      });
    }
    for (const batch of parsed.spawns.trees) {
      if (batch.count > 0) {
        ops.push({ kind: 'spawn_trees', city: targetCity, treeKind: batch.kind, count: batch.count });
      }
    }
    if (parsed.spawns.lighthouses > 0) {
      ops.push({ kind: 'spawn_lighthouses', city: targetCity, count: parsed.spawns.lighthouses });
    }
    for (const batch of parsed.spawns.boats) {
      if (batch.count > 0) {
        ops.push({ kind: 'spawn_boats', city: targetCity, boatKind: batch.kind, count: batch.count });
      }
    }
    for (const batch of parsed.spawns.shops) {
      if (batch.count > 0) {
        ops.push({ kind: 'spawn_shops', city: targetCity, shopKind: batch.kind, count: batch.count });
      }
    }
    if (parsed.spawns.citizens > 0) {
      ops.push({ kind: 'spawn_citizens', city: targetCity, count: parsed.spawns.citizens });
    }
    if (parsed.spawns.cars > 0) {
      ops.push({ kind: 'spawn_cars', city: targetCity, count: parsed.spawns.cars });
    }
    if (
      parsed.spawns.warpPipes > 0 ||
      parsed.spawns.questionBlocks > 0 ||
      parsed.spawns.coins > 0
    ) {
      ops.push({
        kind: 'spawn_arcade',
        city: targetCity,
        warpPipes: parsed.spawns.warpPipes,
        questionBlocks: parsed.spawns.questionBlocks,
        coins: parsed.spawns.coins,
      });
    }
  }

  const canonicalPayload = JSON.stringify({ targetCity, ops });
  const digest = deterministicPlanDigest(canonicalPayload);
  const nextRevision = parsed.matched ? currentRevision + 1 : currentRevision;

  return {
    planId: `sceneop-r${nextRevision}-${digest.slice(0, 6)}`,
    baseRevision: currentRevision,
    nextRevision,
    prompt,
    matched: parsed.matched,
    targetCity,
    summary: parsed.summary,
    ops,
    digest,
    createdAtIso: new Date().toISOString(),
  };
}

export class SceneOpsLedger {
  private revision = 0;
  private history: SceneOpsAuditEntry[] = [];

  public getRevision(): number {
    return this.revision;
  }

  public commitPlan(
    plan: SceneOpsPlan,
    replayed = false,
  ): { ok: true; entry: SceneOpsAuditEntry } | { ok: false; error: string } {
    if (!plan.matched || plan.ops.length === 0) {
      return { ok: false, error: 'Cannot commit an empty or unmatched SceneOps plan.' };
    }
    if (plan.baseRevision !== this.revision) {
      return {
        ok: false,
        error: `STALE_SCENE_OPS: plan expected revision ${plan.baseRevision}, current revision is ${this.revision}.`,
      };
    }
    this.revision += 1;
    const entry: SceneOpsAuditEntry = {
      revision: this.revision,
      planId: plan.planId,
      prompt: plan.prompt,
      summary: plan.summary,
      opCount: plan.ops.length,
      digest: plan.digest,
      appliedAtIso: new Date().toISOString(),
      replayed,
    };
    this.history.unshift(entry);
    if (this.history.length > 24) this.history.length = 24;
    return { ok: true, entry };
  }

  public getSnapshot(): SceneOpsSnapshot {
    return {
      revision: this.revision,
      history: this.history.map((e) => ({ ...e })),
    };
  }
}
