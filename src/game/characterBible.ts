// Commonwealth of Signals — 10-Cast Production Bible, Multi-Angle Turnaround Specs,
// Screenwriter AI (Anti-Sandbagging + Underdog Redemption Arc) & Agentic Life Systems.
// Pure deterministic TypeScript (zero DOM/Three.js deps) so Node 22 `node --test` runs natively.

import type { CityId } from './multiCityWorld.ts';

export const TURNAROUND_PROMPT_PREFIX =
  'Professional 3D character production turnaround sheet on clean neutral light-gray studio backdrop, 5 panels left to right: 0° front, 45° three-quarter, 90° side profile, 180° back view, and close-up head-and-shoulders bust, relaxed A-pose, photorealistic PBR textures, crisp even studio lighting, TripoSR-ready silhouette, no watermarks.';

export type CastId =
  | 'mateo'
  | 'nyx'
  | 'ikenna'
  | 'pi'
  | 'sora'
  | 'dez'
  | 'astrid'
  | 'marcus'
  | 'juno'
  | 'coach_bell';

export type MetaArchetype =
  | 'fourth_wall_skeptic'
  | 'heart_on_sleeve'
  | 'street_hustler'
  | 'civic_builder'
  | 'high_roller_rival'
  | 'mentor_anchor';

export type RelationshipTier = 'Stranger' | 'Crew' | 'Inner Circle' | 'Partner';

export type SkillId =
  | 'audio'
  | 'civic'
  | 'coding'
  | 'driving'
  | 'hospitality'
  | 'hustle';

export type ScreenBeatKind =
  | 'UNDERDOG_REMATCH_OFFER'
  | 'FOURTH_WALL_HEIST_HOOK'
  | 'REALITY_TV_CONFESSIONAL'
  | 'COOP_DIVIDEND_SHOWDOWN'
  | 'PLAYER_COLLAB_DM';

export type RadioStationId = 'harbor_fm' | 'neon_midnight' | 'commons_public' | 'frostspire_pirate';

export type TvChannelId = 1 | 2 | 3;

export type ApartmentTierId = 'starter_studio' | 'harbor_balcony' | 'frostspire_chalet';

export interface TurnaroundRigSpec {
  angles: readonly [string, string, string, string, string];
  tripoPrompt: string;
  outfitMaterials: string;
  signatureProp: string;
}

export interface AgentGoalState {
  dreamTitle: string;
  hustleTag: string;
  currentCredits: number;
  targetCredits: number;
  hourlyRate: number;
}

export interface CharacterSheet {
  id: CastId;
  fullName: string;
  shortName: string;
  role: string;
  age: number;
  homeCity: CityId;
  district: string;
  accentHex: string;
  turnaroundImageUrl: string;
  turnaroundSpec: TurnaroundRigSpec;
  backstory: string;
  catchphrase: string;
  archetype: MetaArchetype;
  metaAwareness: number; // 0..1
  tiltLevel: number; // 0..1
  boredomLevel: number; // 0..1
  consecutiveLosses: number;
  goal: AgentGoalState;
  vad: { valence: number; arousal: number; dominance: number };
  needs: { mood: number; energy: number; social: number; fun: number };
  rivalId: CastId;
  crushId: CastId | null;
  affinityWithPlayer: number; // 0..100
  relationshipTier: RelationshipTier;
  currentActivity: string;
}

export interface ScreenwriterBeat {
  id: string;
  kind: ScreenBeatKind;
  subjectId: CastId;
  subjectName: string;
  partnerId?: CastId;
  partnerName?: string;
  headline: string;
  broadcastLine: string;
  dmText: string;
  rewardCash: number;
  rewardShells: number;
  createdAtSec: number;
  resolved: boolean;
}

export interface SocialPost {
  id: string;
  authorId: CastId | 'player';
  authorName: string;
  accentHex: string;
  district: string;
  caption: string;
  likes: number;
  likedByPlayer: boolean;
  timestampLabel: string;
}

export interface CommonsDm {
  id: string;
  fromId: CastId;
  fromName: string;
  accentHex: string;
  text: string;
  beatId?: string;
  timestampLabel: string;
}

export interface RadioStationSpec {
  id: RadioStationId;
  freq: string;
  name: string;
  hostName: string;
  vibe: string;
  nowPlaying: string;
  accentHex: string;
}

export interface TvChannelSpec {
  id: TvChannelId;
  code: string;
  name: string;
  tagline: string;
}

export interface DemocracyProposal {
  id: string;
  title: string;
  summary: string;
  aiVotes: number;
  playerVoted: boolean;
  voters: CastId[];
}

export interface DemocracyPollState {
  cycle: number;
  question: string;
  playerChoiceId: string | null;
  enactedTitle: string | null;
  proposals: DemocracyProposal[];
}

export interface ApartmentSpec {
  id: ApartmentTierId;
  name: string;
  city: CityId;
  rentCost: number;
  energyBonus: string;
  landmarkId: string;
  description: string;
}

export interface FrayAppSpec {
  id: string;
  uri: string;
  name: string;
  creatorId: CastId;
  creatorName: string;
  summary: string;
  commercialHook: string;
  metricLabel: string;
  metricValue: string;
}

export interface SkillProgress {
  id: SkillId;
  label: string;
  level: number;
  xp: number;
  nextXp: number;
  perk: string;
}

export interface CommonwealthSnapshot {
  cast: CharacterSheet[];
  activeBeat: ScreenwriterBeat | null;
  beatHistory: ScreenwriterBeat[];
  feed: SocialPost[];
  dms: CommonsDm[];
  activeRadioId: RadioStationId;
  radioStations: RadioStationSpec[];
  activeTvChannel: TvChannelId;
  tvChannels: TvChannelSpec[];
  activeCommercialAppId: string | null;
  poll: DemocracyPollState;
  ubdAvailable: number;
  ubdTotalClaimed: number;
  leasedApartmentId: ApartmentTierId | null;
  apartments: ApartmentSpec[];
  ridingScooter: boolean;
  scooterBattery: number;
  skills: SkillProgress[];
  frayApps: FrayAppSpec[];
  unreadAlerts: number;
}

export const RADIO_STATIONS: readonly RadioStationSpec[] = [
  {
    id: 'harbor_fm',
    freq: '94.1',
    name: 'Harbor FM',
    hostName: 'Mateo Valdez',
    vibe: 'Coastal Indie & Civic Talk',
    nowPlaying: 'Tidewall Morning Signal (Live)',
    accentHex: '#f59e0b',
  },
  {
    id: 'neon_midnight',
    freq: '101.7',
    name: 'Neon Midnight',
    hostName: 'Ikenna Okafor',
    vibe: 'Analog Synthwave & Brass Beats',
    nowPlaying: 'Lantern Pier Tape Loop 04',
    accentHex: '#38bdf8',
  },
  {
    id: 'commons_public',
    freq: '88.5',
    name: 'Commons Public Radio',
    hostName: 'Marcus Vane & Dr. Astrid',
    vibe: 'Direct Democracy & Weather Wire',
    nowPlaying: 'Strait Surplus Ballot Briefing',
    accentHex: '#34d399',
  },
  {
    id: 'frostspire_pirate',
    freq: '106.9',
    name: 'Frostspire Pirate Bass',
    hostName: 'Nyx Kovacs & Dez Clutch',
    vibe: 'Alpine Breakbeat & Meta Leaks',
    nowPlaying: 'Fourth-Wall Frequency (Unlicensed)',
    accentHex: '#c084fc',
  },
];

export const TV_CHANNELS: readonly TvChannelSpec[] = [
  {
    id: 1,
    code: 'CH 1',
    name: 'First Street Cinema',
    tagline: 'Public Harbor Reels & Live Indie Shorts',
  },
  {
    id: 2,
    code: 'CH 2',
    name: 'Commonwealth Live',
    tagline: 'Screenwriter AI Breaking Drama & 10K Race',
  },
  {
    id: 3,
    code: 'CH 3',
    name: 'fray:// Commercials',
    tagline: 'Citizen-Built Local Apps & Co-op Drops',
  },
];

export const APARTMENT_CATALOG: readonly ApartmentSpec[] = [
  {
    id: 'starter_studio',
    name: 'Harborblock Starter Studio',
    city: 'harborblock',
    rentCost: 180,
    energyBonus: '+25% Hustle Rest',
    landmarkId: 'central_plaza',
    description: 'Sunlit loft over First Street with rooftop laundry and radio antenna views.',
  },
  {
    id: 'harbor_balcony',
    name: 'First Street Balcony Flat',
    city: 'harborblock',
    rentCost: 420,
    energyBonus: '+40% Co-op Dividend Boost',
    landmarkId: 'first_street_tv',
    description: 'Corner terrace overlooking the Outdoor Cinema and East Ferry Terminal.',
  },
  {
    id: 'frostspire_chalet',
    name: 'Geothermal Glass Chalet',
    city: 'frostspire',
    rentCost: 760,
    energyBonus: 'All-Weather Aurora Suite',
    landmarkId: 'aurora_observatory',
    description: 'Radiant-heated Nordic sanctuary facing the Frostspire Clocktower and Strait.',
  },
];

export const FRAY_APP_CATALOG: readonly FrayAppSpec[] = [
  {
    id: 'tideshare',
    uri: 'fray://tideshare',
    name: 'TideShare Ferry & Scooter',
    creatorId: 'sora',
    creatorName: 'Sora Vance',
    summary: 'Real-time Strait Express ferry departures and VoltGlide dock availability.',
    commercialHook: 'SKIP THE FOG — CATCH THE STRAIT EXPRESS IN 12 SECONDS ON FRAY://TIDESHARE!',
    metricLabel: 'Active Commuters',
    metricValue: '42 crossing',
  },
  {
    id: 'vad_radio',
    uri: 'fray://vad-radio',
    name: 'VAD Mood Radio Mixer',
    creatorId: 'ikenna',
    creatorName: 'Ikenna Okafor',
    summary: 'Tunes town synth tracks directly to Harborblock citizen Valence-Arousal moods.',
    commercialHook: 'YOUR CITY HAS A PULSE — TUNE THE AFFECTIVE TAPE DECK ON FRAY://VAD-RADIO!',
    metricLabel: 'Town Valence',
    metricValue: '+0.74 Warm',
  },
  {
    id: 'bakery_coop',
    uri: 'fray://bakery-coop',
    name: 'Juno Night Bakehouse Drop',
    creatorId: 'juno',
    creatorName: 'Juno Park',
    summary: 'Pre-order hot sea-salt sourdough and split neighborhood surplus dividends.',
    commercialHook: 'FRESH SEA-SALT LOAVES AT DUSK — RESERVE YOUR SHARE ON FRAY://BAKERY-COOP!',
    metricLabel: 'Batch Status',
    metricValue: '18 loaves warm',
  },
];

const ANGLES_5: readonly [string, string, string, string, string] = [
  '0° Front',
  '45° Three-Quarter',
  '90° Side Profile',
  '180° Back',
  'Close-Up Bust',
];

export function createInitialCast(): CharacterSheet[] {
  return [
    {
      id: 'mateo',
      fullName: 'Mateo Valdez',
      shortName: 'Mateo',
      role: 'Harbor FM Host & Signal Tinkerer',
      age: 32,
      homeCity: 'harborblock',
      district: 'Street Radio Tower',
      accentHex: '#f59e0b',
      turnaroundImageUrl: '/characters/mateo.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Mateo Valdez, 32yo Afro-Latino coastal radio DJ, ribbed navy fisherman beanie, rolled-sleeve coral-orange canvas jacket over charcoal tee, brass headphones around neck, slim FrayPhone holstered at utility belt, weathered indigo denim, harbor boots.`,
        outfitMaterials: 'Matte coral duck-canvas, ribbed wool knit, brushed brass earcups, raw indigo denim',
        signatureProp: 'Brass Broadcast Headphones & FrayPhone',
      },
      backstory:
        'Built the first solar-powered FM mast on Harborblock Pier out of salvaged tugboat parts. Knows every secret in both cities before noon.',
      catchphrase: 'Stay grounded, stay loud — Harborblock is live on 94.1.',
      archetype: 'street_hustler',
      metaAwareness: 0.54,
      tiltLevel: 0.16,
      boredomLevel: 0.22,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: 'All-Island 50kW Community Relay Tower',
        hustleTag: 'Ad-Free Co-op Broadcasts',
        currentCredits: 4620,
        targetCredits: 10000,
        hourlyRate: 34,
      },
      vad: { valence: 0.78, arousal: 0.64, dominance: 0.72 },
      needs: { mood: 84, energy: 78, social: 92, fun: 80 },
      rivalId: 'marcus',
      crushId: 'sora',
      affinityWithPlayer: 38,
      relationshipTier: 'Crew',
      currentActivity: 'Hosting Harbor FM morning check-in',
    },
    {
      id: 'nyx',
      fullName: 'Nyx Kovacs',
      shortName: 'Nyx',
      role: 'Civic Mesh Hacker & Courier',
      age: 26,
      homeCity: 'harborblock',
      district: 'Central Fountain Plaza',
      accentHex: '#c084fc',
      turnaroundImageUrl: '/characters/nyx.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Nyx Kovacs, 26yo Eastern European urban systems hacker, asymmetrical dark pixie haircut, cropped deep-teal and graphite technical windbreaker with cyan piping, fingerless tactical gloves, matte crossbody tech sling, charcoal cargo trousers, cyan-and-white high-tops.`,
        outfitMaterials: 'Ripstop technical nylon, matte anodized buckles, heavy cotton twill, rubberized sole',
        signatureProp: 'Modified FrayPhone Mesh Sniffer',
      },
      backstory:
        'Reverse-engineered the ferry ticketing relays and noticed the city clock ticks in deterministic loops. Gets dangerously bored by routine errands unless the stakes feel real.',
      catchphrase: 'If you hand me another milk run, I am rewriting the traffic lights.',
      archetype: 'fourth_wall_skeptic',
      metaAwareness: 0.92,
      tiltLevel: 0.24,
      boredomLevel: 0.48,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: 'Sovereign Rooftop Mesh Server Loft',
        hustleTag: 'Zero-Cloud Civic Telemetry',
        currentCredits: 5840,
        targetCredits: 10000,
        hourlyRate: 42,
      },
      vad: { valence: 0.42, arousal: 0.58, dominance: 0.86 },
      needs: { mood: 68, energy: 82, social: 54, fun: 52 },
      rivalId: 'dez',
      crushId: null,
      affinityWithPlayer: 32,
      relationshipTier: 'Crew',
      currentActivity: 'Auditing ferry relay packets',
    },
    {
      id: 'ikenna',
      fullName: 'Ikenna Okafor',
      shortName: 'Ikenna',
      role: 'Jingle Composer & Vinyl Beatmaker',
      age: 29,
      homeCity: 'harborblock',
      district: "Pi's Jingle Studio",
      accentHex: '#38bdf8',
      turnaroundImageUrl: '/characters/ikenna.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Ikenna Okafor, 29yo Nigerian-American jingle composer, short sculpted locs, warm gold-rim eyeglasses, ochre-amber corduroy overshirt over cream knit tee, coiled studio patch cable at waist, olive-charcoal cuffed trousers, retro cream-and-amber leather sneakers.`,
        outfitMaterials: 'Wide-wale ochre corduroy, combed cotton knit, braided copper patch cable, pebble leather',
        signatureProp: 'Coiled Quarter-Inch Patch Cable & Pocket Synth',
      },
      backstory:
        'Writes every jingle that plays in Harborblock shops, pouring his whole heart into analog grooves. Takes competitive losses hard until his crew rallies behind him.',
      catchphrase: 'Two bars of warm tape can turn a whole rainy street around.',
      archetype: 'heart_on_sleeve',
      metaAwareness: 0.34,
      tiltLevel: 0.44,
      boredomLevel: 0.18,
      consecutiveLosses: 1,
      goal: {
        dreamTitle: '8-Track Analog Mastering Desk',
        hustleTag: 'Commissioned Shop Jingles',
        currentCredits: 3910,
        targetCredits: 10000,
        hourlyRate: 30,
      },
      vad: { valence: 0.62, arousal: 0.71, dominance: 0.48 },
      needs: { mood: 72, energy: 74, social: 84, fun: 79 },
      rivalId: 'dez',
      crushId: 'juno',
      affinityWithPlayer: 46,
      relationshipTier: 'Crew',
      currentActivity: 'Mixing brass stingers in Pi Studio',
    },
    {
      id: 'pi',
      fullName: 'Pi Lin',
      shortName: 'Pi',
      role: 'Co-op Pet Shop Founder & Acoustic Engineer',
      age: 34,
      homeCity: 'harborblock',
      district: "PiPet's Pet Shop",
      accentHex: '#34d399',
      turnaroundImageUrl: '/characters/pi.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Pi Lin, 34yo Taiwanese-American cooperative pet-shop owner and acoustic engineer, classic slate felt fedora with amber ribbon, emerald canvas utility vest over white shirt, leather tool pouch with brass wrench, dark work trousers, polished brown lace-up boots.`,
        outfitMaterials: 'Brushed wool felt, heavy waxed emerald canvas, saddle leather pouch, solid brass',
        signatureProp: 'Felt Fedora & Brass Acoustic Tuner',
      },
      backstory:
        'Anchor of First Street — runs both PiPet’s sanctuary and the acoustic studio clock. Believes every street block works best when neighbors own the surplus together.',
      catchphrase: 'Measure the room, pay the maker, pet the cat.',
      archetype: 'civic_builder',
      metaAwareness: 0.48,
      tiltLevel: 0.1,
      boredomLevel: 0.14,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: 'Waterfront Animal Sanctuary Annex',
        hustleTag: 'Civic Co-op Merch & Studio Rent',
        currentCredits: 6450,
        targetCredits: 10000,
        hourlyRate: 38,
      },
      vad: { valence: 0.85, arousal: 0.46, dominance: 0.74 },
      needs: { mood: 91, energy: 83, social: 88, fun: 76 },
      rivalId: 'marcus',
      crushId: 'astrid',
      affinityWithPlayer: 52,
      relationshipTier: 'Inner Circle',
      currentActivity: 'Calibrating studio master clock',
    },
    {
      id: 'sora',
      fullName: 'Sora Vance',
      shortName: 'Sora',
      role: 'Strait Stunt Courier & Photographer',
      age: 27,
      homeCity: 'harborblock',
      district: 'Grand Strait Bridge East',
      accentHex: '#fb923c',
      turnaroundImageUrl: '/characters/sora.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Sora Vance, 27yo Japanese-American harbor ferry courier and urban photographer, windswept dark bob hair, high-visibility tangerine and navy waterproof coastal shell with reflective striping, vintage compact camera on woven strap, slate weatherproof pants, sea-deck boots.`,
        outfitMaterials: 'Seam-sealed Gore shell, 3M reflective striping, woven canvas camera strap, vulcanized deck rubber',
        signatureProp: 'Weatherproof Rangefinder Camera',
      },
      backstory:
        'Rides the Strait Express ferry roof and Grand Strait suspension cables to shoot golden-hour documentaries and deliver express parcels between Harborblock and Frostspire.',
      catchphrase: 'Catch the ferry horn on frame three — never blink on the bridge.',
      archetype: 'street_hustler',
      metaAwareness: 0.61,
      tiltLevel: 0.18,
      boredomLevel: 0.28,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: 'Gyro-Stabilized Hydrofoil Camera Rig',
        hustleTag: 'Express Strait Photo Runs',
        currentCredits: 5120,
        targetCredits: 10000,
        hourlyRate: 36,
      },
      vad: { valence: 0.81, arousal: 0.82, dominance: 0.7 },
      needs: { mood: 86, energy: 88, social: 74, fun: 90 },
      rivalId: 'nyx',
      crushId: 'mateo',
      affinityWithPlayer: 35,
      relationshipTier: 'Crew',
      currentActivity: 'Shooting bridge sunset frames',
    },
    {
      id: 'dez',
      fullName: 'Dez "Clutch" Morales',
      shortName: 'Dez',
      role: 'VoltGlide EV Mechanic & Speedrunner',
      age: 24,
      homeCity: 'harborblock',
      district: 'Arcade & Scooter Dock',
      accentHex: '#facc15',
      turnaroundImageUrl: '/characters/dez.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Dez Clutch Morales, 24yo Puerto-Rican electric scooter mechanic and arcade speedrunner, short faded hair with athletic headband, cobalt-blue and racing-yellow bomber jacket, fingerless mechanic gloves, dark utility joggers with reflective knees, coral-and-black trainers.`,
        outfitMaterials: 'Satin-nylon bomber, perforated leather mechanic gloves, tech-fleece joggers, knit mesh trainers',
        signatureProp: 'VoltGlide Overclock Controller',
      },
      backstory:
        'Tuned every VoltGlide e-scooter on the boardwalk to carve corners at 32 km/h and holds the top cabinet score at Harborblock Arcade. Loves flashy double-or-nothing challenges.',
      catchphrase: 'If the regen brakes are not glowing, you took the turn too slow.',
      archetype: 'high_roller_rival',
      metaAwareness: 0.44,
      tiltLevel: 0.35,
      boredomLevel: 0.31,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: 'Custom EV Drift & Scooter Garage',
        hustleTag: 'VoltGlide Tuning & Time Trials',
        currentCredits: 6180,
        targetCredits: 10000,
        hourlyRate: 40,
      },
      vad: { valence: 0.72, arousal: 0.89, dominance: 0.84 },
      needs: { mood: 80, energy: 92, social: 78, fun: 94 },
      rivalId: 'ikenna',
      crushId: 'sora',
      affinityWithPlayer: 26,
      relationshipTier: 'Crew',
      currentActivity: 'Overclocking VoltGlide rack batteries',
    },
    {
      id: 'astrid',
      fullName: 'Dr. Astrid Lindqvist',
      shortName: 'Dr. Astrid',
      role: 'Frostspire Aurora Atmospheric Physicist',
      age: 38,
      homeCity: 'frostspire',
      district: 'Aurora Observatory',
      accentHex: '#7dd3fc',
      turnaroundImageUrl: '/characters/astrid.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Dr Astrid Lindqvist, 38yo Swedish-Nordic aurora atmospheric physicist, braided silver-blonde hair, glacier-white and ice-blue insulated alpine parka with dark fur-free collar, heather wool turtleneck, frost-resistant slate expedition trousers, rugged winter snow boots.`,
        outfitMaterials: 'Matte glacier ripstop shell, ribbed merino wool, waterproof nubuck snow boots',
        signatureProp: 'Handheld Aurora Spectrogram Tablet',
      },
      backstory:
        'Directs the Frostspire Crossing geothermal dome and weather balloons. Coordinates live dual-city microclimate alerts whenever snow squalls roll off the East Strait.',
      catchphrase: 'Two cities, one strait — the cold front writes its own poetry.',
      archetype: 'civic_builder',
      metaAwareness: 0.67,
      tiltLevel: 0.12,
      boredomLevel: 0.19,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: 'Geothermal Aurora Dome Spectrogram',
        hustleTag: 'Climate Forecasting Grants',
        currentCredits: 7120,
        targetCredits: 10000,
        hourlyRate: 44,
      },
      vad: { valence: 0.74, arousal: 0.42, dominance: 0.78 },
      needs: { mood: 85, energy: 79, social: 66, fun: 71 },
      rivalId: 'marcus',
      crushId: 'pi',
      affinityWithPlayer: 34,
      relationshipTier: 'Crew',
      currentActivity: 'Charting Frostspire aurora resonance',
    },
    {
      id: 'marcus',
      fullName: 'Marcus "The Ledger" Vane',
      shortName: 'Marcus',
      role: 'Civic Auditor & Co-op Strategist',
      age: 44,
      homeCity: 'frostspire',
      district: 'Nordic Alpine Grand Hall',
      accentHex: '#f43f5e',
      turnaroundImageUrl: '/characters/marcus.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Marcus The Ledger Vane, 44yo Black-British civic auditor and finance strategist, neatly trimmed salt-and-pepper beard, dark rectangular glasses, structured charcoal herringbone wool overcoat over burgundy vest, leather portfolio strap, pressed dark trousers, oxblood dress boots.`,
        outfitMaterials: 'Charcoal herringbone tweed, fine burgundy wool suiting, full-grain oxblood calfskin',
        signatureProp: 'Brass-Clasped StreetLedger Folio',
      },
      backstory:
        'Left mainland corporate trading to architect Harborblock’s zero-rent mutual-aid dividend ledger. Keeps every poll honest and challenges reckless spenders on air.',
      catchphrase: 'Every coin minted on the pier leaves a clean line in the ledger.',
      archetype: 'high_roller_rival',
      metaAwareness: 0.74,
      tiltLevel: 0.21,
      boredomLevel: 0.26,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: 'Inter-City Mutual-Aid Credit Charter',
        hustleTag: 'Civic Audit & Treasury Bonds',
        currentCredits: 7850,
        targetCredits: 10000,
        hourlyRate: 46,
      },
      vad: { valence: 0.58, arousal: 0.52, dominance: 0.91 },
      needs: { mood: 76, energy: 80, social: 70, fun: 62 },
      rivalId: 'mateo',
      crushId: null,
      affinityWithPlayer: 29,
      relationshipTier: 'Crew',
      currentActivity: 'Balancing town UBD surplus pool',
    },
    {
      id: 'juno',
      fullName: 'Juno Park',
      shortName: 'Juno',
      role: 'Artisan Sourdough Baker & fray:// Designer',
      age: 25,
      homeCity: 'harborblock',
      district: 'Waterfront Bakehouse',
      accentHex: '#86efac',
      turnaroundImageUrl: '/characters/juno.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Juno Park, 25yo Korean-American artisan sourdough baker and civic app designer, shoulder-length wavy hair with wooden hairpin, sage-green linen baker apron over cream striped long-sleeve shirt, relaxed indigo work pants, clean canvas slip-on sneakers.`,
        outfitMaterials: 'Washed sage flax linen, organic striped cotton jersey, brushed indigo canvas, matte rubber',
        signatureProp: 'Sourdough Proofing Basket & FrayPhone',
      },
      backstory:
        'Codes neighborhood fray:// web-apps between midnight oven batches. Her sea-salt loaves keep half the night-shift crew fed during Harborblock storms.',
      catchphrase: 'Good bread and good software both need patient fermentation.',
      archetype: 'heart_on_sleeve',
      metaAwareness: 0.41,
      tiltLevel: 0.14,
      boredomLevel: 0.16,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: '24-Hour Night-Shift Co-op Bakehouse',
        hustleTag: 'fray://bakery-coop Drops',
        currentCredits: 4380,
        targetCredits: 10000,
        hourlyRate: 33,
      },
      vad: { valence: 0.88, arousal: 0.55, dominance: 0.58 },
      needs: { mood: 92, energy: 76, social: 86, fun: 83 },
      rivalId: 'marcus',
      crushId: 'ikenna',
      affinityWithPlayer: 44,
      relationshipTier: 'Crew',
      currentActivity: 'Shipping fray://bakery-coop updates',
    },
    {
      id: 'coach_bell',
      fullName: 'Coach Raymond Bell',
      shortName: 'Coach Bell',
      role: 'Harbor Mentor & Retired Rowing Coach',
      age: 56,
      homeCity: 'frostspire',
      district: 'Clocktower Pier',
      accentHex: '#eab308',
      turnaroundImageUrl: '/characters/coach_bell.jpg',
      turnaroundSpec: {
        angles: ANGLES_5,
        tripoPrompt: `${TURNAROUND_PROMPT_PREFIX} Coach Raymond Bell, 56yo warm-hearted harbor mentor and retired rowing coach, graying close-cropped hair, navy and gold varsity harbor windbreaker jacket, brass whistle on lanyard around neck, khaki chino trousers, classic white-and-navy deck sneakers.`,
        outfitMaterials: 'Navy marine windbreaker shell, woven gold trim, solid brass whistle, brushed cotton twill',
        signatureProp: 'Brass Harbor Whistle & Split Stopwatch',
      },
      backstory:
        'Rowed across the East Strait for thirty winters before mentoring the next generation. Steps in personally whenever a cast member hits a losing streak and gets bummed out.',
      catchphrase: 'One rough tide never sank a crew that keeps pulling together.',
      archetype: 'mentor_anchor',
      metaAwareness: 0.52,
      tiltLevel: 0.05,
      boredomLevel: 0.08,
      consecutiveLosses: 0,
      goal: {
        dreamTitle: 'Youth Rowing Boathouse & Pier Fund',
        hustleTag: 'Harbor Training Clinics',
        currentCredits: 6890,
        targetCredits: 10000,
        hourlyRate: 32,
      },
      vad: { valence: 0.84, arousal: 0.52, dominance: 0.82 },
      needs: { mood: 90, energy: 84, social: 95, fun: 82 },
      rivalId: 'dez',
      crushId: null,
      affinityWithPlayer: 55,
      relationshipTier: 'Inner Circle',
      currentActivity: 'Spotting underdog crews at the pier',
    },
  ];
}

export function relationshipTierFromAffinity(affinity: number): RelationshipTier {
  if (affinity >= 80) return 'Partner';
  if (affinity >= 50) return 'Inner Circle';
  if (affinity >= 20) return 'Crew';
  return 'Stranger';
}

/**
 * Pure deterministic Screenwriter AI beat evaluator.
 * Priority 1: Underdog Redemption Arc (rescues high-tilt agents with >=2 losses).
 * Priority 2: Anti-Sandbagging Protocol (hooks bored high-meta-awareness agents into a heist).
 * Priority 3: Reality TV Confessional / Co-op Dividend Showdown / Player Collab DM.
 */
export function evaluateScreenwriterBeat(
  cast: readonly CharacterSheet[],
  nowSec: number,
  beatCounter: number,
): ScreenwriterBeat {
  // 1. "Bummed Out" Underdog Redemption Arc
  const tiltedAgent = [...cast]
    .filter((c) => c.consecutiveLosses >= 2 && c.tiltLevel >= 0.65)
    .sort((a, b) => b.tiltLevel - a.tiltLevel)[0];

  if (tiltedAgent) {
    const coach = cast.find((c) => c.id === 'coach_bell');
    const rival = cast.find((c) => c.id === tiltedAgent.rivalId);
    return {
      id: `beat-${beatCounter}-${tiltedAgent.id}`,
      kind: 'UNDERDOG_REMATCH_OFFER',
      subjectId: tiltedAgent.id,
      subjectName: tiltedAgent.fullName,
      partnerId: coach?.id,
      partnerName: coach?.fullName ?? 'Coach Raymond Bell',
      headline: `UNDERDOG REDEMPTION: ${tiltedAgent.shortName} vs. ${rival?.shortName ?? 'The Field'}`,
      broadcastLine: `Harbor FM Breaking: Coach Bell rallied ${tiltedAgent.shortName} after ${tiltedAgent.consecutiveLosses} straight losses — double-or-nothing co-op rematch is LIVE!`,
      dmText: `Hey, I was honestly ready to pack it in after losing twice in a row. Coach Bell reminded me why I'm chasing ${tiltedAgent.goal.dreamTitle}. Team up with me for one comeback round?`,
      rewardCash: 360,
      rewardShells: 6,
      createdAtSec: nowSec,
      resolved: false,
    };
  }

  // 2. Anti-Sandbagging Fourth-Wall Heist Protocol
  const boredMetaAgent = [...cast]
    .filter((c) => c.metaAwareness >= 0.8 && c.boredomLevel >= 0.6)
    .sort((a, b) => b.boredomLevel - a.boredomLevel)[0];

  if (boredMetaAgent) {
    const partner = cast.find((c) => c.id === 'sora') ?? cast[0];
    return {
      id: `beat-${beatCounter}-${boredMetaAgent.id}`,
      kind: 'FOURTH_WALL_HEIST_HOOK',
      subjectId: boredMetaAgent.id,
      subjectName: boredMetaAgent.fullName,
      partnerId: partner.id,
      partnerName: partner.fullName,
      headline: `FOURTH-WALL INTERCEPT: ${boredMetaAgent.shortName}'s Signal Heist`,
      broadcastLine: `CH 2 Alert: ${boredMetaAgent.shortName} nearly sandbagged the loop out of boredom — Screenwriter mutated the job into a high-stakes Bridge Relay Heist!`,
      dmText: `Look, we both know fetch errands are filler code. I found an unencrypted relay cache mid-span on Grand Strait Bridge. Help me pull it off before Marcus audits the subnet and we split +$420.`,
      rewardCash: 420,
      rewardShells: 8,
      createdAtSec: nowSec,
      resolved: false,
    };
  }

  // 3. Rotating Ensemble Drama Beats (Confessional, Dividend Showdown, Collab DM)
  const mod = beatCounter % 3;
  if (mod === 0) {
    const leader = [...cast].sort((a, b) => b.goal.currentCredits - a.goal.currentCredits)[0];
    const challenger = cast.find((c) => c.id === leader.rivalId) ?? cast[0];
    return {
      id: `beat-${beatCounter}-showdown`,
      kind: 'COOP_DIVIDEND_SHOWDOWN',
      subjectId: leader.id,
      subjectName: leader.fullName,
      partnerId: challenger.id,
      partnerName: challenger.fullName,
      headline: `10,000 CR RACE: ${leader.shortName} Leads ${challenger.shortName}`,
      broadcastLine: `CH 2 Live: ${leader.shortName} just hit ${Math.round(leader.goal.currentCredits)} CR toward ${leader.goal.dreamTitle}! ${challenger.shortName} wants your backing.`,
      dmText: `${leader.shortName} is pulling ahead in the 10K Commonwealth Race. Co-sign a neighborhood showcase with me and let's boost the shared town surplus!`,
      rewardCash: 280,
      rewardShells: 5,
      createdAtSec: nowSec,
      resolved: false,
    };
  }

  if (mod === 1) {
    const subject = cast[beatCounter % cast.length];
    return {
      id: `beat-${beatCounter}-confessional`,
      kind: 'REALITY_TV_CONFESSIONAL',
      subjectId: subject.id,
      subjectName: subject.fullName,
      headline: `CH 2 CONFESSIONAL: ${subject.shortName} Speaks Live`,
      broadcastLine: `Confessional Cam (${subject.district}): "${subject.catchphrase}" — ${Math.round((subject.goal.currentCredits / subject.goal.targetCredits) * 100)}% to 10,000 CR.`,
      dmText: `Just stepped out of the First Street TV confessional booth! Swing by or tap Accept to co-produce my next segment for a crew payout.`,
      rewardCash: 240,
      rewardShells: 4,
      createdAtSec: nowSec,
      resolved: false,
    };
  }

  const collab = cast[(beatCounter * 3 + 2) % cast.length];
  return {
    id: `beat-${beatCounter}-collab`,
    kind: 'PLAYER_COLLAB_DM',
    subjectId: collab.id,
    subjectName: collab.fullName,
    headline: `CREW COLLAB: ${collab.shortName} Pinged Your FrayPhone`,
    broadcastLine: `CommonsChat: ${collab.shortName} opened a live co-op gig in ${collab.district}.`,
    dmText: `Got a fresh gig lined up for ${collab.goal.hustleTag} in ${collab.district}. Jump in with me and we split the surplus + shells!`,
    rewardCash: 260,
    rewardShells: 5,
    createdAtSec: nowSec,
    resolved: false,
  };
}

/**
 * Computes autonomous AI agent votes for the Direct Democracy Town Surplus Poll.
 */
export function computeAutonomousPollVotes(
  cast: readonly CharacterSheet[],
  proposals: readonly DemocracyProposal[],
): DemocracyProposal[] {
  const buckets = new Map<string, CastId[]>();
  for (const p of proposals) buckets.set(p.id, []);

  for (const agent of cast) {
    let pickId = proposals[0].id;
    if (agent.homeCity === 'frostspire' || agent.archetype === 'civic_builder') {
      pickId = proposals[1]?.id ?? proposals[0].id;
    } else if (agent.archetype === 'heart_on_sleeve' || agent.needs.fun < 75) {
      pickId = proposals[2]?.id ?? proposals[0].id;
    } else {
      pickId = proposals[0].id;
    }
    buckets.get(pickId)?.push(agent.id);
  }

  return proposals.map((p) => {
    const voters = buckets.get(p.id) ?? [];
    return {
      ...p,
      aiVotes: voters.length,
      voters,
    };
  });
}

function createInitialSkills(): SkillProgress[] {
  return [
    { id: 'audio', label: 'Audio Craft', level: 2, xp: 40, nextXp: 100, perk: '+15% Jingle & Radio Tips' },
    { id: 'civic', label: 'Civic Design', level: 2, xp: 55, nextXp: 100, perk: '+20% Town Surplus UBD' },
    { id: 'coding', label: 'FrayCode', level: 1, xp: 30, nextXp: 100, perk: 'Unlocks fray:// App Boosts' },
    { id: 'driving', label: 'Stunt Driving', level: 1, xp: 45, nextXp: 100, perk: '+18% VoltGlide Speed' },
    { id: 'hospitality', label: 'Hospitality', level: 2, xp: 20, nextXp: 100, perk: '+25% Crew Affinity Gain' },
    { id: 'hustle', label: 'Co-op Hustle', level: 2, xp: 60, nextXp: 100, perk: '+15% Screenwriter Rewards' },
  ];
}

export class ScreenwriterDirector {
  private cast: CharacterSheet[];
  private activeBeat: ScreenwriterBeat | null;
  private beatHistory: ScreenwriterBeat[];
  private feed: SocialPost[];
  private dms: CommonsDm[];
  private activeRadioId: RadioStationId;
  private activeTvChannel: TvChannelId;
  private activeCommercialAppId: string | null;
  private poll: DemocracyPollState;
  private ubdAvailable: number;
  private ubdTotalClaimed: number;
  private leasedApartmentId: ApartmentTierId | null;
  private ridingScooter: boolean;
  private scooterBattery: number;
  private skills: SkillProgress[];
  private unreadAlerts: number;
  private elapsedSec: number;
  private nextBeatTimer: number;
  private beatCounter: number;

  constructor() {
    this.cast = createInitialCast();
    this.beatHistory = [];
    this.beatCounter = 1;
    this.elapsedSec = 0;
    this.nextBeatTimer = 42;
    this.activeRadioId = 'harbor_fm';
    this.activeTvChannel = 1;
    this.activeCommercialAppId = null;
    this.ubdAvailable = 140;
    this.ubdTotalClaimed = 0;
    this.leasedApartmentId = null;
    this.ridingScooter = false;
    this.scooterBattery = 100;
    this.skills = createInitialSkills();
    this.unreadAlerts = 2;

    const baseProposals: DemocracyProposal[] = [
      {
        id: 'prop_transit',
        title: 'Free Night Ferries & VoltGlide Charge Docks',
        summary: 'Zero-fare Strait crossings & double scooter speed boost across the bridge.',
        aiVotes: 0,
        playerVoted: false,
        voters: [],
      },
      {
        id: 'prop_aurora',
        title: 'Frostspire Geothermal Park & Aurora Beacon',
        summary: 'Heated Nordic plaza lanterns and +25% Frostspire visitor dividend.',
        aiVotes: 0,
        playerVoted: false,
        voters: [],
      },
      {
        id: 'prop_arts',
        title: 'Universal Jingle Studio & Bakehouse Grant',
        summary: 'Funds Ikenna, Juno & indie makers — raises town UBD payout by +$40.',
        aiVotes: 0,
        playerVoted: false,
        voters: [],
      },
    ];

    this.poll = {
      cycle: 1,
      question: 'Town Surplus Ballot: How should Harborblock & Frostspire invest this cycle?',
      playerChoiceId: null,
      enactedTitle: null,
      proposals: computeAutonomousPollVotes(this.cast, baseProposals),
    };

    this.activeBeat = evaluateScreenwriterBeat(this.cast, 0, this.beatCounter++);

    this.feed = [
      {
        id: 'post-1',
        authorId: 'mateo',
        authorName: 'Mateo Valdez',
        accentHex: '#f59e0b',
        district: 'Street Radio Tower',
        caption: '94.1 Harbor FM is crystal clear across the East Strait! Frostspire, send your song requests.',
        likes: 14,
        likedByPlayer: false,
        timestampLabel: '2m ago',
      },
      {
        id: 'post-2',
        authorId: 'nyx',
        authorName: 'Nyx Kovacs',
        accentHex: '#c084fc',
        district: 'Central Fountain Plaza',
        caption: 'Spotted a weird deterministic sync pulse on the bridge relays. If anyone wants a real heist, ping me.',
        likes: 19,
        likedByPlayer: false,
        timestampLabel: '5m ago',
      },
      {
        id: 'post-3',
        authorId: 'astrid',
        authorName: 'Dr. Astrid Lindqvist',
        accentHex: '#7dd3fc',
        district: 'Aurora Observatory',
        caption: 'Frostspire holding crisp at -2°C while Harborblock enjoys 22°C sun. Twin-city microclimates look gorgeous.',
        likes: 11,
        likedByPlayer: false,
        timestampLabel: '9m ago',
      },
    ];

    this.dms = [
      {
        id: 'dm-1',
        fromId: 'coach_bell',
        fromName: 'Coach Raymond Bell',
        accentHex: '#eab308',
        text: 'Welcome to the Commonwealth, kid. Check your Cast Bible to inspect everyone’s 5-angle sheets and watch their 10,000 CR hustle live.',
        timestampLabel: 'Now',
      },
      {
        id: 'dm-2',
        fromId: this.activeBeat.subjectId,
        fromName: this.activeBeat.subjectName,
        accentHex: this.getCastMember(this.activeBeat.subjectId)?.accentHex ?? '#38bdf8',
        text: this.activeBeat.dmText,
        beatId: this.activeBeat.id,
        timestampLabel: 'Just now',
      },
    ];
  }

  public getCastMember(id: CastId): CharacterSheet | undefined {
    return this.cast.find((c) => c.id === id);
  }

  /**
   * Advances all 10 agents' 10,000 CR goals, subtle mood/boredom drift,
   * UBD surplus accrual, VoltGlide battery, and periodic Screenwriter AI beats.
   */
  public step(dt: number, townSurplusScale = 1): ScreenwriterBeat | null {
    const safeDt = Math.max(0, Math.min(dt, 0.25));
    this.elapsedSec += safeDt;

    // Tick every agent's autonomous hustle toward 10,000 CR
    for (const agent of this.cast) {
      const hustleMultiplier = agent.tiltLevel > 0.65 ? 0.35 : agent.boredomLevel > 0.7 ? 0.5 : 1.0;
      const earned = (agent.goal.hourlyRate / 18) * hustleMultiplier * safeDt;
      agent.goal.currentCredits = Math.min(
        agent.goal.targetCredits,
        agent.goal.currentCredits + earned,
      );
      // High-meta agents slowly gain boredom if unchallenged
      if (agent.metaAwareness >= 0.75) {
        agent.boredomLevel = Math.min(1, agent.boredomLevel + safeDt * 0.0045);
      }
      // Coach Bell naturally lowers team tilt gradually
      if (agent.id !== 'coach_bell' && agent.tiltLevel > 0.15) {
        agent.tiltLevel = Math.max(0.1, agent.tiltLevel - safeDt * 0.002);
      }
    }

    // Accrue Universal Basic Dividend slowly from town activity
    this.ubdAvailable = Math.min(500, this.ubdAvailable + safeDt * 0.65 * Math.max(0.5, townSurplusScale));

    // Scooter battery drains slowly when riding, recharges when docked
    if (this.ridingScooter) {
      this.scooterBattery = Math.max(10, this.scooterBattery - safeDt * 0.8);
    } else {
      this.scooterBattery = Math.min(100, this.scooterBattery + safeDt * 2.5);
    }

    // Periodic Screenwriter AI beat trigger
    this.nextBeatTimer -= safeDt;
    if (this.nextBeatTimer <= 0) {
      this.nextBeatTimer = 45;
      return this.triggerBeat();
    }
    return null;
  }

  public triggerBeat(): ScreenwriterBeat {
    const beat = evaluateScreenwriterBeat(this.cast, this.elapsedSec, this.beatCounter++);
    if (this.activeBeat) {
      this.beatHistory = [this.activeBeat, ...this.beatHistory].slice(0, 8);
    }
    this.activeBeat = beat;
    this.unreadAlerts += 1;

    const subject = this.getCastMember(beat.subjectId);
    this.dms = [
      {
        id: `dm-${this.beatCounter}`,
        fromId: beat.subjectId,
        fromName: beat.subjectName,
        accentHex: subject?.accentHex ?? '#38bdf8',
        text: beat.dmText,
        beatId: beat.id,
        timestampLabel: 'Live',
      },
      ...this.dms,
    ].slice(0, 14);

    this.feed = [
      {
        id: `post-beat-${this.beatCounter}`,
        authorId: beat.subjectId,
        authorName: beat.subjectName,
        accentHex: subject?.accentHex ?? '#38bdf8',
        district: subject?.district ?? 'Harborblock Plaza',
        caption: beat.broadcastLine,
        likes: 4 + (this.beatCounter % 9),
        likedByPlayer: false,
        timestampLabel: 'Just now',
      },
      ...this.feed,
    ].slice(0, 16);

    return beat;
  }

  /**
   * Simulates a losing streak for an agent (e.g. Ikenna), raising tilt & losses
   * and letting the Screenwriter immediately dispatch the Underdog Redemption Arc!
   */
  public simulateAgentLoss(agentId: CastId): ScreenwriterBeat | null {
    const agent = this.getCastMember(agentId);
    if (!agent) return null;
    agent.consecutiveLosses += 1;
    agent.tiltLevel = Math.min(1, Math.max(0.68, agent.tiltLevel + 0.34));
    agent.vad.valence = Math.max(0.12, agent.vad.valence - 0.25);
    agent.needs.mood = Math.max(22, agent.needs.mood - 24);
    agent.currentActivity = 'Bummed out after back-to-back losses';

    if (agent.consecutiveLosses >= 2 && agent.tiltLevel >= 0.65) {
      return this.triggerBeat();
    }
    return null;
  }

  /**
   * Simulates meta-boredom for a high-awareness agent (e.g. Nyx) to test
   * the Anti-Sandbagging Fourth-Wall Heist Protocol live.
   */
  public simulateAgentBoredom(agentId: CastId): ScreenwriterBeat | null {
    const agent = this.getCastMember(agentId);
    if (!agent) return null;
    agent.boredomLevel = Math.min(1, Math.max(0.76, agent.boredomLevel + 0.42));
    agent.metaAwareness = Math.max(agent.metaAwareness, 0.85);
    agent.currentActivity = 'Questioning the simulation loop';
    return this.triggerBeat();
  }

  /**
   * Accepts and resolves the active Screenwriter Beat, awarding cash, glowing shells,
   * restoring tilted/bored psychology, and advancing the subject's 10,000 CR goal!
   */
  public acceptActiveBeat(): {
    ok: boolean;
    rewardCash: number;
    rewardShells: number;
    summary: string;
  } {
    if (!this.activeBeat || this.activeBeat.resolved) {
      return { ok: false, rewardCash: 0, rewardShells: 0, summary: 'No pending Screenwriter beat.' };
    }
    const beat = this.activeBeat;
    beat.resolved = true;

    const hustleSkill = this.skills.find((s) => s.id === 'hustle');
    const bonusMult = 1 + ((hustleSkill?.level ?? 1) - 1) * 0.1;
    const rewardCash = Math.round(beat.rewardCash * bonusMult);
    const rewardShells = beat.rewardShells;

    const subject = this.getCastMember(beat.subjectId);
    if (subject) {
      subject.consecutiveLosses = 0;
      subject.tiltLevel = Math.max(0.08, subject.tiltLevel - 0.55);
      subject.boredomLevel = Math.max(0.1, subject.boredomLevel - 0.6);
      subject.vad.valence = Math.min(0.96, subject.vad.valence + 0.25);
      subject.needs.mood = Math.min(100, subject.needs.mood + 26);
      subject.needs.fun = Math.min(100, subject.needs.fun + 24);
      subject.goal.currentCredits = Math.min(
        subject.goal.targetCredits,
        subject.goal.currentCredits + rewardCash * 1.4,
      );
      subject.affinityWithPlayer = Math.min(100, subject.affinityWithPlayer + 14);
      subject.relationshipTier = relationshipTierFromAffinity(subject.affinityWithPlayer);
      subject.currentActivity =
        beat.kind === 'UNDERDOG_REMATCH_OFFER'
          ? 'Celebrating comeback rematch victory!'
          : beat.kind === 'FOURTH_WALL_HEIST_HOOK'
            ? 'Splitting Bridge Relay Heist payout!'
            : 'Buzzing from crew collaboration';
    }

    this.beatHistory = [{ ...beat }, ...this.beatHistory].slice(0, 8);
    this.unreadAlerts = 0;

    return {
      ok: true,
      rewardCash,
      rewardShells,
      summary: `${beat.headline} complete! +$${rewardCash} & +${rewardShells} Glowing Shells.`,
    };
  }

  public setRadioStation(stationId: RadioStationId): RadioStationSpec {
    this.activeRadioId = stationId;
    return RADIO_STATIONS.find((s) => s.id === stationId) ?? RADIO_STATIONS[0];
  }

  public setTvChannel(channelId: TvChannelId): TvChannelSpec {
    this.activeTvChannel = channelId;
    return TV_CHANNELS.find((c) => c.id === channelId) ?? TV_CHANNELS[0];
  }

  public launchCommercial(appId: string): FrayAppSpec | null {
    const app = FRAY_APP_CATALOG.find((a) => a.id === appId);
    if (!app) return null;
    this.activeCommercialAppId = app.id;
    this.activeTvChannel = 3;
    this.feed = [
      {
        id: `post-comm-${Date.now()}`,
        authorId: app.creatorId,
        authorName: app.creatorName,
        accentHex: this.getCastMember(app.creatorId)?.accentHex ?? '#38bdf8',
        district: 'First Street TV',
        caption: `LIVE SPOT ON CH 3: ${app.commercialHook}`,
        likes: 9,
        likedByPlayer: false,
        timestampLabel: 'On Air',
      },
      ...this.feed,
    ].slice(0, 16);
    return app;
  }

  public votePoll(proposalId: string): DemocracyPollState {
    const exists = this.poll.proposals.some((p) => p.id === proposalId);
    if (!exists) return this.poll;

    this.poll.playerChoiceId = proposalId;
    this.poll.proposals = this.poll.proposals.map((p) => ({
      ...p,
      playerVoted: p.id === proposalId,
    }));

    const winner = [...this.poll.proposals].sort(
      (a, b) => b.aiVotes + (b.playerVoted ? 3 : 0) - (a.aiVotes + (a.playerVoted ? 3 : 0)),
    )[0];
    this.poll.enactedTitle = winner?.title ?? null;

    if (proposalId === 'prop_arts') {
      this.ubdAvailable = Math.min(500, this.ubdAvailable + 40);
    }
    return this.poll;
  }

  public claimUniversalDividend(): number {
    const payout = Math.floor(this.ubdAvailable);
    if (payout <= 0) return 0;
    const civicLevel = this.skills.find((s) => s.id === 'civic')?.level ?? 1;
    const total = Math.round(payout * (1 + (civicLevel - 1) * 0.12));
    this.ubdAvailable = 0;
    this.ubdTotalClaimed += total;
    return total;
  }

  public leaseApartment(tierId: ApartmentTierId, playerCash: number): { ok: boolean; cost: number; spec?: ApartmentSpec } {
    const spec = APARTMENT_CATALOG.find((a) => a.id === tierId);
    if (!spec) return { ok: false, cost: 0 };
    if (this.leasedApartmentId === tierId) return { ok: true, cost: 0, spec };
    if (playerCash < spec.rentCost) return { ok: false, cost: spec.rentCost, spec };
    this.leasedApartmentId = tierId;
    return { ok: true, cost: spec.rentCost, spec };
  }

  public toggleScooter(): boolean {
    this.ridingScooter = !this.ridingScooter;
    return this.ridingScooter;
  }

  public trainSkill(skillId: SkillId, playerCash: number): { ok: boolean; cost: number; skill?: SkillProgress } {
    const skill = this.skills.find((s) => s.id === skillId);
    if (!skill) return { ok: false, cost: 0 };
    const cost = 45 + skill.level * 15;
    if (playerCash < cost) return { ok: false, cost, skill };
    skill.xp += 50;
    if (skill.xp >= skill.nextXp) {
      skill.xp -= skill.nextXp;
      skill.level += 1;
      skill.nextXp = Math.round(skill.nextXp * 1.25);
    }
    return { ok: true, cost, skill };
  }

  public interactRelationship(
    castId: CastId,
    action: 'hangout' | 'coffee_date' | 'pep_talk',
  ): { ok: boolean; message: string; affinity: number; tier: RelationshipTier } {
    const agent = this.getCastMember(castId);
    if (!agent) {
      return { ok: false, message: 'Character not found.', affinity: 0, tier: 'Stranger' };
    }
    const hospLevel = this.skills.find((s) => s.id === 'hospitality')?.level ?? 1;
    const gainBase = action === 'coffee_date' ? 14 : action === 'pep_talk' ? 10 : 8;
    const gain = Math.round(gainBase * (1 + (hospLevel - 1) * 0.12));
    agent.affinityWithPlayer = Math.min(100, agent.affinityWithPlayer + gain);
    agent.relationshipTier = relationshipTierFromAffinity(agent.affinityWithPlayer);
    agent.needs.social = Math.min(100, agent.needs.social + 18);
    agent.needs.mood = Math.min(100, agent.needs.mood + 15);
    if (action === 'pep_talk') {
      agent.tiltLevel = Math.max(0.05, agent.tiltLevel - 0.35);
      agent.consecutiveLosses = Math.max(0, agent.consecutiveLosses - 1);
    }
    const label =
      action === 'coffee_date'
        ? `Waterfront coffee date with ${agent.shortName}!`
        : action === 'pep_talk'
          ? `Coach-style pep talk steadied ${agent.shortName}'s nerves.`
          : `Hung out with ${agent.shortName} in ${agent.district}.`;

    this.dms = [
      {
        id: `dm-rel-${Date.now()}`,
        fromId: agent.id,
        fromName: agent.fullName,
        accentHex: agent.accentHex,
        text:
          action === 'coffee_date'
            ? 'Best sunset view on the pier — count me in for our next round.'
            : action === 'pep_talk'
              ? 'Needed to hear that. Back on the 10,000 CR grind.'
              : 'Always good rolling through First Street with you!',
        timestampLabel: 'Now',
      },
      ...this.dms,
    ].slice(0, 14);

    return {
      ok: true,
      message: `${label} (${agent.relationshipTier} · ${agent.affinityWithPlayer}/100)`,
      affinity: agent.affinityWithPlayer,
      tier: agent.relationshipTier,
    };
  }

  public publishFramePost(caption: string, district: string): SocialPost | null {
    const clean = caption.trim();
    if (!clean) return null;
    const post: SocialPost = {
      id: `post-player-${Date.now()}`,
      authorId: 'player',
      authorName: 'You (Mayor)',
      accentHex: '#2dd4bf',
      district,
      caption: clean,
      likes: 3,
      likedByPlayer: true,
      timestampLabel: 'Just now',
    };
    this.feed = [post, ...this.feed].slice(0, 16);
    return post;
  }

  public toggleLikePost(postId: string): void {
    this.feed = this.feed.map((p) => {
      if (p.id !== postId) return p;
      const liked = !p.likedByPlayer;
      return { ...p, likedByPlayer: liked, likes: p.likes + (liked ? 1 : -1) };
    });
  }

  public creditAgent(castId: CastId, amount: number, activity?: string): void {
    const agent = this.getCastMember(castId);
    if (!agent) return;
    agent.goal.currentCredits = Math.min(
      agent.goal.targetCredits,
      Math.max(0, agent.goal.currentCredits + amount),
    );
    if (activity) {
      agent.currentActivity = activity;
    }
  }

  public addAutoSocialPost(input: {
    authorId: CastId;
    authorName: string;
    accentHex: string;
    district: string;
    caption: string;
    rivalReply?: string;
  }): SocialPost {
    const post: SocialPost = {
      id: `post-auto-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      authorId: input.authorId,
      authorName: input.authorName,
      accentHex: input.accentHex,
      district: input.district,
      caption: input.rivalReply ? `${input.caption}  ↳ ${input.rivalReply}` : input.caption,
      likes: 6 + (this.feed.length % 11),
      likedByPlayer: false,
      timestampLabel: 'Live',
    };
    this.feed = [post, ...this.feed].slice(0, 18);
    return post;
  }

  public settleDailySleepCycle(): {
    netDelta: number;
    ubdPaid: number;
    rentPaid: number;
    summary: string;
  } {
    const civicLevel = this.skills.find((s) => s.id === 'civic')?.level ?? 1;
    const baseUbd = Math.max(95, Math.floor(this.ubdAvailable) + 85);
    const ubdPaid = Math.round(baseUbd * (1 + (civicLevel - 1) * 0.1));
    this.ubdAvailable = 0;
    this.ubdTotalClaimed += ubdPaid;

    const leased = APARTMENT_CATALOG.find((a) => a.id === this.leasedApartmentId);
    const rentPaid = leased ? Math.round(leased.rentCost * 0.25) : 30;
    const netDelta = ubdPaid - rentPaid;
    return {
      netDelta,
      ubdPaid,
      rentPaid,
      summary: `Slept to 06:00 Dawn! Co-op UBD +$${ubdPaid} minus $${rentPaid} fair rent = ${netDelta >= 0 ? `+$${netDelta}` : `-$${Math.abs(netDelta)}`} CR.`,
    };
  }

  public clearUnreadAlerts(): void {
    this.unreadAlerts = 0;
  }

  public getSnapshot(): CommonwealthSnapshot {
    return {
      cast: this.cast.map((c) => ({
        ...c,
        goal: { ...c.goal },
        vad: { ...c.vad },
        needs: { ...c.needs },
      })),
      activeBeat: this.activeBeat ? { ...this.activeBeat } : null,
      beatHistory: this.beatHistory.map((b) => ({ ...b })),
      feed: this.feed.map((f) => ({ ...f })),
      dms: this.dms.map((d) => ({ ...d })),
      activeRadioId: this.activeRadioId,
      radioStations: [...RADIO_STATIONS],
      activeTvChannel: this.activeTvChannel,
      tvChannels: [...TV_CHANNELS],
      activeCommercialAppId: this.activeCommercialAppId,
      poll: {
        ...this.poll,
        proposals: this.poll.proposals.map((p) => ({ ...p, voters: [...p.voters] })),
      },
      ubdAvailable: Math.floor(this.ubdAvailable),
      ubdTotalClaimed: this.ubdTotalClaimed,
      leasedApartmentId: this.leasedApartmentId,
      apartments: [...APARTMENT_CATALOG],
      ridingScooter: this.ridingScooter,
      scooterBattery: Math.round(this.scooterBattery),
      skills: this.skills.map((s) => ({ ...s })),
      frayApps: [...FRAY_APP_CATALOG],
      unreadAlerts: this.unreadAlerts,
    };
  }
}
