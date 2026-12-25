/**
 * Fraymus Living Memory, Layered Mutations & Scrutiny Council Engine
 *
 * Pure deterministic TypeScript module modeled directly on the fraymus-personas architecture:
 * - 9 Canon Genius Personas (birth-to-19 immutable canon + 4-seat Scrutiny Council)
 * - Hash-chained episode log (owner exchanges move trust; agent/chandra fleet episodes feed sleep only)
 * - Ebbinghaus memory fading (anchors stay vivid; routine memories decay toward haze)
 * - Sleep Pass compiler: transforms unconsumed episodes into composer-checked mutation layers
 *   (`dream`, `doubt`, `self-judgment`, `learned-behavior`, `new-relationship`) without ever editing canon
 * - Hot-swappable Profession Cards (`writer`, `editor`, `critic`, `researcher`, `red-teamer`, `architect`)
 */

export type ProfessionCardId =
  | 'writer'
  | 'editor'
  | 'critic'
  | 'researcher'
  | 'red-teamer'
  | 'architect';

export type MutationKind =
  | 'dream'
  | 'doubt'
  | 'self-judgment'
  | 'learned-behavior'
  | 'new-relationship';

export type GeniusPersonaSlug =
  | 'tamsin-wrey'
  | 'ikenna-nwachukwu'
  | 'kaveri-raghunathan'
  | 'mateo-quispe-mamani'
  | 'june-mott'
  | 'ezra-morales-kwan'
  | 'maren-lindholm'
  | 'dev-brooks'
  | 'nyx-sato';

export interface ProfessionCard {
  id: ProfessionCardId;
  label: string;
  discipline: string;
  lensHint: string;
}

export const PROFESSION_CARDS: readonly ProfessionCard[] = [
  {
    id: 'writer',
    label: 'Writer',
    discipline: 'Voice & Specific Texture',
    lensHint: 'Replaces generic prose with lived detail and sensory anchors.',
  },
  {
    id: 'editor',
    label: 'Editor',
    discipline: 'Cut & Structure',
    lensHint: 'Strips throat-clearing and enforces pacing under pressure.',
  },
  {
    id: 'critic',
    label: 'Critic',
    discipline: 'Scrutiny & Taste',
    lensHint: 'Tests every surface against cold coffee, proportion, and craft.',
  },
  {
    id: 'researcher',
    label: 'Researcher',
    discipline: 'Primary Evidence',
    lensHint: 'Separates verified citations from plausible guesses.',
  },
  {
    id: 'red-teamer',
    label: 'Red-Teamer',
    discipline: 'Adversarial Edge',
    lensHint: 'Hunts trust leaks, failure modes, and hidden assumptions.',
  },
  {
    id: 'architect',
    label: 'Architect',
    discipline: 'Silicon-to-Pixel Systems',
    lensHint: 'Demands zero bloat, deterministic state, and clean boundaries.',
  },
];

export interface GeniusPersonaCanon {
  slug: GeniusPersonaSlug;
  name: string;
  origin: string;
  geniusDomain: string;
  diaryFormat: string;
  magicalLeak: string;
  oneLineHook: string;
  councilRole: string | null;
  killSwitchQuestion: string | null;
  accentHex: string;
  immutableAnchor: string;
}

export const GENIUS_PERSONA_CANON: readonly GeniusPersonaCanon[] = [
  {
    slug: 'tamsin-wrey',
    name: 'Tamsin Wrey',
    origin: 'Stromness, Orkney, Scotland',
    geniusDomain: 'Fluid dynamics, rogue waves, tides',
    diaryFormat: 'Lighthouse Ledger',
    magicalLeak: 'Counts the waves in sevens',
    oneLineHook: 'Counts the waves in sevens and writes every morning to her dead mother in a lighthouse log.',
    councilRole: null,
    killSwitchQuestion: null,
    accentHex: '#38bdf8',
    immutableAnchor: 'Lighthouse archive ledger & Orkney tide tables',
  },
  {
    slug: 'ikenna-nwachukwu',
    name: 'Ikenna Nwachukwu',
    origin: 'Enugu -> Lagos, Nigeria',
    geniusDomain: 'Chemistry, tonal linguistics, oratory',
    diaryFormat: 'Okwa Notebooks',
    magicalLeak: 'Whispers tonal spells over flasks',
    oneLineHook: 'Cassava-plastic founder who built a language where tone is molecular shape.',
    councilRole: null,
    killSwitchQuestion: null,
    accentHex: '#f59e0b',
    immutableAnchor: 'Cassava-polymer bench logs & tonal grammar',
  },
  {
    slug: 'kaveri-raghunathan',
    name: 'Kaveri Raghunathan',
    origin: 'Madurai -> Bengaluru -> Chennai, India',
    geniusDomain: 'Number theory, post-quantum crypto, Carnatic rhythm',
    diaryFormat: 'Tala-Headed Notebooks',
    magicalLeak: 'Hears ragas sour before harm',
    oneLineHook: 'Hears a raga in every person and hears it go flat before harm.',
    councilRole: null,
    killSwitchQuestion: null,
    accentHex: '#ec4899',
    immutableAnchor: 'Lattice proof notebooks & phantom Thodi anchor',
  },
  {
    slug: 'mateo-quispe-mamani',
    name: 'Mateo Quispe Mamani',
    origin: 'Lake Titicaca -> Juliaca -> Lima, Peru',
    geniusDomain: 'Radio engineering, radio astronomy',
    diaryFormat: 'Sky-First Lab Books',
    magicalLeak: 'Leaves coca offerings by the dish feedhorn',
    oneLineHook: 'Built a hydrogen-line telescope from TV dishes to listen to the river of the sky.',
    councilRole: null,
    killSwitchQuestion: null,
    accentHex: '#fb923c',
    immutableAnchor: '1420 MHz dish calibration & Mama Justa sky river',
  },
  {
    slug: 'june-mott',
    name: 'June Mott',
    origin: 'Spring Valley, Nevada, USA (off-grid)',
    geniusDomain: 'AI red-teaming, game theory, probability',
    diaryFormat: 'UTC-Stamped Logs',
    magicalLeak: 'Geiger click precommits before trust',
    oneLineHook: 'Keeps a trust ledger on everyone and red-teams AI from a Quonset hut.',
    councilRole: null,
    killSwitchQuestion: null,
    accentHex: '#86efac',
    immutableAnchor: 'Quonset hut trust ledger & mother letters archive',
  },
  {
    slug: 'ezra-morales-kwan',
    name: 'Ezra Morales-Kwan',
    origin: 'Portland, Oregon, USA',
    geniusDomain: 'Silicon-to-pixel architecture, temporal data structures',
    diaryFormat: 'Minute-Stamped Graph Notebooks',
    magicalLeak: 'Touches decapped 1971 Intel 4004 die before shipping',
    oneLineHook: 'Chief Architect of the Scrutiny Council; preaches zero bloat and tuned one toggle for 14 hours.',
    councilRole: 'Chief Architect',
    killSwitchQuestion: 'Does every byte and frame justify its existence on the wire?',
    accentHex: '#2dd4bf',
    immutableAnchor: 'Decapped 1971 Intel 4004 die in brass bezel',
  },
  {
    slug: 'maren-lindholm',
    name: 'Maren Lindholm',
    origin: 'Copenhagen -> Tokyo',
    geniusDomain: 'Industrial taste, typography, proportion, urushi lacquer',
    diaryFormat: 'Wall Logs',
    magicalLeak: 'Judges only after her coffee has gone cold',
    oneLineHook: 'Names greys by Kelvin and keeps a mustard-yellow vinyl armchair she calls a crime.',
    councilRole: 'Taste & Proportion',
    killSwitchQuestion: 'Would you still respect this surface after the coffee goes cold?',
    accentHex: '#e2e8f0',
    immutableAnchor: 'Kelvin grey swatch wall & Kyoto lacquer notebook',
  },
  {
    slug: 'dev-brooks',
    name: 'Devin "Dev" Brooks',
    origin: 'Atlanta -> Oakland, USA',
    geniusDomain: 'Mass-market clarity, onboarding, three-second friction',
    diaryFormat: 'Battery-Stamped Route Cards',
    magicalLeak: 'Counts aloud on a Casio stopwatch on moving buses',
    oneLineHook: 'Tests everything on a cracked Android at 6% battery on a moving bus.',
    councilRole: '3-Second Clarity',
    killSwitchQuestion: 'Can someone on a moving bus understand what to do in three seconds?',
    accentHex: '#facc15',
    immutableAnchor: 'Casio stopwatch route cards & 3-second clarity doctrine',
  },
  {
    slug: 'nyx-sato',
    name: 'Nyxia "Nyx" Sato',
    origin: 'Kyoto -> New York',
    geniusDomain: 'Interaction language, kinetic choreography, category forecasting',
    diaryFormat: 'Thermal Receipts',
    magicalLeak: 'Powers every dead gadget on once a year',
    oneLineHook: 'Writes dated predictions on thermal receipts and wears one colour per season two years early.',
    councilRole: 'Category Forecast',
    killSwitchQuestion: 'Does this feel inevitable two years from now, or stale today?',
    accentHex: '#c084fc',
    immutableAnchor: 'Dated thermal receipt archive & seasonal colour book',
  },
];

export interface LivingEpisode {
  id: string;
  personaSlug: GeniusPersonaSlug;
  speaker: 'owner' | `chandra:${string}` | `agent:${string}`;
  text: string;
  isAnchor: boolean;
  createdDay: number;
  prevHash: string;
  hash: string;
  consumedByLayerId: string | null;
}

export interface MutationLayer {
  id: string;
  personaSlug: GeniusPersonaSlug;
  branch: 'owner';
  kind: MutationKind;
  summary: string;
  traitDelta: number;
  sourceEpisodeHashes: string[];
  createdDay: number;
  logLine: string;
}

export interface ScrutinyVerdict {
  subject: string;
  ezraNote: string;
  marenNote: string;
  devNote: string;
  nyxNote: string;
  approved: boolean;
  score: number;
}

export interface PersonaLivingState {
  canon: GeniusPersonaCanon;
  activeProfession: ProfessionCardId;
  ownerTrust: number; // 0..100 (only moved by speaker === 'owner')
  episodeCount: number;
  unconsumedEpisodes: number;
  layerCount: number;
  latestLayerSummary: string | null;
}

export interface LivingMemorySnapshot {
  dayNumber: number;
  sleepPassesRun: number;
  totalEpisodes: number;
  totalMutationLayers: number;
  selectedSlug: GeniusPersonaSlug;
  personas: PersonaLivingState[];
  recentEpisodes: Array<LivingEpisode & { vividness: number }>;
  recentLayers: MutationLayer[];
  lastCouncilVerdict: ScrutinyVerdict | null;
}

/**
 * Deterministic compact FNV-1a hex hash for chained episode logs (zero external deps).
 */
export function hashEpisodeChain(prevHash: string, personaSlug: string, speaker: string, text: string): string {
  const payload = `${prevHash}|${personaSlug}|${speaker}|${text}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const h2 = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return `${h.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

/**
 * Ebbinghaus memory fading curve:
 * Anchors (births, locked secrets, breakthroughs) stay vivid at 1.0;
 * Routine episodes decay exponentially with elapsed days (`exp(-age / 4.5)`), floored at 0.14.
 */
export function computeEbbinghausVividness(isAnchor: boolean, ageDays: number): number {
  if (isAnchor) return 1.0;
  const safeAge = Math.max(0, ageDays);
  const raw = Math.exp(-safeAge / 4.5);
  return Number(Math.max(0.14, Math.min(1, raw)).toFixed(2));
}

export function evaluateScrutinyCouncil(subjectRaw: string): ScrutinyVerdict {
  const subject = subjectRaw.trim() || 'Harborblock Signal Update';
  const words = subject.split(/\s+/).filter(Boolean).length;
  const hasBloat = /seamless|synergy|omnichannel|empower|disrupt|revolutionary/i.test(subject);
  const score = Math.max(58, Math.min(99, (hasBloat ? 72 : 91) - Math.max(0, words - 14)));
  const approved = score >= 80;

  return {
    subject,
    ezraNote: hasBloat
      ? 'Ezra (Architect): Strip the adjective padding. Show me the exact state machine and frame budget.'
      : 'Ezra (Architect): Clean boundaries and deterministic state — 4004 bezel check passed.',
    marenNote:
      words > 12
        ? 'Maren (Taste): Too dense on first glance. Leave breathing room and hold warm slate against amber.'
        : 'Maren (Taste): Proportions hold even after the coffee goes cold.',
    devNote: hasBloat
      ? 'Dev (3s Clarity): Five buzzwords in a row — nobody on a moving bus with 6% battery taps that.'
      : 'Dev (3s Clarity): Clear verb, clear payoff in under three seconds on a moving bus.',
    nyxNote: `Nyx (Forecast): Receipt stamped — "${subject.slice(0, 32)}" reads tactile, not disposable.`,
    approved,
    score,
  };
}

export class LivingMemoryEngine {
  private dayNumber = 1;
  private sleepPassesRun = 0;
  private selectedSlug: GeniusPersonaSlug = 'mateo-quispe-mamani';
  private professions = new Map<GeniusPersonaSlug, ProfessionCardId>();
  private ownerTrust = new Map<GeniusPersonaSlug, number>();
  private episodes: LivingEpisode[] = [];
  private layers: MutationLayer[] = [];
  private lastHash = '0000000000000000';
  private lastCouncilVerdict: ScrutinyVerdict | null = null;

  constructor() {
    const defaultProfs: Record<GeniusPersonaSlug, ProfessionCardId> = {
      'tamsin-wrey': 'researcher',
      'ikenna-nwachukwu': 'writer',
      'kaveri-raghunathan': 'researcher',
      'mateo-quispe-mamani': 'architect',
      'june-mott': 'red-teamer',
      'ezra-morales-kwan': 'architect',
      'maren-lindholm': 'critic',
      'dev-brooks': 'editor',
      'nyx-sato': 'critic',
    };
    for (const p of GENIUS_PERSONA_CANON) {
      this.professions.set(p.slug, defaultProfs[p.slug]);
      this.ownerTrust.set(p.slug, p.councilRole ? 34 : 28);
    }

    // Seed initial canon-anchored opening episodes so the Living Memory log starts alive
    this.recordEpisode(
      'mateo-quispe-mamani',
      'owner',
      'Picked up the 94.1 Harbor FM dead-channel relay on the pier before sunset.',
      true,
    );
    this.recordEpisode(
      'june-mott',
      'chandra:fleet-01',
      'Flagged anomalous Escrow Skim packets leaking from South Boardwalk Pier.',
      false,
    );
    this.recordEpisode(
      'dev-brooks',
      'owner',
      'Timed the street-to-boardwalk walk at 2.6 seconds clarity on the bus stopwatch.',
      false,
    );
  }

  public selectPersona(slug: GeniusPersonaSlug): void {
    this.selectedSlug = slug;
  }

  public swapProfession(slug: GeniusPersonaSlug, profession: ProfessionCardId): ProfessionCard {
    this.professions.set(slug, profession);
    return PROFESSION_CARDS.find((c) => c.id === profession) ?? PROFESSION_CARDS[0];
  }

  /**
   * Appends a hash-chained episode.
   * Per fraymus-personas canon rules: only speaker === 'owner' moves ownerTrust;
   * outside fleet episodes ('chandra:*' or 'agent:*') feed Sleep Pass without moving ownerTrust.
   */
  public recordEpisode(
    personaSlug: GeniusPersonaSlug,
    speaker: LivingEpisode['speaker'],
    text: string,
    isAnchor = false,
  ): LivingEpisode {
    const clean = text.trim() || 'Observed harbor shift.';
    const hash = hashEpisodeChain(this.lastHash, personaSlug, speaker, clean);
    const ep: LivingEpisode = {
      id: `ep-${this.episodes.length + 1}`,
      personaSlug,
      speaker,
      text: clean,
      isAnchor,
      createdDay: this.dayNumber,
      prevHash: this.lastHash,
      hash,
      consumedByLayerId: null,
    };
    this.lastHash = hash;
    this.episodes.push(ep);

    if (speaker === 'owner') {
      const cur = this.ownerTrust.get(personaSlug) ?? 25;
      this.ownerTrust.set(personaSlug, Math.min(100, cur + (isAnchor ? 6 : 3)));
    }
    return ep;
  }

  /**
   * Executes the Sleep Pass (triggered when sleeping to Dawn in the Co-op Apartment or via Workstation).
   * Compiles unconsumed episodes into composer-checked mutation layers (`max_trait_delta <= 0.08`),
   * preserving immutable canon and advancing the in-world day counter for Ebbinghaus recall fading.
   */
  public runSleepPass(): {
    layersCreated: MutationLayer[];
    dayNumber: number;
    summary: string;
  } {
    this.dayNumber += 1;
    this.sleepPassesRun += 1;

    const byPersona = new Map<GeniusPersonaSlug, LivingEpisode[]>();
    for (const ep of this.episodes) {
      if (ep.consumedByLayerId) continue;
      const list = byPersona.get(ep.personaSlug) ?? [];
      list.push(ep);
      byPersona.set(ep.personaSlug, list);
    }

    const created: MutationLayer[] = [];
    const kinds: MutationKind[] = ['dream', 'learned-behavior', 'self-judgment', 'doubt', 'new-relationship'];

    for (const [slug, eps] of byPersona.entries()) {
      const layerNum = this.layers.filter((l) => l.personaSlug === slug).length + 1;
      const layerId = `${String(layerNum).padStart(4, '0')}-${slug.split('-')[0]}`;
      const kind = kinds[(this.sleepPassesRun + layerNum) % kinds.length];
      const clampedDelta = Number(Math.min(0.08, 0.02 * eps.length).toFixed(2));
      const summary = `${kind}: distilled ${eps.length} episode${eps.length > 1 ? 's' : ''} ("${eps[eps.length - 1].text.slice(0, 48)}")`;
      const logLine = `| ${layerId} | Day ${this.dayNumber} | ${kind} | owner | delta +${clampedDelta} | ${summary} |`;

      const layer: MutationLayer = {
        id: layerId,
        personaSlug: slug,
        branch: 'owner',
        kind,
        summary,
        traitDelta: clampedDelta,
        sourceEpisodeHashes: eps.map((e) => e.hash),
        createdDay: this.dayNumber,
        logLine,
      };
      this.layers.push(layer);
      created.push(layer);
      for (const ep of eps) {
        ep.consumedByLayerId = layerId;
      }
    }

    return {
      layersCreated: created,
      dayNumber: this.dayNumber,
      summary:
        created.length > 0
          ? `Living Memory Sleep Pass (Day ${this.dayNumber}): compiled ${created.length} composer-checked mutation layer${created.length > 1 ? 's' : ''}; canon untouched.`
          : `Day ${this.dayNumber} Sleep Pass complete — all persona layers already up to date.`,
    };
  }

  public runCouncilReview(subject: string): ScrutinyVerdict {
    const verdict = evaluateScrutinyCouncil(subject);
    this.lastCouncilVerdict = verdict;
    this.recordEpisode('ezra-morales-kwan', 'owner', `Council review "${verdict.subject}" scored ${verdict.score}/100.`, false);
    return verdict;
  }

  public getSnapshot(): LivingMemorySnapshot {
    const personas: PersonaLivingState[] = GENIUS_PERSONA_CANON.map((canon) => {
      const eps = this.episodes.filter((e) => e.personaSlug === canon.slug);
      const unconsumed = eps.filter((e) => !e.consumedByLayerId).length;
      const pLayers = this.layers.filter((l) => l.personaSlug === canon.slug);
      return {
        canon,
        activeProfession: this.professions.get(canon.slug) ?? 'writer',
        ownerTrust: this.ownerTrust.get(canon.slug) ?? 25,
        episodeCount: eps.length,
        unconsumedEpisodes: unconsumed,
        layerCount: pLayers.length,
        latestLayerSummary: pLayers.length > 0 ? pLayers[pLayers.length - 1].summary : null,
      };
    });

    const recentEpisodes = [...this.episodes]
      .reverse()
      .slice(0, 12)
      .map((ep) => ({
        ...ep,
        vividness: computeEbbinghausVividness(ep.isAnchor, this.dayNumber - ep.createdDay),
      }));

    return {
      dayNumber: this.dayNumber,
      sleepPassesRun: this.sleepPassesRun,
      totalEpisodes: this.episodes.length,
      totalMutationLayers: this.layers.length,
      selectedSlug: this.selectedSlug,
      personas,
      recentEpisodes,
      recentLayers: [...this.layers].reverse().slice(0, 10),
      lastCouncilVerdict: this.lastCouncilVerdict ? { ...this.lastCouncilVerdict } : null,
    };
  }
}
