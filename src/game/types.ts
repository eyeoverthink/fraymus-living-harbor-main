import type { StreetEconomySnapshot } from './streetEconomy';
import type { CoordinatorSnapshot, DeterministicQuoteResult } from './fraymusSuites';
import type { CityClimateState, CityId } from './multiCityWorld';
import type { CommonwealthSnapshot } from './characterBible';
import type { CampaignSnapshot } from './storyCampaign';
import type { AgentBusySnapshot } from './agentBusyEngine';
import type { CommonsRideSnapshot } from './commonsRide';
import type { DuetMergerSnapshot, InteriorChamberId } from './duetMerger';
import type { LivingMemorySnapshot } from './livingMemory';
import type { TransitSnapshot } from './transitClock';
import type { WorldMirrorSnapshot } from './worldMirror';
import type { PersonalPhoneSnapshot } from './personalPhone';
import type { AssetFit, AssetStatus, SceneManifestStoreState } from './assetContract';
import type { SceneOpsSnapshot } from './sceneOps';
import type { PersonaLifeSnapshot, PersonaSlug } from './personaLifeEngine';
import type { HomeTvChannelNumber } from './tvBroadcastChannels';
import type { KeepYourReceiptSnapshot } from './keepYourReceiptEngine';

export interface HomeTvHudState {
  channel: HomeTvChannelNumber;
  trackedPersonaSlug: PersonaSlug;
  bannerHeadline: string;
  bannerSubline: string;
  districtLabel: string;
}

export type GamePhase = 'title' | 'playing' | 'paused';

export type WeatherType = 'clear' | 'rain' | 'storm' | 'snow' | 'fog' | 'rainbow';
export type TimeOfDay = 'dawn' | 'day' | 'sunset' | 'night';
export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter' | 'sakura';

export type PlayMode = 'build' | 'roam' | 'demolish';

export type BlockMaterial = 'brick' | 'wood' | 'stone' | 'glass' | 'grass';
export type TreeKind = 'oak' | 'pine' | 'palm' | 'sakura';
export type BoatKind = 'sailboat' | 'tugboat' | 'yacht';
export type ShopKind = 'cafe' | 'bakery' | 'pizzeria' | 'arcade' | 'tech';

export type BuildToolId =
  | 'block_brick'
  | 'block_wood'
  | 'block_stone'
  | 'block_glass'
  | 'tree_oak'
  | 'tree_pine'
  | 'lighthouse'
  | 'boat_sailboat'
  | 'shop_cafe'
  | 'shop_bakery'
  | 'shop_pizzeria'
  | 'shop_arcade'
  | 'citizen'
  | 'car'
  | 'warp_pipe'
  | 'question_block'
  | 'custom_glb';

export interface PlacedBlock {
  id: string;
  x: number;
  y: number;
  z: number;
  material: BlockMaterial;
}

export interface TreeEntity {
  id: string;
  x: number;
  z: number;
  kind: TreeKind;
  scale: number;
  rotation: number;
}

export interface LighthouseEntity {
  id: string;
  x: number;
  z: number;
  rotation: number;
}

export interface BoatEntity {
  id: string;
  kind: BoatKind;
  orbitRadius: number;
  orbitCenterX: number;
  orbitCenterZ: number;
  angle: number;
  speed: number;
  color: string;
}

export interface ShopEntity {
  id: string;
  name: string;
  kind: ShopKind;
  x: number;
  z: number;
  rotation: number;
  level: number;
  storedCash: number;
  visitors: number;
}

export interface CitizenNeeds {
  mood: number; // 0-100
  hunger: number; // 0-100
  fun: number; // 0-100
  energy: number; // 0-100
}

export interface CitizenEntity {
  id: string;
  name: string;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  speed: number;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  needs: CitizenNeeds;
  activity: string;
  targetShopId: string | null;
  aiGoal?: 'TrafficWander' | 'FollowLeader';
}

export interface CarEntity {
  id: string;
  x: number;
  z: number;
  heading: number;
  speed: number;
  color: string;
  kind: 'coupe' | 'taxi' | 'truck';
  isTraffic: boolean;
  laneSign: 1 | -1;
}

export interface MarioPropEntity {
  id: string;
  kind: 'warp_pipe' | 'question_block' | 'jump_pad';
  x: number;
  y: number;
  z: number;
  used?: boolean;
  pairIndex?: number;
}

export interface CoinEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  respawnTimer: number;
}

export interface WorldAtmosphere {
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  season: SeasonType;
}

export interface WorldSaveData {
  version: number;
  savedAt: string;
  cityName: string;
  cash: number;
  coins: number;
  atmosphere: WorldAtmosphere;
  cityClimates?: Record<CityId, CityClimateState>;
  blocks: PlacedBlock[];
  trees: TreeEntity[];
  lighthouses: LighthouseEntity[];
  boats: BoatEntity[];
  shops: ShopEntity[];
  citizens: CitizenEntity[];
  cars: CarEntity[];
  marioProps: MarioPropEntity[];
}

export interface CustomGlbAssetSummary {
  id: string;
  sha256: string;
  name: string;
  slot: 'prop' | 'lighthouse' | 'boat' | 'tree';
  tripoOrientationFix: boolean;
  triangleCount: number;
  bytes: number;
  status: AssetStatus;
  fit: AssetFit;
  finalDimensions?: { x: number; y: number; z: number };
  provenance?: string;
  license?: string;
}

export interface ExportedGlbSummary {
  fileName: string;
  sha256: string;
  provenance: string;
  license: string;
  approved: false;
  reviewRequired: true;
  exportedAtIso: string;
}

export interface SelectedEntityInfo {
  type: 'shop' | 'citizen';
  id: string;
  name: string;
  subtitle: string;
  level?: number;
  storedCash?: number;
  visitors?: number;
  needs?: CitizenNeeds;
  activity?: string;
  aiGoal?: 'TrafficWander' | 'FollowLeader';
  emotion?: 'happy' | 'angry' | 'sad' | 'neutral';
  vad?: { valence: number; arousal: number; dominance: number };
}

export interface RadarBlip {
  x: number;
  z: number;
  kind:
    | 'shop'
    | 'lighthouse'
    | 'car'
    | 'citizen'
    | 'pickup'
    | 'package'
    | 'chase'
    | 'payphone'
    | 'checkpoint'
    | 'station'
    | 'studio'
    | 'cinema'
    | 'theatre'
    | 'ferry'
    | 'observatory'
    | 'hall'
    | 'train'
    | 'plane'
    | 'subway'
    | 'tram';
}

export interface FirstStreetHudState {
  cinemaTitle: string;
  cinemaMaker: string;
  cinemaTagline: string;
  cinemaSoundOn: boolean;
  cinemaSoundShare: number;
  cinemaElapsedSec: number;
  cinemaDurationSec: number;
  facingLandmarkId: string | null;
  facingLandmarkName: string | null;
  districtNodeCount: number;
  lastAffect: {
    input: string;
    primary: string;
    opposite: string;
    intensity: number;
    sentiment: number;
    sarcasm: boolean;
    socketName: string;
    trits: Array<-1 | 0 | 1>;
    tag: string;
    clarityVerdict: string;
  } | null;
}

export interface FraymusSuitesHudState {
  bandJamming: boolean;
  bandBpm: number;
  bandClockOwner: string;
  bandBarCount: number;
  bandMonoSafe: boolean;
  bandPhaseCorrelation: number;
  centisecSampleExample: number;
  coordinator: CoordinatorSnapshot;
  lastQuote: DeterministicQuoteResult | null;
  lastBriefFlags: string[];
  lastBrandSafe: { safePrompt: string; strippedReferences: string[] } | null;
  lastReaScan: {
    globalEntropy: number;
    packedLikely: boolean;
    endpoints: string[];
    cweCount: number;
    astDigest: string;
  } | null;
  lastCinemaExport: {
    otioSchemaVersion: string;
    durationFrames: number;
    sha256: string;
    asciiValid: boolean;
    asciiRootHash: string;
    axisViolations: number;
  } | null;
}

export interface ActiveJobSummary {
  id: string;
  title: string;
  objective: string;
  district: string;
  reward: number;
  targetX: number;
  targetZ: number;
}

export interface HudSnapshot {
  cash: number;
  coins: number;
  population: number;
  shopCount: number;
  treeCount: number;
  lighthouseCount: number;
  boatCount: number;
  blockCount: number;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  season: SeasonType;
  drivingCar: boolean;
  nearCar: boolean;
  nearPipe: boolean;
  nearPayphone: boolean;
  payphoneRinging: boolean;
  activeJob: ActiveJobSummary | null;
  radioPlaying: boolean;
  adrenalineActive: boolean;
  brakingCarsCount: number;
  customGlbAssets: CustomGlbAssetSummary[];
  activeGlbPropId: string | null;
  playerHealth: number;
  playerArmour: number;
  activeGadget: 'firework' | 'blaster' | 'bash';
  gadgetAmmo: number;
  hiddenPackagesCollected: number;
  hiddenPackageCount: number;
  debugOverlay: boolean;
  cinematicMode: boolean;
  cutsceneCaption: string | null;
  chaseActive: boolean;
  districtName: string;
  districtSubtitle: string;
  districtBannerVisible: boolean;
  clockHours: number;
  radarPlayerX: number;
  radarPlayerZ: number;
  radarYaw: number;
  radarBlips: RadarBlip[];
  lastFeedback: string;
  selected: SelectedEntityInfo | null;
  activeCityId: CityId;
  activeCityName: string;
  activeCityBiome: string;
  activeTemperatureC: number;
  cityClimates: Record<CityId, CityClimateState>;
  ferryCount: number;
  streetEconomy: StreetEconomySnapshot;
  firstStreet: FirstStreetHudState;
  suites: FraymusSuitesHudState;
  commonwealth: CommonwealthSnapshot;
  campaign: CampaignSnapshot;
  agentBusy: AgentBusySnapshot;
  commonsRide: CommonsRideSnapshot;
  duet: DuetMergerSnapshot;
  activeChamber: InteriorChamberId;
  nearInteriorDoor: { id: InteriorChamberId; label: string } | null;
  nearBoardwalk: boolean;
  nearMainlandFerry: boolean;
  onRiverboatDeck: boolean;
  livingMemory: LivingMemorySnapshot;
  transit: TransitSnapshot;
  worldMirror: WorldMirrorSnapshot;
  nearUnionStation: boolean;
  nearFerryPier: boolean;
  phone: PersonalPhoneSnapshot;
  sceneManifest: SceneManifestStoreState;
  gpuPoolStats: {
    activeKeys: number;
    totalAcquires: number;
    totalReleases: number;
    totalDisposals: number;
  };
  lastExportedGlb: ExportedGlbSummary | null;
  sceneOps: SceneOpsSnapshot;
  personaLife: PersonaLifeSnapshot;
  homeTv: HomeTvHudState;
  keepReceipt: KeepYourReceiptSnapshot;
}

export interface BuildToolSpec {
  id: BuildToolId;
  label: string;
  category: 'blocks' | 'nature' | 'shops' | 'life' | 'arcade';
  cost: number;
  shortcut: string;
  hint: string;
}

export const BUILD_TOOLS: BuildToolSpec[] = [
  { id: 'block_brick', label: 'Brick', category: 'blocks', cost: 5, shortcut: '1', hint: 'Stackable urban brick block' },
  { id: 'block_wood', label: 'Timber', category: 'blocks', cost: 5, shortcut: '2', hint: 'Warm timber plank block' },
  { id: 'block_stone', label: 'Cobble', category: 'blocks', cost: 5, shortcut: '3', hint: 'Harbor stone block' },
  { id: 'block_glass', label: 'Glass', category: 'blocks', cost: 10, shortcut: '4', hint: 'Architectural glass cube' },
  { id: 'tree_oak', label: 'Oak Tree', category: 'nature', cost: 15, shortcut: '5', hint: 'Lush urban canopy tree' },
  { id: 'tree_pine', label: 'Pine Tree', category: 'nature', cost: 15, shortcut: '6', hint: 'Coastal evergreen pine' },
  { id: 'lighthouse', label: 'Lighthouse', category: 'nature', cost: 120, shortcut: '7', hint: 'Coastal beacon tower' },
  { id: 'boat_sailboat', label: 'Boat', category: 'nature', cost: 60, shortcut: '8', hint: 'Animated harbor sailboat' },
  { id: 'shop_cafe', label: 'Cafe', category: 'shops', cost: 100, shortcut: '9', hint: 'Earns cash from citizens' },
  { id: 'shop_bakery', label: 'Bakery', category: 'shops', cost: 110, shortcut: '0', hint: 'Restores citizen hunger' },
  { id: 'shop_pizzeria', label: 'Pizzeria', category: 'shops', cost: 130, shortcut: '-', hint: 'High-traffic food business' },
  { id: 'shop_arcade', label: 'Arcade', category: 'shops', cost: 150, shortcut: '=', hint: 'Boosts citizen fun + cash' },
  { id: 'citizen', label: 'Citizen', category: 'life', cost: 25, shortcut: 'C', hint: 'Spawn autonomous resident' },
  { id: 'car', label: 'Car', category: 'life', cost: 80, shortcut: 'K', hint: 'Drivable city vehicle' },
  { id: 'warp_pipe', label: 'Harbor Tunnel', category: 'arcade', cost: 50, shortcut: 'W', hint: 'Coastal tunnel teleports across cities' },
  { id: 'question_block', label: 'Harbor Gear', category: 'arcade', cost: 30, shortcut: 'Q', hint: 'Crab pots or a brass lantern. Walk up to open it' },
];
