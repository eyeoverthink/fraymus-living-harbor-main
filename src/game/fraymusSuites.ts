// Pure-logic Fraymus Suites (PRD-07 Cinema/ASCII, PRD-08 FrayBand/Tape, PRD-09 REA Forensics,
// PRD-10 Agency OS, and Orca Coordinator & Bounded Memory Journal)
// Zero DOM / WebGL / Node-only dependencies so it runs cleanly in both browser and node:test.

// ---------------------------------------------------------------------------
// Deterministic Hash Helper (browser + node safe, zero async crypto overhead)
// ---------------------------------------------------------------------------

export function deterministicHexHash(input: string, len = 16): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const full =
    (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  return full.slice(0, len);
}

// ---------------------------------------------------------------------------
// 1. PRD-07: Fraymus Cinema & ASCII Studio (180-deg Rule, OTIO 0.16, ASCII Chain)
// ---------------------------------------------------------------------------

export interface CameraRigInput {
  id: string;
  angleDeg: number;
  lensMm: number;
  intentionalCross?: boolean;
}

export interface MultiAngleEditResult {
  blockingAxisDeg: number;
  axisViolations: string[];
  coverageCompleteness: number;
  edlCuts: Array<{ cameraId: string; lensMm: number; startSec: number; screenDirection: 'L_TO_R' | 'R_TO_L' }>;
}

/**
 * Normalizes angle delta into (-180, 180] and enforces the 180-degree line-of-action hemisphere.
 */
export function planMultiAngleEdit(
  blockingAxisDeg: number,
  cameras: readonly CameraRigInput[],
  beatTimestampsSec: readonly number[],
): MultiAngleEditResult {
  const violations: string[] = [];
  const validCams: CameraRigInput[] = [];

  for (const cam of cameras) {
    let delta = ((cam.angleDeg - blockingAxisDeg) % 360 + 360) % 360;
    if (delta > 180) delta -= 360;
    // Valid working hemisphere is [0, 180] relative to the blocking axis
    if (delta < 0 && !cam.intentionalCross) {
      violations.push(
        `Camera ${cam.id} (${cam.angleDeg} deg) crosses 180-degree line-of-action relative to ${blockingAxisDeg} deg axis.`,
      );
    } else {
      validCams.push(cam);
    }
  }

  const edlCuts = beatTimestampsSec.map((t, i) => {
    const cam = validCams[i % Math.max(1, validCams.length)] ?? cameras[0];
    return {
      cameraId: cam?.id ?? 'CAM_A',
      lensMm: cam?.lensMm ?? 35,
      startSec: t,
      screenDirection: (i % 2 === 0 ? 'L_TO_R' : 'R_TO_L') as 'L_TO_R' | 'R_TO_L',
    };
  });

  const coverageCompleteness =
    cameras.length === 0 ? 0 : Number((validCams.length / cameras.length).toFixed(2));

  return {
    blockingAxisDeg,
    axisViolations: violations,
    coverageCompleteness,
    edlCuts,
  };
}

export interface OtioClipInput {
  name: string;
  startFrame: number;
  durationFrames: number;
}

export interface OtioMarkerInput {
  name: string;
  frame: number;
  color: 'RED' | 'YELLOW' | 'GREEN' | 'CYAN';
  comment: string;
}

export interface OtioExportResult {
  ok: boolean;
  error?: string;
  otioSchemaVersion: '0.16';
  durationFrames: number;
  markerCount: number;
  sha256: string;
  otioJson: string;
}

/**
 * Exports a Premiere/Resolve compatible OpenTimelineIO 0.16 JSON document with RationalTime ranges.
 * Rejects overlapping clips fail-closed.
 */
export function exportOtioTimeline(
  projectId: string,
  frameRate: number,
  clips: readonly OtioClipInput[],
  markers: readonly OtioMarkerInput[],
): OtioExportResult {
  const sorted = [...clips].sort((a, b) => a.startFrame - b.startFrame);
  for (let i = 1; i < sorted.length; i++) {
    const prevEnd = sorted[i - 1].startFrame + sorted[i - 1].durationFrames;
    if (sorted[i].startFrame < prevEnd) {
      return {
        ok: false,
        error: `Clip overlap detected between "${sorted[i - 1].name}" and "${sorted[i].name}" at frame ${sorted[i].startFrame}.`,
        otioSchemaVersion: '0.16',
        durationFrames: 0,
        markerCount: 0,
        sha256: '',
        otioJson: '',
      };
    }
  }

  const durationFrames = sorted.reduce(
    (maxEnd, c) => Math.max(maxEnd, c.startFrame + c.durationFrames),
    0,
  );

  const doc = {
    OTIO_SCHEMA: 'Timeline.1',
    schema_version: '0.16',
    name: projectId,
    global_start_time: { OTIO_SCHEMA: 'RationalTime.1', value: 0, rate: frameRate },
    tracks: {
      OTIO_SCHEMA: 'Stack.1',
      name: 'tracks',
      children: [
        {
          OTIO_SCHEMA: 'Track.1',
          name: 'V1_FirstStreet',
          kind: 'Video',
          children: sorted.map((c) => ({
            OTIO_SCHEMA: 'Clip.2',
            name: c.name,
            source_range: {
              OTIO_SCHEMA: 'TimeRange.1',
              start_time: { OTIO_SCHEMA: 'RationalTime.1', value: c.startFrame, rate: frameRate },
              duration: { OTIO_SCHEMA: 'RationalTime.1', value: c.durationFrames, rate: frameRate },
            },
          })),
          markers: markers.map((m) => ({
            OTIO_SCHEMA: 'Marker.2',
            name: m.name,
            color: m.color,
            comment: m.comment,
            marked_range: {
              OTIO_SCHEMA: 'TimeRange.1',
              start_time: { OTIO_SCHEMA: 'RationalTime.1', value: m.frame, rate: frameRate },
              duration: { OTIO_SCHEMA: 'RationalTime.1', value: 1, rate: frameRate },
            },
          })),
        },
      ],
    },
  };

  const otioJson = JSON.stringify(doc, null, 2);
  return {
    ok: true,
    otioSchemaVersion: '0.16',
    durationFrames,
    markerCount: markers.length,
    sha256: deterministicHexHash(otioJson, 16),
    otioJson,
  };
}

export interface AsciiStoryboardSlot {
  slotIndex: number;
  caption: string;
  durationMs: number;
  luminanceGrid: string;
  prevSlotHash: string;
  slotHash: string;
}

export function buildAsciiAnimaticChain(
  items: ReadonlyArray<{ caption: string; durationMs: number; grid: string }>,
): { slots: AsciiStoryboardSlot[]; rootHash: string; totalDurationMs: number } {
  const slots: AsciiStoryboardSlot[] = [];
  let prev = '0000000000000000';
  let totalDurationMs = 0;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const slotHash = deterministicHexHash(
      `${i}|${it.caption}|${it.durationMs}|${it.grid}|${prev}`,
      16,
    );
    slots.push({
      slotIndex: i,
      caption: it.caption,
      durationMs: it.durationMs,
      luminanceGrid: it.grid,
      prevSlotHash: prev,
      slotHash,
    });
    prev = slotHash;
    totalDurationMs += it.durationMs;
  }

  return { slots, rootHash: prev, totalDurationMs };
}

/**
 * Verifies sequential hash-chain integrity across an ASCII animatic storyboard (ascii_verify_chain).
 * Pinpoints the exact tampered slot index on any single-character mutation.
 */
export function verifyAsciiChain(
  slots: readonly AsciiStoryboardSlot[],
  expectedRootHash?: string,
): { valid: boolean; verifiedSlots: number; tamperedSlotIndex: number | null; rootHash: string } {
  let prev = '0000000000000000';
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s.prevSlotHash !== prev) {
      return { valid: false, verifiedSlots: i, tamperedSlotIndex: i, rootHash: prev };
    }
    const recomputed = deterministicHexHash(
      `${s.slotIndex}|${s.caption}|${s.durationMs}|${s.luminanceGrid}|${s.prevSlotHash}`,
      16,
    );
    if (recomputed !== s.slotHash) {
      return { valid: false, verifiedSlots: i, tamperedSlotIndex: i, rootHash: prev };
    }
    prev = s.slotHash;
  }
  const matchesExpected = expectedRootHash ? prev === expectedRootHash : true;
  return {
    valid: matchesExpected,
    verifiedSlots: slots.length,
    tamperedSlotIndex: matchesExpected ? null : Math.max(0, slots.length - 1),
    rootHash: prev,
  };
}

// ---------------------------------------------------------------------------
// 2. PRD-08: FrayBand & Tape Deck (BeatClockSync, Centisecond SFX, M/S Matrix)
// ---------------------------------------------------------------------------

export type BandRole = 'rhythm' | 'lead' | 'harmonics' | 'tempo_clock';

export interface BandMemberState {
  id: 'ikenna' | 'mateo' | 'nyx' | 'pi';
  name: string;
  role: BandRole;
  instrument: string;
  phaseDriftMs: number;
  synced: boolean;
}

export const DEFAULT_FRAYBAND_ROSTER: readonly BandMemberState[] = [
  { id: 'pi', name: 'Pi', role: 'tempo_clock', instrument: 'Master Beat Clock & Rhodes', phaseDriftMs: 1.2, synced: true },
  { id: 'ikenna', name: 'Ikenna', role: 'rhythm', instrument: 'Analog Drum Machine', phaseDriftMs: 2.4, synced: true },
  { id: 'mateo', name: 'Mateo', role: 'lead', instrument: 'Harbor Brass Synth', phaseDriftMs: 3.1, synced: true },
  { id: 'nyx', name: 'Nyx', role: 'harmonics', instrument: 'Sub Bass & Pad', phaseDriftMs: 2.0, synced: true },
];

/**
 * Enforces single-authority master BPM clock and <=10ms drift gate (band_run_jam).
 */
export function validateBandJamSession(
  members: readonly BandMemberState[],
  bpm: number,
  maxDriftMs = 10,
): { ok: boolean; clockOwner: string | null; error?: string; barDurationSec: number } {
  const clocks = members.filter((m) => m.role === 'tempo_clock');
  if (clocks.length !== 1) {
    return {
      ok: false,
      clockOwner: clocks[0]?.name ?? null,
      error: `Expected exactly 1 master tempo_clock owner, found ${clocks.length}.`,
      barDurationSec: (60 / Math.max(40, bpm)) * 4,
    };
  }
  const drifted = members.find((m) => Math.abs(m.phaseDriftMs) > maxDriftMs);
  if (drifted) {
    return {
      ok: false,
      clockOwner: clocks[0].name,
      error: `Phase violation: ${drifted.name} drifted ${drifted.phaseDriftMs}ms (> ${maxDriftMs}ms limit).`,
      barDurationSec: (60 / Math.max(40, bpm)) * 4,
    };
  }
  return {
    ok: true,
    clockOwner: clocks[0].name,
    barDurationSec: Number(((60 / Math.max(40, bpm)) * 4).toFixed(3)),
  };
}

/**
 * Sample-accurate 10ms centisecond VFX-to-SFX alignment (C063).
 */
export function centisecondToSampleIndex(offsetCentisec: number, sampleRateHz = 48000): number {
  return Math.round((offsetCentisec / 100) * sampleRateHz);
}

/**
 * Mid/Side stereo decomposition & mono phase correlation diagnostics (fray_tape_split_stereo).
 */
export function analyzeStereoMidSide(
  left: readonly number[],
  right: readonly number[],
): { mid: number[]; side: number[]; phaseCorrelation: number; monoSafe: boolean } {
  const n = Math.min(left.length, right.length);
  const mid: number[] = [];
  const side: number[] = [];
  let sumLR = 0;
  let sumL2 = 0;
  let sumR2 = 0;

  for (let i = 0; i < n; i++) {
    const l = left[i];
    const r = right[i];
    mid.push((l + r) * 0.5);
    side.push((l - r) * 0.5);
    sumLR += l * r;
    sumL2 += l * l;
    sumR2 += r * r;
  }

  const denom = Math.sqrt(sumL2 * sumR2);
  const phaseCorrelation = denom > 1e-12 ? Number((sumLR / denom).toFixed(3)) : 1;
  return {
    mid,
    side,
    phaseCorrelation,
    monoSafe: phaseCorrelation >= -0.2,
  };
}

// ---------------------------------------------------------------------------
// 3. PRD-09: Fraymus REA Workbench (Shannon Entropy & Zero-Eval Static Scanner)
// ---------------------------------------------------------------------------

export interface EntropyReport {
  globalEntropy: number;
  packedLikely: boolean;
  anomalousRegions: Array<{ offset: number; length: number; shannonH: number }>;
}

export function computeShannonEntropy(bytes: readonly number[]): number {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  for (let i = 0; i < bytes.length; i++) {
    counts[bytes[i] & 0xff] += 1;
  }
  let h = 0;
  const n = bytes.length;
  for (let b = 0; b < 256; b++) {
    const c = counts[b];
    if (c === 0) continue;
    const p = c / n;
    h -= p * Math.log2(p);
  }
  return Number(h.toFixed(3));
}

export function computeSlidingShannonEntropy(
  bytes: readonly number[],
  windowSize = 64,
  highEntropyThreshold = 7.2,
): EntropyReport {
  const globalEntropy = computeShannonEntropy(bytes);
  const anomalousRegions: Array<{ offset: number; length: number; shannonH: number }> = [];
  const win = Math.max(8, Math.min(windowSize, bytes.length || 8));

  for (let offset = 0; offset < bytes.length; offset += win) {
    const slice = bytes.slice(offset, Math.min(bytes.length, offset + win));
    const h = computeShannonEntropy(slice);
    if (h >= highEntropyThreshold) {
      anomalousRegions.push({ offset, length: slice.length, shannonH: h });
    }
  }

  return {
    globalEntropy,
    packedLikely: globalEntropy >= highEntropyThreshold || anomalousRegions.length > 0,
    anomalousRegions,
  };
}

export interface StaticJsScanReport {
  endpoints: string[];
  findings: Array<{ cweId: string; severity: 'HIGH' | 'MEDIUM'; symbol: string }>;
  astDigest: string;
}

/**
 * Pure static JS bundle scanner (zero eval / Function execution).
 */
export function scanStaticBundle(sourceText: string): StaticJsScanReport {
  const endpointMatches = sourceText.match(/["'`](\/(?:api|internal|admin|v\d)[a-zA-Z0-9_\-/:.]*)["'`]/g) ?? [];
  const endpoints = Array.from(
    new Set(endpointMatches.map((m) => m.slice(1, -1))),
  );

  const findings: Array<{ cweId: string; severity: 'HIGH' | 'MEDIUM'; symbol: string }> = [];
  if (/\beval\s*\(|new\s+Function\s*\(/.test(sourceText)) {
    findings.push({ cweId: 'CWE-95', severity: 'HIGH', symbol: 'dynamic_eval_or_function' });
  }
  if (/child_process|execSync\s*\(|spawn\s*\(/.test(sourceText)) {
    findings.push({ cweId: 'CWE-78', severity: 'HIGH', symbol: 'os_command_exec' });
  }
  if (/(?:sk_live_|AIza[0-9A-Za-z\-_]{20,}|ghp_[0-9A-Za-z]{20,}|API_KEY\s*=\s*["'][^"']{8,})/.test(sourceText)) {
    findings.push({ cweId: 'CWE-798', severity: 'HIGH', symbol: 'hardcoded_credential' });
  }

  return {
    endpoints,
    findings,
    astDigest: deterministicHexHash(sourceText, 16),
  };
}

// ---------------------------------------------------------------------------
// 4. PRD-10: Fraymus Agency OS & Orca City Coordinator
// ---------------------------------------------------------------------------

export interface AgencyBriefReport {
  clientOrg: string;
  ambiguityFlags: string[];
  ambiguityScore: number;
  deliverableList: string[];
}

export function intakeClientBrief(rawBrief: string, clientOrg: string): AgencyBriefReport {
  const clean = rawBrief.trim();
  const ambiguityFlags: string[] = [];
  const deliverables: string[] = [];

  if (/\b(trailer|video|commercial|reel|film)\b/i.test(clean)) deliverables.push('Master Cinema Cut');
  if (/\b(jingle|audio|music|soundtrack|radio)\b/i.test(clean)) deliverables.push('Street Radio Audio Stem');
  if (/\b(3d|diorama|model|shop|signage)\b/i.test(clean)) deliverables.push('3D Harborblock Asset');

  if (deliverables.length === 0) ambiguityFlags.push('Missing explicit deliverable list');
  if (!/\b(202\d|monday|tuesday|wednesday|thursday|friday|week|days?|deadline|due|tonight|tomorrow)\b/i.test(clean)) {
    ambiguityFlags.push('Missing target delivery deadline');
  }
  if (!/\b(broadcast|cinema|web|social|mobile|radio|street)\b/i.test(clean)) {
    ambiguityFlags.push('Missing distribution channel');
  }

  return {
    clientOrg: clientOrg.trim() || 'Harborblock Client',
    ambiguityFlags,
    ambiguityScore: Number((ambiguityFlags.length / 3).toFixed(2)),
    deliverableList: deliverables.length > 0 ? deliverables : ['Discovery Scope TBD'],
  };
}

export interface DeterministicQuoteResult {
  quoteId: string;
  complexityPoints: number;
  computeTier: 'local' | 'hybrid' | 'cloud';
  totalUsd: number;
  milestoneSplits: [number, number, number];
  formulaHash: string;
}

export function generateDeterministicQuote(
  complexityPoints: number,
  computeTier: 'local' | 'hybrid' | 'cloud',
  rushMultiplier = 1,
): DeterministicQuoteResult {
  const pts = Math.max(1, Math.min(200, Math.round(complexityPoints)));
  const pointRate = 95;
  const computeBase = computeTier === 'local' ? 180 : computeTier === 'hybrid' ? 420 : 890;
  const rush = Math.max(1, Math.min(2.5, rushMultiplier));
  const totalUsd = Math.round((pts * pointRate + computeBase) * rush);

  const m1 = Math.round(totalUsd * 0.4);
  const m2 = Math.round(totalUsd * 0.35);
  const m3 = totalUsd - m1 - m2;

  const formulaInput = `v1|pts=${pts}|tier=${computeTier}|rush=${rush}|total=${totalUsd}`;
  const formulaHash = deterministicHexHash(formulaInput, 16);

  return {
    quoteId: `q_${formulaHash.slice(0, 8)}`,
    complexityPoints: pts,
    computeTier,
    totalUsd,
    milestoneSplits: [m1, m2, m3],
    formulaHash,
  };
}

const PROTECTED_PATTERNS: Array<{ re: RegExp; replacement: string; label: string }> = [
  { re: /\bin the style of [A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/g, replacement: 'with crisp chiaroscuro lighting and tactile painterly brushwork', label: 'living_artist_style' },
  { re: /\b(Disney|Pixar|Marvel|Nintendo|Mario|GTA)\b/gi, replacement: 'stylized architectural miniature', label: 'trademarked_brand' },
];

export function rewriteBrandSafePrompt(prompt: string): {
  safePrompt: string;
  strippedReferences: string[];
} {
  let safe = prompt.trim();
  const stripped: string[] = [];
  for (const rule of PROTECTED_PATTERNS) {
    const matches = safe.match(rule.re);
    if (matches) {
      stripped.push(...matches);
      safe = safe.replace(rule.re, rule.replacement);
    }
  }
  return { safePrompt: safe, strippedReferences: stripped };
}

export interface ClearanceAssetEntry {
  assetId: string;
  category: 'likeness' | 'voice' | 'trademark' | 'music';
  cleared: boolean;
}

export function auditRightsClearance(assets: readonly ClearanceAssetEntry[]): {
  cleared: boolean;
  blockers: Array<{ assetId: string; category: string; reason: string }>;
  auditHash: string;
} {
  const blockers = assets
    .filter((a) => !a.cleared)
    .map((a) => ({
      assetId: a.assetId,
      category: a.category,
      reason: `Missing signed ${a.category} release for ${a.assetId}`,
    }));
  const auditHash = deterministicHexHash(JSON.stringify(assets), 16);
  return { cleared: blockers.length === 0, blockers, auditHash };
}

export interface RevisionCommentInput {
  author: string;
  timecode: string;
  note: string;
}

export function triageRevisionNotes(comments: readonly RevisionCommentInput[]): {
  conflicts: Array<{ timecode: string; stakeholders: string[]; issue: string }>;
  uniqueTimecodes: number;
} {
  const byTc = new Map<string, RevisionCommentInput[]>();
  for (const c of comments) {
    const list = byTc.get(c.timecode) ?? [];
    list.push(c);
    byTc.set(c.timecode, list);
  }

  const conflicts: Array<{ timecode: string; stakeholders: string[]; issue: string }> = [];
  const opposingPairs: Array<[RegExp, RegExp, string]> = [
    [/\b(faster|speed up|shorter|cut)\b/i, /\b(slower|hold|longer|keep)\b/i, 'Pacing / cut-length conflict'],
    [/\b(brighter|warmer|day)\b/i, /\b(darker|cooler|night)\b/i, 'Color / lighting mood conflict'],
  ];

  byTc.forEach((group, timecode) => {
    if (group.length < 2) return;
    for (const [reA, reB, label] of opposingPairs) {
      const a = group.find((g) => reA.test(g.note));
      const b = group.find((g) => reB.test(g.note));
      if (a && b && a.author !== b.author) {
        conflicts.push({
          timecode,
          stakeholders: [a.author, b.author],
          issue: `${label}: "${a.note}" vs "${b.note}"`,
        });
      }
    }
  });

  return { conflicts, uniqueTimecodes: byTc.size };
}

// ---------------------------------------------------------------------------
// 5. Orca-Inspired City Coordinator & Bounded MEMORY.md Journal (200-line cap)
// ---------------------------------------------------------------------------

export type CoordinatorItemStatus = 'planned' | 'working' | 'needs_you' | 'done';

export interface CoordinatorWorkItem {
  id: string;
  title: string;
  worker: 'Ikenna' | 'Mateo' | 'Nyx' | 'Pi';
  status: CoordinatorItemStatus;
  ask?: string;
  options?: [string, string];
  chosenOption?: string;
}

export interface CoordinatorSnapshot {
  items: CoordinatorWorkItem[];
  memoryLines: string[];
  memoryCap: number;
}

export class CityCoordinator {
  private items: CoordinatorWorkItem[];
  private memoryLines: string[];
  private readonly maxMemoryLines = 200;

  constructor() {
    this.items = [
      {
        id: 'work_1',
        title: 'First Street TV Dusk Screening',
        worker: 'Mateo',
        status: 'needs_you',
        ask: 'Which feature reel should headline tonight on the outdoor screen?',
        options: ['Harmonicus Jazz Live', 'Harborblock Dawn Patrol'],
      },
      {
        id: 'work_2',
        title: 'Harbor Band BPM Master Sync',
        worker: 'Pi',
        status: 'needs_you',
        ask: 'Lock the collaborative jam deck to 118 BPM or upbeat 126 BPM?',
        options: ['Lock 118 BPM Groove', 'Lock 126 BPM Uptempo'],
      },
      {
        id: 'work_3',
        title: 'Premiere Rights Clearance Sweep',
        worker: 'Nyx',
        status: 'working',
      },
    ];
    this.memoryLines = [
      '2026-12-24 · Coordinator initialized Harborblock First Street & Studio roster.',
      '2026-12-24 · First Street TV cinema screen mounted on North-East Promenade.',
    ];
  }

  public addMemory(fact: string) {
    const clean = fact.trim();
    if (!clean) return;
    const dated = `2026-12-24 · ${clean}`;
    this.memoryLines.push(dated);
    if (this.memoryLines.length > this.maxMemoryLines) {
      this.memoryLines = this.memoryLines.slice(-this.maxMemoryLines);
    }
  }

  public resolveItem(itemId: string, option: string): CoordinatorWorkItem | null {
    const item = this.items.find((i) => i.id === itemId);
    if (!item) return null;
    item.status = 'done';
    item.chosenOption = option;
    this.addMemory(`${item.worker} completed "${item.title}" -> ${option}.`);
    return item;
  }

  public getSnapshot(): CoordinatorSnapshot {
    return {
      items: this.items.map((i) => ({ ...i })),
      memoryLines: [...this.memoryLines],
      memoryCap: this.maxMemoryLines,
    };
  }
}
