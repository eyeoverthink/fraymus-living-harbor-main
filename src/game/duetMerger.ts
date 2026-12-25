// Duet World Merger & Cross-World Ferry Passport Engine:
// 1. South Boardwalk Carnival Pier (Lucky Wheel & Ring Toss deterministic payouts + 70% School/Transit Fund + Marcus Vane Skim Intercepts)
// 2. Sailing Riverboat Casino Pose & Moving Deck-Floor Tracking Math
// 3. Canonical Cross-World Ferry Passport Codec:
//    - Outbound: URL-safe base64 UTF-8 JSON under `#passport=` (compatible with street `atob` + UTF-8 `TextDecoder`)
//    - Inbound migration: accepts `#passport=`, legacy `#duet=`, `?passport=`, and plain URI JSON on input only
//    - Preserves full street schema: holderName, id, from, door, back (validated), hour, minuteOfDay, weather, skills, credits, extras, trip
//    - Never trusts URL-supplied credits, identity, authority, or arbitrary `back` URLs
//    - Validates approved destination registry BEFORE fare mutation; idempotent `travelId` charges once, then returns verified navigation URL
// 4. Canonical Sea/Beach & Harbor Place Vocabulary Aliasing
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node 22 `node --test`.

import type { TimeOfDay, WeatherType } from './types.ts';
import { timeOfDayAt } from '../shared/passport.ts';
import { PASSPORT_COPY, passportStamp, verifyPassportPacket } from '../shared/passportStamp.ts';
import { chronosAbsoluteMinute } from '../shared/eventLedger.ts';
import { currentReceiptStamp } from '../shared/receiptStamp.ts';
import { PersistentNonceSet } from '../shared/passportNonces.ts';

// Player copy for every arrival: no money ever crosses a passport.
export const PASSPORT_ARRIVAL_COPY = PASSPORT_COPY;

export type InteriorChamberId =
  | 'overworld'
  | 'under_grid'
  | 'coop_apartment'
  | 'polytechnic_lab'
  | 'commons_house_set';

export type CrossWorldId =
  | 'harborblock_bay'
  | 'mainland_metropolis'
  | 'fraymus_city'
  | 'fraymus_street'
  | 'the_new_land'
  | 'ouroboros_city'
  // A traveler from a world this harbor does not know yet. Never a ferry destination.
  | 'unknown_world';

export const DUET_TRAVEL_STORAGE_KEY = 'harborblock_duet_travel_packet_v1';
export const CROSSING_FERRY_FARE = 4;
export const CANONICAL_FERRY_ACCOUNT = 'civic-ferry';
export const MAX_PASSPORT_RAW_LENGTH = 24_000;

export interface ApprovedDestinationEntry {
  id: CrossWorldId;
  label: string;
  baseUrl: string | null;
  configured: boolean;
}

export const BOARDWALK_BOUNDS = {
  minX: -12,
  maxX: 12,
  minZ: 23.0,
  maxZ: 34.0,
  deckY: 0.72,
  ferrisX: -6.5,
  ferrisZ: 30.2,
  midwayX: 4.5,
  midwayZ: 28.5,
} as const;

export const WEST_MAINLAND_TERMINAL = {
  x: -25.8,
  z: 4.0,
  name: 'West Bay Mainland Ferry Slip',
} as const;

export interface RiverboatPose {
  x: number;
  z: number;
  deckY: number;
  heading: number;
  halfLen: number;
  halfWidth: number;
}

export interface CarnivalPlayResult {
  game: 'lucky_wheel' | 'ring_toss' | 'riverboat_blackjack';
  wager: number;
  payout: number;
  netDelta: number;
  schoolFundAdded: number;
  headline: string;
}

export interface CrossWorldSkills {
  walking?: number;
  carrying?: number;
  driving?: number;
  talking?: number;
  [key: string]: number | undefined;
}

export interface CommonwealthTravelPacket {
  version: 1;
  id?: string;
  originWorld: CrossWorldId;
  destinationWorld?: CrossWorldId;
  holderName?: string;
  door?: string;
  back?: string;
  rejectedBackUrl?: boolean;
  hour?: number;
  walletCredits: number;
  credits?: number;
  declaredCreditsUnverified?: boolean;
  glowingShells: number;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  clockMinute?: number;
  minuteOfDay?: number;
  actNumber: number;
  skyEntropyLevel: number;
  installedApps: string[];
  skills?: CrossWorldSkills;
  extras?: Record<string, unknown>;
  trip?: Record<string, unknown> | string;
  extraFields?: Record<string, unknown>;
  farePaid?: number;
  ferryAccount?: string;
  passportId?: string;
  travelId?: string;
  // Departure stamp (fraymus-passport-v1 stamp seam): who, when in Chronos minutes, a one-time nonce,
  // the stamp over those three, and the receipt stamp (hashChain of this harbor's ledger).
  subject?: string;
  issuedMinute?: number;
  nonce?: string;
  stamp?: string;
  receiptStamp?: string;
  timestampIso: string;
}

export interface FerryCrossingReceipt {
  travelId: string;
  passportId: string;
  destinationWorld: CrossWorldId;
  destinationUrl: string;
  navigationUrl: string;
  holderName: string;
  fareCharged: number;
  ferryAccount: string;
  walletAfterFare: number;
  clockMinute?: number;
  duetHash: string;
  passportHash: string;
  timestampIso: string;
}

export interface DuetMergerSnapshot {
  schoolFundCurrent: number;
  schoolFundGoal: number;
  schoolFundPercent: number;
  marcusSkimActive: boolean;
  marcusSkimAmount: number;
  skimsIntercepted: number;
  onRiverboatDeck: boolean;
  lastCarnivalResult: CarnivalPlayResult | null;
  lastTravelPacketHash: string | null;
  lastPassportHash: string | null;
  civicFerryAccount: string;
  civicFerryTreasury: number;
  crossingsCompleted: number;
  lastCrossingReceipt: FerryCrossingReceipt | null;
  lastImportedFrom: string | null;
  lastImportedHolder: string | null;
  lastImportedDeclaredCredits: number | null;
  lastImportedSkills: CrossWorldSkills | null;
  lastImportedDoor: string | null;
  lastImportedBack: string | null;
  approvedDestinations: ApprovedDestinationEntry[];
}

export type CanonicalHarborPlace =
  | 'beach'
  | 'ferry_pier'
  | 'west_ferry_terminal'
  | 'plaza'
  | 'boardwalk'
  | 'bridge'
  | 'frostspire'
  | 'radio_station'
  | 'bakehouse';

const PLACE_ALIAS_MAP: Record<string, CanonicalHarborPlace> = {
  sea: 'beach',
  seafront: 'beach',
  ocean: 'beach',
  beach: 'beach',
  shore: 'beach',
  coast: 'beach',
  waterfront: 'beach',
  bay: 'beach',
  pier: 'ferry_pier',
  dock: 'ferry_pier',
  ferry: 'ferry_pier',
  harbor: 'ferry_pier',
  'pier 1': 'ferry_pier',
  slip: 'west_ferry_terminal',
  mainland: 'west_ferry_terminal',
  'west bay': 'west_ferry_terminal',
  passport: 'west_ferry_terminal',
  plaza: 'plaza',
  square: 'plaza',
  fountain: 'plaza',
  boardwalk: 'boardwalk',
  carnival: 'boardwalk',
  riverboat: 'boardwalk',
  bridge: 'bridge',
  strait: 'bridge',
  frostspire: 'frostspire',
  nordic: 'frostspire',
  alpine: 'frostspire',
  radio: 'radio_station',
  studio: 'radio_station',
  bakery: 'bakehouse',
  bakehouse: 'bakehouse',
  cafe: 'bakehouse',
};

const VALID_DESTINATION_IDS = new Set<CrossWorldId>([
  'harborblock_bay',
  'mainland_metropolis',
  'fraymus_city',
  'fraymus_street',
  'the_new_land',
  'ouroboros_city',
]);

const DEFAULT_DESTINATION_LABELS: Record<CrossWorldId, string> = {
  harborblock_bay: 'Harborblock Bay',
  fraymus_city: 'Fraymus City',
  fraymus_street: 'First Street',
  mainland_metropolis: 'Mainland Metropolis',
  the_new_land: 'The New Land',
  ouroboros_city: 'Ouroboros City',
  unknown_world: 'Another world',
};

/**
 * Validates that a destination or return URL uses an explicit safe web scheme (`https:`, or local `http://localhost` / `127.0.0.1`)
 * and contains no embedded credentials or fragment injection.
 */
export function sanitizeApprovedWebUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return null;
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isHttps && !isLocalHttp) return null;
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates an inbound `back` URL strictly against approved origins (never allowing arbitrary open redirects or `javascript:` URLs).
 */
export function validateBackUrl(raw: unknown, approvedOrigins: readonly string[]): string | null {
  const cleaned = sanitizeApprovedWebUrl(raw);
  if (!cleaned) return null;
  try {
    const candidateOrigin = new URL(cleaned).origin;
    if (approvedOrigins.length === 0) return null;
    const allowed = approvedOrigins.some((o) => {
      try {
        return new URL(o).origin === candidateOrigin;
      } catch {
        return false;
      }
    });
    return allowed ? cleaned : null;
  } catch {
    return null;
  }
}

/**
 * Resolves natural-language place vocabulary (including sea <-> beach parity) to a canonical Harborblock location.
 */
export function resolveHarborPlaceAlias(raw: string): CanonicalHarborPlace | null {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ');
  if (!cleaned) return null;
  if (PLACE_ALIAS_MAP[cleaned]) return PLACE_ALIAS_MAP[cleaned];
  for (const [alias, canonical] of Object.entries(PLACE_ALIAS_MAP)) {
    if (cleaned.includes(alias)) return canonical;
  }
  return null;
}

export function sampleRiverboatPose(elapsedSec: number): RiverboatPose {
  const phase = elapsedSec * 0.22;
  const x = Math.sin(phase) * 20.0 + 4.0;
  const z = 39.4 + Math.cos(phase * 2) * 1.1;
  const dx = Math.cos(phase) * 20.0 * 0.22;
  const dz = -Math.sin(phase * 2) * 2.2 * 0.22;
  const heading = Math.atan2(dx, dz);
  return {
    x,
    z,
    deckY: 1.05,
    heading,
    halfLen: 6.4,
    halfWidth: 2.8,
  };
}

export function isPointOnRiverboatDeck(px: number, pz: number, pose: RiverboatPose): boolean {
  const dx = px - pose.x;
  const dz = pz - pose.z;
  const cosH = Math.cos(-pose.heading);
  const sinH = Math.sin(-pose.heading);
  const localX = dx * cosH - dz * sinH;
  const localZ = dx * sinH + dz * cosH;
  return Math.abs(localX) <= pose.halfWidth && Math.abs(localZ) <= pose.halfLen;
}

export function carryPlayerWithRiverboat(
  px: number,
  pz: number,
  prevPose: RiverboatPose,
  nextPose: RiverboatPose,
): { x: number; z: number } {
  const deltaX = nextPose.x - prevPose.x;
  const deltaZ = nextPose.z - prevPose.z;
  return {
    x: px + deltaX,
    z: pz + deltaZ,
  };
}

export function isPointOnBoardwalkPier(x: number, z: number): boolean {
  return (
    x >= BOARDWALK_BOUNDS.minX &&
    x <= BOARDWALK_BOUNDS.maxX &&
    z >= BOARDWALK_BOUNDS.minZ &&
    z <= BOARDWALK_BOUNDS.maxZ
  );
}

// Where a traveler came from. A world this harbor does not know arrives as 'unknown_world',
// not as Harborblock Bay, so a stranger is never mistaken for a local.
function normalizeOriginWorld(val: unknown): CrossWorldId {
  if (typeof val !== 'string') return 'unknown_world';
  const low = val.trim().toLowerCase();
  const flat = low.replace(/[^a-z0-9]/g, '');
  if (low.includes('mainland')) return 'mainland_metropolis';
  if (low.includes('street') || low.includes('first_street') || low.includes('first-street')) {
    return 'fraymus_street';
  }
  if (flat.includes('newland')) return 'the_new_land';
  if (flat.startsWith('ouroboros')) return 'ouroboros_city';
  if (low.includes('fraymus') || low.includes('open-world') || low.includes('open_world')) {
    return 'fraymus_city';
  }
  if (flat.startsWith('harbor')) return 'harborblock_bay';
  return 'unknown_world';
}

function normalizeWeather(val: unknown): WeatherType {
  if (
    val === 'clear' ||
    val === 'rain' ||
    val === 'storm' ||
    val === 'snow' ||
    val === 'fog' ||
    val === 'rainbow'
  ) {
    return val;
  }
  return 'clear';
}

function normalizeTimeOfDay(val: unknown): TimeOfDay {
  if (val === 'dawn' || val === 'day' || val === 'sunset' || val === 'night') {
    return val;
  }
  return 'sunset';
}

function encodeBase64UrlUtf8(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(bin)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64UrlUtf8(raw: string): string | null {
  try {
    const cleaned = raw.trim();
    if (!cleaned || /[^A-Za-z0-9+/_=-]/.test(cleaned)) return null;
    const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    let bytes: Uint8Array;
    if (typeof atob === 'function') {
      const bin = atob(padded);
      bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } else {
      bytes = new Uint8Array(Buffer.from(padded, 'base64'));
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Canonical URL-safe base64 UTF-8 JSON `#passport=` encoder compatible with street `atob` + UTF-8 `TextDecoder`.
 */
export function encodePassport(payload: Record<string, unknown>): string {
  return `#passport=${encodeBase64UrlUtf8(payload)}`;
}

/**
 * Strict raw passport decoder: enforces max raw length (`<= 24000`), accepts canonical base64url UTF-8 JSON
 * and legacy URI-encoded JSON on migration input only. Returns null on malformed/non-object/invalid UTF-8 input.
 */
export function decodePassport(raw: string): Record<string, unknown> | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_PASSPORT_RAW_LENGTH) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let extracted = trimmed;
  const paramMatch = trimmed.match(/(?:[?#&])(passport|duet)=([^&#]+)/i);
  if (paramMatch) {
    extracted = paramMatch[2];
  } else if (trimmed.startsWith('#passport=')) {
    extracted = trimmed.slice(10);
  } else if (trimmed.startsWith('?passport=')) {
    extracted = trimmed.slice(10);
  } else if (trimmed.startsWith('passport=')) {
    extracted = trimmed.slice(9);
  } else if (trimmed.startsWith('#duet=')) {
    extracted = trimmed.slice(6);
  } else if (trimmed.startsWith('duet=')) {
    extracted = trimmed.slice(5);
  }

  let candidateStr: string;
  try {
    candidateStr = decodeURIComponent(extracted);
  } catch {
    return null;
  }

  if (candidateStr.length > MAX_PASSPORT_RAW_LENGTH) return null;

  // Legacy migration input: raw/URI-encoded JSON
  try {
    const parsedJson = JSON.parse(candidateStr);
    if (parsedJson && typeof parsedJson === 'object' && !Array.isArray(parsedJson)) {
      return parsedJson as Record<string, unknown>;
    }
    return null;
  } catch {
    // Fall through to canonical URL-safe base64 UTF-8 JSON
  }

  const utf8Json = decodeBase64UrlUtf8(candidateStr);
  if (!utf8Json) return null;
  try {
    const parsedB64 = JSON.parse(utf8Json);
    if (parsedB64 && typeof parsedB64 === 'object' && !Array.isArray(parsedB64)) {
      return parsedB64 as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

// Unsigned ferry passports carry narrative identity, never spendable credits.
const UNSAFE_WIRE_ALIASES = new Set(['passport', 'credits', 'walletCredits', 'balance', 'cash', 'wallet', 'coins', 'glowingShells', 'trip', 'travelId', 'back']);

function narrativeExtraFields(fields?: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields ?? {})) {
    if (UNSAFE_WIRE_ALIASES.has(k)) continue;
    if (/^(bearer|token|api_?key|secret|password|authorization|bearerToken|apiKey)$/i.test(k)) continue;
    result[k] = v;
  }
  return result;
}

const CANONICAL_TRIP_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,39}$/;
const MAX_STREET_PASSPORT_PAYLOAD = 4000;

function isCanonicalTripId(value: unknown): value is string {
  return typeof value === 'string' && CANONICAL_TRIP_ID.test(value);
}

export function newTravelId(): string {
  return typeof globalThis.crypto?.randomUUID === 'function'
    ? `trv-${globalThis.crypto.randomUUID()}`
    : `trv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

// The City and Street return readers allow only loopback. Never transport
// query/fragment credentials or a hosted page as a return destination.
export function localPassportReturnUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 2048) return null;
  try {
    const u = new URL(raw);
    if (!['http:', 'https:'].includes(u.protocol) ||
        !['127.0.0.1', 'localhost'].includes(u.hostname) ||
        u.username || u.password) return null;
    return u.origin + u.pathname;
  } catch { return null; }
}

function buildCanonicalWirePayload(packet: CommonwealthTravelPacket): Record<string, unknown> {
  const trip = isCanonicalTripId(packet.travelId ?? packet.trip) ? (packet.travelId ?? packet.trip)! : newTravelId();
  const minute = packet.minuteOfDay ?? packet.clockMinute;
  const derivedHour =
    typeof packet.hour === 'number' && Number.isFinite(packet.hour)
      ? Math.max(0, Math.min(23, Math.floor(packet.hour)))
      : minute !== undefined
        ? Math.floor((((minute % 1440) + 1440) % 1440) / 60)
        : undefined;
  const id = packet.id ?? packet.passportId ?? `hb-${Date.now().toString(36)}`;
  const holderName = packet.holderName?.trim() || 'Harborblock Resident';
  const back = localPassportReturnUrl(packet.back);

  return {
    ...narrativeExtraFields(packet.extraFields),
    format: 'fraymus-passport-v1',
    schema: 'fraymus-passport-v1',
    fxKeyId: 'fx-6cdb',
    version: 1,
    id,
    passportId: packet.passportId ?? id,
    ...(packet.travelId ? { travelId: packet.travelId } : {}),
    from: packet.originWorld,
    originWorld: packet.originWorld,
    to: packet.destinationWorld ?? 'fraymus_city',
    destinationWorld: packet.destinationWorld ?? 'fraymus_city',
    holderName,
    name: holderName,
    ...(packet.door ? { door: packet.door } : {}),
    ...(back ? { back } : {}),
    ...(derivedHour !== undefined ? { hour: derivedHour } : {}),
    ...(minute !== undefined ? { minuteOfDay: minute, clockMinute: minute } : {}),
    weather: packet.weather,
    timeOfDay: packet.timeOfDay,
    ...(packet.skills ? { skills: { ...packet.skills } } : {}),
    credits: 0,
    walletCredits: 0,
    glowingShells: 0,
    ...(packet.extras ? { extras: { ...packet.extras } } : {}),
    trip,
    actNumber: packet.actNumber,
    skyEntropyLevel: packet.skyEntropyLevel,
    installedApps: packet.installedApps,
    farePaid: packet.farePaid ?? CROSSING_FERRY_FARE,
    ferryAccount: packet.ferryAccount ?? CANONICAL_FERRY_ACCOUNT,
    ...(packet.issuedMinute !== undefined && packet.nonce && packet.stamp
      ? { subject: packet.subject ?? id, issuedMinute: packet.issuedMinute, nonce: packet.nonce, stamp: packet.stamp }
      : {}),
    ...(packet.receiptStamp ? { receiptStamp: packet.receiptStamp } : {}),
    timestampIso: packet.timestampIso,
  };
}

/**
 * Encodes a travel packet into canonical URL-safe base64 UTF-8 JSON under `#passport=`.
 */
export function encodeCrossWorldPassportHash(packet: CommonwealthTravelPacket): string {
  return encodePassport(buildCanonicalWirePayload(packet));
}

/**
 * Encodes a legacy `#duet=` hash using URL-safe base64 UTF-8 JSON (still decodable via `decodeTravelPacketHash`).
 */
export function encodeTravelPacketHash(packet: CommonwealthTravelPacket): string {
  return `#duet=${encodeBase64UrlUtf8(buildCanonicalWirePayload(packet))}`;
}

/**
 * Safely parses `#passport=...` (canonical base64url UTF-8 JSON), legacy `#duet=...`, `?passport=...`,
 * full crossing URLs, or plain URI JSON on migration input.
 * Validates schema/length, preserves exact street schema (`holderName`, `id`, `from`, `door`, `back`, `hour`,
 * `minuteOfDay`, `weather`, `skills`, `credits`, `extras`, `trip`), validates `back` against approved origins,
 * and marks credits as `declaredCreditsUnverified: true` so callers never trust URL-supplied funds/authority.
 */
export function decodeTravelPacketHash(
  raw: string | null | undefined,
  options?: { approvedBackOrigins?: readonly string[]; seenNonces?: Set<string> },
): CommonwealthTravelPacket | null {
  if (!raw || typeof raw !== 'string' || raw.length > MAX_PASSPORT_RAW_LENGTH) return null;

  const parsedRaw = decodePassport(raw);
  if (!parsedRaw) return null;

  const body =
    parsedRaw.passport && typeof parsedRaw.passport === 'object' && !Array.isArray(parsedRaw.passport)
      ? (parsedRaw.passport as Record<string, unknown>)
      : parsedRaw;

  const walletNested =
    body.wallet && typeof body.wallet === 'object' && !Array.isArray(body.wallet)
      ? (body.wallet as Record<string, unknown>)
      : null;

  const numericCredits =
    typeof body.walletCredits === 'number'
      ? body.walletCredits
      : typeof body.credits === 'number'
        ? body.credits
        : typeof body.balance === 'number'
          ? body.balance
          : typeof body.cash === 'number'
            ? body.cash
            : typeof body.wallet === 'number'
              ? body.wallet
              : walletNested && typeof walletNested.credits === 'number'
                ? walletNested.credits
                : walletNested && typeof walletNested.balance === 'number'
                  ? walletNested.balance
                  : 0; // a pass that names no money at all brings none, which is what every pass may bring

  if (!Number.isFinite(numericCredits) || numericCredits < 0 || numericCredits > 10_000_000) {
    return null;
  }

  if (typeof body.version === 'number' && body.version !== 1) {
    return null;
  }

  const originVal = body.originWorld ?? body.from ?? body.origin ?? body.world ?? 'mainland_metropolis';
  const destVal = body.destinationWorld ?? body.to ?? body.destination;
  const holderVal = body.holderName ?? body.name ?? body.holder ?? body.citizen ?? body.agentName;
  const cleanHolder =
    typeof holderVal === 'string' && holderVal.trim()
      ? holderVal.trim().slice(0, 80)
      : undefined;

  const clockVal =
    typeof body.minuteOfDay === 'number'
      ? body.minuteOfDay
      : typeof body.clockMinute === 'number'
        ? body.clockMinute
        : undefined;
  const normalizedClock =
    clockVal !== undefined && Number.isFinite(clockVal)
      ? Math.round((((clockVal % 1440) + 1440) % 1440) * 100) / 100
      : undefined;

  const hourVal =
    typeof body.hour === 'number' && Number.isFinite(body.hour)
      ? Math.max(0, Math.min(23, Math.floor(body.hour)))
      : normalizedClock !== undefined
        ? Math.floor(normalizedClock / 60)
        : undefined;

  let skills: CrossWorldSkills | undefined;
  if (body.skills && typeof body.skills === 'object' && !Array.isArray(body.skills)) {
    const extracted: CrossWorldSkills = {};
    let hasAny = false;
    for (const [k, v] of Object.entries(body.skills as Record<string, unknown>)) {
      if (k.length <= 40 && typeof v === 'number' && Number.isFinite(v)) {
        extracted[k] = v;
        hasAny = true;
      }
    }
    if (hasAny) skills = extracted;
  }

  const extras =
    body.extras && typeof body.extras === 'object' && !Array.isArray(body.extras)
      ? ({ ...(body.extras as Record<string, unknown>) })
      : undefined;

  // Legacy object IDs are migration-only; never coerce an arbitrary object to a string.
  // The parser still marks all incoming money unverified.
  const trip = isCanonicalTripId(body.trip)
    ? body.trip
    : body.trip && typeof body.trip === 'object' && !Array.isArray(body.trip) &&
        isCanonicalTripId((body.trip as Record<string, unknown>).id)
      ? (body.trip as { id: string }).id
      : undefined;
  if (body.trip !== undefined && trip === undefined) return null;

  const door = typeof body.door === 'string' && body.door.trim() ? body.door.trim().slice(0, 80) : undefined;

  // Validate `back` URL strictly against approved origins; never trust arbitrary back URLs!
  let validBack: string | undefined;
  let rejectedBackUrl = false;
  if (body.back !== undefined && body.back !== null && body.back !== '') {
    const checked = validateBackUrl(body.back, options?.approvedBackOrigins ?? []);
    if (checked) {
      validBack = checked;
    } else {
      rejectedBackUrl = true;
    }
  }

  const idVal =
    typeof body.id === 'string' && body.id.trim()
      ? body.id.trim().slice(0, 80)
      : typeof body.passportId === 'string' && body.passportId.trim()
        ? body.passportId.trim().slice(0, 80)
        : undefined;

  // Stamp gate: clean fraymus-passport-v1 packets (no stamp fields) pass for Island compatibility;
  // a tampered stamp, an incomplete stamp, or a nonce this harbor has already seen is turned away.
  if (options?.seenNonces) {
    const gate = verifyPassportPacket({ ...body, subject: typeof body.subject === 'string' ? body.subject : idVal }, options.seenNonces);
    if (!gate.ok) return null;
  }

  const KNOWN_PASSPORT_KEYS = new Set([
    'version',
    'v',
    'id',
    'passportId',
    'travelId',
    'originWorld',
    'from',
    'origin',
    'world',
    'destinationWorld',
    'to',
    'destination',
    'holderName',
    'name',
    'holder',
    'citizen',
    'agentName',
    'door',
    'back',
    'hour',
    'walletCredits',
    'credits',
    'balance',
    'cash',
    'wallet',
    'glowingShells',
    'timeOfDay',
    'weather',
    'clockMinute',
    'minuteOfDay',
    'actNumber',
    'skyEntropyLevel',
    'installedApps',
    'skills',
    'extras',
    'trip',
    'extraFields',
    'farePaid',
    'ferryAccount',
    'timestampIso',
    'issuedAt',
    'subject',
    'issuedMinute',
    'nonce',
    'stamp',
    'receiptStamp',
  ]);
  const extraFields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body)) {
    if (!KNOWN_PASSPORT_KEYS.has(k) && v !== undefined) {
      extraFields[k] = v;
    }
  }
  const hasExtra = Object.keys(extraFields).length > 0;

  return {
    version: 1,
    ...(idVal ? { id: idVal, passportId: idVal } : {}),
    ...(typeof body.travelId === 'string' && body.travelId.trim()
      ? { travelId: body.travelId.trim().slice(0, 80) }
      : {}),
    originWorld: normalizeOriginWorld(originVal),
    destinationWorld: destVal ? normalizeOriginWorld(destVal) : undefined,
    holderName: cleanHolder,
    ...(door ? { door } : {}),
    ...(validBack ? { back: validBack } : {}),
    ...(rejectedBackUrl ? { rejectedBackUrl: true } : {}),
    ...(hourVal !== undefined ? { hour: hourVal } : {}),
    // Cash stays in the harbor: whatever a packet declares, nothing is echoed back as money.
    walletCredits: 0,
    credits: 0,
    declaredCreditsUnverified: true,
    ...(typeof body.receiptStamp === 'string' ? { receiptStamp: body.receiptStamp.slice(0, 64) } : {}),
    glowingShells: Math.max(
      0,
      Math.round(typeof body.glowingShells === 'number' && Number.isFinite(body.glowingShells) ? body.glowingShells : 0),
    ),
    timeOfDay: normalizeTimeOfDay(body.timeOfDay ?? (hourVal === undefined ? undefined : timeOfDayAt(hourVal))),
    weather: normalizeWeather(body.weather),
    clockMinute: normalizedClock,
    minuteOfDay: normalizedClock,
    actNumber: Math.max(
      1,
      Math.min(3, Math.round(typeof body.actNumber === 'number' && Number.isFinite(body.actNumber) ? body.actNumber : 1)),
    ),
    skyEntropyLevel: Math.max(
      0,
      Math.min(
        100,
        Math.round(typeof body.skyEntropyLevel === 'number' && Number.isFinite(body.skyEntropyLevel) ? body.skyEntropyLevel : 14),
      ),
    ),
    installedApps: Array.isArray(body.installedApps) ? body.installedApps.slice(0, 32).map(String) : [],
    ...(skills ? { skills } : {}),
    ...(extras ? { extras } : {}),
    ...(trip !== undefined ? { trip } : {}),
    ...(hasExtra ? { extraFields } : {}),
    farePaid:
      typeof body.farePaid === 'number' && Number.isFinite(body.farePaid)
        ? Math.max(0, Math.round(body.farePaid))
        : undefined,
    ferryAccount: typeof body.ferryAccount === 'string' ? body.ferryAccount.slice(0, 64) : undefined,
    timestampIso:
      typeof body.timestampIso === 'string'
        ? body.timestampIso
        : typeof body.issuedAt === 'string'
          ? body.issuedAt
          : new Date().toISOString(),
  };
}

export const decodeCrossWorldPassport = decodeTravelPacketHash;

export class DuetBoardwalkEngine {
  private schoolFundCurrent = 340;
  private readonly schoolFundGoal = 1000;
  private marcusSkimActive = true;
  private marcusSkimAmount = 140;
  private skimsIntercepted = 0;
  private onRiverboatDeck = false;
  private spinNonce = 1;
  private crossingNonce = 100;
  private lastResult: CarnivalPlayResult | null = null;
  private lastTravelPacketHash: string | null = null;
  private lastPassportHash: string | null = null;
  private civicFerryTreasury = 0;
  private crossingsCompleted = 0;
  private lastCrossingReceipt: FerryCrossingReceipt | null = null;
  private lastImportedFrom: string | null = null;
  private lastImportedHolder: string | null = null;
  private lastImportedDeclaredCredits: number | null = null;
  // Nonces of stamped passports that already arrived here; a second arrival is a replay.
  public readonly seenPassportNonces: Set<string> = new PersistentNonceSet();
  private lastImportedSkills: CrossWorldSkills | null = null;
  private lastImportedDoor: string | null = null;
  private lastImportedBack: string | null = null;
  private lastImportedExtras: Record<string, unknown> | null = null;
  private lastImportedTrip: Record<string, unknown> | string | null = null;
  private lastImportedExtraFields: Record<string, unknown> | null = null;

  // Explicit approved destination registry: unconfigured by default — NEVER guesses URLs.
  private destinationRegistry = new Map<CrossWorldId, ApprovedDestinationEntry>();
  // Idempotent crossing ledger keyed by travelId so retries / double clicks never double-charge 4CR.
  private receiptsByTravelId = new Map<string, FerryCrossingReceipt>();

  constructor(initialDestinations?: Partial<Record<CrossWorldId, string>>) {
    for (const id of VALID_DESTINATION_IDS) {
      const configuredUrl = initialDestinations ? sanitizeApprovedWebUrl(initialDestinations[id]) : null;
      this.destinationRegistry.set(id, {
        id,
        label: DEFAULT_DESTINATION_LABELS[id],
        baseUrl: configuredUrl,
        configured: Boolean(configuredUrl),
      });
    }
  }

  public registerApprovedDestination(id: CrossWorldId, rawUrl: string | null): boolean {
    if (!VALID_DESTINATION_IDS.has(id)) return false;
    if (rawUrl === null || rawUrl.trim() === '') {
      this.destinationRegistry.set(id, {
        id,
        label: DEFAULT_DESTINATION_LABELS[id],
        baseUrl: null,
        configured: false,
      });
      return true;
    }
    const clean = sanitizeApprovedWebUrl(rawUrl);
    if (!clean) return false;
    this.destinationRegistry.set(id, {
      id,
      label: DEFAULT_DESTINATION_LABELS[id],
      baseUrl: clean,
      configured: true,
    });
    return true;
  }

  public getApprovedDestination(id: CrossWorldId): ApprovedDestinationEntry | null {
    return this.destinationRegistry.get(id) ?? null;
  }

  public getApprovedBackOrigins(): string[] {
    const origins: string[] = [];
    for (const entry of this.destinationRegistry.values()) {
      if (entry.baseUrl) origins.push(entry.baseUrl);
    }
    return origins;
  }

  public setOnRiverboatDeck(onDeck: boolean): void {
    this.onRiverboatDeck = onDeck;
  }

  public recordImportedPassport(packet: CommonwealthTravelPacket): void {
    this.lastImportedFrom = packet.originWorld;
    this.lastImportedHolder = packet.holderName ?? 'Visiting Resident';
    this.lastImportedDeclaredCredits = 0;
    if (packet.skills) {
      this.lastImportedSkills = { ...packet.skills };
    }
    if (packet.door) {
      this.lastImportedDoor = packet.door;
    }
    if (packet.back) {
      this.lastImportedBack = packet.back;
    }
    if (packet.extras) {
      this.lastImportedExtras = { ...packet.extras };
    }
    if (packet.trip !== undefined) {
      this.lastImportedTrip = packet.trip;
    }
    if (packet.extraFields) {
      this.lastImportedExtraFields = { ...packet.extraFields };
    }
  }

  public playGame(
    game: CarnivalPlayResult['game'],
    wager: number,
    playerCash: number,
  ): { ok: boolean; result?: CarnivalPlayResult; error?: string } {
    const stake = Math.max(10, Math.round(wager));
    if (playerCash < stake) {
      return { ok: false, error: `Need $${stake} to play ${game.replace(/_/g, ' ')}.` };
    }
    this.spinNonce += 1;
    const roll = ((this.spinNonce * 1103515245 + 12345) >>> 16) % 100;

    let payout = 0;
    let headline = '';
    if (game === 'lucky_wheel') {
      if (roll >= 72) {
        payout = Math.round(stake * 2.5);
        headline = `Lucky Wheel hit GOLD SECTOR! Won $${payout}!`;
      } else if (roll >= 40) {
        payout = Math.round(stake * 1.4);
        headline = `Lucky Wheel landed TEAL BONUS! Won $${payout}.`;
      } else {
        payout = 0;
        headline = `Lucky Wheel missed—70% of house stake funded Harborblock Schools!`;
      }
    } else if (game === 'ring_toss') {
      if (roll >= 55) {
        payout = Math.round(stake * 2.0);
        headline = `Midway Ring Toss ringer! Won $${payout}!`;
      } else {
        payout = 0;
        headline = `Ring bounced off the bottle—proceeds boosted the Transit Fund!`;
      }
    } else {
      if (roll >= 52) {
        payout = Math.round(stake * 2.1);
        headline = `Riverboat 21! Beat the dealer for $${payout}!`;
      } else {
        payout = 0;
        headline = `Dealer drew 20—70% of house edge routed to Commonwealth Schools.`;
      }
    }

    const houseEdge = payout === 0 ? stake : Math.max(4, Math.round(stake * 0.15));
    const schoolFundAdded = Math.round(houseEdge * 0.7);
    this.schoolFundCurrent = Math.min(this.schoolFundGoal, this.schoolFundCurrent + schoolFundAdded);

    if (!this.marcusSkimActive && this.spinNonce % 3 === 0) {
      this.marcusSkimActive = true;
      this.marcusSkimAmount = 120 + (this.spinNonce % 4) * 20;
    }

    const result: CarnivalPlayResult = {
      game,
      wager: stake,
      payout,
      netDelta: payout - stake,
      schoolFundAdded,
      headline,
    };
    this.lastResult = result;
    return { ok: true, result };
  }

  public interceptMarcusSkim(): {
    ok: boolean;
    bountyCash: number;
    recoveredToSchool: number;
    summary: string;
  } {
    if (!this.marcusSkimActive) {
      return {
        ok: false,
        bountyCash: 0,
        recoveredToSchool: 0,
        summary: 'Boardwalk escrow is currently clean—no active skim by Marcus Vane.',
      };
    }
    const recoveredToSchool = this.marcusSkimAmount;
    const bountyCash = 110;
    this.marcusSkimActive = false;
    this.marcusSkimAmount = 0;
    this.skimsIntercepted += 1;
    this.schoolFundCurrent = Math.min(this.schoolFundGoal, this.schoolFundCurrent + recoveredToSchool);
    return {
      ok: true,
      bountyCash,
      recoveredToSchool,
      summary: `Intercepted Marcus Vane's skim! Returned $${recoveredToSchool} to the School Fund & earned +$${bountyCash} bounty!`,
    };
  }

  public createTravelPacket(
    input: Omit<CommonwealthTravelPacket, 'version' | 'originWorld' | 'timestampIso'>,
  ): {
    packet: CommonwealthTravelPacket;
    hash: string;
    passportHash: string;
  } {
    const minute = input.minuteOfDay ?? input.clockMinute;
    const hour =
      input.hour ??
      (minute !== undefined ? Math.floor((((minute % 1440) + 1440) % 1440) / 60) : undefined);
    const skills = input.skills ?? this.lastImportedSkills ?? undefined;
    // What another world put in the pass travels on beside this harbor's own extras, if it is small.
    const carried = this.lastImportedExtras && (!input.extras || JSON.stringify(this.lastImportedExtras).length <= 400) ? this.lastImportedExtras : null;
    const extras = carried || input.extras ? { ...carried, ...input.extras } : undefined;
    const trip = input.travelId ?? input.trip ?? newTravelId();
    if (!isCanonicalTripId(trip) || (input.trip !== undefined && input.trip !== trip)) {
      throw new TypeError('Passport trip must be a bounded canonical string tied to travelId.');
    }
    const extraFields = input.extraFields ?? this.lastImportedExtraFields ?? undefined;
    const door = input.door ?? this.lastImportedDoor ?? 'west_bay_ferry_slip';
    // An outbound note returns to the world it actually left, not the
    // previous passport's return address or a user-supplied remote URL.
    const validatedBack = localPassportReturnUrl(input.back) ?? undefined;

    const packet: CommonwealthTravelPacket = {
      version: 1,
      originWorld: 'harborblock_bay',
      ...input,
      walletCredits: 0,
      glowingShells: 0,
      door,
      back: validatedBack,
      ...(hour !== undefined ? { hour } : {}),
      ...(minute !== undefined ? { clockMinute: minute, minuteOfDay: minute } : {}),
      ...(skills ? { skills: { ...skills } } : {}),
      ...(extras ? { extras: { ...extras } } : {}),
      trip,
      ...(extraFields ? { extraFields: narrativeExtraFields(extraFields) } : {}),
      ferryAccount: input.ferryAccount ?? CANONICAL_FERRY_ACCOUNT,
      timestampIso: new Date().toISOString(),
    };
    const hash = encodeTravelPacketHash(packet);
    const passportHash = encodeCrossWorldPassportHash(packet);
    this.lastTravelPacketHash = hash;
    this.lastPassportHash = passportHash;
    return { packet, hash, passportHash };
  }

  /**
   * Validates destination against the approved destination registry BEFORE any fare mutation,
   * enforces idempotency by `travelId` (retries / double-clicks never double-charge 4CR),
   * collects the canonical 4-credit crossing fare into `civic-ferry`, and returns the canonical
   * URL-safe base64 `#passport=` navigation URL.
   */
  public departOnCrossWorldFerry(input: {
    destinationWorld: CrossWorldId;
    travelId?: string;
    holderName?: string;
    door?: string;
    backUrl?: string;
    playerCash: number;
    glowingShells: number;
    timeOfDay: TimeOfDay;
    weather: WeatherType;
    clockMinute?: number;
    minuteOfDay?: number;
    actNumber: number;
    skyEntropyLevel: number;
    installedApps: string[];
    skills?: CrossWorldSkills;
    extras?: Record<string, unknown>;
    trip?: Record<string, unknown> | string;
    extraFields?: Record<string, unknown>;
    freeTransitActive?: boolean;
    issuedMinute?: number;
    receiptStamp?: string;
  }): {
    ok: boolean;
    idempotentReplay?: boolean;
    fareCharged: number;
    ferryAccount: string;
    packet?: CommonwealthTravelPacket;
    duetHash?: string;
    passportHash?: string;
    navigationUrl?: string;
    receipt?: FerryCrossingReceipt;
    error?: string;
  } {
    // 1. Validate destination BEFORE any fare mutation — never guess unconfigured destinations!
    const destEntry = this.destinationRegistry.get(input.destinationWorld);
    if (!destEntry || !destEntry.configured || !destEntry.baseUrl) {
      return {
        ok: false,
        fareCharged: 0,
        ferryAccount: CANONICAL_FERRY_ACCOUNT,
        error: `Destination "${input.destinationWorld}" is not configured in the approved destination registry — no fare charged.`,
      };
    }

    // 2. Idempotency check by travelId: retries/double-clicks return existing receipt with 0 additional charge!
    const travelId = input.travelId ?? input.trip ?? newTravelId();
    if (!isCanonicalTripId(travelId) || (input.trip !== undefined && input.trip !== travelId)) {
      return {
        ok: false,
        fareCharged: 0,
        ferryAccount: CANONICAL_FERRY_ACCOUNT,
        error: 'Invalid trip: expected a bounded canonical string matching travelId - no fare charged.',
      };
    }
    const existing = this.receiptsByTravelId.get(travelId);
    if (existing) {
      return {
        ok: true,
        idempotentReplay: true,
        fareCharged: 0,
        ferryAccount: existing.ferryAccount,
        duetHash: existing.duetHash,
        passportHash: existing.passportHash,
        navigationUrl: existing.navigationUrl,
        receipt: existing,
      };
    }

    // 3. Validate sufficient purse balance BEFORE mutating treasury/ledger
    const fare = input.freeTransitActive ? 0 : CROSSING_FERRY_FARE;
    if (input.playerCash < fare) {
      return {
        ok: false,
        fareCharged: 0,
        ferryAccount: CANONICAL_FERRY_ACCOUNT,
        error: `Need $${fare} CR to board the cross-world ferry.`,
      };
    }

    const walletAfterFare = Math.max(0, Math.round(input.playerCash - fare));
    const passportId = `hb-pass-${this.crossingNonce + 1}`;
    const holderName =
      input.holderName?.trim() || this.lastImportedHolder || 'Harborblock Resident';
    const minute = input.minuteOfDay ?? input.clockMinute;
    const safeBack = localPassportReturnUrl(input.backUrl) ?? undefined;
    const previousHash = this.lastTravelPacketHash;
    const previousPassportHash = this.lastPassportHash;
    // Stamp the departure: the travelId is this trip's one-time nonce.
    const issuedMinute = input.issuedMinute ?? chronosAbsoluteMinute(Date.now());
    const { packet, hash, passportHash } = this.createTravelPacket({
      id: passportId,
      passportId,
      subject: passportId,
      issuedMinute,
      nonce: travelId,
      stamp: passportStamp(passportId, issuedMinute, travelId),
      receiptStamp: input.receiptStamp ?? currentReceiptStamp(),
      travelId,
      destinationWorld: input.destinationWorld,
      holderName,
      door: input.door ?? 'west_bay_ferry_slip',
      ...(safeBack ? { back: safeBack } : {}),
      walletCredits: 0,
      glowingShells: 0,
      timeOfDay: input.timeOfDay,
      weather: input.weather,
      clockMinute: minute,
      minuteOfDay: minute,
      actNumber: input.actNumber,
      skyEntropyLevel: input.skyEntropyLevel,
      installedApps: input.installedApps,
      skills: input.skills,
      extras: input.extras,
      trip: travelId,
      extraFields: input.extraFields,
      farePaid: fare,
      ferryAccount: CANONICAL_FERRY_ACCOUNT,
    });

    // The street reader accepts at most 4000 base64url characters. Fail without charging.
    if (passportHash.slice('#passport='.length).length > MAX_STREET_PASSPORT_PAYLOAD) {
      this.lastTravelPacketHash = previousHash;
      this.lastPassportHash = previousPassportHash;
      return {
        ok: false,
        fareCharged: 0,
        ferryAccount: CANONICAL_FERRY_ACCOUNT,
        error: 'Passport exceeds the Street payload budget - no fare charged.',
      };
    }
    this.civicFerryTreasury += fare;
    this.crossingsCompleted += 1;
    this.crossingNonce += 1;
    const navigationUrl = `${destEntry.baseUrl}${passportHash}`;
    const receipt: FerryCrossingReceipt = {
      travelId,
      passportId,
      destinationWorld: input.destinationWorld,
      destinationUrl: destEntry.baseUrl,
      navigationUrl,
      holderName,
      fareCharged: fare,
      ferryAccount: CANONICAL_FERRY_ACCOUNT,
      walletAfterFare,
      clockMinute: minute,
      duetHash: hash,
      passportHash,
      timestampIso: packet.timestampIso,
    };
    this.receiptsByTravelId.set(travelId, receipt);
    this.lastCrossingReceipt = receipt;

    return {
      ok: true,
      idempotentReplay: false,
      fareCharged: fare,
      ferryAccount: CANONICAL_FERRY_ACCOUNT,
      packet,
      duetHash: hash,
      passportHash,
      navigationUrl,
      receipt,
    };
  }

  public getSnapshot(): DuetMergerSnapshot {
    return {
      schoolFundCurrent: this.schoolFundCurrent,
      schoolFundGoal: this.schoolFundGoal,
      schoolFundPercent: Math.min(100, Math.round((this.schoolFundCurrent / this.schoolFundGoal) * 100)),
      marcusSkimActive: this.marcusSkimActive,
      marcusSkimAmount: this.marcusSkimAmount,
      skimsIntercepted: this.skimsIntercepted,
      onRiverboatDeck: this.onRiverboatDeck,
      lastCarnivalResult: this.lastResult ? { ...this.lastResult } : null,
      lastTravelPacketHash: this.lastTravelPacketHash,
      lastPassportHash: this.lastPassportHash,
      civicFerryAccount: CANONICAL_FERRY_ACCOUNT,
      civicFerryTreasury: this.civicFerryTreasury,
      crossingsCompleted: this.crossingsCompleted,
      lastCrossingReceipt: this.lastCrossingReceipt ? { ...this.lastCrossingReceipt } : null,
      lastImportedFrom: this.lastImportedFrom,
      lastImportedHolder: this.lastImportedHolder,
      lastImportedDeclaredCredits: this.lastImportedDeclaredCredits,
      lastImportedSkills: this.lastImportedSkills ? { ...this.lastImportedSkills } : null,
      lastImportedDoor: this.lastImportedDoor,
      lastImportedBack: this.lastImportedBack,
      approvedDestinations: Array.from(this.destinationRegistry.values()).map((d) => ({ ...d })),
    };
  }
}
