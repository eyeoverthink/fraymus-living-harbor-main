// Pure-logic First Street Systems & Fraynix v4.5 Affective Ternary Router
// Ported cleanly to TypeScript with zero DOM/Three.js dependencies:
// 1. walk.js spatial helpers: solidOf, inFront, arrive, ahead, nearest, stepWithSolids, volumeAt
// 2. screen.js First Street TV Cinema schedule, channel loop, soundShare crossfade, stripText, cardLine
// 3. district-core.mjs deterministic district compiler, BFS road router & ping-pong walker
// 4. Fraynix v4.5 TernaryQuantizer (BitNet b1.58 W in {-1,0,+1}), 7-Axis Obsidian Affective Sensor,
//    Plutchik opposites, O(1) Hyper-Nodular Emotional Socket Router & Dev Brooks 3-second clarity counter

// ---------------------------------------------------------------------------
// 1. Walk & Spatial Landmark Math (walk.js)
// ---------------------------------------------------------------------------

export interface SolidBox {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface StreetLandmark {
  id: string;
  name: string;
  subtitle: string;
  category: 'cinema' | 'culture' | 'radio' | 'shop' | 'plaza' | 'harbor';
  x: number;
  z: number;
  w: number;
  d: number;
  /** Direction the front facade faces in radians (0 = +Z, PI = -Z, PI/2 = +X, -PI/2 = -X). */
  frontYaw: number;
  /** Stand distance in front of facade center for Quick Trip arrival. */
  arriveDist: number;
  /** Optional resident who tends this place. */
  residentId?: 'ikenna' | 'mateo' | 'nyx' | 'pi';
}

export const HARBORBLOCK_LANDMARKS: readonly StreetLandmark[] = [
  {
    id: 'first_street_tv',
    name: 'First Street TV Cinema',
    subtitle: 'Outdoor Big Screen & Harmonic Channel',
    category: 'cinema',
    x: 10.2,
    z: -19.2,
    w: 7.4,
    d: 2.2,
    frontYaw: -0.25,
    arriveDist: 9.8,
  },
  {
    id: 'harmonicus_theatre',
    name: 'Harmonicus Grand Theatre',
    subtitle: 'Copper-Dome Stage & Live Marquee',
    category: 'culture',
    x: -4.0,
    z: 19.6,
    w: 6.4,
    d: 5.0,
    frontYaw: Math.PI,
    arriveDist: 6.8,
  },
  {
    id: 'pipet_shop',
    name: "PiPet's Pet Shop",
    subtitle: 'First Street Corner Shop & Paw Medallion',
    category: 'shop',
    x: 5.4,
    z: 19.6,
    w: 4.8,
    d: 3.8,
    frontYaw: Math.PI,
    arriveDist: 6.0,
    residentId: 'pi',
  },
  {
    id: 'radio_station',
    name: 'Street Radio Tower',
    subtitle: 'Live Harborblock Broadcast Booth',
    category: 'radio',
    x: -18.5,
    z: -4.2,
    w: 3.8,
    d: 3.2,
    frontYaw: Math.PI * 0.5,
    arriveDist: 5.6,
    residentId: 'mateo',
  },
  {
    id: 'jingle_studio',
    name: "Pi's Jingle Studio",
    subtitle: 'Custom Seeded Jingles & Mastering Room',
    category: 'radio',
    x: -18.5,
    z: 4.2,
    w: 3.6,
    d: 3.1,
    frontYaw: Math.PI * 0.5,
    arriveDist: 5.6,
    residentId: 'ikenna',
  },
  {
    id: 'central_plaza',
    name: 'Central Fountain Plaza',
    subtitle: 'Town Square, Arcade & Warp Commons',
    category: 'plaza',
    x: 0,
    z: -1.6,
    w: 3.8,
    d: 3.8,
    frontYaw: 0,
    arriveDist: 6.4,
    residentId: 'nyx',
  },
  {
    id: 'harbor_lighthouse',
    name: 'Harbor Beacon Lighthouse',
    subtitle: 'Coastal Headland & Marina Pier',
    category: 'harbor',
    x: 21.5,
    z: -13.5,
    w: 4.0,
    d: 4.0,
    frontYaw: -Math.PI * 0.65,
    arriveDist: 7.2,
  },
];

export function solidOf(lm: Pick<StreetLandmark, 'x' | 'z' | 'w' | 'd'>): SolidBox {
  return {
    x0: lm.x - lm.w / 2,
    x1: lm.x + lm.w / 2,
    z0: lm.z - lm.d / 2,
    z1: lm.z + lm.d / 2,
  };
}

export function pointInSolid(x: number, z: number, box: SolidBox, pad = 0.45): boolean {
  return x >= box.x0 - pad && x <= box.x1 + pad && z >= box.z0 - pad && z <= box.z1 + pad;
}

/**
 * Axis-sliding collision step (walk.js::step).
 * Tries X and Z independently so walking diagonally into a facade slides smoothly.
 */
export function stepWithSolids(
  x: number,
  z: number,
  dx: number,
  dz: number,
  solids: readonly SolidBox[],
  pad = 0.45,
): { x: number; z: number } {
  let nx = x + dx;
  if (solids.some((s) => pointInSolid(nx, z, s, pad))) nx = x;
  let nz = z + dz;
  if (solids.some((s) => pointInSolid(nx, nz, s, pad))) nz = z;
  return { x: nx, z: nz };
}

/**
 * Computes the Quick Trip arrival coordinates and look yaw facing a landmark's front facade (walk.js::arrive).
 */
export function computeArrivalPose(landmark: StreetLandmark): {
  x: number;
  z: number;
  yaw: number;
  cameraX: number;
  cameraY: number;
  cameraZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
} {
  const dirX = Math.sin(landmark.frontYaw);
  const dirZ = Math.cos(landmark.frontYaw);
  const x = landmark.x + dirX * landmark.arriveDist;
  const z = landmark.z + dirZ * landmark.arriveDist;
  // Face back toward the landmark facade
  const yaw = Math.atan2(landmark.x - x, landmark.z - z);
  const camDist = landmark.category === 'cinema' ? 14.5 : 12.0;
  return {
    x: Number(x.toFixed(2)),
    z: Number(z.toFixed(2)),
    yaw,
    cameraX: Number((landmark.x + dirX * camDist + dirZ * 3.0).toFixed(2)),
    cameraY: landmark.category === 'cinema' ? 8.2 : 9.5,
    cameraZ: Number((landmark.z + dirZ * camDist - dirX * 3.0).toFixed(2)),
    lookX: landmark.x,
    lookY: landmark.category === 'cinema' ? 4.4 : 2.6,
    lookZ: landmark.z,
  };
}

/**
 * Finds the nearest landmark within `maxDist` that lies roughly ahead of the player's facing direction (walk.js::ahead).
 */
export function findLandmarkAhead(
  px: number,
  pz: number,
  yaw: number,
  landmarks: readonly StreetLandmark[],
  maxDist = 11.5,
  minCos = 0.25,
): { landmark: StreetLandmark; dist: number } | null {
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  let best: { landmark: StreetLandmark; dist: number } | null = null;
  for (const lm of landmarks) {
    const dx = lm.x - px;
    const dz = lm.z - pz;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05 || dist > maxDist) continue;
    const dot = (dx * fwdX + dz * fwdZ) / dist;
    if (dot < minCos) continue;
    if (!best || dist < best.dist) {
      best = { landmark: lm, dist };
    }
  }
  return best;
}

/**
 * Spatial audio attenuation curve (walk.js::volumeAt).
 */
export function volumeAtDistance(dist: number, quietRadius = 26, fullRadius = 5): number {
  if (dist <= fullRadius) return 1;
  if (dist >= quietRadius) return 0;
  const t = 1 - (dist - fullRadius) / (quietRadius - fullRadius);
  return Math.max(0, Math.min(1, t * t));
}

// ---------------------------------------------------------------------------
// 2. First Street TV Outdoor Cinema Schedule & Audio Crossfade (screen.js)
// ---------------------------------------------------------------------------

export interface CinemaReel {
  id: string;
  title: string;
  maker: string;
  durationSec: number;
  theme: 'sunset_harbor' | 'jazz_visualizer' | 'retro_arcade' | 'lantern_night';
  tagline: string;
  seed: number;
}

export const FIRST_STREET_REELS: readonly CinemaReel[] = [
  {
    id: 'reel_harbor_sunrise',
    title: 'Harborblock Dawn Patrol',
    maker: 'First Street TV',
    durationSec: 28,
    theme: 'sunset_harbor',
    tagline: 'Sailboats, lighthouse sweep & coastal clouds',
    seed: 2048,
  },
  {
    id: 'reel_harmonic_jazz',
    title: 'Harmonicus Late Session',
    maker: 'Ikenna & Nyx',
    durationSec: 24,
    theme: 'jazz_visualizer',
    tagline: 'Live audio spectrum from Street Radio Tower',
    seed: 4096,
  },
  {
    id: 'reel_block_buster',
    title: 'Super Voxel Run',
    maker: "Pi's Studio Arcade",
    durationSec: 22,
    theme: 'retro_arcade',
    tagline: 'Glowing shells, harbor tunnels & rooftop sprints',
    seed: 6144,
  },
  {
    id: 'reel_lantern_cove',
    title: 'Midnight Lantern Promenade',
    maker: 'Mateo Broadcasts',
    durationSec: 26,
    theme: 'lantern_night',
    tagline: 'Starlit cove reflection & harbor skyline',
    seed: 8192,
  },
];

/**
 * Distance-based Cinema-vs-Radio sound share (screen.js::soundShare).
 * Returns 1 when standing near the big screen (<= 11m), fading smoothly to 0 past 25m.
 */
export function cinemaSoundShare(dist: number, near = 11, far = 25): number {
  if (dist <= near) return 1;
  if (dist >= far) return 0;
  return (far - dist) / (far - near);
}

export function formatCinemaStripText(reel: CinemaReel | null, soundOn: boolean): string {
  if (!reel) return 'FIRST STREET TV · OFF AIR';
  return `${reel.title.toUpperCase()}  ·  ${reel.maker.toUpperCase()}  ·  ${soundOn ? 'SOUND ON' : 'MUTED'}`;
}

export function formatCinemaCardLine(reel: CinemaReel | null, elapsedSec: number): string {
  if (!reel) return 'No programme queued';
  const rem = Math.max(0, Math.ceil(reel.durationSec - (elapsedSec % reel.durationSec)));
  return `${reel.title} — ${reel.maker} (${rem}s left)`;
}

export function getActiveCinemaReel(
  reels: readonly CinemaReel[],
  channelTimeSec: number,
  manualOffset = 0,
): { reel: CinemaReel; localSec: number; index: number } {
  if (reels.length === 0) {
    throw new Error('Cinema reel list cannot be empty');
  }
  const total = reels.reduce((s, r) => s + r.durationSec, 0);
  const wrapped = ((channelTimeSec % total) + total) % total;
  let acc = 0;
  let baseIdx = 0;
  let localSec = 0;
  for (let i = 0; i < reels.length; i++) {
    if (wrapped < acc + reels[i].durationSec) {
      baseIdx = i;
      localSec = wrapped - acc;
      break;
    }
    acc += reels[i].durationSec;
  }
  const index = ((baseIdx + manualOffset) % reels.length + reels.length) % reels.length;
  return {
    reel: reels[index],
    localSec: localSec % reels[index].durationSec,
    index,
  };
}

// ---------------------------------------------------------------------------
// 3. Deterministic District Compiler & BFS Road Router (district-core.mjs)
// ---------------------------------------------------------------------------

export interface DistrictRoad {
  id: string;
  points: ReadonlyArray<readonly [number, number]>;
}

export interface DistrictBuilding {
  id: string;
  name: string;
  x: number;
  z: number;
  residents: number;
}

export interface DistrictSpec {
  name: string;
  roads: DistrictRoad[];
  buildings: DistrictBuilding[];
}

export interface CompiledDistrict {
  name: string;
  roads: DistrictRoad[];
  buildings: DistrictBuilding[];
  population: number;
  nodes: Array<{ id: string; x: number; z: number }>;
  edges: Map<string, string[]>;
}

export function validateDistrictSpec(spec: DistrictSpec): string[] {
  const errors: string[] = [];
  if (!spec.name || !spec.name.trim()) errors.push('district name is required');
  const seenIds = new Set<string>();
  for (const b of spec.buildings) {
    if (!b.id) errors.push('building missing id');
    if (seenIds.has(b.id)) errors.push(`duplicate building id: ${b.id}`);
    seenIds.add(b.id);
    if (b.residents < 0) errors.push(`negative residents on ${b.id}`);
  }
  for (const r of spec.roads) {
    if (r.points.length < 2) errors.push(`road ${r.id} needs at least 2 points`);
  }
  return errors;
}

export function compileDistrict(spec: DistrictSpec): CompiledDistrict {
  const nodeMap = new Map<string, { id: string; x: number; z: number }>();
  const edges = new Map<string, string[]>();

  const keyFor = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
  const ensureNode = (x: number, z: number) => {
    const k = keyFor(x, z);
    if (!nodeMap.has(k)) {
      nodeMap.set(k, { id: k, x, z });
      edges.set(k, []);
    }
    return k;
  };

  for (const r of spec.roads) {
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = ensureNode(r.points[i][0], r.points[i][1]);
      const b = ensureNode(r.points[i + 1][0], r.points[i + 1][1]);
      if (!edges.get(a)!.includes(b)) edges.get(a)!.push(b);
      if (!edges.get(b)!.includes(a)) edges.get(b)!.push(a);
    }
  }

  const population = spec.buildings.reduce((acc, b) => acc + b.residents, 0);
  return {
    name: spec.name,
    roads: spec.roads,
    buildings: spec.buildings,
    population,
    nodes: Array.from(nodeMap.values()),
    edges,
  };
}

/**
 * Shortest-hop BFS path between two district road nodes (district-core.mjs::route).
 */
export function routeDistrict(
  compiled: CompiledDistrict,
  startPoint: readonly [number, number],
  endPoint: readonly [number, number],
): Array<{ x: number; z: number }> {
  if (compiled.nodes.length === 0) return [];
  const nearestNode = (tx: number, tz: number) => {
    let best = compiled.nodes[0];
    let bestD = Infinity;
    for (const n of compiled.nodes) {
      const d = Math.hypot(n.x - tx, n.z - tz);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best.id;
  };

  const startId = nearestNode(startPoint[0], startPoint[1]);
  const endId = nearestNode(endPoint[0], endPoint[1]);
  if (startId === endId) {
    const n = compiled.nodes.find((x) => x.id === startId)!;
    return [{ x: n.x, z: n.z }];
  }

  const queue: string[] = [startId];
  const parent = new Map<string, string | null>([[startId, null]]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === endId) break;
    for (const next of compiled.edges.get(cur) ?? []) {
      if (!parent.has(next)) {
        parent.set(next, cur);
        queue.push(next);
      }
    }
  }

  if (!parent.has(endId)) return [];
  const pathIds: string[] = [];
  let cur: string | null = endId;
  while (cur !== null) {
    pathIds.push(cur);
    cur = parent.get(cur) ?? null;
  }
  pathIds.reverse();
  return pathIds.map((id) => {
    const n = compiled.nodes.find((x) => x.id === id)!;
    return { x: n.x, z: n.z };
  });
}

/**
 * Ping-pong polyline walker (district-core.mjs::walk) for deterministic scrubbable cast patrol.
 */
export function samplePingPongWalk(
  path: ReadonlyArray<{ x: number; z: number }>,
  distanceTraveled: number,
): { x: number; z: number; yaw: number } {
  if (path.length === 0) return { x: 0, z: 0, yaw: 0 };
  if (path.length === 1) return { x: path[0].x, z: path[0].z, yaw: 0 };

  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const len = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen < 1e-4) return { x: path[0].x, z: path[0].z, yaw: 0 };

  const cycle = totalLen * 2;
  let d = ((distanceTraveled % cycle) + cycle) % cycle;
  const reverse = d > totalLen;
  if (reverse) d = cycle - d;

  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (d <= len || i === segLens.length - 1) {
      const t = len > 1e-4 ? Math.max(0, Math.min(1, d / len)) : 0;
      const a = path[i];
      const b = path[i + 1];
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const dx = reverse ? a.x - b.x : b.x - a.x;
      const dz = reverse ? a.z - b.z : b.z - a.z;
      return { x, z, yaw: Math.atan2(dx, dz) };
    }
    d -= len;
  }
  return { x: path[0].x, z: path[0].z, yaw: 0 };
}

export const FIRST_STREET_DISTRICT_SPEC: DistrictSpec = {
  name: 'Harborblock First Street',
  roads: [
    {
      id: 'west_promenade',
      points: [
        [-15.6, -11.5],
        [-15.6, -4.2],
        [-15.6, 4.2],
        [-15.6, 11.5],
      ],
    },
    {
      id: 'south_promenade',
      points: [
        [-15.6, 11.5],
        [-4.0, 16.4],
        [5.4, 16.4],
        [11.5, 11.5],
      ],
    },
    {
      id: 'north_cinema_walk',
      points: [
        [-15.6, -11.5],
        [0, -11.5],
        [10.2, -16.2],
      ],
    },
  ],
  buildings: HARBORBLOCK_LANDMARKS.map((lm) => ({
    id: lm.id,
    name: lm.name,
    x: lm.x,
    z: lm.z,
    residents: lm.residentId ? 1 : 0,
  })),
};

// ---------------------------------------------------------------------------
// 4. Fraynix v4.5 Ternary Quantizer, 7-Axis Affective Sensor & O(1) Router
//    (Ported directly from vaughn-qwen4-35b-a3b-gguf.ipynb)
// ---------------------------------------------------------------------------

export type AffectPrimary = 'joy' | 'sadness' | 'anger' | 'fear' | 'neutral';

export const PLUTCHIK_OPPOSITE: Record<AffectPrimary, AffectPrimary> = {
  joy: 'sadness',
  sadness: 'joy',
  anger: 'fear',
  fear: 'anger',
  neutral: 'neutral',
};

export interface TernaryQuantizationResult {
  scale: number;
  threshold: number;
  trits: Array<-1 | 0 | 1>;
  quantized: number[];
}

/**
 * Standard BitNet b1.58 Ternary Quantizer (Fraynix v4.5 `TernaryQuantizer.forward`):
 *   scale = mean(|x|)
 *   threshold = delta * scale  (default delta = 0.7)
 *   trit = +1 if x > threshold, -1 if x < -threshold, else 0
 *   quantized = trit * scale
 */
export function quantizeTernary(values: readonly number[], delta = 0.7): TernaryQuantizationResult {
  if (values.length === 0) {
    return { scale: 0, threshold: 0, trits: [], quantized: [] };
  }
  const absSum = values.reduce((acc, v) => acc + Math.abs(v), 0);
  const scale = absSum / values.length;
  const threshold = delta * scale;

  const trits: Array<-1 | 0 | 1> = [];
  const quantized: number[] = [];
  for (const x of values) {
    let q: -1 | 0 | 1 = 0;
    if (scale > 1e-9) {
      if (x > threshold) q = 1;
      else if (x < -threshold) q = -1;
    }
    trits.push(q);
    quantized.push(Number((q * scale).toFixed(4)));
  }

  return {
    scale: Number(scale.toFixed(4)),
    threshold: Number(threshold.toFixed(4)),
    trits,
    quantized,
  };
}

export interface Affective7AxisResult {
  primary: AffectPrimary;
  secondary: AffectPrimary;
  opposite: AffectPrimary;
  intensity: number; // 0..1
  sentiment: number; // -1..1
  sarcasm: boolean;
  /** 5-socket gravity-well vector: [joy, sadness, anger, fear, neutral] */
  emotionalVector: [number, number, number, number, number];
  trits: Array<-1 | 0 | 1>;
  socketName: string;
  strategy: string;
  tag: string;
  clarityVerdict: string;
}

const LEXICON: Record<Exclude<AffectPrimary, 'neutral'>, RegExp> = {
  joy: /\b(happy|joy|love|awesome|great|sunny|rainbow|party|celebrate|fun|cheer|music|jingle|jazz|smile|win|wonderful|bright)\b/i,
  sadness: /\b(sad|lonely|miss|rain|fog|gloomy|cry|tired|sorry|lost|empty|broken|melancholy|down)\b/i,
  anger: /\b(angry|mad|hate|annoyed|furious|storm|crash|traffic|stuck|broken|terrible|worst|garbage|noisy)\b/i,
  fear: /\b(scared|afraid|fear|panic|worried|nervous|dark|danger|thunder|lightning|warning|emergency|run)\b/i,
};

const BUZZWORD_RE =
  /\b(seamless|intuitive|omnichannel|synergy|empower|empowered|empowers|disruptive|revolutionary|paradigm|frictionless|holistic|leverage|next-gen|world-class|self-onboarding)\b/gi;

const SOCKET_KEYS: readonly AffectPrimary[] = ['joy', 'sadness', 'anger', 'fear', 'neutral'];

/**
 * O(1) Hyper-Nodular Affective Socket Router + Dev Brooks 3-Second Clarity Counter.
 * Appraises text into a 7-axis affective signature, quantizes its ternary weight vector,
 * and routes directly to the dominant gravity-well expert socket.
 */
export function analyzeWithFraynixRouter(text: string): Affective7AxisResult {
  const clean = text.trim();
  const scores: Record<AffectPrimary, number> = {
    joy: 0.05,
    sadness: 0.05,
    anger: 0.05,
    fear: 0.05,
    neutral: 0.22,
  };

  const words = clean.split(/\s+/).filter(Boolean);
  for (const w of words) {
    if (LEXICON.joy.test(w)) scores.joy += 0.34;
    if (LEXICON.sadness.test(w)) scores.sadness += 0.34;
    if (LEXICON.anger.test(w)) scores.anger += 0.36;
    if (LEXICON.fear.test(w)) scores.fear += 0.35;
  }

  const exclamations = (clean.match(/!/g) ?? []).length;
  const buzzMatches = clean.match(BUZZWORD_RE) ?? [];
  const sarcasm =
    /\b(yeah right|sure thing|oh great|totally fine|as if)\b/i.test(clean) ||
    (buzzMatches.length >= 3 && exclamations >= 1);

  if (exclamations > 0) {
    scores.joy += 0.08 * Math.min(2, exclamations);
  }

  // Normalize emotional vector
  const sum = scores.joy + scores.sadness + scores.anger + scores.fear + scores.neutral;
  const emotionalVector: [number, number, number, number, number] = [
    Number((scores.joy / sum).toFixed(3)),
    Number((scores.sadness / sum).toFixed(3)),
    Number((scores.anger / sum).toFixed(3)),
    Number((scores.fear / sum).toFixed(3)),
    Number((scores.neutral / sum).toFixed(3)),
  ];

  // O(1) argmax over fixed 5-socket gravity wells
  let bestIdx = 4;
  let secondIdx = 4;
  for (let i = 0; i < emotionalVector.length; i++) {
    if (emotionalVector[i] > emotionalVector[bestIdx]) {
      secondIdx = bestIdx;
      bestIdx = i;
    } else if (i !== bestIdx && emotionalVector[i] > emotionalVector[secondIdx]) {
      secondIdx = i;
    }
  }

  const primary = SOCKET_KEYS[bestIdx];
  const secondary = emotionalVector[secondIdx] > 0.14 ? SOCKET_KEYS[secondIdx] : 'neutral';
  const opposite = PLUTCHIK_OPPOSITE[primary];

  const intensity = Number(
    Math.max(0.12, Math.min(1, emotionalVector[bestIdx] + exclamations * 0.08)).toFixed(2),
  );
  const rawSentiment =
    emotionalVector[0] - (emotionalVector[1] + emotionalVector[2] + emotionalVector[3]);
  const sentiment = Number(Math.max(-1, Math.min(1, sarcasm ? -Math.abs(rawSentiment) : rawSentiment)).toFixed(2));

  // Center around mean and quantize via BitNet b1.58 ternary quantizer
  const centered = emotionalVector.map((v) => v - 0.2);
  const { trits } = quantizeTernary(centered, 0.7);
  const socketName = `${primary}_expert`;

  let strategy = 'plain_clarity_probe';
  let clarityVerdict: string;

  if (buzzMatches.length >= 2) {
    strategy = 'anti_sycophancy_clarity_check';
    clarityVerdict = `That's ${buzzMatches.length} buzzwords (${buzzMatches.slice(0, 3).join(', ')}). Say what it does and who uses it in one plain sentence a stranger on First Street gets in three seconds.`;
  } else if (primary === 'joy') {
    strategy = 'celebrate_and_anchor';
    clarityVerdict = `Clear positive energy routed to ${socketName}. Citizens on First Street will wave and boost plaza mood.`;
  } else if (primary === 'anger') {
    strategy = 'deescalate_direct';
    clarityVerdict = `Direct friction detected (${socketName}). Name the exact bottleneck on the street so we can fix it fast.`;
  } else if (primary === 'fear') {
    strategy = 'steady_reassurance';
    clarityVerdict = `High-alert cue routed to ${socketName}. Harbor beacon and traffic signals stay steady while you clear the path.`;
  } else if (primary === 'sadness') {
    strategy = 'grounded_empathy';
    clarityVerdict = `Quiet tone routed to ${socketName}. Tune into Street Radio or visit Central Plaza to lift resident spirits.`;
  } else {
    strategy = 'plain_clarity_probe';
    clarityVerdict =
      words.length <= 12
        ? 'Crisp and readable — passes the three-second First Street clarity test.'
        : 'Readable, though trimming a few filler words will make the sign land in under three seconds.';
  }

  const tag = `<affect_state>primary=${primary}, secondary=${secondary}, intensity=${intensity.toFixed(2)}, sentiment=${sentiment.toFixed(2)}, sarcasm=${sarcasm}</affect_state>`;

  return {
    primary,
    secondary,
    opposite,
    intensity,
    sentiment,
    sarcasm,
    emotionalVector,
    trits,
    socketName,
    strategy,
    tag,
    clarityVerdict,
  };
}
