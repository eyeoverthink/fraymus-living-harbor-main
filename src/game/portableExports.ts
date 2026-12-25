// Portable UTF-8 JSON / OTIO 0.16 Export & Import Utilities for Mac <-> Windows Handoff
// Pure deterministic TypeScript (zero Three.js deps) for native Node 22 `node:test`.

import type { SceneOpsAuditEntry } from './sceneOps.ts';
import type { WorldSaveData } from './types.ts';
import { deserializeWorld } from './worldLogic.ts';

export const PORTABLE_SAVE_SCHEMA = 'fraymus.harborblock.save.v1';

export interface PortableCitySaveEnvelope {
  schema: typeof PORTABLE_SAVE_SCHEMA;
  exportedAt: string;
  cityState: WorldSaveData;
  sceneOps: SceneOpsAuditEntry[];
  keepReceiptState?: string | null;
}

export interface OtioExportClipSpec {
  name: string;
  targetUrl: string;
  frames: number;
  sha256?: string | null;
}

export interface OtioTimelineDocument {
  OTIO_SCHEMA: 'Timeline.1';
  name: string;
  global_start_time: {
    OTIO_SCHEMA: 'RationalTime.1';
    rate: number;
    value: number;
  };
  tracks: {
    OTIO_SCHEMA: 'Stack.1';
    name: string;
    children: Array<{
      OTIO_SCHEMA: 'Track.1';
      kind: 'Video';
      name: string;
      children: Array<{
        OTIO_SCHEMA: 'Clip.1';
        name: string;
        media_reference: {
          OTIO_SCHEMA: 'ExternalReference.1';
          target_url: string;
          metadata: { sha256: string | null };
        };
        source_range: {
          OTIO_SCHEMA: 'TimeRange.1';
          start_time: { OTIO_SCHEMA: 'RationalTime.1'; rate: number; value: number };
          duration: { OTIO_SCHEMA: 'RationalTime.1'; rate: number; value: number };
        };
      }>;
    }>;
  };
}

export function buildPortableCitySaveEnvelope(
  cityState: WorldSaveData,
  sceneOps: SceneOpsAuditEntry[] = [],
  keepReceiptState: string | null = null,
): PortableCitySaveEnvelope {
  return {
    schema: PORTABLE_SAVE_SCHEMA,
    exportedAt: new Date().toISOString(),
    cityState,
    sceneOps,
    keepReceiptState,
  };
}

/**
 * Validates and parses a portable `.json` Harborblock city save (accepts both wrapped
 * `fraymus.harborblock.save.v1` envelopes and raw `WorldSaveData` exports).
 */
export function parsePortableCitySaveEnvelope(raw: string): {
  cityState: WorldSaveData;
  sceneOps: SceneOpsAuditEntry[];
  keepReceiptState: string | null;
} | null {
  if (!raw || typeof raw !== 'string' || raw.length > 2_000_000) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    if (parsed.schema === PORTABLE_SAVE_SCHEMA && parsed.cityState && typeof parsed.cityState === 'object') {
      const validated = deserializeWorld(JSON.stringify(parsed.cityState));
      if (!validated) return null;
      const ops = Array.isArray(parsed.sceneOps) ? (parsed.sceneOps as SceneOpsAuditEntry[]) : [];
      const kr = typeof parsed.keepReceiptState === 'string' ? parsed.keepReceiptState : null;
      return { cityState: validated, sceneOps: ops, keepReceiptState: kr };
    }

    // Fallback: raw WorldSaveData JSON
    const fallback = deserializeWorld(raw);
    if (!fallback) return null;
    return { cityState: fallback, sceneOps: [], keepReceiptState: null };
  } catch {
    return null;
  }
}

export function buildDownloadableOtioTimeline(
  title = 'First_Street_TV_Reel',
  fps = 24,
  clips: OtioExportClipSpec[] = [],
): OtioTimelineDocument {
  const safeFps = Math.max(1, Math.round(fps));
  return {
    OTIO_SCHEMA: 'Timeline.1',
    name: title,
    global_start_time: {
      OTIO_SCHEMA: 'RationalTime.1',
      rate: safeFps,
      value: 0,
    },
    tracks: {
      OTIO_SCHEMA: 'Stack.1',
      name: 'tracks',
      children: [
        {
          OTIO_SCHEMA: 'Track.1',
          kind: 'Video',
          name: 'Harborblock_V1',
          children: clips.map((c) => ({
            OTIO_SCHEMA: 'Clip.1',
            name: c.name,
            media_reference: {
              OTIO_SCHEMA: 'ExternalReference.1',
              target_url: c.targetUrl,
              metadata: { sha256: c.sha256 ?? null },
            },
            source_range: {
              OTIO_SCHEMA: 'TimeRange.1',
              start_time: { OTIO_SCHEMA: 'RationalTime.1', rate: safeFps, value: 0 },
              duration: {
                OTIO_SCHEMA: 'RationalTime.1',
                rate: safeFps,
                value: Math.max(1, Math.round(c.frames || 240)),
              },
            },
          })),
        },
      ],
    },
  };
}

/**
 * Encodes payload strictly as UTF-8 bytes (preventing CP1252 / ANSI emoji mangling to '??')
 * and triggers a real browser download when `document` is available.
 */
export function encodeUtf8JsonBytes(payload: unknown): Uint8Array {
  const serialized = JSON.stringify(payload, null, 2);
  return new TextEncoder().encode(serialized);
}

export function triggerUtf8JsonDownload(filename: string, payload: unknown): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  const bytes = encodeUtf8JsonBytes(payload);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
