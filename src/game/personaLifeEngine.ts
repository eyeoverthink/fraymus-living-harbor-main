// Harborblock Living Cohort — Turning-20 Persona Life, 24h Schedules, Emotion & Mutual-Aid Socialism Engine
// Inspired by the 9 canon fraymus-personas stepping into Year 20: first apartment away from home,
// flatpack move-in runs with friends helping, classes & between-class study groups, emotional states,
// and neighborhood mutual-aid solidarity.
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node 22 `node:test`.

export type PersonaSlug =
  | 'tamsin-wrey'
  | 'ikenna-nwachukwu'
  | 'kaveri-raghunathan'
  | 'mateo-quispe-mamani'
  | 'june-mott'
  | 'ezra-morales-kwan'
  | 'maren-lindholm'
  | 'dev-brooks'
  | 'nyx-sato';

export type ScheduleCategory =
  | 'home_routine'
  | 'flatpack_move_in'
  | 'class_lecture'
  | 'study_group'
  | 'mutual_aid_coop'
  | 'social_hangout'
  | 'rest';

export type EmotionLabel =
  | 'Steady & Grounded'
  | 'Sparked'
  | 'Supported'
  | 'Locked In'
  | 'Co-op Proud'
  | 'Homesick'
  | 'Overwhelmed'
  | 'Winding Down';

export interface ScheduleBlock {
  id: string;
  startHour: number; // inclusive, 0..24
  endHour: number; // exclusive, 0..24
  category: ScheduleCategory;
  title: string;
  detail: string;
  locationName: string;
  x: number;
  z: number;
  withFriends: PersonaSlug[];
}

export interface PersonaEmotionState {
  mood: number; // 0..100
  energy: number; // 0..100
  belonging: number; // 0..100
  stress: number; // 0..100
  label: EmotionLabel;
}

export interface LifeTimelineEntry {
  id: string;
  timeLabel: string;
  personaSlug: PersonaSlug;
  personaName: string;
  kind: 'move_in' | 'study' | 'mutual_aid' | 'emotion' | 'milestone';
  summary: string;
}

export interface LivingPersona {
  slug: PersonaSlug;
  fullName: string;
  shortName: string;
  age: number;
  hometown: string;
  discipline: string;
  oneLineHook: string;
  quirk: string;
  accentHex: string;
  jacketHex: string;
  apartmentName: string;
  apartmentCoords: { x: number; z: number };
  friendCrew: PersonaSlug[];
  schedule: ScheduleBlock[];
  // Live trackable state
  activeBlock: ScheduleBlock;
  nextBlock: ScheduleBlock;
  worldX: number;
  worldZ: number;
  emotion: PersonaEmotionState;
  apartmentProgress: number; // 0..100 (% moved in & furnished)
  studyProgress: number; // 0..100 (semester study circle momentum)
  mutualAidHours: number; // hours contributed to neighborhood commons
  diaryThought: string;
}

export interface CommonsSolidarityState {
  solidarityIndex: number; // 0..100
  sharedFundCredits: number;
  toolLibraryBorrows: number;
  communityMealsServed: number;
  moveInsCompleted: number;
  activeMutualAidNote: string;
}

export interface PersonaLifeSnapshot {
  clockMinuteOfDay: number;
  formattedTime: string;
  personas: LivingPersona[];
  commons: CommonsSolidarityState;
  timeline: LifeTimelineEntry[];
  activeStudyGroups: Array<{
    locationName: string;
    topic: string;
    members: PersonaSlug[];
  }>;
  activeMoveIns: Array<{
    personaSlug: PersonaSlug;
    personaName: string;
    helpers: PersonaSlug[];
    apartmentProgress: number;
  }>;
}

interface PersonaBlueprint {
  slug: PersonaSlug;
  fullName: string;
  shortName: string;
  hometown: string;
  discipline: string;
  oneLineHook: string;
  quirk: string;
  accentHex: string;
  jacketHex: string;
  apartmentName: string;
  apartmentCoords: { x: number; z: number };
  friendCrew: PersonaSlug[];
  initialApartmentProgress: number;
  initialMood: number;
  initialBelonging: number;
  initialStress: number;
  schedule: ScheduleBlock[];
}

// Key Harborblock 3D districts aligned with actual diorama geometry:
// Central Plaza: (0, 0), First Street Shops/Cafe: (-8, 10), Harbor Flatpack Depot (IKEA-style): (-14, -12),
// Polytechnic Study Hall: (6, -15), Starter Lofts / Seawall Apts: (-10, 16) / (12, 14),
// Lighthouse Point: (17, -14), Radio Tower / 94.1 FM: (-16, -4), Boardwalk Pier: (2, 24)

export const PERSONA_BLUEPRINTS: readonly PersonaBlueprint[] = [
  {
    slug: 'tamsin-wrey',
    fullName: 'Tamsin Wrey',
    shortName: 'Tamsin',
    hometown: 'Stromness, Orkney',
    discipline: 'Fluid dynamics, rogue waves & tides',
    oneLineHook: 'Counts waves in sevens and writes every morning to her mother in a lighthouse log.',
    quirk: 'Taps seven beats on the windowsill before locking her new apartment door.',
    accentHex: '#38bdf8',
    jacketHex: '#1d4ed8',
    apartmentName: 'Seawall Studio 2B',
    apartmentCoords: { x: 14.5, z: -11.5 },
    friendCrew: ['mateo-quispe-mamani', 'maren-lindholm', 'dev-brooks'],
    initialApartmentProgress: 42,
    initialMood: 68,
    initialBelonging: 62,
    initialStress: 44,
    schedule: [
      { id: 'tw-0', startHour: 0, endHour: 6, category: 'rest', title: 'Rest & Tide Log Dreaming', detail: 'Asleep with the window cracked to hear the harbor swell.', locationName: 'Seawall Studio 2B', x: 14.5, z: -11.5, withFriends: [] },
      { id: 'tw-1', startHour: 6, endHour: 9, category: 'home_routine', title: 'Morning Lighthouse Tide Log', detail: 'Counting harbor waves in sevens and brewing oats on her first hotplate.', locationName: 'Lighthouse Point', x: 17.2, z: -14.2, withFriends: [] },
      { id: 'tw-2', startHour: 9, endHour: 12, category: 'class_lecture', title: 'Coastal Fluid Dynamics Lecture', detail: 'Sketching wave-interference vectors in Polytechnic Hall.', locationName: 'Polytechnic Study Hall', x: 6.2, z: -15.4, withFriends: ['kaveri-raghunathan', 'ezra-morales-kwan'] },
      { id: 'tw-3', startHour: 12, endHour: 15, category: 'flatpack_move_in', title: 'Flatpack Drafting Desk Run', detail: 'Hauling a birch drafting table from Harbor Flatpack Depot with Dev and Maren.', locationName: 'Harbor Flatpack Depot', x: -13.5, z: -11.8, withFriends: ['dev-brooks', 'maren-lindholm'] },
      { id: 'tw-4', startHour: 15, endHour: 18, category: 'study_group', title: 'Between-Classes Tide & Math Circle', detail: 'Comparing harmonic equations with Kaveri and Mateo over black tea.', locationName: 'Harbor Cafe Study Tables', x: -6.8, z: 9.6, withFriends: ['kaveri-raghunathan', 'mateo-quispe-mamani'] },
      { id: 'tw-5', startHour: 18, endHour: 21, category: 'mutual_aid_coop', title: 'Seawall Storm-Prep Tool Share', detail: 'Checking flood gauges and lending hex wrenches at the Co-op Tool Shelf.', locationName: 'Central Plaza Commons', x: 1.5, z: 2.8, withFriends: ['june-mott', 'ikenna-nwachukwu'] },
      { id: 'tw-6', startHour: 21, endHour: 24, category: 'social_hangout', title: 'Evening Pier Walk & Letters', detail: 'Unwinding on the boardwalk after putting her first shelf on the wall.', locationName: 'South Boardwalk Pier', x: 3.2, z: 22.8, withFriends: ['mateo-quispe-mamani'] },
    ],
  },
  {
    slug: 'ikenna-nwachukwu',
    fullName: 'Ikenna Nwachukwu',
    shortName: 'Ikenna',
    hometown: 'Enugu → Lagos',
    discipline: 'Chemistry, tonal linguistics & oratory',
    oneLineHook: 'Cassava-plastic founder who talks fast, cooks for the whole floor, and brings snacks to every move-in.',
    quirk: 'Hums tonal pitches over beakers and pots to check if a mixture has balanced.',
    accentHex: '#f59e0b',
    jacketHex: '#b45309',
    apartmentName: 'First Street Loft 3A',
    apartmentCoords: { x: -10.2, z: 14.8 },
    friendCrew: ['dev-brooks', 'nyx-sato', 'tamsin-wrey'],
    initialApartmentProgress: 56,
    initialMood: 82,
    initialBelonging: 84,
    initialStress: 30,
    schedule: [
      { id: 'in-0', startHour: 0, endHour: 7, category: 'rest', title: 'Late-Night Notebook Sleep', detail: 'Asleep beside stacked chemistry notebooks and half-unpacked spice tins.', locationName: 'First Street Loft 3A', x: -10.2, z: 14.8, withFriends: [] },
      { id: 'in-1', startHour: 7, endHour: 10, category: 'home_routine', title: 'Co-op Floor Breakfast Prep', detail: 'Making plantain and tea for neighbors still missing kitchen chairs.', locationName: 'First Street Loft 3A', x: -10.2, z: 14.8, withFriends: ['dev-brooks'] },
      { id: 'in-2', startHour: 10, endHour: 13, category: 'class_lecture', title: 'Biopolymer Synthesis Lab', detail: 'Testing compostable food-wrap samples for the neighborhood market.', locationName: 'Polytechnic Study Hall', x: 4.8, z: -16.0, withFriends: ['june-mott'] },
      { id: 'in-3', startHour: 13, endHour: 16, category: 'study_group', title: 'Tonal Linguistics & Chem Study Group', detail: 'Explaining polymer chains at double speed while Nyx sketches diagrams.', locationName: 'Harbor Cafe Study Tables', x: -5.4, z: 10.2, withFriends: ['nyx-sato', 'dev-brooks'] },
      { id: 'in-4', startHour: 16, endHour: 19, category: 'flatpack_move_in', title: 'Helping Friends Haul Flatpack Shelves', detail: 'Carrying boxes up three flights and turning assembly into a comedy show.', locationName: 'Harbor Flatpack Depot', x: -12.4, z: -10.8, withFriends: ['dev-brooks', 'june-mott'] },
      { id: 'in-5', startHour: 19, endHour: 22, category: 'mutual_aid_coop', title: 'Community Potluck Supper Host', detail: 'Everyone chips in 2 credits or a vegetable—nobody eats alone in week one.', locationName: 'Central Plaza Commons', x: -1.8, z: 3.4, withFriends: ['tamsin-wrey', 'kaveri-raghunathan', 'mateo-quispe-mamani'] },
      { id: 'in-6', startHour: 22, endHour: 24, category: 'social_hangout', title: 'Boardwalk Storytelling & Debrief', detail: 'Trading moving-out horror stories under the pier lanterns.', locationName: 'South Boardwalk Pier', x: -1.5, z: 23.4, withFriends: ['nyx-sato'] },
    ],
  },
  {
    slug: 'kaveri-raghunathan',
    fullName: 'Kaveri Raghunathan',
    shortName: 'Kaveri',
    hometown: 'Madurai → Chennai',
    discipline: 'Number theory, post-quantum crypto & Carnatic rhythm',
    oneLineHook: 'Hears a raga in every person and keeps rhythm silently on her knee during proofs.',
    quirk: 'Arranges books by prime-numbered shelf counts so the room feels in tune.',
    accentHex: '#a78bfa',
    jacketHex: '#6d28d9',
    apartmentName: 'Courtyard Flat 1C',
    apartmentCoords: { x: 9.8, z: 12.6 },
    friendCrew: ['tamsin-wrey', 'ezra-morales-kwan', 'maren-lindholm'],
    initialApartmentProgress: 38,
    initialMood: 66,
    initialBelonging: 58,
    initialStress: 48,
    schedule: [
      { id: 'kr-0', startHour: 0, endHour: 6, category: 'rest', title: 'Quiet Rest', detail: 'Sleeping beside a notebook of lattice proofs and a hand-drawn tala chart.', locationName: 'Courtyard Flat 1C', x: 9.8, z: 12.6, withFriends: [] },
      { id: 'kr-1', startHour: 6, endHour: 9, category: 'home_routine', title: 'Filter Coffee & Quiet Practice', detail: 'First morning alone in her own flat—listening to the radiators click in 7/8 time.', locationName: 'Courtyard Flat 1C', x: 9.8, z: 12.6, withFriends: [] },
      { id: 'kr-2', startHour: 9, endHour: 12, category: 'class_lecture', title: 'Number Theory & Cryptography Seminar', detail: 'Filling two chalkboards alongside Tamsin and Ezra.', locationName: 'Polytechnic Study Hall', x: 7.4, z: -14.8, withFriends: ['tamsin-wrey', 'ezra-morales-kwan'] },
      { id: 'kr-3', startHour: 12, endHour: 15, category: 'flatpack_move_in', title: 'Flatpack Bookshelf Assembly', detail: 'Measuring every dowel twice while Ezra checks the hinge tolerance.', locationName: 'Courtyard Flat 1C', x: 9.8, z: 12.6, withFriends: ['ezra-morales-kwan', 'maren-lindholm'] },
      { id: 'kr-4', startHour: 15, endHour: 18, category: 'study_group', title: 'Quiet Proof & Rhythm Study Circle', detail: 'Helping classmates untangle modular arithmetic between afternoon lectures.', locationName: 'Harbor Cafe Study Tables', x: -6.2, z: 8.8, withFriends: ['tamsin-wrey', 'mateo-quispe-mamani'] },
      { id: 'kr-5', startHour: 18, endHour: 21, category: 'mutual_aid_coop', title: 'Free Math Tutoring & Co-op Accounting', detail: 'Auditing the student rent-solidarity ledger so no one misses deposit week.', locationName: 'Central Plaza Commons', x: 0.4, z: 1.6, withFriends: ['ikenna-nwachukwu', 'june-mott'] },
      { id: 'kr-6', startHour: 21, endHour: 24, category: 'social_hangout', title: 'Evening Tea at First Street', detail: 'Listening to Mateo’s late radio broadcast from the cafe awning.', locationName: 'First Street Row', x: -4.4, z: 13.2, withFriends: ['maren-lindholm'] },
    ],
  },
  {
    slug: 'mateo-quispe-mamani',
    fullName: 'Mateo Quispe Mamani',
    shortName: 'Mateo',
    hometown: 'Lake Titicaca → Lima',
    discipline: 'Radio engineering & radio astronomy',
    oneLineHook: 'Built a hydrogen-line telescope from TV dishes and runs late-night Harborblock community radio.',
    quirk: 'Leaves a small dish of dried herbs beside his roof antenna before every broadcast.',
    accentHex: '#2dd4bf',
    jacketHex: '#0f766e',
    apartmentName: 'Signal Attic 4R',
    apartmentCoords: { x: -15.2, z: -2.8 },
    friendCrew: ['tamsin-wrey', 'kaveri-raghunathan', 'nyx-sato'],
    initialApartmentProgress: 48,
    initialMood: 71,
    initialBelonging: 69,
    initialStress: 38,
    schedule: [
      { id: 'mq-0', startHour: 0, endHour: 6, category: 'rest', title: 'Post-Broadcast Sleep', detail: 'Headphones draped over a milk-crate nightstand while static hums softly.', locationName: 'Signal Attic 4R', x: -15.2, z: -2.8, withFriends: [] },
      { id: 'mq-1', startHour: 6, endHour: 9, category: 'home_routine', title: 'Roof Dish Calibration & Morning FM', detail: 'Opening 94.1 Harbor FM with ferry times and who needs a hand moving today.', locationName: '94.1 Harbor FM Tower', x: -16.6, z: -4.4, withFriends: [] },
      { id: 'mq-2', startHour: 9, endHour: 12, category: 'class_lecture', title: 'RF Circuits & Signal Processing Lab', detail: 'Soldering low-noise amplifiers between lectures.', locationName: 'Polytechnic Study Hall', x: 5.5, z: -16.6, withFriends: ['nyx-sato'] },
      { id: 'mq-3', startHour: 12, endHour: 15, category: 'mutual_aid_coop', title: 'Neighborhood Wi-Fi & Radio Repair', detail: 'Fixing used routers for incoming students setting up their first studios.', locationName: '94.1 Harbor FM Tower', x: -16.2, z: -3.6, withFriends: ['ezra-morales-kwan'] },
      { id: 'mq-4', startHour: 15, endHour: 18, category: 'study_group', title: 'Wave & Signal Study Group', detail: 'Working through Fourier transforms with Tamsin and Kaveri at the cafe.', locationName: 'Harbor Cafe Study Tables', x: -7.1, z: 9.2, withFriends: ['tamsin-wrey', 'kaveri-raghunathan'] },
      { id: 'mq-5', startHour: 18, endHour: 21, category: 'flatpack_move_in', title: 'Setting Up First Desk & Radio Bench', detail: 'Bolting a sturdy flatpack worktable under the attic skylight.', locationName: 'Signal Attic 4R', x: -15.2, z: -2.8, withFriends: ['tamsin-wrey', 'dev-brooks'] },
      { id: 'mq-6', startHour: 21, endHour: 24, category: 'social_hangout', title: 'Late-Night Sky River Broadcast', detail: 'Hosting call-ins for homesick 20-year-olds across Harborblock.', locationName: '94.1 Harbor FM Tower', x: -16.6, z: -4.4, withFriends: ['tamsin-wrey'] },
    ],
  },
  {
    slug: 'june-mott',
    fullName: 'June Mott',
    shortName: 'June',
    hometown: 'Spring Valley, Nevada',
    discipline: 'AI red-teaming, game theory & probability',
    oneLineHook: 'Grew up off-grid in a Quonset hut, keeps a trust ledger, and audits leases so friends never get fleeced.',
    quirk: 'Checks her pocket Geiger counter before signing any new rental paperwork.',
    accentHex: '#fb7185',
    jacketHex: '#9f1239',
    apartmentName: 'North Pier Walk-Up 2A',
    apartmentCoords: { x: -8.6, z: -9.4 },
    friendCrew: ['ikenna-nwachukwu', 'ezra-morales-kwan', 'kaveri-raghunathan'],
    initialApartmentProgress: 34,
    initialMood: 61,
    initialBelonging: 52,
    initialStress: 54,
    schedule: [
      { id: 'jm-0', startHour: 0, endHour: 7, category: 'rest', title: 'Light Sleep in City Noise', detail: 'Still getting used to streetlights after nineteen years of Nevada stars.', locationName: 'North Pier Walk-Up 2A', x: -8.6, z: -9.4, withFriends: [] },
      { id: 'jm-1', startHour: 7, endHour: 10, category: 'home_routine', title: 'UTC Morning Log & Budget Audit', detail: 'Tracking grocery prices and splitting bulk pantry shares with her hall.', locationName: 'North Pier Walk-Up 2A', x: -8.6, z: -9.4, withFriends: [] },
      { id: 'jm-2', startHour: 10, endHour: 13, category: 'class_lecture', title: 'Game Theory & Systems Audit Class', detail: 'Testing incentive equilibria in Polytechnic Lab.', locationName: 'Polytechnic Study Hall', x: 4.2, z: -15.0, withFriends: ['ikenna-nwachukwu'] },
      { id: 'jm-3', startHour: 13, endHour: 16, category: 'study_group', title: 'Adversarial Probability Study Circle', detail: 'Reviewing case studies and sharing annotated lecture summaries.', locationName: 'Polytechnic Study Hall', x: 6.8, z: -13.6, withFriends: ['ezra-morales-kwan', 'maren-lindholm'] },
      { id: 'jm-4', startHour: 16, endHour: 19, category: 'flatpack_move_in', title: 'First Mattress & Curtains Flatpack Trip', detail: 'Letting Ikenna and Dev carry the heavy frame—entering +2 in her trust ledger.', locationName: 'Harbor Flatpack Depot', x: -14.2, z: -12.4, withFriends: ['ikenna-nwachukwu', 'dev-brooks'] },
      { id: 'jm-5', startHour: 19, endHour: 22, category: 'mutual_aid_coop', title: 'Tenant Union & Utility Co-op Desk', detail: 'Helping new 20-year-old renters check deposits and split broadband fairly.', locationName: 'Central Plaza Commons', x: 1.8, z: 0.8, withFriends: ['tamsin-wrey', 'kaveri-raghunathan'] },
      { id: 'jm-6', startHour: 22, endHour: 24, category: 'social_hangout', title: 'Quiet Stargazing on North Pier', detail: 'Comparing harbor fog to desert silence with Ezra.', locationName: 'North Promenade', x: -10.5, z: -8.4, withFriends: ['ezra-morales-kwan'] },
    ],
  },
  {
    slug: 'ezra-morales-kwan',
    fullName: 'Ezra Morales-Kwan',
    shortName: 'Ezra',
    hometown: 'Portland, Oregon',
    discipline: 'Silicon-to-pixel architecture & industrial UI/UX',
    oneLineHook: 'Touches a brass-bezel 1971 Intel 4004 before shipping and brings precision tools to every IKEA build.',
    quirk: 'Refuses to tighten flatpack screws out of diagonal torque order.',
    accentHex: '#60a5fa',
    jacketHex: '#1e3a8a',
    apartmentName: 'Foundry Studio 1A',
    apartmentCoords: { x: 11.4, z: -6.2 },
    friendCrew: ['maren-lindholm', 'dev-brooks', 'nyx-sato', 'kaveri-raghunathan'],
    initialApartmentProgress: 64,
    initialMood: 74,
    initialBelonging: 72,
    initialStress: 36,
    schedule: [
      { id: 'em-0', startHour: 0, endHour: 6, category: 'rest', title: 'Rest', detail: 'Minimalist floor mat, single desk lamp, zero cable clutter.', locationName: 'Foundry Studio 1A', x: 11.4, z: -6.2, withFriends: [] },
      { id: 'em-1', startHour: 6, endHour: 9, category: 'home_routine', title: 'Minute-Stamped Graph Notebook', detail: 'Sketching studio floorplans to the millimeter before breakfast.', locationName: 'Foundry Studio 1A', x: 11.4, z: -6.2, withFriends: [] },
      { id: 'em-2', startHour: 9, endHour: 12, category: 'class_lecture', title: 'Computer Architecture & Systems UI', detail: 'Debating frame budgets with Kaveri and Tamsin.', locationName: 'Polytechnic Study Hall', x: 6.5, z: -15.8, withFriends: ['tamsin-wrey', 'kaveri-raghunathan'] },
      { id: 'em-3', startHour: 12, endHour: 15, category: 'flatpack_move_in', title: 'Precision Flatpack Assembly Crew', detail: 'Helping Kaveri and Maren square shelves with zero wobble.', locationName: 'Courtyard Flat 1C', x: 10.6, z: 12.0, withFriends: ['kaveri-raghunathan', 'maren-lindholm'] },
      { id: 'em-4', startHour: 15, endHour: 18, category: 'study_group', title: 'Scrutiny Council & Design Study Group', detail: 'Critiquing student prototypes in the Polytechnic quad.', locationName: 'Polytechnic Study Hall', x: 7.2, z: -13.2, withFriends: ['maren-lindholm', 'dev-brooks', 'nyx-sato'] },
      { id: 'em-5', startHour: 18, endHour: 21, category: 'mutual_aid_coop', title: 'Open Hardware Repair Cafe', detail: 'Fixing cracked laptops and sharing spare chargers for free.', locationName: 'First Street Row', x: -3.2, z: 13.8, withFriends: ['dev-brooks', 'mateo-quispe-mamani'] },
      { id: 'em-6', startHour: 21, endHour: 24, category: 'social_hangout', title: 'Late Walk & Council Banter', detail: 'Arguing pleasantly about toggle latency along the waterfront.', locationName: 'North Promenade', x: -9.6, z: -7.8, withFriends: ['june-mott', 'maren-lindholm'] },
    ],
  },
  {
    slug: 'maren-lindholm',
    fullName: 'Maren Lindholm',
    shortName: 'Maren',
    hometown: 'Copenhagen → Tokyo',
    discipline: 'Industrial taste, typography & proportion',
    oneLineHook: 'Judges rooms only after her coffee goes cold and turns bare starter studios into calm sanctuaries.',
    quirk: 'Names apartment wall greys by Kelvin temperature before hanging a single lamp.',
    accentHex: '#e2e8f0',
    jacketHex: '#475569',
    apartmentName: 'Harbor Light Loft 2D',
    apartmentCoords: { x: 13.2, z: 8.4 },
    friendCrew: ['ezra-morales-kwan', 'tamsin-wrey', 'kaveri-raghunathan', 'nyx-sato'],
    initialApartmentProgress: 52,
    initialMood: 70,
    initialBelonging: 68,
    initialStress: 34,
    schedule: [
      { id: 'ml-0', startHour: 0, endHour: 7, category: 'rest', title: 'Quiet Rest', detail: 'Sleeping beside a mustard-yellow vinyl armchair she refuses to throw away.', locationName: 'Harbor Light Loft 2D', x: 13.2, z: 8.4, withFriends: [] },
      { id: 'ml-1', startHour: 7, endHour: 10, category: 'home_routine', title: 'Cold-Coffee Room Study', detail: 'Measuring morning sunlight angles across her newly painted floorboards.', locationName: 'Harbor Light Loft 2D', x: 13.2, z: 8.4, withFriends: [] },
      { id: 'ml-2', startHour: 10, endHour: 12, category: 'class_lecture', title: 'Industrial Form & Typography Studio', detail: 'Cutting poster grids for the Harborblock community bulletin.', locationName: 'Polytechnic Study Hall', x: 5.0, z: -14.2, withFriends: ['nyx-sato'] },
      { id: 'ml-3', startHour: 12, endHour: 15, category: 'flatpack_move_in', title: 'Harbor Flatpack Lighting & Shelving Run', detail: 'Helping Tamsin pick warm 2700K bulbs and solid birch planks.', locationName: 'Harbor Flatpack Depot', x: -13.0, z: -12.2, withFriends: ['tamsin-wrey', 'dev-brooks'] },
      { id: 'ml-4', startHour: 15, endHour: 18, category: 'study_group', title: 'Scrutiny Council Craft Critique', detail: 'Reviewing studio projects with Ezra, Dev, and Nyx between classes.', locationName: 'Polytechnic Study Hall', x: 6.4, z: -13.0, withFriends: ['ezra-morales-kwan', 'dev-brooks', 'nyx-sato'] },
      { id: 'ml-5', startHour: 18, endHour: 21, category: 'mutual_aid_coop', title: 'Community Poster & Wayfinding Workshop', detail: 'Hand-lettering clear signs for the free pantry and ferry pier.', locationName: 'Central Plaza Commons', x: -0.6, z: 4.2, withFriends: ['nyx-sato'] },
      { id: 'ml-6', startHour: 21, endHour: 24, category: 'social_hangout', title: 'First Street Tea & Sketching', detail: 'Comparing flatpack survival stories with Kaveri.', locationName: 'First Street Row', x: -4.8, z: 12.8, withFriends: ['kaveri-raghunathan'] },
    ],
  },
  {
    slug: 'dev-brooks',
    fullName: 'Devin "Dev" Brooks',
    shortName: 'Dev',
    hometown: 'Atlanta → Oakland',
    discipline: 'Mass-market clarity, onboarding & odd-meter drumming',
    oneLineHook: 'Tests every bus route at 6% battery and borrows the co-op cargo van for everyone’s IKEA move-in day.',
    quirk: 'Times how fast a flatpack chair takes to assemble on a Casio stopwatch.',
    accentHex: '#34d399',
    jacketHex: '#047857',
    apartmentName: 'Transit Row Studio 1B',
    apartmentCoords: { x: -4.8, z: 16.4 },
    friendCrew: ['ikenna-nwachukwu', 'tamsin-wrey', 'ezra-morales-kwan', 'nyx-sato'],
    initialApartmentProgress: 60,
    initialMood: 76,
    initialBelonging: 80,
    initialStress: 39,
    schedule: [
      { id: 'db-0', startHour: 0, endHour: 6, category: 'rest', title: 'Crash Sleep After Drum Practice', detail: 'Practice pad on the bed, phone plugged in at 4% battery.', locationName: 'Transit Row Studio 1B', x: -4.8, z: 16.4, withFriends: [] },
      { id: 'db-1', startHour: 6, endHour: 9, category: 'home_routine', title: 'Route Card Walk & Coffee Run', detail: 'Mapping the fastest walk from starter apartments to Polytechnic and Flatpack Depot.', locationName: 'Transit Row Studio 1B', x: -4.8, z: 16.4, withFriends: ['ikenna-nwachukwu'] },
      { id: 'db-2', startHour: 9, endHour: 12, category: 'class_lecture', title: 'Human-Centered Systems & Civic UX', detail: 'Testing how a tired commuter reads the ferry split-flap board in 3 seconds.', locationName: 'Polytechnic Study Hall', x: 4.0, z: -15.8, withFriends: ['nyx-sato'] },
      { id: 'db-3', startHour: 12, endHour: 15, category: 'flatpack_move_in', title: 'Co-op Cargo Flatpack Shuttle', detail: 'Running the neighborhood hand-truck between Flatpack Depot and Tamsin’s stairs.', locationName: 'Harbor Flatpack Depot', x: -14.0, z: -11.4, withFriends: ['tamsin-wrey', 'maren-lindholm'] },
      { id: 'db-4', startHour: 15, endHour: 18, category: 'study_group', title: 'Scrutiny Council & Onboarding Study Jam', detail: 'Keeping study notes short, honest, and zero-jargon for the whole cohort.', locationName: 'Polytechnic Study Hall', x: 6.0, z: -12.6, withFriends: ['ezra-morales-kwan', 'maren-lindholm', 'nyx-sato'] },
      { id: 'db-5', startHour: 18, endHour: 21, category: 'mutual_aid_coop', title: 'Free Bike & Cart Co-op Shift', detail: 'Checking out cargo carts so students can move groceries without owning a car.', locationName: 'Harbor Boulevard', x: 8.2, z: 8.6, withFriends: ['ezra-morales-kwan', 'ikenna-nwachukwu'] },
      { id: 'db-6', startHour: 21, endHour: 24, category: 'social_hangout', title: 'Odd-Meter Jam on the Boardwalk', detail: 'Tapping 5/4 grooves on overturned crates while friends unwind.', locationName: 'South Boardwalk Pier', x: 1.4, z: 23.8, withFriends: ['ikenna-nwachukwu', 'nyx-sato'] },
    ],
  },
  {
    slug: 'nyx-sato',
    fullName: 'Nyxia "Nyx" Sato',
    shortName: 'Nyx',
    hometown: 'Kyoto → New York',
    discipline: 'Interaction language, kinetic choreography & forecasting',
    oneLineHook: 'Writes dated predictions on thermal receipts and turns empty plazas into neighborhood film nights.',
    quirk: 'Prints a thermal receipt for every new friend’s apartment housewarming.',
    accentHex: '#f472b6',
    jacketHex: '#9d174d',
    apartmentName: 'Lantern Loft 3C',
    apartmentCoords: { x: 4.4, z: 15.6 },
    friendCrew: ['ikenna-nwachukwu', 'maren-lindholm', 'dev-brooks', 'ezra-morales-kwan'],
    initialApartmentProgress: 50,
    initialMood: 78,
    initialBelonging: 76,
    initialStress: 32,
    schedule: [
      { id: 'ns-0', startHour: 0, endHour: 7, category: 'rest', title: 'Late Creative Rest', detail: 'Paper lanterns dimmed, thermal receipt journal taped beside the door.', locationName: 'Lantern Loft 3C', x: 4.4, z: 15.6, withFriends: [] },
      { id: 'ns-1', startHour: 7, endHour: 10, category: 'home_routine', title: 'Morning Receipt Prediction & Tea', detail: 'Stamping today’s weather and who will finish unpacking first.', locationName: 'Lantern Loft 3C', x: 4.4, z: 15.6, withFriends: [] },
      { id: 'ns-2', startHour: 10, endHour: 13, category: 'class_lecture', title: 'Kinetic Interfaces & Public Media', detail: 'Directing short Harborblock TV bumpers between studio classes.', locationName: 'First Street TV', x: 10.2, z: -16.0, withFriends: ['maren-lindholm', 'mateo-quispe-mamani'] },
      { id: 'ns-3', startHour: 13, endHour: 15, category: 'study_group', title: 'Design & Chemistry Sketch Session', detail: 'Turning Ikenna’s biopolymer lecture notes into visual flashcards.', locationName: 'Harbor Cafe Study Tables', x: -5.0, z: 10.6, withFriends: ['ikenna-nwachukwu', 'dev-brooks'] },
      { id: 'ns-4', startHour: 15, endHour: 18, category: 'study_group', title: 'Scrutiny Council Studio Jam', detail: 'Testing kinetic transitions with Ezra, Maren, and Dev.', locationName: 'Polytechnic Study Hall', x: 7.0, z: -12.4, withFriends: ['ezra-morales-kwan', 'maren-lindholm', 'dev-brooks'] },
      { id: 'ns-5', startHour: 18, endHour: 21, category: 'mutual_aid_coop', title: 'City-Produced Public TV & Swap Market', detail: 'Filming citizen stories for Harborblock TV and running the free furniture swap.', locationName: 'Central Plaza Commons', x: 0.8, z: 4.6, withFriends: ['maren-lindholm', 'ikenna-nwachukwu'] },
      { id: 'ns-6', startHour: 21, endHour: 24, category: 'social_hangout', title: 'Boardwalk Night Cinema', detail: 'Projecting short resident-made clips onto the harbor screen.', locationName: 'South Boardwalk Pier', x: 0.4, z: 24.0, withFriends: ['ikenna-nwachukwu', 'dev-brooks'] },
    ],
  },
];

export function formatMinuteOfDay(minuteOfDay: number): string {
  const wrapped = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function deriveEmotionLabel(
  mood: number,
  energy: number,
  belonging: number,
  stress: number,
  category: ScheduleCategory,
): EmotionLabel {
  if (category === 'rest') return 'Winding Down';
  if (stress >= 68) return 'Overwhelmed';
  if (belonging < 45 && mood < 60) return 'Homesick';
  if (category === 'mutual_aid_coop' && belonging >= 65) return 'Co-op Proud';
  if (category === 'study_group' || category === 'class_lecture') {
    return mood >= 72 ? 'Sparked' : 'Locked In';
  }
  if (category === 'flatpack_move_in' && belonging >= 65) return 'Supported';
  if (mood >= 78 && energy >= 60) return 'Sparked';
  return 'Steady & Grounded';
}

export function resolveScheduleBlock(
  schedule: readonly ScheduleBlock[],
  hourFloat: number,
): { active: ScheduleBlock; next: ScheduleBlock } {
  const h = ((hourFloat % 24) + 24) % 24;
  let idx = schedule.findIndex((b) => h >= b.startHour && h < b.endHour);
  if (idx < 0) idx = 0;
  const nextIdx = (idx + 1) % schedule.length;
  return { active: schedule[idx], next: schedule[nextIdx] };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class PersonaLifeEngine {
  private personas = new Map<PersonaSlug, LivingPersona>();
  private timeline: LifeTimelineEntry[] = [];
  private commons: CommonsSolidarityState = {
    solidarityIndex: 72,
    sharedFundCredits: 185,
    toolLibraryBorrows: 11,
    communityMealsServed: 24,
    moveInsCompleted: 2,
    activeMutualAidNote: 'Flatpack hand-trucks & hex-key kits are free to borrow at Central Plaza Commons.',
  };
  private clockMinuteOfDay = 14 * 60 + 20; // 14:20 default (middle of move-in & study window!)
  private eventSeq = 1;

  constructor(initialMinuteOfDay = 14 * 60 + 20) {
    this.clockMinuteOfDay = initialMinuteOfDay;
    const hourFloat = this.clockMinuteOfDay / 60;
    for (const bp of PERSONA_BLUEPRINTS) {
      const { active, next } = resolveScheduleBlock(bp.schedule, hourFloat);
      const emotion: PersonaEmotionState = {
        mood: bp.initialMood,
        energy: active.category === 'rest' ? 52 : 76,
        belonging: bp.initialBelonging,
        stress: bp.initialStress,
        label: deriveEmotionLabel(
          bp.initialMood,
          76,
          bp.initialBelonging,
          bp.initialStress,
          active.category,
        ),
      };
      this.personas.set(bp.slug, {
        slug: bp.slug,
        fullName: bp.fullName,
        shortName: bp.shortName,
        age: 20,
        hometown: bp.hometown,
        discipline: bp.discipline,
        oneLineHook: bp.oneLineHook,
        quirk: bp.quirk,
        accentHex: bp.accentHex,
        jacketHex: bp.jacketHex,
        apartmentName: bp.apartmentName,
        apartmentCoords: { ...bp.apartmentCoords },
        friendCrew: [...bp.friendCrew],
        schedule: bp.schedule.map((s) => ({ ...s, withFriends: [...s.withFriends] })),
        activeBlock: active,
        nextBlock: next,
        worldX: active.x,
        worldZ: active.z,
        emotion,
        apartmentProgress: bp.initialApartmentProgress,
        studyProgress: 45,
        mutualAidHours: 3,
        diaryThought: `${active.title} — ${active.detail}`,
      });
    }

    this.pushTimeline(
      'tamsin-wrey',
      'move_in',
      'Picked up flatpack birch drafting table with Dev and Maren — 3 flights of stairs to Seawall Studio 2B.',
    );
    this.pushTimeline(
      'ikenna-nwachukwu',
      'mutual_aid',
      'Started a floor potluck pot so nobody moving in this week eats instant noodles alone.',
    );
    this.pushTimeline(
      'june-mott',
      'milestone',
      'First lease signed away from Nevada — audited utility co-op split for the whole North Pier hallway.',
    );
  }

  private pushTimeline(
    personaSlug: PersonaSlug,
    kind: LifeTimelineEntry['kind'],
    summary: string,
  ) {
    const p = this.personas.get(personaSlug);
    if (!p) return;
    this.timeline.unshift({
      id: `life-${this.eventSeq++}`,
      timeLabel: formatMinuteOfDay(this.clockMinuteOfDay),
      personaSlug,
      personaName: p.fullName,
      kind,
      summary,
    });
    if (this.timeline.length > 24) {
      this.timeline.length = 24;
    }
  }

  /**
   * Synchronizes all 9 personas to the current Chronos clock and smoothly moves them
   * toward their scheduled 3D location while updating emotions & organic mutual-aid events.
   */
  public syncToClock(minuteOfDay: number, dtSeconds = 0.5): void {
    this.clockMinuteOfDay = ((minuteOfDay % 1440) + 1440) % 1440;
    const hourFloat = this.clockMinuteOfDay / 60;
    const stepLerp = clamp(dtSeconds * 0.45, 0.05, 1);

    for (const p of this.personas.values()) {
      const prevBlockId = p.activeBlock.id;
      const { active, next } = resolveScheduleBlock(p.schedule, hourFloat);
      p.activeBlock = active;
      p.nextBlock = next;

      // Smoothly walk toward scheduled 3D location
      p.worldX += (active.x - p.worldX) * stepLerp;
      p.worldZ += (active.z - p.worldZ) * stepLerp;

      if (prevBlockId !== active.id) {
        // Schedule transition adjusts lived state deterministically
        if (active.category === 'flatpack_move_in') {
          p.apartmentProgress = clamp(p.apartmentProgress + 4, 0, 100);
          p.emotion.belonging = clamp(p.emotion.belonging + (active.withFriends.length > 0 ? 4 : 0), 0, 100);
          p.emotion.stress = clamp(p.emotion.stress + (active.withFriends.length > 0 ? -2 : 4), 0, 100);
          this.pushTimeline(
            p.slug,
            'move_in',
            `${p.shortName} headed to ${active.locationName} (${active.title}).`,
          );
        } else if (active.category === 'study_group') {
          p.studyProgress = clamp(p.studyProgress + 5, 0, 100);
          p.emotion.mood = clamp(p.emotion.mood + 3, 0, 100);
          p.emotion.belonging = clamp(p.emotion.belonging + 3, 0, 100);
          this.pushTimeline(
            p.slug,
            'study',
            `${p.shortName} joined ${active.title} at ${active.locationName}.`,
          );
        } else if (active.category === 'mutual_aid_coop') {
          p.mutualAidHours = Math.round((p.mutualAidHours + 1) * 10) / 10;
          p.emotion.belonging = clamp(p.emotion.belonging + 5, 0, 100);
          p.emotion.stress = clamp(p.emotion.stress - 4, 0, 100);
          this.commons.solidarityIndex = clamp(this.commons.solidarityIndex + 1, 0, 100);
          this.pushTimeline(
            p.slug,
            'mutual_aid',
            `${p.shortName} pitched in on ${active.title}.`,
          );
        } else if (active.category === 'rest') {
          p.emotion.energy = clamp(p.emotion.energy + 18, 0, 100);
          p.emotion.stress = clamp(p.emotion.stress - 6, 0, 100);
        } else if (active.category === 'class_lecture') {
          p.studyProgress = clamp(p.studyProgress + 3, 0, 100);
          p.emotion.energy = clamp(p.emotion.energy - 5, 15, 100);
        }
        p.diaryThought = `${active.title} — ${active.detail}`;
      }

      p.emotion.label = deriveEmotionLabel(
        p.emotion.mood,
        p.emotion.energy,
        p.emotion.belonging,
        p.emotion.stress,
        active.category,
      );
    }
  }

  /**
   * Player or friend helps a turning-20 persona haul IKEA/flatpack furniture & settle into their first apartment.
   */
  public helpMoveIn(slug: PersonaSlug): { ok: boolean; message: string; apartmentProgress: number } {
    const p = this.personas.get(slug);
    if (!p) return { ok: false, message: 'Resident not found.', apartmentProgress: 0 };

    const wasDone = p.apartmentProgress >= 100;
    p.apartmentProgress = clamp(p.apartmentProgress + 16, 0, 100);
    p.emotion.stress = clamp(p.emotion.stress - 14, 0, 100);
    p.emotion.belonging = clamp(p.emotion.belonging + 12, 0, 100);
    p.emotion.mood = clamp(p.emotion.mood + 10, 0, 100);
    p.emotion.label = deriveEmotionLabel(
      p.emotion.mood,
      p.emotion.energy,
      p.emotion.belonging,
      p.emotion.stress,
      'flatpack_move_in',
    );
    this.commons.toolLibraryBorrows += 1;
    this.commons.solidarityIndex = clamp(this.commons.solidarityIndex + 2, 0, 100);
    if (!wasDone && p.apartmentProgress >= 100) {
      this.commons.moveInsCompleted += 1;
    }

    // Friends in their crew also gain belonging from showing up
    for (const friendSlug of p.friendCrew.slice(0, 2)) {
      const friend = this.personas.get(friendSlug);
      if (friend) {
        friend.emotion.belonging = clamp(friend.emotion.belonging + 4, 0, 100);
        friend.emotion.mood = clamp(friend.emotion.mood + 3, 0, 100);
      }
    }

    const msg =
      p.apartmentProgress >= 100
        ? `Finished furnishing ${p.shortName}’s first place (${p.apartmentName}) — housewarming tea is on!`
        : `Hauled flatpack boxes & assembled shelves for ${p.shortName} (${p.apartmentProgress}% moved in).`;
    p.diaryThought = msg;
    this.pushTimeline(slug, 'move_in', msg);
    return { ok: true, message: msg, apartmentProgress: p.apartmentProgress };
  }

  /**
   * Drop into a persona's between-classes study group: lifts study progress, mood & eases exam stress for the circle.
   */
  public joinStudyGroup(slug: PersonaSlug): { ok: boolean; message: string; studyProgress: number } {
    const p = this.personas.get(slug);
    if (!p) return { ok: false, message: 'Resident not found.', studyProgress: 0 };

    p.studyProgress = clamp(p.studyProgress + 14, 0, 100);
    p.emotion.mood = clamp(p.emotion.mood + 9, 0, 100);
    p.emotion.belonging = clamp(p.emotion.belonging + 8, 0, 100);
    p.emotion.stress = clamp(p.emotion.stress - 9, 0, 100);
    p.emotion.label = deriveEmotionLabel(
      p.emotion.mood,
      p.emotion.energy,
      p.emotion.belonging,
      p.emotion.stress,
      'study_group',
    );

    const studyPeers = p.activeBlock.withFriends.length > 0 ? p.activeBlock.withFriends : p.friendCrew.slice(0, 2);
    for (const peerSlug of studyPeers) {
      const peer = this.personas.get(peerSlug);
      if (peer) {
        peer.studyProgress = clamp(peer.studyProgress + 6, 0, 100);
        peer.emotion.belonging = clamp(peer.emotion.belonging + 4, 0, 100);
      }
    }

    const msg = `Joined ${p.shortName}’s study circle (${p.discipline}) — shared notes lifted ${studyPeers.length + 1} residents.`;
    p.diaryThought = msg;
    this.pushTimeline(slug, 'study', msg);
    return { ok: true, message: msg, studyProgress: p.studyProgress };
  }

  /**
   * Mutual-aid socialism action: pools shared support into the neighborhood commons and specifically lifts
   * whoever in the 9-person cohort is currently carrying the highest stress or homesickness.
   */
  public contributeMutualAid(
    sponsorSlug: PersonaSlug,
    creditsContributed = 10,
  ): { ok: boolean; message: string; recipientSlug: PersonaSlug; solidarityIndex: number } {
    const sponsor = this.personas.get(sponsorSlug);
    const list = Array.from(this.personas.values());
    // Find the resident who needs solidarity most right now (highest stress or lowest belonging)
    const recipient = list.reduce((needier, curr) => {
      const currNeed = curr.emotion.stress + (100 - curr.emotion.belonging);
      const bestNeed = needier.emotion.stress + (100 - needier.emotion.belonging);
      return currNeed > bestNeed ? curr : needier;
    }, list[0]);

    if (sponsor) {
      sponsor.mutualAidHours = Math.round((sponsor.mutualAidHours + 1.5) * 10) / 10;
      sponsor.emotion.belonging = clamp(sponsor.emotion.belonging + 8, 0, 100);
      sponsor.emotion.mood = clamp(sponsor.emotion.mood + 6, 0, 100);
    }

    recipient.emotion.stress = clamp(recipient.emotion.stress - 18, 0, 100);
    recipient.emotion.belonging = clamp(recipient.emotion.belonging + 14, 0, 100);
    recipient.emotion.mood = clamp(recipient.emotion.mood + 12, 0, 100);
    recipient.emotion.label = deriveEmotionLabel(
      recipient.emotion.mood,
      recipient.emotion.energy,
      recipient.emotion.belonging,
      recipient.emotion.stress,
      'mutual_aid_coop',
    );

    this.commons.sharedFundCredits += Math.max(0, Math.round(creditsContributed));
    this.commons.communityMealsServed += 1;
    this.commons.solidarityIndex = clamp(this.commons.solidarityIndex + 4, 0, 100);

    const msg = `Commons Mutual Aid: pooled groceries & tools to back ${recipient.shortName} (${recipient.apartmentName}) — stress dropped to ${Math.round(recipient.emotion.stress)}%.`;
    this.commons.activeMutualAidNote = msg;
    recipient.diaryThought = `Neighbors dropped off a hot meal and tools — feeling backed by the block.`;
    this.pushTimeline(recipient.slug, 'mutual_aid', msg);

    return {
      ok: true,
      message: msg,
      recipientSlug: recipient.slug,
      solidarityIndex: this.commons.solidarityIndex,
    };
  }

  public getPersona(slug: PersonaSlug): LivingPersona | undefined {
    return this.personas.get(slug);
  }

  public getSnapshot(): PersonaLifeSnapshot {
    const personas = Array.from(this.personas.values()).map((p) => ({
      ...p,
      apartmentCoords: { ...p.apartmentCoords },
      friendCrew: [...p.friendCrew],
      emotion: { ...p.emotion },
      activeBlock: { ...p.activeBlock, withFriends: [...p.activeBlock.withFriends] },
      nextBlock: { ...p.nextBlock, withFriends: [...p.nextBlock.withFriends] },
    }));

    // Group active study circles
    const studyMap = new Map<string, { locationName: string; topic: string; members: PersonaSlug[] }>();
    for (const p of personas) {
      if (p.activeBlock.category === 'study_group' || p.activeBlock.category === 'class_lecture') {
        const key = p.activeBlock.locationName;
        const entry = studyMap.get(key) ?? {
          locationName: p.activeBlock.locationName,
          topic: p.activeBlock.title,
          members: [],
        };
        entry.members.push(p.slug);
        studyMap.set(key, entry);
      }
    }

    const activeMoveIns = personas
      .filter((p) => p.activeBlock.category === 'flatpack_move_in' || p.apartmentProgress < 100)
      .slice(0, 4)
      .map((p) => ({
        personaSlug: p.slug,
        personaName: p.fullName,
        helpers: p.activeBlock.withFriends.length > 0 ? p.activeBlock.withFriends : p.friendCrew.slice(0, 2),
        apartmentProgress: p.apartmentProgress,
      }));

    return {
      clockMinuteOfDay: this.clockMinuteOfDay,
      formattedTime: formatMinuteOfDay(this.clockMinuteOfDay),
      personas,
      commons: { ...this.commons },
      timeline: this.timeline.map((t) => ({ ...t })),
      activeStudyGroups: Array.from(studyMap.values()),
      activeMoveIns,
    };
  }
}
