import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  BlockMaterial,
  BoatEntity,
  BuildToolId,
  CarEntity,
  CitizenEntity,
  CoinEntity,
  FirstStreetHudState,
  GamePhase,
  HudSnapshot,
  LighthouseEntity,
  MarioPropEntity,
  PlacedBlock,
  PlayMode,
  SelectedEntityInfo,
  ShopEntity,
  ShopKind,
  TreeEntity,
  TreeKind,
  WorldAtmosphere,
  WorldSaveData,
} from './types';
import { BUILD_TOOLS } from './types';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';
import {
  buildAIGraphDebugOverlay,
  buildBlockModel,
  buildBoatModel,
  buildCarModel,
  buildChaseCruiserModel,
  buildCitizenModel,
  buildCoinModel,
  buildDioramaTerrain,
  buildExplosionWaveModel,
  buildJobCheckpointBeaconModel,
  buildLighthouseModel,
  buildLighthouseProceduralMesh,
  buildMarioPropModel,
  buildPayphoneBoothModel,
  buildPickupModel,
  buildProjectileModel,
  buildRadioStationModel,
  buildRecordingStudioModel,
  buildShopModel,
  buildTreeModel,
  type DioramaEnvironmentRefs,
} from './models';
import {
  ROAD_LOOP_RADIUS,
  AUTO_SAVE_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  computeBlockStackY,
  createCitizen,
  createDefaultShopName,
  createStarterCoins,
  createStarterWorld,
  deserializeWorld,
  findOpenSpotFor,
  getShopIncomePerTick,
  getShopUpgradeCost,
  getTerrainZone,
  groundHeightAt,
  isOnLand,
  newestCity,
  serializeWorld,
  snapToGrid,
  stepCitizenNeeds,
} from './worldLogic';
import { parseWorldPrompt } from './worldPromptParser';
import { soundEngine } from './audio';
import { buildHarborblockAIGraph, type AIGraph } from './ai/AIGraph';
import type { CollisionBody } from './ai/HitTest';
import { TrafficDirector, stepTrafficDriver, type AIDriverState } from './ai/TrafficDirector';
import {
  exportSelectedPropToGlb,
  parseGlbArrayBuffer,
  type ExportedGlbPropArtifact,
  type GlbOverrideSlot,
  type LoadedGlbAsset,
} from './glbLoader';
import { collectGpuResources } from './glbLoader';
import { openThings, shopToThing, type SharedThing } from '../shared/things.ts';
import { drawThing } from '../shared/drawThing.ts';
import { readShelf, writeShelf, type KeptAsset, type KeptSpot } from '../shared/assetShelf.ts';
import { repoThings } from '../shared/repoThings.ts';
import { tickThings, type LiveThing } from '../shared/systems.ts';
import { receiptExtras } from '../shared/receiptPassport.ts';
import { ClearView } from './clearView.ts';
import { harborPropLook, setHarborPropUsed } from './harborPropModels.ts';
import { buildFjord, type FjordHandle } from './fjordModels.ts';
import type { FjordOutpost } from '../shared/fjordPlace.ts';
import { FIRST_STREET_COUNTER, FIRST_STREET_STAGE, HARBOR_PLACES, MINA_COUNTER, facingYaw, harborPlace, shotPose, spinePlace } from '../shared/harborPlaces.ts';
import {
  GpuResourceRefPool,
  SCENE_MANIFEST_STORAGE_KEY,
  clearSlotInManifestStore,
  createInitialSceneManifestStore,
  deserializeSceneManifestStore,
  promoteInManifestStore,
  rollbackManifestStore,
  serializeSceneManifestStore,
  type AssetStatus,
  type SceneManifestStoreState,
  type SlotRole,
} from './assetContract';
import { SceneOpsLedger, planSkyPromptSceneOps, type SceneOpsPlan } from './sceneOps';
import type { ExportedGlbSummary } from './types';
import {
  GADGET_ORDER,
  GADGET_SPECS,
  VEHICLE_HANDLING,
  applyPickupToPlayer,
  computeCoronaPulse,
  createInitialCombatState,
  createStarterPickups,
  evaluateSplashScan,
  getWaveHeightAt,
  grantVehicleOccupantReward,
  stepPickupRespawn,
  stepProjectile,
  type PickupEntity,
  type PlayerCombatState,
  type ProjectileEntity,
} from './worldObjects';
import {
  ChaseCoordinator,
  PedThreat,
  WeatherCondition,
  applyImpactToDynamicProp,
  closestNotMeRayHit,
  createDynamicPropBody,
  createHarborblockTourCutscene,
  createHarborblockWeatherTable,
  createHarborblockZoneTree,
  createStarterVehicleGenerators,
  evaluatePedReaction,
  findLeafZoneAtPoint,
  generateHarborLoopChaseKeyframes,
  getActiveCutsceneCaption,
  getCutscenePositionAt,
  getCutsceneRotationAt,
  getCutsceneTargetAt,
  getCutsceneZoomAt,
  getPedStatsForCitizenId,
  interpolateWeatherTable,
  mapAppWeatherToCondition,
  mapTimeOfDayToHour,
  stepDynamicProp,
  stepVehicleGenerators,
  type AnimCycleName,
  type DynamicPropBody,
  type WeatherConditionIndex,
} from './worldData';
import {
  EngineLogger,
  FrameProfiler,
  SFX_ID,
  advancePayphoneState,
  classifyCitizenEmotion,
  createPayphoneJob,
  isJobCheckpointReached,
  type PayphoneJob,
  type PayphoneState,
} from './audioEmotion';
import { StreetEconomy } from './streetEconomy';
import {
  FIRST_STREET_DISTRICT_SPEC,
  FIRST_STREET_REELS,
  HARBORBLOCK_LANDMARKS,
  analyzeWithFraynixRouter,
  cinemaSoundShare,
  compileDistrict,
  findLandmarkAhead,
  getActiveCinemaReel,
  routeDistrict,
  samplePingPongWalk,
  type Affective7AxisResult,
} from './firstStreetCore';
import {
  FROSTSPIRE_CENTER_X,
  WORLD_CITIES,
  WORLD_LANDMARKS,
  computeTemperatureC,
  computeWorldLandmarkPose,
  createDefaultCityClimates,
  getCityAtPoint,
  resolveBlendedClimate,
  sampleFerryPose,
  type CityClimateState,
  type CityId,
} from './multiCityWorld';
import { runChronosSelfTest } from './chronosFerry';
import { LIVING_CITY_STORAGE_KEY, LivingCityDriver, floorsOf } from './livingCity/for-harborblock/driver.ts';
import { findOpenLand } from './livingCity/for-harborblock/lots.ts';
import { buildTownHome } from './livingCity/for-harborblock/homeModel.ts';
import {
  buildCommuterFerryModel,
  buildFrostspireCityTerrain,
  buildGrandSuspensionBridge,
  buildOaklandWaterfrontDistrict,
  type BridgeRefs,
  type OaklandDistrictRefs,
  type SecondCityRefs,
} from './multiCityModels';
import {
  NAMED_CAST_LOOKS,
  animateCastRig,
  buildArticulatedCastMember,
  buildCivicTerminalModel,
  buildElectricScooterModel,
  buildHarmonicusTheatreModel,
  buildOutdoorCinemaScreenModel,
  buildPiPetShopModel,
  buildScooterDockRackModel,
  buildStreetBenchModel,
  renderCinemaScreenFrame,
  type ArticulatedCastRig,
  type CinemaBroadcastOverride,
  type CinemaScreenHandle,
} from './firstStreetModels';
import {
  ScreenwriterDirector,
  type ApartmentTierId,
  type CastId,
  type RadioStationId,
  type SkillId,
  type TvChannelId,
} from './characterBible';
import {
  CityCoordinator,
  DEFAULT_FRAYBAND_ROSTER,
  analyzeStereoMidSide,
  auditRightsClearance,
  buildAsciiAnimaticChain,
  centisecondToSampleIndex,
  computeSlidingShannonEntropy,
  exportOtioTimeline,
  generateDeterministicQuote,
  intakeClientBrief,
  planMultiAngleEdit,
  rewriteBrandSafePrompt,
  scanStaticBundle,
  validateBandJamSession,
  verifyAsciiChain,
} from './fraymusSuites';
import type { FraymusSuitesHudState } from './types';
import {
  StoryCampaignEngine,
  UNDER_GRID_BOUNDS,
  UNDER_GRID_Y,
  type UnderGridTerminal,
} from './storyCampaign';
import { buildUnderGridVault, type UnderGridRefs } from './underGridModels';
import { AgentBusyEngine } from './agentBusyEngine';
import { CommonsRideEngine, RIDE_ROUTES } from './commonsRide';
import {
  CANONICAL_FERRY_ACCOUNT,
  CROSSING_FERRY_FARE,
  DUET_TRAVEL_STORAGE_KEY,
  DuetBoardwalkEngine,
  WEST_MAINLAND_TERMINAL,
  carryPlayerWithRiverboat,
  PASSPORT_ARRIVAL_COPY,
  decodeTravelPacketHash,
  localPassportReturnUrl,
  isPointOnBoardwalkPier,
  isPointOnRiverboatDeck,
  sampleRiverboatPose,
  type CommonwealthTravelPacket,
  type CrossWorldId,
  type CrossWorldSkills,
  type FerryCrossingReceipt,
  type InteriorChamberId,
  type RiverboatPose,
} from './duetMerger';
import {
  LivingMemoryEngine,
  type GeniusPersonaSlug,
  type ProfessionCardId,
} from './livingMemory';
import {
  INTERIOR_CHAMBERS,
  buildWalkInInteriors,
  type WalkInInteriorsHandle,
} from './interiorModels';
import { buildDuetWorldModels, type DuetWorldModelsHandle } from './duetModels';
import { TransitAuthorityEngine, minuteOfDayToSkyPhase, type TransitMode } from './transitClock';
import { WorldMirrorEngine, type MirrorSignalCategory } from './worldMirror';
import { buildTransitWorldModels, type TransitWorldModelsHandle } from './transitModels';
import {
  PersonalPhoneEngine,
  type PersistedPhoneState,
  type RideDriverOption,
} from './personalPhone';
import { PersonaLifeEngine, type PersonaSlug } from './personaLifeEngine';
import {
  computeTvCameraPose,
  stepTvChannel,
  type HomeTvChannelNumber,
} from './tvBroadcastChannels';
import {
  DUSK_LANDMARKS,
  KEEP_RECEIPT_STORAGE_KEY,
  KeepYourReceiptEngine,
} from './keepYourReceiptEngine';
import { autonomousCityEngine, type SettlementState } from '../shared/autonomousCityLogic';
import {
  FOURTEEN_FIRST_BASEMENT_COORDS,
  buildKeepYourReceiptModels,
  type KeepYourReceiptModelsHandle,
} from './keepYourReceiptModels';
import {
  buildDownloadableOtioTimeline,
  buildPortableCitySaveEnvelope,
  parsePortableCitySaveEnvelope,
  triggerUtf8JsonDownload,
} from './portableExports';

// Reusable scratch math objects — zero GC inside render loop
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

interface SpawnPopAnim {
  obj: THREE.Object3D;
  targetScale: number;
  progress: number;
}

interface ParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
  size: number;
}

export interface DioramaEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onWebglError?: (msg: string) => void;
  onOpenStudioModal?: () => void;
  onOpenWorkstationModal?: () => void;
  onOpenPassportTerminal?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const ROAM_CAMERA = new THREE.Vector3(8.5, 4.9, 9.5); // from the player's head to the walking camera
const SOUP_PRICE = 6; // the amount Mina's receipt prints

export class DioramaEngine {
  private container: HTMLElement;
  private callbacks: DioramaEngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private textures!: ProceduralTexturePack;
  private envRefs!: DioramaEnvironmentRefs;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;

  // Dynamic object containers
  private blocksGroup = new THREE.Group();
  private treesGroup = new THREE.Group();
  private lighthousesGroup = new THREE.Group();
  private boatsGroup = new THREE.Group();
  private shopsGroup = new THREE.Group();
  private citizensGroup = new THREE.Group();
  private carsGroup = new THREE.Group();
  private marioGroup = new THREE.Group();
  private coinsGroup = new THREE.Group();
  private customPropsGroup = new THREE.Group();
  private pickupsGroup = new THREE.Group();
  private projectilesGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private debugGroup!: THREE.Group;

  // Maps from entity ID to 3D group
  private blockMeshes = new Map<string, THREE.Group>();
  private treeMeshes = new Map<string, THREE.Group>();
  private lighthouseMeshes = new Map<string, THREE.Group>();
  private boatMeshes = new Map<string, THREE.Group>();
  private shopMeshes = new Map<string, THREE.Group>();
  private citizenMeshes = new Map<string, THREE.Group>();
  private carMeshes = new Map<string, THREE.Group>();
  private marioMeshes = new Map<string, THREE.Group>();
  private coinMeshes = new Map<string, THREE.Group>();
  private customPropMeshes = new Map<string, THREE.Group>();
  private pickupMeshes = new Map<string, THREE.Group>();
  private projectileMeshes = new Map<string, THREE.Group>();

  // OpenRW AI Graph, TrafficDirector, Pickups, Projectiles, VisualFX & DebugDraw state
  private aiGraph: AIGraph = buildHarborblockAIGraph(ROAD_LOOP_RADIUS);
  private trafficDirector = new TrafficDirector(this.aiGraph);
  private livingCity = new LivingCityDriver();
  private townHomes = new Map<string, THREE.Group>();
  private aiDrivers = new Map<string, AIDriverState>();
  private brakingCarsCount = 0;
  private adrenalineTimer = 0;
  private pickups: PickupEntity[] = createStarterPickups();
  private projectiles: ProjectileEntity[] = [];
  private shockwaves: Array<{ mesh: THREE.Mesh; age: number; maxAge: number; maxScale: number }> = [];
  private beams: Array<{ line: THREE.Line; age: number; maxAge: number }> = [];
  private combat: PlayerCombatState = createInitialCombatState(5);
  private gadgetCooldown = 0;
  private claimedCarSpecials = new Set<string>();
  private debugOverlay = false;
  private cinematicMode = false;

  // OpenRW Weather, ZoneData, CutsceneData, ChaseCoordinator, VehicleGenerator, PedData & DynamicProps
  private weatherTable = createHarborblockWeatherTable();
  private prevWeatherCond: WeatherConditionIndex = WeatherCondition.Sunny;
  private nextWeatherCond: WeatherConditionIndex = WeatherCondition.Sunny;
  private weatherBlendAlpha = 1;
  private clockHours = 17.75;
  private targetClockHours = 17.75;

  private zoneTree = createHarborblockZoneTree();
  private currentDistrictId = 'zone_plaza';
  private currentDistrictName = 'Central Fountain Plaza';
  private currentDistrictSubtitle = 'Town Square & Arcade Commons';
  private districtBannerTimer = 0;

  private cutsceneTrack = createHarborblockTourCutscene();
  private cutsceneTime = 0;
  private cutsceneCaption: string | null = null;
  private preCutsceneCamPos = new THREE.Vector3(38, 26, 38);
  private preCutsceneCamTarget = new THREE.Vector3(3, 1.5, 0);

  private chaseCoordinator = new ChaseCoordinator();
  private chaseCruiserMesh: THREE.Group | null = null;
  private chasePos = { x: 16.1, z: 0 };
  private chaseSmokeAcc = 0;

  private vehicleGenerators = createStarterVehicleGenerators();
  private generatorCheckAcc = 0;
  private dynamicLamps: DynamicPropBody[] = [];
  private citizenReactions = new Map<string, { cycle: AnimCycleName; timer: number }>();

  // OpenRW Core Logger/Profiler + Payphone Mini-Job State Machine
  private logger = new EngineLogger();
  private profiler = new FrameProfiler();
  private readonly payphonePos = { x: 10.8, z: 2.8 };
  private payphoneMesh!: THREE.Group;
  private checkpointMesh!: THREE.Group;
  private payphoneState: PayphoneState = 'Left';
  private payphoneRinging = true;
  private payphoneRingTimer = 2.6;
  private payphoneNextCallCooldown = 0;
  private nearPayphone = false;
  private activeJob: PayphoneJob | null = null;
  private completedJobs = 0;

  // Fraymus World Street Radio, Pi's Recording Studio & Double-Entry Credit Economy
  private streetEconomy = new StreetEconomy();
  private readonly radioStationPos = { x: -18.5, z: -4.2 };
  private readonly recordingStudioPos = { x: -18.5, z: 4.2 };
  private radioStationMesh!: THREE.Group;
  private recordingStudioMesh!: THREE.Group;

  // First Street TV Outdoor Cinema, Harmonicus Theatre, PiPet's Shop, Posed Cast & Fraynix Clarity Router
  private readonly cinemaPos = { x: 10.2, z: -19.2 };
  private readonly theatrePos = { x: -4.0, z: 19.6 };
  private readonly pipetShopPos = { x: 5.4, z: 19.6 };
  private cinemaScreen!: CinemaScreenHandle;
  private harmonicusTheatreMesh!: THREE.Group;
  private pipetShopMesh!: THREE.Group;
  private compiledDistrict = compileDistrict(FIRST_STREET_DISTRICT_SPEC);
  private castRigs: Array<{
    rig: ArticulatedCastRig;
    path: Array<{ x: number; z: number }>;
    speed: number;
    offset: number;
    poseOverride?: { mode: 'wave' | 'cheer'; timer: number };
  }> = [];
  private cinemaChannelOffset = 0;
  private cinemaSoundOn = true;
  private cinemaSoundShareVal = 0;
  private cinemaDrawAcc = 0;
  private facingLandmarkId: string | null = null;
  private facingLandmarkName: string | null = null;
  private lastAffect: FirstStreetHudState['lastAffect'] = null;
  private quickTripCameraGlide: {
    camPos: THREE.Vector3;
    target: THREE.Vector3;
    remaining: number;
  } | null = null;

  // PRD-07..10 Fraymus Suites & Orca City Coordinator state
  private cityCoordinator = new CityCoordinator();
  private bandJamming = false;
  private bandBpm = 118;
  private bandBarTimer = 0;
  private bandBarCount = 0;
  private bandPhaseCorr = 0.86;
  private bandMonoSafe = true;
  private lastQuote: FraymusSuitesHudState['lastQuote'] = null;
  private lastBriefFlags: string[] = [];
  private lastBrandSafe: FraymusSuitesHudState['lastBrandSafe'] = null;
  private lastReaScan: FraymusSuitesHudState['lastReaScan'] = null;
  private lastCinemaExport: FraymusSuitesHudState['lastCinemaExport'] = null;

  // Commonwealth of Signals: 10-Cast Bible, Screenwriter AI, Direct Democracy & Mobility
  private screenwriter = new ScreenwriterDirector();
  private playerScooterMesh!: THREE.Group;

  // Autonomous Civilization Engine (FACE) 3D Voxel Meshes & Subscription
  private faceVoxelGroup = new THREE.Group();
  private faceUnsubscribe: (() => void) | null = null;

  // 3-Act Story Campaign, Sky Prompt Anomaly & 3D Under-Grid Subterranean Vault
  private campaign = new StoryCampaignEngine();
  private underGridRefs!: UnderGridRefs;
  private nearUnderGridTerminalId: UnderGridTerminal['id'] | null = null;
  private nearUnderGridExit = false;
  private coldOpenTimer = 0;
  private underGridReturnPos = { x: 12.6, z: 4.4 };
  private underGridEntryPipeId: string | null = null;

  // Imported GLB2 staged assets, accepted SceneManifest (separate from world save) & ref-counted GPU pool
  private loadedGlbAssets = new Map<string, LoadedGlbAsset>();
  private keptAssets = new Map<string, KeptAsset>();
  private shelfReady = false;
  private thingParts = new Map<string, Record<string, unknown>>();
  private thingsDay = 0;
  private thingsHour = 0;
  private glbOverrides: Partial<Record<'lighthouse' | 'boat' | 'tree', string>> = {};
  private activeGlbPropId: string | null = null;
  private manifestStore: SceneManifestStoreState = createInitialSceneManifestStore();
  private gpuPool = new GpuResourceRefPool();
  private lastExportedGlb: ExportedGlbSummary | null = null;
  private sceneOpsLedger = new SceneOpsLedger();

  // Multi-City World: Frostspire Crossing, Grand Strait Suspension Bridge & Inter-City Ferries
  private secondCityRefs!: SecondCityRefs;
  private oaklandRefs!: OaklandDistrictRefs;
  private bridgeRefs!: BridgeRefs;
  private ferries: Array<{ mesh: THREE.Group; routeIndex: 0 | 1 }> = [];
  private cityClimates: Record<CityId, CityClimateState> = createDefaultCityClimates();
  private activeCityId: CityId = 'harborblock';
  private activeTemperatureC = 22;
  private activeClimateBlend = 0;
  private lastClimateVisualKey = '';

  // Weather precipitation & pooled burst particles
  private precipMesh!: THREE.InstancedMesh;
  private precipPositions: Float32Array = new Float32Array(0);
  private precipCount = 260;

  private burstMesh!: THREE.InstancedMesh;
  private burstPool: ParticleSlot[] = [];
  private burstCapacity = 96;

  // Build hover ghost
  private ghostCursor!: THREE.Mesh;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private lastRaycastMs = 0;
  private pointerDownPos = { x: 0, y: 0 };

  // World state
  private world: WorldSaveData;
  private coins: CoinEntity[] = [];
  private phase: GamePhase = 'title';
  private playMode: PlayMode = 'build';
  private activeTool: BuildToolId = 'shop_cafe';
  private selectedRef: { type: 'shop' | 'citizen'; id: string } | null = null;
  private lastFeedback = 'Ready — type a weather or landscape idea below, or click to build.';

  // Player avatar (Mario + GTA Roam)
  private playerMesh!: THREE.Group;
  private playerPos = new THREE.Vector3(0, groundHeightAt(0, 3.6), 3.6);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private playerWalkPhase = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private squashScale = new THREE.Vector3(1, 1, 1);
  private drivingCarId: string | null = null;
  private warpCooldown = 0;
  private nearCarId: string | null = null;
  private nearPipeId: string | null = null;

  // 5-Part Expansion Engines & 3D World Handles
  private agentBusy!: AgentBusyEngine;
  private commonsRide = new CommonsRideEngine();
  private duetBoardwalk = new DuetBoardwalkEngine();
  private livingMemory = new LivingMemoryEngine();
  private interiorsHandle!: WalkInInteriorsHandle;
  private duetModels!: DuetWorldModelsHandle;
  private rideBeaconMesh!: THREE.Mesh;
  private activeChamber: InteriorChamberId = 'overworld';
  private chamberReturnPos = { x: 0, z: 3.6 };
  private nearInteriorDoor: { id: InteriorChamberId; label: string } | null = null;
  private nearBoardwalk = false;
  private nearMainlandFerry = false;
  private onRiverboatDeck = false;
  private prevRiverboatPose: RiverboatPose = sampleRiverboatPose(0);
  private currentRiverboatPose: RiverboatPose = sampleRiverboatPose(0);
  private transit = new TransitAuthorityEngine();
  private worldMirror = new WorldMirrorEngine();
  private transitModels!: TransitWorldModelsHandle;
  private nearUnionStation = false;
  private nearFerryPier = false;
  private personalPhone = new PersonalPhoneEngine();
  private phoneCabMesh!: THREE.Group;
  private phoneCabBodyMat!: THREE.MeshStandardMaterial;
  private readonly phoneStorageKey = 'harborblock_personal_phone_v1';

  // Turning-20 Living Persona Cohort & Home Screen Public TV Broadcast Console
  private personaLife = new PersonaLifeEngine();
  private personaAvatars = new Map<
    PersonaSlug,
    { group: THREE.Group; walkPhase: number; prevX: number; prevZ: number }
  >();
  private homeTvChannel: HomeTvChannelNumber = 0;
  private ch00Focus: { placeId: string; actorId: string } | null = null;
  private stageVisualGroup: THREE.Group | null = null;
  private stageVisualKey = '';
  private trackedPersonaSlug: PersonaSlug = 'tamsin-wrey';
  private tvCameraSmoothPos = new THREE.Vector3(25.5, 8.8, 20.5);
  private tvCameraSmoothLook = new THREE.Vector3(10.5, 2.8, -1.5);
  private tvCameraInitialized = false;

  // "Keep Your Receipt" Parallel Dusk Universe (Shop Memory, AI Cartoon You, Two Pis, 14 First St Basement)
  private keepReceipt!: KeepYourReceiptEngine;
  private keepReceiptModels!: KeepYourReceiptModelsHandle;
  private fjord!: FjordHandle;
  private cityPlayed = false; // nothing is kept until somebody has played
  private cityKeptAt = 0;
  private readonly clearView = new ClearView();
  private clearViewAt = -1;
  private readonly roamOffset = ROAM_CAMERA.clone();

  // Input
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private uiOverlayBlocked = false;

  // Timers & animations
  private popAnims: SpawnPopAnim[] = [];
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsed = 0;
  private hudThrottleAcc = 0;
  private economyAcc = 0;
  private lightningTimer = 4;
  private lightningFlash = 0;
  private cameraShakeTrauma = 0;
  private idCounter = 100;

  // Bound event listeners
  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundHashChange: () => void;
  private boundPageHide: () => void;

  constructor(container: HTMLElement, callbacks: DioramaEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    // Load saved world if available, else starter seed
    const saved = typeof window !== 'undefined'
      ? newestCity(window.localStorage.getItem(SAVE_STORAGE_KEY), window.localStorage.getItem(AUTO_SAVE_STORAGE_KEY))
      : null;
    this.world = saved ?? createStarterWorld();
    this.cityClimates = this.world.cityClimates ?? createDefaultCityClimates();
    this.world.cityClimates = this.cityClimates;
    this.coins = createStarterCoins();

    // Load versioned accepted SceneManifest separately from fictional world save
    this.manifestStore =
      typeof window !== 'undefined'
        ? deserializeSceneManifestStore(window.localStorage.getItem(SCENE_MANIFEST_STORAGE_KEY))
        : createInitialSceneManifestStore();

    this.boundResize = () => this.onResize();
    this.boundKeyDown = (e) => this.onKeyDown(e);
    this.boundKeyUp = (e) => this.onKeyUp(e);
    this.boundBlur = () => this.clearInputs();
    this.boundPointerMove = (e) => this.onPointerMove(e);
    this.boundPointerDown = (e) => this.onPointerDown(e);
    this.boundPointerUp = (e) => this.onPointerUp(e);
    this.boundHashChange = () => this.tryImportHashTravelPacket();
    this.boundPageHide = () => this.keepCity();

    this.agentBusy = new AgentBusyEngine(this.screenwriter.getSnapshot().cast);
    this.keepReceipt = new KeepYourReceiptEngine(
      typeof window !== 'undefined' ? window.localStorage.getItem(KEEP_RECEIPT_STORAGE_KEY) : null,
    );
    this.hydratePersonalPhone();
    this.initRendererAndScene();
    this.rebuildAllDynamicMeshes();
    this.syncFaceCivilizationVoxelMeshes(autonomousCityEngine.getSnapshot());
    this.faceUnsubscribe = autonomousCityEngine.subscribe((state) => {
      this.syncFaceCivilizationVoxelMeshes(state);
    });
    this.applyAtmosphereVisuals(true);
    this.tryImportHashTravelPacket();
    void this.openShelf();
    this.bindEvents();
    this.emitHudSnapshot();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTimeMs = performance.now();
    this.tick();
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${this.idCounter}`;
  }

  private initRendererAndScene() {
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'diorama-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onWebglError?.('WebGL rendering context paused. Reload to restore 3D view.');
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd2f5);
    this.fog = new THREE.FogExp2(0x9bd2f5, 0.0085);
    this.scene.fog = this.fog;

    // Mandatory studio environment reflections (RoomEnvironment + PMREMGenerator) on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.25, 520);
    this.camera.position.set(38, 26, 38);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = 0.18;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 165;
    this.controls.target.set(2, 1.5, 0);
    this.controls.addEventListener('start', () => {
      this.quickTripCameraGlide = null;
    });

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xbbe4ff, 0x5c6b54, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(28, 38, 22);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      const d = 40;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 140;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rimLight.position.set(-28, 18, -26);
    this.scene.add(this.rimLight);

    // Procedural Textures & Two-City Coastal World Terrain + Grand Suspension Bridge
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.envRefs = buildDioramaTerrain(this.textures);
    this.scene.add(this.envRefs.group);

    this.secondCityRefs = buildFrostspireCityTerrain(this.textures);
    this.scene.add(this.secondCityRefs.group);

    this.oaklandRefs = buildOaklandWaterfrontDistrict(this.textures);
    this.scene.add(this.oaklandRefs.group);

    this.bridgeRefs = buildGrandSuspensionBridge(this.textures);
    this.scene.add(this.bridgeRefs.group);

    // Inter-City Commuter Ferries cruising between Harborblock Bay & Frostspire Crossing
    const ferry0 = buildCommuterFerryModel('#0284c7', '#f97316');
    const ferry1 = buildCommuterFerryModel('#0f766e', '#facc15');
    this.scene.add(ferry0, ferry1);
    this.ferries = [
      { mesh: ferry0, routeIndex: 0 },
      { mesh: ferry1, routeIndex: 1 },
    ];

    // Dynamic world layers
    this.scene.add(
      this.blocksGroup,
      this.treesGroup,
      this.lighthousesGroup,
      this.boatsGroup,
      this.shopsGroup,
      this.citizensGroup,
      this.carsGroup,
      this.marioGroup,
      this.coinsGroup,
      this.customPropsGroup,
      this.pickupsGroup,
      this.projectilesGroup,
      this.fxGroup,
      this.faceVoxelGroup,
    );

    // Ported OpenRW DebugDraw overlay for AI road & pedestrian graph
    this.debugGroup = buildAIGraphDebugOverlay(this.aiGraph);
    this.scene.add(this.debugGroup);

    // Register uprootable DynamicObjectData streetlamps across both cities
    this.dynamicLamps = [
      ...this.envRefs.streetLamps.map((lamp) => createDynamicPropBody(lamp.id, lamp.x, lamp.z, 3.8, 0.55)),
      ...this.secondCityRefs.streetLamps.map((lamp) => createDynamicPropBody(lamp.id, lamp.x, lamp.z, 3.8, 0.55)),
    ];

    // Prepare 30fps ChaseCoordinator Stunt/Patrol Cruiser
    this.chaseCruiserMesh = buildChaseCruiserModel(this.textures);
    this.chaseCruiserMesh.visible = false;
    this.scene.add(this.chaseCruiserMesh);
    this.chaseCoordinator.addChaseVehicle(
      'harbor_chase_1',
      generateHarborLoopChaseKeyframes(ROAD_LOOP_RADIUS, 14),
    );

    // Interactive Harborblock Payphone Booth & Golden Job Checkpoint Beacon
    this.payphoneMesh = buildPayphoneBoothModel(this.textures);
    this.payphoneMesh.position.set(
      this.payphonePos.x,
      groundHeightAt(this.payphonePos.x, this.payphonePos.z),
      this.payphonePos.z,
    );
    this.payphoneMesh.rotation.y = -Math.PI * 0.25;
    this.scene.add(this.payphoneMesh);

    this.checkpointMesh = buildJobCheckpointBeaconModel();
    this.scene.add(this.checkpointMesh);

    // Street Radio Broadcast Tower & Pi's Jingle Recording Studio landmarks (west promenade)
    this.radioStationMesh = buildRadioStationModel(this.textures);
    this.radioStationMesh.position.set(
      this.radioStationPos.x,
      groundHeightAt(this.radioStationPos.x, this.radioStationPos.z),
      this.radioStationPos.z,
    );
    this.radioStationMesh.rotation.y = Math.PI * 0.5;
    this.scene.add(this.radioStationMesh);

    this.recordingStudioMesh = buildRecordingStudioModel(this.textures);
    this.recordingStudioMesh.position.set(
      this.recordingStudioPos.x,
      groundHeightAt(this.recordingStudioPos.x, this.recordingStudioPos.z),
      this.recordingStudioPos.z,
    );
    this.recordingStudioMesh.rotation.y = Math.PI * 0.5;
    this.scene.add(this.recordingStudioMesh);

    // First Street TV Outdoor Cinema Big Screen (North-East Promenade)
    this.cinemaScreen = buildOutdoorCinemaScreenModel(
      this.textures,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.cinemaScreen.group.position.set(
      this.cinemaPos.x,
      groundHeightAt(this.cinemaPos.x, this.cinemaPos.z),
      this.cinemaPos.z,
    );
    this.cinemaScreen.group.rotation.y = -0.25;
    this.scene.add(this.cinemaScreen.group);
    const initialReel = getActiveCinemaReel(FIRST_STREET_REELS, 0, 0);
    renderCinemaScreenFrame(this.cinemaScreen, initialReel.reel, initialReel.localSec, this.cinemaSoundOn);

    // Harmonicus Grand Theatre & PiPet's Pet Shop (South Waterfront Boulevard facing North)
    this.harmonicusTheatreMesh = buildHarmonicusTheatreModel(this.textures);
    this.harmonicusTheatreMesh.position.set(
      this.theatrePos.x,
      groundHeightAt(this.theatrePos.x, this.theatrePos.z),
      this.theatrePos.z,
    );
    this.harmonicusTheatreMesh.rotation.y = Math.PI;
    this.scene.add(this.harmonicusTheatreMesh);

    this.pipetShopMesh = buildPiPetShopModel(this.textures);
    this.pipetShopMesh.position.set(
      this.pipetShopPos.x,
      groundHeightAt(this.pipetShopPos.x, this.pipetShopPos.z),
      this.pipetShopPos.z,
    );
    this.pipetShopMesh.rotation.y = Math.PI;
    this.scene.add(this.pipetShopMesh);

    // Crafted Wooden & Iron Street Benches along Plaza, South Boulevard & Cinema Viewing Area
    const benchSpots: Array<[number, number, number]> = [
      [-4.8, 2.6, Math.PI * 0.5],
      [4.8, -2.6, -Math.PI * 0.5],
      [-0.4, 17.2, Math.PI],
      [10.2, -15.4, Math.PI - 0.25],
    ];
    for (const [bx, bz, byaw] of benchSpots) {
      const bench = buildStreetBenchModel(this.textures);
      bench.position.set(bx, groundHeightAt(bx, bz), bz);
      bench.rotation.y = byaw;
      this.scene.add(bench);
    }

    // VoltGlide E-Scooter Charging Docks (Harborblock Plaza & Frostspire Clocktower Square)
    const harborScooterDock = buildScooterDockRackModel(this.textures);
    harborScooterDock.position.set(6.2, groundHeightAt(6.2, 5.4), 5.4);
    harborScooterDock.rotation.y = -0.35;
    this.scene.add(harborScooterDock);

    const frostScooterDock = buildScooterDockRackModel(this.textures);
    frostScooterDock.position.set(FROSTSPIRE_CENTER_X - 6.2, groundHeightAt(FROSTSPIRE_CENTER_X - 6.2, 5.6), 5.6);
    frostScooterDock.rotation.y = 0.35;
    this.scene.add(frostScooterDock);

    // Waterfront Civic Conservatory Computer Terminal Desk (near First Street TV)
    const civicTerminal = buildCivicTerminalModel(this.textures);
    civicTerminal.position.set(5.2, groundHeightAt(5.2, -16.8), -16.8);
    civicTerminal.rotation.y = 0.25;
    this.scene.add(civicTerminal);

    // 3D Sub-Surface "The Under-Grid" Brutalist Server & Transit Vault (y = -28m beneath Harborblock Bay)
    const initialCampaign = this.campaign.getSnapshot(
      this.screenwriter.getSnapshot().cast,
      this.world.cash,
      this.world.coins,
    );
    this.underGridRefs = buildUnderGridVault(this.textures, initialCampaign.underGridTerminals);
    this.scene.add(this.underGridRefs.group);

    // Articulated Posed 10-Cast Commonwealth Ensemble across Harborblock Bay, Grand Strait Bridge & Frostspire Crossing
    const castRoutes: Array<{
      waypoints: Array<{ x: number; z: number }>;
      useDistrictBfs?: { from: readonly [number, number]; to: readonly [number, number] };
      speed: number;
      offset: number;
    }> = [
      // 0: Ikenna (Studio <-> First Street TV)
      { waypoints: [], useDistrictBfs: { from: [-15.6, 4.2], to: [10.2, -16.2] }, speed: 1.55, offset: 0 },
      // 1: Mateo (Radio Tower <-> Harmonicus Theatre)
      { waypoints: [], useDistrictBfs: { from: [-15.6, -4.2], to: [-4.0, 16.4] }, speed: 1.45, offset: 7 },
      // 2: Nyx (Central Fountain Plaza <-> Waterfront Promenade)
      { waypoints: [], useDistrictBfs: { from: [0, -11.5], to: [11.5, 11.5] }, speed: 1.62, offset: 14 },
      // 3: Pi (PiPet's Pet Shop <-> Jingle Studio)
      { waypoints: [], useDistrictBfs: { from: [5.4, 16.4], to: [-15.6, 4.2] }, speed: 1.38, offset: 4 },
      // 4: Sora (Grand Strait Bridge East-to-Midspan Courier Run)
      {
        waypoints: [
          { x: 14.5, z: -2.2 },
          { x: 24.0, z: -1.6 },
          { x: 38.0, z: -1.6 },
          { x: 52.0, z: -1.6 },
        ],
        speed: 1.85,
        offset: 2,
      },
      // 5: Dez "Clutch" (Harborblock VoltGlide Dock <-> Arcade Corner)
      {
        waypoints: [
          { x: 6.2, z: 7.4 },
          { x: 11.4, z: 7.2 },
          { x: 11.6, z: -3.2 },
          { x: 5.8, z: -3.5 },
        ],
        speed: 1.72,
        offset: 5,
      },
      // 6: Dr. Astrid Lindqvist (Frostspire Aurora Observatory <-> Clocktower Square)
      {
        waypoints: [
          { x: FROSTSPIRE_CENTER_X + 8.5, z: -12.4 },
          { x: FROSTSPIRE_CENTER_X + 6.0, z: -4.2 },
          { x: FROSTSPIRE_CENTER_X + 2.5, z: 2.2 },
          { x: FROSTSPIRE_CENTER_X + 9.5, z: 3.4 },
        ],
        speed: 1.4,
        offset: 3,
      },
      // 7: Marcus "The Ledger" Vane (Frostspire Nordic Grand Hall <-> Bridge West Ramp)
      {
        waypoints: [
          { x: FROSTSPIRE_CENTER_X - 4.0, z: 14.8 },
          { x: FROSTSPIRE_CENTER_X - 6.8, z: 4.0 },
          { x: FROSTSPIRE_CENTER_X - 11.5, z: -1.8 },
          { x: FROSTSPIRE_CENTER_X - 3.5, z: -8.5 },
        ],
        speed: 1.48,
        offset: 6,
      },
      // 8: Juno Park (Harborblock South Waterfront Bakehouse <-> Fountain Plaza)
      {
        waypoints: [
          { x: -10.8, z: 11.8 },
          { x: -4.4, z: 10.9 },
          { x: -4.4, z: 3.4 },
          { x: -10.4, z: 3.6 },
        ],
        speed: 1.42,
        offset: 9,
      },
      // 9: Coach Raymond Bell (Frostspire Clocktower Pier & Ferry Landing)
      {
        waypoints: [
          { x: FROSTSPIRE_CENTER_X - 15.8, z: 6.8 },
          { x: FROSTSPIRE_CENTER_X - 9.2, z: 7.4 },
          { x: FROSTSPIRE_CENTER_X - 4.2, z: 2.5 },
          { x: FROSTSPIRE_CENTER_X - 9.8, z: -4.4 },
        ],
        speed: 1.35,
        offset: 1,
      },
    ];
    NAMED_CAST_LOOKS.forEach((look, idx) => {
      const rig = buildArticulatedCastMember(look, this.textures);
      const spec = castRoutes[idx % castRoutes.length];
      const path = spec.useDistrictBfs
        ? routeDistrict(this.compiledDistrict, spec.useDistrictBfs.from, spec.useDistrictBfs.to)
        : spec.waypoints;
      const start = samplePingPongWalk(path, spec.offset);
      rig.group.position.set(start.x, groundHeightAt(start.x, start.z), start.z);
      rig.group.rotation.y = start.yaw;
      this.scene.add(rig.group);
      this.castRigs.push({
        rig,
        path,
        speed: spec.speed,
        offset: spec.offset,
      });
    });

    this.logger.info('DioramaEngine', 'Initialized Harborblock world, 10-cast Commonwealth ensemble, VoltGlide docks & Screenwriter AI.');
    this.mountFlatpackDepotAndLivingPersonas();

    // Mount Parallel Dusk Universe ("Keep Your Receipt": Mina's Dusk Soup, 14 First St, Two Pis, AI Cartoon You & Subterranean Receipt Wall)
    this.keepReceiptModels = buildKeepYourReceiptModels(groundHeightAt);
    this.scene.add(this.keepReceiptModels.overworldGroup);
    this.scene.add(this.keepReceiptModels.streetGroup);
    this.fjord = buildFjord();
    this.scene.add(this.fjord.group);
    this.scene.add(this.keepReceiptModels.basementGroup);
    const initKr = this.keepReceipt.getSnapshot();
    this.keepReceiptModels.updateReceiptWall(initKr.receipts, initKr.newcomerName);
    this.keepReceiptModels.cartoonYouGroup.position.set(
      initKr.cartoonYou.x,
      groundHeightAt(initKr.cartoonYou.x, initKr.cartoonYou.z),
      initKr.cartoonYou.z,
    );

    // Hero Player Avatar (Mario cap + Sims plumbob + toggleable VoltGlide E-Scooter!)
    this.playerMesh = buildCitizenModel(
      { shirtColor: '#dc2626', pantsColor: '#1d4ed8', hairColor: '#292524' },
      this.textures,
      true,
    );
    this.playerScooterMesh = buildElectricScooterModel(0x2dd4bf);
    this.playerScooterMesh.position.set(0, 0.02, 0.06);
    this.playerScooterMesh.visible = false;
    this.playerMesh.add(this.playerScooterMesh);
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    this.scene.add(this.playerMesh);

    // Mount Walk-In 3D Interiors (Apartment, Polytechnic Lab, CH 2 Commons House) + Glowing Street Doors
    this.interiorsHandle = buildWalkInInteriors(this.textures, this.cinemaScreen?.texture);
    this.scene.add(this.interiorsHandle.group);
    this.scene.add(this.interiorsHandle.exteriorDoorsGroup);

    // Mount Duet World B (Boardwalk Carnival Pier + Lucky Ferris Wheel + Sailing Riverboat Casino) & World C West Terminal
    this.duetModels = buildDuetWorldModels(this.textures);
    this.scene.add(this.duetModels.boardwalkGroup);
    this.scene.add(this.duetModels.riverboatGroup);
    this.scene.add(this.duetModels.mainlandTerminalGroup);
    this.currentRiverboatPose = sampleRiverboatPose(0);
    this.prevRiverboatPose = { ...this.currentRiverboatPose };
    this.duetModels.riverboatGroup.position.set(this.currentRiverboatPose.x, 0, this.currentRiverboatPose.z);
    this.duetModels.riverboatGroup.rotation.y = this.currentRiverboatPose.heading;

    // Mount Harborblock Transit Network (Union Station, Strait Zephyr, Under-Grid Metro, Gold Tram, Seaplane, Pier 1 Split-Flap Sign & Holiday Lanterns)
    this.transitModels = buildTransitWorldModels();
    this.scene.add(this.transitModels.root);
    const initMirror = this.worldMirror.getSnapshot().activeEvent;
    this.transit.setWorldMirrorFlags(
      initMirror.transitModifier.freePublicTransit,
      initMirror.transitModifier.groundAviation,
    );
    this.transitModels.holidayLanternsGroup.visible = initMirror.lanternsLit;
    const initTransitSnap = this.transit.getSnapshot(this.world.atmosphere.weather);
    this.transitModels.updatePierBoardTexture(
      initTransitSnap.pierBoard,
      initTransitSnap.formattedTime,
      initTransitSnap.syncMode === 'live_wall_mirror' ? 'LIVE 1:1' : 'FAST 24X',
    );
    if (typeof window !== 'undefined') {
      (
        window as unknown as { __HARBORBLOCK_CHRONOS_SELF_TEST__?: typeof runChronosSelfTest }
      ).__HARBORBLOCK_CHRONOS_SELF_TEST__ = runChronosSelfTest;
    }

    // CommonsRide Glowing Curb Pickup / Dropoff Beacon
    this.rideBeaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, 5.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.rideBeaconMesh.visible = false;
    this.scene.add(this.rideBeaconMesh);

    // Personal Phone On-Demand Ride Car (Harbor Cab / Commons EV / Strait Express)
    this.phoneCabMesh = new THREE.Group();
    this.phoneCabBodyMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.34,
      metalness: 0.28,
    });
    const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.56, 3.1), this.phoneCabBodyMat);
    cabBody.position.y = 0.52;
    cabBody.castShadow = true;
    cabBody.receiveShadow = true;
    this.phoneCabMesh.add(cabBody);

    const cabRoof = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.48, 1.65),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.45 }),
    );
    cabRoof.position.set(0, 1.0, -0.1);
    cabRoof.castShadow = true;
    this.phoneCabMesh.add(cabRoof);

    const roofSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.18, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      }),
    );
    roofSign.position.set(0, 1.32, 0.05);
    this.phoneCabMesh.add(roofSign);

    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    for (const [wx, wz] of [
      [-0.78, 0.96],
      [0.78, 0.96],
      [-0.78, -0.96],
      [0.78, -0.96],
    ]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(wx, 0.28, wz);
      this.phoneCabMesh.add(wheel);
    }

    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.4,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 1.2,
    });
    for (const lx of [-0.52, 0.52]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.08), headLightMat);
      hl.position.set(lx, 0.56, 1.56);
      this.phoneCabMesh.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), tailLightMat);
      tl.position.set(lx, 0.56, -1.56);
      this.phoneCabMesh.add(tl);
    }
    this.phoneCabMesh.visible = false;
    this.scene.add(this.phoneCabMesh);

    // Build Placement Hover Ghost
    this.ghostCursor = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 1.56, 1.56),
      new THREE.MeshBasicMaterial({
        color: 0x14b8a6,
        transparent: true,
        opacity: 0.36,
        wireframe: false,
        depthWrite: false,
      }),
    );
    this.ghostCursor.visible = false;
    this.scene.add(this.ghostCursor);

    // Weather Precipitation InstancedMesh (Rain / Snow)
    this.precipMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.08, 0.72, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.68 }),
      this.precipCount,
    );
    this.precipMesh.frustumCulled = false;
    this.precipMesh.visible = false;
    this.precipPositions = new Float32Array(this.precipCount * 3);
    for (let i = 0; i < this.precipCount; i++) {
      this.precipPositions[i * 3] = (Math.random() - 0.5) * 76;
      this.precipPositions[i * 3 + 1] = Math.random() * 28;
      this.precipPositions[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    this.scene.add(this.precipMesh);

    // Pooled Particle Burst InstancedMesh
    this.burstMesh = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      this.burstCapacity,
    );
    this.burstMesh.frustumCulled = false;
    for (let i = 0; i < this.burstCapacity; i++) {
      this.burstPool.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.6,
        color: new THREE.Color(0xfacc15),
        size: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.burstMesh.setMatrixAt(i, _mat4);
      this.burstMesh.setColorAt(i, new THREE.Color(0xfacc15));
    }
    this.burstMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.burstMesh);
  }

  private clearGroup(group: THREE.Group, map: Map<string, THREE.Group>) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    map.clear();
  }

  private rebuildAllDynamicMeshes() {
    this.clearGroup(this.blocksGroup, this.blockMeshes);
    this.clearGroup(this.treesGroup, this.treeMeshes);
    this.clearGroup(this.lighthousesGroup, this.lighthouseMeshes);
    this.clearGroup(this.boatsGroup, this.boatMeshes);
    this.clearGroup(this.shopsGroup, this.shopMeshes);
    this.clearGroup(this.citizensGroup, this.citizenMeshes);
    this.clearGroup(this.carsGroup, this.carMeshes);
    this.clearGroup(this.marioGroup, this.marioMeshes);
    this.clearGroup(this.coinsGroup, this.coinMeshes);
    this.clearGroup(this.pickupsGroup, this.pickupMeshes);

    this.world.blocks.forEach((b) => this.mountBlock(b, false));
    this.world.trees.forEach((t) => this.mountTree(t, false));
    this.world.lighthouses.forEach((l) => this.mountLighthouse(l, false));
    this.world.boats.forEach((b) => this.mountBoat(b, false));
    this.world.shops.forEach((s) => this.mountShop(s, false));
    this.world.citizens.forEach((c) => this.mountCitizen(c, false));
    this.world.cars.forEach((c) => this.mountCar(c, false));
    this.world.marioProps.forEach((p) => this.mountMarioProp(p, false));
    this.coins.forEach((c) => this.mountCoin(c));
    this.pickups.forEach((p) => this.mountPickup(p));
  }

  public syncFaceCivilizationVoxelMeshes(state: SettlementState) {
    while (this.faceVoxelGroup.children.length > 0) {
      const child = this.faceVoxelGroup.children[0];
      this.faceVoxelGroup.remove(child);
      if ((child as THREE.Mesh).geometry) {
        (child as THREE.Mesh).geometry.dispose();
      }
    }

    state.projects.forEach((proj, index) => {
      const group = new THREE.Group();
      group.name = `face-${proj.id}`;

      // Calculate cellular placement in the autonomous expansion zone
      const baseX = -18 - (index % 3) * 6;
      const baseZ = 14 + Math.floor(index / 3) * 6;

      if (proj.category === 'residential') {
        const bodyGeo = new THREE.BoxGeometry(3.6, 2.8, 3.6);
        const bodyMat = new THREE.MeshStandardMaterial({
          color: proj.status === 'completed' ? 0x334155 : 0x475569,
          roughness: 0.6,
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.set(baseX, 1.4, baseZ);
        group.add(body);

        const winGeo = new THREE.BoxGeometry(3.65, 0.7, 0.9);
        const winMat = new THREE.MeshBasicMaterial({
          color: proj.status === 'completed' ? 0xfbbf24 : 0x78716c,
        });
        const win = new THREE.Mesh(winGeo, winMat);
        win.position.set(baseX, 1.8, baseZ);
        group.add(win);

        const roofGeo = new THREE.BoxGeometry(3.2, 0.2, 3.2);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x059669 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.set(baseX, 2.9, baseZ);
        group.add(roof);
      } else if (proj.category === 'resource') {
        const bodyGeo = new THREE.BoxGeometry(4.2, 2.2, 3.8);
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.8 });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.set(baseX, 1.1, baseZ);
        group.add(body);

        const chimGeo = new THREE.CylinderGeometry(0.35, 0.45, 3.2, 8);
        const chimMat = new THREE.MeshStandardMaterial({ color: 0x292524 });
        const chim = new THREE.Mesh(chimGeo, chimMat);
        chim.position.set(baseX + 1.2, 2.0, baseZ - 1.0);
        group.add(chim);
      } else if (proj.category === 'energy') {
        const pylonGeo = new THREE.CylinderGeometry(0.25, 0.45, 4.0, 6);
        const pylonMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 });
        const pylon = new THREE.Mesh(pylonGeo, pylonMat);
        pylon.position.set(baseX, 2.0, baseZ);
        group.add(pylon);

        const coreGeo = new THREE.SphereGeometry(0.65, 12, 12);
        const coreMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
        const core = new THREE.Mesh(coreGeo, coreMat);
        core.position.set(baseX, 3.8, baseZ);
        group.add(core);
      } else {
        const domeGeo = new THREE.SphereGeometry(2.0, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
        const domeMat = new THREE.MeshStandardMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.75,
          roughness: 0.2,
        });
        const dome = new THREE.Mesh(domeGeo, domeMat);
        dome.position.set(baseX, 0.1, baseZ);
        group.add(dome);
      }

      if (proj.status === 'in_progress') {
        const scafGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.5, 4);
        const scafMat = new THREE.MeshStandardMaterial({ color: 0xd97706 });
        for (let dx = -1.9; dx <= 1.9; dx += 3.8) {
          for (let dz = -1.9; dz <= 1.9; dz += 3.8) {
            const scaf = new THREE.Mesh(scafGeo, scafMat);
            scaf.position.set(baseX + dx, 1.75, baseZ + dz);
            group.add(scaf);
          }
        }
      }

      this.faceVoxelGroup.add(group);
    });
  }

  private queuePopAnim(obj: THREE.Object3D, targetScale = 1) {
    obj.scale.setScalar(0.05);
    this.popAnims.push({ obj, targetScale, progress: 0 });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 10) {
    let spawned = 0;
    for (let i = 0; i < this.burstCapacity && spawned < count; i++) {
      const slot = this.burstPool[i];
      if (!slot.active) {
        slot.active = true;
        slot.pos.set(x, y, z);
        const angle = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 3.4;
        slot.vel.set(Math.cos(angle) * spd, 2.8 + Math.random() * 3.8, Math.sin(angle) * spd);
        slot.life = 0;
        slot.maxLife = 0.45 + Math.random() * 0.35;
        slot.color.setHex(colorHex);
        slot.size = 0.7 + Math.random() * 0.7;
        this.burstMesh.setColorAt(i, slot.color);
        spawned += 1;
      }
    }
    if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
  }

  private mountBlock(block: PlacedBlock, animate = true) {
    const mesh = buildBlockModel(block.material, this.textures);
    mesh.position.set(block.x, block.y, block.z);
    mesh.userData = { entityType: 'block', entityId: block.id };
    this.blocksGroup.add(mesh);
    this.blockMeshes.set(block.id, mesh);
    if (animate) {
      this.queuePopAnim(mesh, 1);
      this.spawnBurst(block.x, block.y + 0.8, block.z, 0xe2e8f0, 8);
    }
  }

  private findLoadedAssetByDigest(digest: string | undefined): LoadedGlbAsset | undefined {
    if (!digest) return undefined;
    for (const asset of this.loadedGlbAssets.values()) {
      if (asset.sha256 === digest) return asset;
    }
    return undefined;
  }

  private persistSceneManifestStore() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        SCENE_MANIFEST_STORAGE_KEY,
        serializeSceneManifestStore(this.manifestStore),
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private releaseMeshSlotGpuRef(container: THREE.Object3D) {
    const prevKey = container.userData.activeGpuAssetKey as string | undefined;
    if (prevKey) {
      this.gpuPool.release(prevKey);
      delete container.userData.activeGpuAssetKey;
    }
  }

  /**
   * Swaps ONLY the `meshSlot` child inside a stable Lighthouse entity root.
   * Preserves entity identity, root Group reference, transform, `beaconPivot`, `beamMat`, and `collisionRadius`.
   * Falls back cleanly to procedural mesh when digest is absent or asset bytes are not loaded.
   */
  private applyLighthouseMeshSlotSwap(root: THREE.Group, overrideAsset?: LoadedGlbAsset) {
    const meshSlot =
      (root.userData.meshSlot as THREE.Group | undefined) ??
      (root.getObjectByName('meshSlot') as THREE.Group | undefined);
    if (!meshSlot) return;

    this.releaseMeshSlotGpuRef(meshSlot);
    while (meshSlot.children.length > 0) {
      meshSlot.remove(meshSlot.children[0]);
    }

    const beaconPivot = root.userData.beaconPivot as THREE.Group | undefined;
    const sockets = root.userData.sockets as Record<string, [number, number, number]> | undefined;

    if (overrideAsset) {
      const cloned = overrideAsset.template.clone(true) as THREE.Group;
      cloned.name = `lighthouse_glb_${overrideAsset.sha256.slice(0, 8)}`;
      meshSlot.add(cloned);
      const gpuKey = `glb:${overrideAsset.sha256}`;
      this.gpuPool.acquire(gpuKey, overrideAsset.gpuResources);
      meshSlot.userData.activeGpuAssetKey = gpuKey;
      meshSlot.userData.activeAssetDigest = overrideAsset.sha256;
      meshSlot.userData.usingProceduralFallback = false;

      const beaconAnchor = overrideAsset.assetRef.anchors?.beacon;
      if (beaconPivot && beaconAnchor) {
        beaconPivot.position.set(beaconAnchor[0], beaconAnchor[1], beaconAnchor[2]);
        if (sockets) sockets.beacon = [...beaconAnchor];
      }
    } else {
      const procedural = buildLighthouseProceduralMesh(this.textures);
      meshSlot.add(procedural);
      delete meshSlot.userData.activeAssetDigest;
      meshSlot.userData.usingProceduralFallback = true;
      if (beaconPivot) {
        beaconPivot.position.set(0, 9.62, 0);
        if (sockets) sockets.beacon = [0, 9.62, 0];
      }
    }
  }

  private mountTree(tree: TreeEntity, animate = true) {
    const manifestDigest = this.manifestStore.current.slots.tree;
    const overrideAsset = this.findLoadedAssetByDigest(manifestDigest);
    const mesh = overrideAsset
      ? (overrideAsset.template.clone(true) as THREE.Group)
      : buildTreeModel(tree.kind, this.world.atmosphere.season, this.textures);
    mesh.position.set(tree.x, groundHeightAt(tree.x, tree.z), tree.z);
    mesh.rotation.y = tree.rotation;
    mesh.scale.setScalar(tree.scale);
    mesh.userData = { entityType: 'tree', entityId: tree.id };
    if (overrideAsset) {
      const gpuKey = `glb:${overrideAsset.sha256}`;
      this.gpuPool.acquire(gpuKey, overrideAsset.gpuResources);
      mesh.userData.activeGpuAssetKey = gpuKey;
    }
    this.treesGroup.add(mesh);
    this.treeMeshes.set(tree.id, mesh);
    if (animate) {
      this.queuePopAnim(mesh, tree.scale);
      this.spawnBurst(tree.x, 1.4, tree.z, 0x4ade80, 9);
    }
  }

  private mountLighthouse(lh: LighthouseEntity, animate = true) {
    // Always construct the stable Tandem entity root (meshSlot + external beaconRig + sockets + collisionRadius)
    const root = buildLighthouseModel(this.textures);
    root.position.set(lh.x, Math.max(-0.05, groundHeightAt(lh.x, lh.z)), lh.z);
    root.rotation.y = lh.rotation;
    root.userData = { ...root.userData, entityType: 'lighthouse', entityId: lh.id };

    // If accepted SceneManifest binds an approved lighthouse digest AND its bytes are loaded, swap ONLY meshSlot.
    // Otherwise cleanly retain procedural fallback (e.g. after reload when local bytes are absent).
    const manifestDigest = this.manifestStore.current.slots.lighthouse;
    const overrideAsset = this.findLoadedAssetByDigest(manifestDigest);
    if (overrideAsset) {
      this.applyLighthouseMeshSlotSwap(root, overrideAsset);
    }

    this.lighthousesGroup.add(root);
    this.lighthouseMeshes.set(lh.id, root);
    if (animate) {
      this.queuePopAnim(root, 1);
      this.spawnBurst(lh.x, 2.2, lh.z, 0xfef08a, 14);
    }
  }

  private mountBoat(boat: BoatEntity, animate = true) {
    const manifestDigest = this.manifestStore.current.slots.boat;
    const overrideAsset = this.findLoadedAssetByDigest(manifestDigest);
    const mesh = overrideAsset
      ? (overrideAsset.template.clone(true) as THREE.Group)
      : buildBoatModel(boat.kind, boat.color);
    const bx = boat.orbitCenterX + Math.cos(boat.angle) * boat.orbitRadius;
    const bz = boat.orbitCenterZ + Math.sin(boat.angle) * boat.orbitRadius;
    mesh.position.set(bx, -0.35, bz);
    mesh.userData = { entityType: 'boat', entityId: boat.id };
    if (overrideAsset) {
      const gpuKey = `glb:${overrideAsset.sha256}`;
      this.gpuPool.acquire(gpuKey, overrideAsset.gpuResources);
      mesh.userData.activeGpuAssetKey = gpuKey;
    }
    this.boatsGroup.add(mesh);
    this.boatMeshes.set(boat.id, mesh);
    if (animate) {
      this.queuePopAnim(mesh, 1);
      this.spawnBurst(bx, 0.3, bz, 0x38bdf8, 10);
    }
  }

  // ---- Shared things: files from the makers, the island and Fraymus City (src/shared)
  private addThing(thing: SharedThing): LoadedGlbAsset {
    const drawn = drawThing(thing.solids);
    // This city is built toy-sized, so a wide building from another world is made smaller to fit a lot here.
    const LOT = 5.5;
    const size = new THREE.Box3().setFromObject(drawn.group).getSize(new THREE.Vector3());
    drawn.group.scale.setScalar(Math.min(1, LOT / Math.max(size.x, size.z, 0.01)));
    const template = new THREE.Group();
    template.add(drawn.group);
    const id = `thing-${thing.id}`;
    const box = new THREE.Box3().setFromObject(drawn.group).getSize(new THREE.Vector3());
    const triangles = Math.round(drawn.triangles);
    const bytes = JSON.stringify(thing.raw).length;
    const fit = { mode: 'height' as const, target: Math.max(0.1, Math.round(box.y * 100) / 100) };
    const asset: LoadedGlbAsset = {
      id, sha256: id, name: thing.name, slot: 'prop', tripoOrientationFix: false,
      template, triangleCount: triangles, bytes, fit,
      finalDimensions: { x: box.x, y: box.y, z: box.z },
      assetRef: { assetId: id, sha256: id, version: '1', role: 'prop', bytes, triangles, sourceTaskId: 'shared-thing', status: 'staged', fit, name: thing.name },
      preflight: {} as LoadedGlbAsset['preflight'],
      gpuResources: collectGpuResources(drawn.group),
    };
    this.loadedGlbAssets.set(asset.id, asset);
    const parts = (thing.raw as { parts?: unknown }).parts;
    if (parts && !Array.isArray(parts)) this.thingParts.set(asset.id, parts as Record<string, unknown>);
    return asset;
  }

  // What the things do: shops sell, balloons fly. See src/shared/systems.ts
  private updateThings(dt: number) {
    const live: LiveThing[] = [];
    this.customPropMeshes.forEach((m) => { if (m.userData.live) live.push(m.userData.live); });
    if (!live.length) return;
    const hour = this.transit.clock.getHours();
    if (hour < this.thingsHour) this.thingsDay += 1;
    this.thingsHour = hour;
    tickThings(live, { hour, day: this.thingsDay, sell: (price) => { this.world.cash += price; } }, dt);
  }

  // First what is in the project, then what this visitor brought in.
  private async openShelf() {
    const repo = repoThings();
    repo.problems.forEach((p) => console.warn(`[things] ${p}`));
    for (const t of repo.things) {
      const asset = this.addThing(t);
      if (t.place) this.mountCustomGlbProp(asset, t.place.x, t.place.z, false, t.place.turn, true);
    }
    try {
      const shelf = await readShelf();
      for (const kept of shelf.assets) {
        if (this.disposed) return;
        try {
          if (kept.kind === 'thing') openThings(kept.data as string, kept.name).things.forEach((t) => this.addThing(t));
          else {
            const asset = await parseGlbArrayBuffer((kept.data as ArrayBuffer).slice(0), kept.name, kept.slot, kept.tripoFix, this.textures);
            asset.id = kept.id;
            // What the owner approved before the reload is still approved, and goes back into its slot.
            const known = this.manifestStore.catalog[asset.sha256];
            if (known) asset.assetRef = { ...asset.assetRef, ...known };
            this.loadedGlbAssets.set(kept.id, asset);
            if (kept.slot !== 'prop' && this.manifestStore.current.slots[kept.slot] === asset.sha256) {
              this.glbOverrides[kept.slot] = kept.id;
              this.applyManifestSlotToWorld(kept.slot);
            }
          }
          this.keptAssets.set(kept.id, kept);
        } catch (err) {
          console.warn(`[shelf] ${kept.name} could not be opened`, err);
        }
      }
      for (const s of shelf.spots) {
        const asset = this.loadedGlbAssets.get(s.assetId);
        if (asset) this.mountCustomGlbProp(asset, s.x, s.z, false, s.turn);
      }
    } catch (err) {
      console.warn('[shelf] This browser does not keep models', err);
    }
    this.shelfReady = true;
    this.emitHudSnapshot();
  }

  private keepShelf() {
    if (!this.shelfReady) return;
    const spots: KeptSpot[] = [];
    this.customPropMeshes.forEach((m) => {
      if (!m.userData.fromProject) spots.push({ assetId: m.userData.assetId, x: m.position.x, z: m.position.z, turn: (m.rotation.y * 180) / Math.PI });
    });
    writeShelf({ version: 1, assets: [...this.keptAssets.values()], spots }).catch(() => {
      this.lastFeedback = 'This browser could not keep that model. It is gone after a reload.';
      this.emitHudSnapshot();
    });
  }

  private importThingText(text: string, fileName: string): LoadedGlbAsset {
    const { things, problems } = openThings(text, fileName);
    if (!things.length) throw new Error(problems.join(' ') || 'There is nothing in that file.');
    things.forEach((t, i) => {
      const id = `thing-${t.id}`;
      if (this.loadedGlbAssets.has(id)) this.removeGlbAsset(id);
      const asset = this.addThing(t);
      this.keptAssets.set(id, { id, name: t.name, slot: 'prop', tripoFix: false, kind: 'thing', data: JSON.stringify(t.raw) });
      // Only things the All-3 spine placed itself stand at their own place; the rest import as before.
      const at = spinePlace(t);
      if (at) this.mountCustomGlbProp(asset, at.x, at.z, true, at.turn);
      else this.mountCustomGlbProp(asset, 3.5 + i * 12, 4.5, true);
      this.activeGlbPropId = id;
    });
    if (things.some((t) => !spinePlace(t))) {
      this.activeTool = 'custom_glb';
      this.playMode = 'build';
    }
    this.lastFeedback = `Brought in ${things.map((t) => t.name).join(', ')}. Click the island to place more.${problems.length ? ` Left out: ${problems.join(' ')}` : ''}`;
    soundEngine.playPromptMagic();
    this.emitHudSnapshot();
    return this.loadedGlbAssets.get(`thing-${things[things.length - 1].id}`)!;
  }

  // Your shops as files the makers and Fraymus City open
  public shopsAsThings(): string {
    return `${JSON.stringify(this.world.shops.map((s) => shopToThing(s)), null, 2)}\n`;
  }

  private mountCustomGlbProp(asset: LoadedGlbAsset, x: number, z: number, animate = true, turn = 0, fromProject = false) {
    const id = this.nextId('glbprop');
    const mesh = asset.template.clone(true) as THREE.Group;
    mesh.position.set(x, groundHeightAt(x, z), z);
    const gpuKey = `glb:${asset.sha256}`;
    this.gpuPool.acquire(gpuKey, asset.gpuResources);
    mesh.userData = {
      entityType: 'custom_glb',
      entityId: id,
      assetId: asset.id,
      activeGpuAssetKey: gpuKey,
      fromProject,
    };
    mesh.rotation.y = (turn * Math.PI) / 180;
    this.customPropsGroup.add(mesh);
    this.customPropMeshes.set(id, mesh);
    const parts = this.thingParts.get(asset.id);
    if (parts) mesh.userData.live = { id, parts, body: mesh.children[0], memory: {} };
    this.keepShelf();
    if (animate) {
      this.queuePopAnim(mesh, 1);
      this.spawnBurst(x, 1.8, z, 0x38bdf8, 12);
    }
  }

  private mountShop(shop: ShopEntity, animate = true) {
    const mesh = buildShopModel(shop, this.textures);
    mesh.position.set(shop.x, groundHeightAt(shop.x, shop.z), shop.z);
    mesh.rotation.y = shop.rotation;
    mesh.userData = { ...mesh.userData, entityType: 'shop', entityId: shop.id };
    this.shopsGroup.add(mesh);
    this.shopMeshes.set(shop.id, mesh);
    if (animate) {
      this.queuePopAnim(mesh, 1);
      this.spawnBurst(shop.x, 1.8, shop.z, 0xf59e0b, 12);
    }
  }

  private mountCitizen(citizen: CitizenEntity, animate = true) {
    const mesh = buildCitizenModel(citizen, this.textures, false);
    mesh.position.set(citizen.x, groundHeightAt(citizen.x, citizen.z), citizen.z);
    mesh.userData = { ...mesh.userData, entityType: 'citizen', entityId: citizen.id };
    this.citizensGroup.add(mesh);
    this.citizenMeshes.set(citizen.id, mesh);
    if (animate) {
      this.queuePopAnim(mesh, 1);
      this.spawnBurst(citizen.x, 1.2, citizen.z, 0x22c55e, 8);
    }
  }

  /** Living City: residents with wallets, jobs and needs, and a town that builds itself. */
  private stepLivingCity() {
    let openLand: ((x: number, z: number, radius: number) => boolean) | null = null;
    const news = this.livingCity.step(
      this.world,
      {
        nodes: this.aiGraph.nodes,
        weather: this.world.atmosphere.weather,
        minuteOfDay: this.transit.clock.minuteOfDay,
        minutesPerSecond: this.transit.clock.syncMode === 'live_wall_mirror' ? 1 / 60 : 0.4,
        lotIsFree: (x, z, radius) => {
          openLand ??= findOpenLand(
            this.scene,
            [this.citizensGroup, this.carsGroup, this.boatsGroup, this.coinsGroup, this.pickupsGroup, this.burstMesh],
            // Off the roads and squares, and no lower than the top of the beach.
            (px, pz) => ['city_lot', 'coast'].includes(getTerrainZone(px, pz)) && groundHeightAt(px, pz) > 0.1,
            groundHeightAt,
          );
          return openLand(x, z, radius);
        },
        newCitizen: (x, z) => createCitizen(this.nextId('cit'), x, z, this.world.citizens.length),
        pace: (id) => {
          const cycle = this.citizenReactions.get(id)?.cycle;
          return cycle === 'SprintPanic' ? 2.15 : cycle === 'CheerWave' ? 0 : 1;
        },
        isWithPlayer: (id) => this.world.citizens.find((c) => c.id === id)?.aiGoal === 'FollowLeader',
      },
      () => (typeof window === 'undefined' ? null : window.localStorage.getItem(LIVING_CITY_STORAGE_KEY)),
    );
    for (const shop of news.shops) this.mountShop(shop, true);
    for (const cit of news.citizens) this.mountCitizen(cit, true);
    if (news.message) this.lastFeedback = news.message;
    for (const cit of this.world.citizens) {
      if (cit.aiGoal !== 'FollowLeader') continue;
      const mesh = this.citizenMeshes.get(cit.id);
      if (mesh) mesh.visible = true;
    }

    const homes = this.livingCity.homes;
    const removeHome = (id: string) => {
      const house = this.townHomes.get(id);
      if (!house) return;
      this.scene.remove(house);
      house.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      this.townHomes.delete(id);
    };
    for (const home of homes) {
      const floors = floorsOf(home);
      const old = this.townHomes.get(home.id);
      if (old && old.userData.floors === floors && old.position.x === home.x && old.position.z === home.z) continue;
      removeHome(home.id);
      const house = buildTownHome(home.id, floors);
      const door = this.livingCity.city?.nodes[home.nodeId];
      house.position.set(home.x, groundHeightAt(home.x, home.z), home.z);
      if (door) house.rotation.y = Math.atan2(door.x - home.x, door.z - home.z);
      house.userData = { floors };
      this.scene.add(house);
      this.townHomes.set(home.id, house);
      this.queuePopAnim(house, 1);
    }
    if (this.townHomes.size > homes.length) {
      const standing = new Set(homes.map((h) => h.id));
      for (const id of [...this.townHomes.keys()]) if (!standing.has(id)) removeHome(id);
    }
  }

  /** Draw a resident where the Living City says they are. Inside a building they are out of sight. */
  private drawResident(cit: CitizenEntity, i: number, dt: number, indoors: boolean) {
    const reaction = this.citizenReactions.get(cit.id);
    if (reaction) {
      reaction.timer -= dt;
      if (reaction.timer <= 0) this.citizenReactions.delete(cit.id);
    }
    const mesh = this.citizenMeshes.get(cit.id);
    if (!mesh) return;
    mesh.visible = !indoors;
    if (indoors) return;
    const cheer = reaction?.cycle === 'CheerWave';
    const panic = reaction?.cycle === 'SprintPanic';
    const moved = Math.hypot(cit.x - mesh.position.x, cit.z - mesh.position.z) > 0.0005;
    const hop = cheer ? Math.abs(Math.sin(this.elapsed * 9.5 + i)) * 0.45 : 0;
    if (moved) mesh.rotation.y = Math.atan2(cit.x - mesh.position.x, cit.z - mesh.position.z);
    mesh.position.set(cit.x, groundHeightAt(cit.x, cit.z) + hop, cit.z);
    const swing = moved && !cheer ? Math.sin(this.elapsed * (panic ? 13.5 : 6.5) + i * 1.7) * (panic ? 0.9 : 0.55) : 0;
    (mesh.userData.legL as THREE.Mesh).rotation.x = swing;
    (mesh.userData.legR as THREE.Mesh).rotation.x = -swing;
    const lift = cheer ? -2.6 + Math.sin(this.elapsed * 12 + i) * 0.35 : panic ? -1.9 : 0;
    (mesh.userData.armL as THREE.Mesh).rotation.x = lift - swing * 0.7;
    (mesh.userData.armR as THREE.Mesh).rotation.x = lift + swing * 0.7;

    const gem = mesh.userData.plumbob as THREE.Mesh;
    gem.visible = panic || i < 2 || (this.selectedRef?.type === 'citizen' && this.selectedRef.id === cit.id);
    if (gem.visible) {
      gem.rotation.y += dt * 2.2;
      gem.position.y = 2.15 + Math.sin(this.elapsed * 3 + i) * 0.07;
      const color = panic ? 0xf97316 : cit.needs.mood >= 65 ? 0x22c55e : cit.needs.mood >= 38 ? 0xf59e0b : 0xef4444;
      const mat = mesh.userData.plumbobMat as THREE.MeshStandardMaterial;
      mat.color.setHex(color);
      mat.emissive.setHex(color);
    }
  }

  private mountCar(car: CarEntity, animate = true) {
    const mesh = buildCarModel(car, this.textures);
    mesh.position.set(car.x, groundHeightAt(car.x, car.z) + 0.04, car.z);
    mesh.rotation.y = car.heading;
    mesh.userData = { entityType: 'car', entityId: car.id };
    this.carsGroup.add(mesh);
    this.carMeshes.set(car.id, mesh);
    if (animate) {
      this.queuePopAnim(mesh, 1);
      this.spawnBurst(car.x, 0.9, car.z, 0xf97316, 10);
    }
  }

  private mountMarioProp(prop: MarioPropEntity, animate = true) {
    // Crab pots and lanterns stand on the ground, also in saves from when these floated at 2.8.
    if (prop.kind === 'question_block') prop.y = groundHeightAt(prop.x, prop.z);
    const mesh = buildMarioPropModel(prop, this.textures);
    mesh.position.set(prop.x, prop.y, prop.z);
    mesh.userData = { ...mesh.userData, entityType: 'mario', entityId: prop.id };
    this.marioGroup.add(mesh);
    this.marioMeshes.set(prop.id, mesh);
    if (animate) {
      this.queuePopAnim(mesh, 1);
      this.spawnBurst(prop.x, prop.y + 0.8, prop.z, 0x22c55e, 10);
    }
  }

  private mountCoin(coin: CoinEntity) {
    const mesh = buildCoinModel();
    mesh.position.set(coin.x, coin.y, coin.z);
    mesh.visible = !coin.collected;
    this.coinsGroup.add(mesh);
    this.coinMeshes.set(coin.id, mesh);
  }

  private mountPickup(pickup: PickupEntity) {
    const mesh = buildPickupModel(pickup.kind, pickup.colorHex);
    mesh.position.set(pickup.x, pickup.y, pickup.z);
    mesh.visible = pickup.enabled;
    this.pickupsGroup.add(mesh);
    this.pickupMeshes.set(pickup.id, mesh);
  }

  private spawnShockwave(x: number, y: number, z: number, colorHex: number, maxScale = 5.5) {
    const mesh = buildExplosionWaveModel(colorHex);
    mesh.position.set(x, y + 0.12, z);
    mesh.scale.setScalar(0.35);
    this.fxGroup.add(mesh);
    this.shockwaves.push({ mesh, age: 0, maxAge: 0.45, maxScale });
  }

  private spawnTracerBeam(start: THREE.Vector3, end: THREE.Vector3, colorHex = 0x38bdf8) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.fxGroup.add(line);
    this.beams.push({ line, age: 0, maxAge: 0.2 });
  }

  private rebuildTreesForSeason() {
    this.clearGroup(this.treesGroup, this.treeMeshes);
    this.world.trees.forEach((t) => this.mountTree(t, false));
  }

  private applyAtmosphereVisuals(rebuildTrees = false) {
    const focusX = this.playMode === 'roam' ? this.playerPos.x : this.controls.target.x;
    const blended = resolveBlendedClimate(focusX, this.cityClimates);
    this.activeCityId = blended.dominantCityId;
    this.activeTemperatureC = blended.temperatureC;
    this.activeClimateBlend = blended.blendToFrostspire;

    const weather = blended.effectiveWeather;
    const timeOfDay = blended.effectiveTimeOfDay;
    const season = blended.effectiveSeason;
    this.world.atmosphere = { weather, timeOfDay, season };

    // Sky, Fog, Sun & Hemisphere palette by Time of Day + Weather + Regional City Biome
    let skyHex = 0x8cc9f0;
    let sunIntensity = 1.85;
    let hemiInt = 0.85;
    let fogDensity = 0.0052;
    let lampEmissive = 0.25;
    let beamOpacity = 0.14;

    if (timeOfDay === 'dawn') {
      skyHex = 0xf5b79c;
      sunIntensity = 1.5;
      hemiInt = 0.78;
      lampEmissive = 0.75;
      beamOpacity = 0.26;
    } else if (timeOfDay === 'sunset') {
      skyHex = 0xd97352;
      sunIntensity = 2.05;
      hemiInt = 0.62;
      fogDensity = 0.0062;
      lampEmissive = 1.65;
      beamOpacity = 0.42;
    } else if (timeOfDay === 'night') {
      skyHex = 0x0f1a2e;
      sunIntensity = 0.55;
      hemiInt = 0.62;
      fogDensity = 0.0085;
      lampEmissive = 2.1;
      beamOpacity = 0.45;
    }

    if (weather === 'rain') {
      _colorA.setHex(skyHex).lerp(_colorB.setHex(0x64748b), 0.52);
      skyHex = _colorA.getHex();
      sunIntensity *= 0.65;
      fogDensity = 0.0095;
      lampEmissive = Math.max(lampEmissive, 1.1);
    } else if (weather === 'storm') {
      _colorA.setHex(skyHex).lerp(_colorB.setHex(0x1e293b), 0.68);
      skyHex = _colorA.getHex();
      sunIntensity *= 0.45;
      fogDensity = 0.0115;
      lampEmissive = Math.max(lampEmissive, 1.85);
      beamOpacity = Math.max(beamOpacity, 0.42);
    } else if (weather === 'fog') {
      _colorA.setHex(skyHex).lerp(_colorB.setHex(0xcbd5e1), 0.58);
      skyHex = _colorA.getHex();
      fogDensity = 0.0165;
      beamOpacity = Math.max(beamOpacity, 0.38);
    } else if (weather === 'snow') {
      _colorA.setHex(skyHex).lerp(_colorB.setHex(0xdbeafe), 0.48);
      skyHex = _colorA.getHex();
      fogDensity = 0.0078;
      lampEmissive = Math.max(lampEmissive, 0.75);
    }

    this.scene.background = new THREE.Color(skyHex);
    this.fog.color.setHex(skyHex);
    this.fog.density = fogDensity;

    // Trigger smooth OpenRW Weather::interpolate() transition + 24-hour clock target
    const targetCond = mapAppWeatherToCondition(weather);
    if (targetCond !== this.nextWeatherCond) {
      this.prevWeatherCond = this.nextWeatherCond;
      this.nextWeatherCond = targetCond;
      this.weatherBlendAlpha = 0;
    }
    this.targetClockHours = mapTimeOfDayToHour(timeOfDay);
    this.syncInterpolatedWeatherVisuals();

    this.sunLight.intensity = sunIntensity;
    this.hemiLight.intensity = hemiInt;

    // Update streetlamps & windows across Harborblock, Bridge, Frostspire, and Oakland Estuary
    this.envRefs.lampBulbs.forEach((m) => {
      m.emissiveIntensity = lampEmissive;
    });
    this.secondCityRefs.lampBulbs.forEach((m) => {
      m.emissiveIntensity = Math.max(lampEmissive, 0.55);
    });
    this.oaklandRefs.lampBulbs.forEach((m) => {
      m.emissiveIntensity = Math.max(lampEmissive, 0.65);
    });
    this.bridgeRefs.lampBulbs.forEach((m) => {
      m.emissiveIntensity = Math.max(lampEmissive, 0.55);
    });

    // Update lighthouse beacon visibility
    this.lighthouseMeshes.forEach((lh) => {
      const mat = lh.userData.beamMat as THREE.MeshBasicMaterial | undefined;
      if (mat) mat.opacity = beamOpacity;
    });

    // Rainbow arc anchored over active city
    this.envRefs.rainbowMesh.visible = weather === 'rainbow';
    this.envRefs.rainbowMesh.position.x = this.activeCityId === 'frostspire' ? FROSTSPIRE_CENTER_X : 0;

    // Precipitation visibility & appearance
    const hasPrecip = weather === 'rain' || weather === 'storm' || weather === 'snow';
    this.precipMesh.visible = hasPrecip;
    const precipMat = this.precipMesh.material as THREE.MeshBasicMaterial;
    if (weather === 'snow') {
      precipMat.color.setHex(0xf8fafc);
      precipMat.opacity = 0.88;
    } else {
      precipMat.color.setHex(0xbae6fd);
      precipMat.opacity = 0.62;
    }

    // Independent per-city ground seasonal tint:
    // Harborblock Bay reflects its own climate season; Frostspire reflects its alpine climate season!
    const hbSeason = this.cityClimates.harborblock.season;
    const hbGrassHex =
      hbSeason === 'winter'
        ? 0xdde8f2
        : hbSeason === 'autumn'
          ? 0xa18647
          : hbSeason === 'sakura'
            ? 0x6ea35c
            : 0x5c9452;
    this.envRefs.grassMeshes.forEach((m) => {
      (m.material as THREE.MeshStandardMaterial).color.setHex(hbGrassHex);
    });

    const fsSeason = this.cityClimates.frostspire.season;
    const fsGroundHex =
      fsSeason === 'summer'
        ? 0x6d9878
        : fsSeason === 'autumn'
          ? 0x9c8862
          : fsSeason === 'sakura' || fsSeason === 'spring'
            ? 0x93b89c
            : 0xe2eef8;
    this.secondCityRefs.snowCapMeshes.forEach((m) => {
      (m.material as THREE.MeshStandardMaterial).color.setHex(fsGroundHex);
    });

    // Regional ocean tint & dynamic sunset/night water reflection shader emissives
    const baseWaterHex =
      weather === 'storm'
        ? 0x0f3b52
        : timeOfDay === 'sunset'
          ? 0x1d5f7a
          : timeOfDay === 'night'
            ? 0x0a2540
            : WORLD_CITIES.harborblock.waterHex;
    _colorA.setHex(baseWaterHex).lerp(_colorB.setHex(WORLD_CITIES.frostspire.waterHex), this.activeClimateBlend * 0.65);
    const waterMat = this.envRefs.waterMesh.material as THREE.MeshStandardMaterial;
    waterMat.color.copy(_colorA);

    if (timeOfDay === 'sunset') {
      waterMat.emissive.setHex(0xd97352);
      waterMat.emissiveIntensity = 0.45;
      waterMat.roughness = 0.12;
      waterMat.metalness = 0.55;
    } else if (timeOfDay === 'night') {
      waterMat.emissive.setHex(0x0a2540);
      waterMat.emissiveIntensity = 0.55;
      waterMat.roughness = 0.10;
      waterMat.metalness = 0.65;
    } else {
      waterMat.emissive.setHex(0x0284c7);
      waterMat.emissiveIntensity = 0.15;
      waterMat.roughness = 0.15;
      waterMat.metalness = 0.45;
    }

    if (rebuildTrees) {
      this.rebuildTreesForSeason();
    }
  }

  private syncInterpolatedWeatherVisuals() {
    if (this.campaign.isInUnderGrid()) {
      this.fog.color.setHex(0x060b14);
      this.fog.density = 0.022;
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.setHex(0x060b14);
      } else {
        this.scene.background = new THREE.Color(0x060b14);
      }
      this.sunLight.intensity = 0.06;
      this.hemiLight.intensity = 0.24;
      this.precipMesh.visible = false;
      return;
    }
    const entry = interpolateWeatherTable(
      this.weatherTable,
      this.prevWeatherCond,
      this.nextWeatherCond,
      this.weatherBlendAlpha,
      this.clockHours,
    );

    const focusX = this.playMode === 'roam' ? this.playerPos.x : this.controls.target.x;
    const blended = resolveBlendedClimate(focusX, this.cityClimates);
    const [tintR, tintG, tintB] = blended.skyTintRgb;

    const topR = Math.min(1, entry.skyTopColor[0] * tintR);
    const topG = Math.min(1, entry.skyTopColor[1] * tintG);
    const topB = Math.min(1, entry.skyTopColor[2] * tintB);
    const botR = Math.min(1, entry.skyBottomColor[0] * tintR);
    const botG = Math.min(1, entry.skyBottomColor[1] * tintG);
    const botB = Math.min(1, entry.skyBottomColor[2] * tintB);
    const [ambR, ambG, ambB] = entry.ambientColor;
    const [dirR, dirG, dirB] = entry.directLightColor;
    const [coreR, coreG, coreB] = entry.sunCoreColor;
    const [corR, corG, corB] = entry.sunCoronaColor;

    this.envRefs.skyUniforms.topColor.value.setRGB(topR, topG, topB);
    this.envRefs.skyUniforms.bottomColor.value.setRGB(botR, botG, botB);
    this.fog.color.setRGB(botR, botG, botB);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setRGB(botR, botG, botB);
    }

    this.sunLight.color.setRGB(dirR * tintR, dirG * tintG, Math.min(1, dirB * tintB));
    this.hemiLight.color.setRGB(ambR * tintR, ambG * tintG, Math.min(1, ambB * tintB));

    // Anchor sun light & shadow box smoothly around active city so shadows stay crisp in both cities
    const cityCenterX = this.activeCityId === 'frostspire' ? FROSTSPIRE_CENTER_X : 0;
    const sunAngle = ((this.clockHours - 6) / 12) * Math.PI;
    const arcY = Math.sin(sunAngle) * 58;
    const clampedY = Math.max(12, Math.abs(arcY));
    const arcX = Math.cos(sunAngle) * 66;
    const arcZ = -28;
    this.sunLight.position.set(cityCenterX + arcX * 0.55, Math.max(16, clampedY * 0.72), arcZ * -0.7);
    this.sunLight.target.position.set(cityCenterX, 0, 0);
    this.sunLight.target.updateMatrixWorld();
    this.envRefs.sunOrb.group.position.set(38 + arcX, clampedY, arcZ);
    this.envRefs.sunOrb.coreMat.color.setRGB(coreR, coreG, coreB);
    this.envRefs.sunOrb.coronaMat.color.setRGB(corR, corG, corB);
    this.envRefs.sunOrb.coronaMat.opacity = Math.max(0.14, Math.min(0.5, entry.sunBrightness * 0.28));
  }

  // --- Public API for React HUD ---

  public setPhase(next: GamePhase) {
    this.phase = next;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = next;
    }
    this.clearInputs();
    if (next === 'paused') {
      soundEngine.pauseAllSounds();
    } else {
      soundEngine.resumeAllSounds();
    }
    this.logger.info('Engine', `Phase transitioned to ${next}`);
    if (next === 'playing') {
      this.controls.enabled = this.playMode !== 'roam';
      // Gently reset camera to clean playable vantage if coming from title
      if (this.playMode !== 'roam') {
        this.camera.position.set(38, 26, 38);
        this.controls.target.set(3, 1.5, 0);
        this.controls.update();
      }
    } else {
      this.controls.enabled = false;
    }
    this.emitHudSnapshot();
  }

  public startActOne() {
    this.playMode = 'roam';
    this.selectedRef = null;
    this.drivingCarId = null;
    this.playerMesh.visible = true;
    this.campaign.setInUnderGrid(false);

    // Step off the Harborblock East Ferry Pier looking west toward the Plaza & Town Square
    const startX = 13.8;
    const startZ = 4.6;
    const startY = groundHeightAt(startX, startZ);
    this.playerPos.set(startX, startY, startZ);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = -Math.PI * 0.58;
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;

    // Position third-person street-level camera right behind the newcomer
    this.camera.position.set(startX + 9.5, startY + 6.4, startZ + 9.2);
    this.camera.lookAt(startX - 4.0, startY + 1.5, startZ - 1.2);

    this.phase = 'playing';
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'playing';
    }
    this.controls.enabled = false;
    this.ghostCursor.visible = false;
    this.clearInputs();
    soundEngine.resumeAllSounds();

    if (!this.campaign.hasColdOpenFired()) {
      this.coldOpenTimer = 0.25;
    }
    this.lastFeedback = 'Act I: Stepped off the East Ferry Pier at golden hour. Mateo is calling your FrayPhone...';
    this.applyAtmosphereVisuals(false);
    this.emitHudSnapshot();
  }

  public answerColdOpenCall() {
    const res = this.campaign.answerIncomingCall();
    if (res.rewardCash > 0) this.world.cash += res.rewardCash;
    if (res.rewardShells > 0) this.world.coins += res.rewardShells;
    this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z, 0xf59e0b, 14);
    soundEngine.playCoin();
    this.lastFeedback = res.summary;
    this.emitHudSnapshot();
  }

  public dismissColdOpenCall() {
    this.campaign.dismissIncomingCall();
    this.emitHudSnapshot();
  }

  public enterUnderGrid(fromPipeId?: string) {
    if (!this.campaign.isInUnderGrid()) {
      this.underGridReturnPos = { x: this.playerPos.x, z: this.playerPos.z };
    }
    this.underGridEntryPipeId = fromPipeId ?? this.underGridEntryPipeId;
    this.drivingCarId = null;
    this.playerMesh.visible = true;
    this.playMode = 'roam';
    this.controls.enabled = false;
    this.ghostCursor.visible = false;

    const discovery = this.campaign.setInUnderGrid(true);
    if (discovery.stepRewardCash > 0) this.world.cash += discovery.stepRewardCash;
    if (discovery.stepRewardShells > 0) this.world.coins += discovery.stepRewardShells;

    this.playerPos.set(0, UNDER_GRID_Y, 4.2);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    this.facingLandmarkId = null;
    this.facingLandmarkName = null;
    this.warpCooldown = 1.0;

    // Snap tight noir camera cleanly inside the vault in front of the Exit Tunnel arch
    this.camera.position.set(0, UNDER_GRID_Y + 3.8, 7.1);
    this.camera.lookAt(0, UNDER_GRID_Y + 1.8, -5.5);

    this.syncInterpolatedWeatherVisuals();
    soundEngine.playWarpPipe();
    this.spawnBurst(0, UNDER_GRID_Y + 1.2, 6.2, 0x2dd4bf, 18);
    this.lastFeedback = discovery.newlyDiscovered
      ? `Discovered THE UNDER-GRID beneath Harborblock Bay! (+$${discovery.stepRewardCash} & +${discovery.stepRewardShells} Shells) Inspect glowing terminals [E].`
      : 'Entered The Under-Grid Subterranean Vault. Walk to a Signal Terminal or Surface Exit [E].';
    this.emitHudSnapshot();
  }

  public exitUnderGrid() {
    this.campaign.setInUnderGrid(false);
    this.nearUnderGridTerminalId = null;
    this.nearUnderGridExit = false;

    // Surface in an unobstructed open street promenade (never backing camera into the teal-domed harbor structure)
    const pipes = this.world.marioProps.filter((p) => p.kind === 'warp_pipe');
    let destX = 0;
    let destZ = 6.8;
    let destLabel = 'Harborblock Waterfront';
    if (pipes.length >= 2 && this.underGridEntryPipeId) {
      const idx = pipes.findIndex((p) => p.id === this.underGridEntryPipeId);
      const paired = pipes[(Math.max(0, idx) + 1) % pipes.length];
      const pairedCity = getCityAtPoint(paired.x, paired.z);
      destLabel = WORLD_CITIES[pairedCity].name;
      if (pairedCity === 'harborblock') {
        destX = 0;
        destZ = 6.8;
      } else {
        destX = paired.x;
        destZ = paired.z + 3.8;
      }
    }
    this.underGridEntryPipeId = null;

    const surfaceY = groundHeightAt(destX, destZ);
    this.playerPos.set(destX, surfaceY + 0.5, destZ);
    this.playerVel.set(0, 3.6, 0);
    this.playerYaw = Math.PI;
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    this.warpCooldown = 1.1;

    // Frame cleanly over open Harborblock plaza with zero foreground occlusion
    this.camera.position.set(destX, surfaceY + 7.2, destZ + 10.6);
    this.camera.lookAt(destX, surfaceY + 1.4, destZ - 2.0);
    this.controls.target.set(destX, surfaceY + 1.4, destZ);
    this.controls.update();

    this.activeChamber = 'overworld';
    this.applyAtmosphereVisuals(false);
    soundEngine.playWarpPipe();
    this.spawnBurst(destX, surfaceY + 1.5, destZ, 0x5eead4, 16);
    this.lastFeedback = `Surfaced via Harbor Tunnel into ${destLabel}!`;
    this.emitHudSnapshot();
  }

  public enterChamber(id: Exclude<InteriorChamberId, 'overworld'>) {
    if (id === 'under_grid') {
      this.activeChamber = 'under_grid';
      this.enterUnderGrid();
      return;
    }
    const cfg = INTERIOR_CHAMBERS[id];
    if (!cfg) return;

    if (this.activeChamber === 'overworld') {
      this.chamberReturnPos = { x: this.playerPos.x, z: this.playerPos.z };
    }
    if (this.campaign.isInUnderGrid()) {
      this.campaign.setInUnderGrid(false);
    }
    this.drivingCarId = null;
    this.playerMesh.visible = true;
    this.playMode = 'roam';
    this.controls.enabled = false;
    this.ghostCursor.visible = false;
    this.activeChamber = id;

    this.playerPos.set(cfg.spawnX, cfg.floorY, cfg.spawnZ);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;

    this.camera.position.set(cfg.centerX, cfg.floorY + 3.9, cfg.spawnZ + 3.6);
    this.camera.lookAt(cfg.centerX, cfg.floorY + 1.7, cfg.centerZ - 2.4);

    soundEngine.playPlace();
    this.livingMemory.recordEpisode(
      id === 'coop_apartment' ? 'mateo-quispe-mamani' : id === 'polytechnic_lab' ? 'ezra-morales-kwan' : 'nyx-sato',
      'owner',
      `Stepped inside ${cfg.label}.`,
      false,
    );
    this.lastFeedback = `Entered ${cfg.label}. Walk around, use Desk/Bed controls, or press [E] to exit.`;
    this.emitHudSnapshot();
  }

  public exitChamber() {
    if (this.activeChamber === 'under_grid' || this.campaign.isInUnderGrid()) {
      this.activeChamber = 'overworld';
      this.exitUnderGrid();
      return;
    }
    if (this.activeChamber === 'overworld') return;

    const prevId = this.activeChamber;
    const cfg = INTERIOR_CHAMBERS[prevId];
    this.activeChamber = 'overworld';

    const destX = cfg ? cfg.doorX + 1.4 : this.chamberReturnPos.x;
    const destZ = cfg ? cfg.doorZ + 1.4 : this.chamberReturnPos.z;
    const surfaceY = groundHeightAt(destX, destZ);
    this.playerPos.set(destX, surfaceY + 0.1, destZ);
    this.playerVel.set(0, 0, 0);
    this.playerMesh.position.copy(this.playerPos);
    this.camera.position.set(destX + 7.5, surfaceY + 5.8, destZ + 8.5);
    this.camera.lookAt(destX, surfaceY + 1.4, destZ);

    soundEngine.playPlace();
    this.lastFeedback = `Stepped back onto Harborblock Street from ${cfg?.label ?? 'Interior'}.`;
    this.emitHudSnapshot();
  }

  public sleepToDawnInApartment() {
    const settlement = this.screenwriter.settleDailySleepCycle();
    this.world.cash = Math.max(0, this.world.cash + settlement.netDelta);
    this.world.atmosphere.timeOfDay = 'dawn';
    this.clockHours = 6.0;
    this.applyAtmosphereVisuals(false);

    const sleepPass = this.livingMemory.runSleepPass();
    soundEngine.playPromptMagic();
    this.lastFeedback = `${settlement.summary} ${sleepPass.summary}`;
    this.emitHudSnapshot();
  }

  public toggleCommonsRideDriver() {
    if (this.activeChamber !== 'overworld') {
      this.exitChamber();
    }
    this.playMode = 'roam';
    this.controls.enabled = false;
    if (!this.drivingCarId && this.world.cars.length > 0) {
      this.enterCar(this.world.cars[0].id);
    }
    const res = this.commonsRide.toggleDriverOnline();
    if (res.online) {
      soundEngine.playCoin();
      this.lastFeedback = res.summary;
    } else {
      this.rideBeaconMesh.visible = false;
      this.lastFeedback = res.summary;
    }
    this.emitHudSnapshot();
  }

  public hailPassengerChauffeur(routeIndex: number) {
    if (this.activeChamber !== 'overworld') this.exitChamber();
    this.playMode = 'roam';
    this.controls.enabled = false;
    if (this.drivingCarId) this.exitCar();
    const cost = 18;
    if (this.world.cash < cost) {
      this.lastFeedback = `Need $${cost} CR for a CommonsRide Chauffeur trip.`;
      this.emitHudSnapshot();
      return;
    }
    const route = RIDE_ROUTES[Math.abs(routeIndex) % RIDE_ROUTES.length];
    this.world.cash -= cost;
    this.commonsRide.startPassengerChauffeur(route.dropoffName, route.dropoffX, route.dropoffZ);
    const destY = groundHeightAt(route.dropoffX, route.dropoffZ);
    this.playerPos.set(route.dropoffX, destY + 0.1, route.dropoffZ);
    this.playerMesh.position.copy(this.playerPos);
    this.camera.position.set(route.dropoffX + 8.5, destY + 6.2, route.dropoffZ + 9.2);
    this.camera.lookAt(route.dropoffX, destY + 1.4, route.dropoffZ);
    this.commonsRide.finishPassengerChauffeur();
    soundEngine.playHorn();
    this.lastFeedback = `CommonsRide Chauffeur dropped you at ${route.dropoffName} (-$${cost} CR)!`;
    this.emitHudSnapshot();
  }

  public playBoardwalkGame(game: 'lucky_wheel' | 'ring_toss' | 'riverboat_blackjack', wager: number) {
    const res = this.duetBoardwalk.playGame(game, wager, this.world.cash);
    if (!res.ok || !res.result) {
      this.lastFeedback = res.error ?? 'Not enough credits to play.';
      this.emitHudSnapshot();
      return;
    }
    this.world.cash = Math.max(0, this.world.cash + res.result.netDelta);
    if (res.result.netDelta > 0) {
      soundEngine.playCoin();
      this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.8, this.playerPos.z, 0xfacc15, 16);
    } else {
      soundEngine.playPlace();
    }
    this.livingMemory.recordEpisode('june-mott', 'owner', `Played ${game} on the Boardwalk (${res.result.headline}).`, false);
    this.lastFeedback = res.result.headline;
    this.emitHudSnapshot();
  }

  public interceptMarcusSkim() {
    const res = this.duetBoardwalk.interceptMarcusSkim();
    if (!res.ok) {
      this.lastFeedback = res.summary;
      this.emitHudSnapshot();
      return;
    }
    this.world.cash += res.bountyCash;
    this.world.coins += 2;
    soundEngine.playPromptMagic();
    this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.8, this.playerPos.z, 0x22c55e, 18);
    this.livingMemory.recordEpisode('june-mott', 'owner', `Intercepted Marcus Vane's Escrow Skim (+$${res.bountyCash}).`, true);
    this.lastFeedback = res.summary;
    this.emitHudSnapshot();
  }

  public voteRealityImmunity(castId: CastId) {
    this.agentBusy.voteRealityImmunity(castId);
    const member = this.screenwriter.getCastMember(castId);
    soundEngine.playCoin();
    this.lastFeedback = `Voted to protect ${member?.shortName ?? castId} on CH 2 The Commons House!`;
    this.emitHudSnapshot();
  }

  public resolveRealityEpisode() {
    const res = this.agentBusy.resolveRealityEpisode();
    this.screenwriter.addAutoSocialPost({
      authorId: res.winnerId,
      authorName: this.screenwriter.getCastMember(res.winnerId)?.fullName ?? res.winnerId,
      accentHex: '#f43f5e',
      district: 'CH 2 Commons House',
      caption: res.summary,
    });
    soundEngine.playPromptMagic();
    this.lastFeedback = res.summary;
    this.emitHudSnapshot();
  }

  public swapPersonaProfession(slug: GeniusPersonaSlug, profession: ProfessionCardId) {
    const card = this.livingMemory.swapProfession(slug, profession);
    soundEngine.playPlace();
    this.lastFeedback = `Equipped ${card.label} profession card on ${slug}.`;
    this.emitHudSnapshot();
  }

  public recordLivingEpisode(slug: GeniusPersonaSlug, text: string, isAnchor = false) {
    this.livingMemory.recordEpisode(slug, 'owner', text, isAnchor);
    soundEngine.playCoin();
    this.lastFeedback = `Logged hash-chained memory episode for ${slug}.`;
    this.emitHudSnapshot();
  }

  public runLivingMemorySleepPass() {
    const res = this.livingMemory.runSleepPass();
    soundEngine.playPromptMagic();
    this.lastFeedback = res.summary;
    this.emitHudSnapshot();
  }

  public runScrutinyCouncil(subject: string) {
    const verdict = this.livingMemory.runCouncilReview(subject);
    soundEngine.playPromptMagic();
    this.lastFeedback = `Scrutiny Council Verdict (${verdict.score}/100): ${verdict.approved ? 'APPROVED' : 'REVISE'}`;
    this.emitHudSnapshot();
  }

  private formatSkillsSummary(skills?: CrossWorldSkills): string | undefined {
    if (!skills) return undefined;
    const entries = Object.entries(skills).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1]),
    );
    if (entries.length === 0) return undefined;
    return entries.map(([key, val]) => `${key} ${val}`).join(', ');
  }

  public exportTravelPacket(): { packet: CommonwealthTravelPacket; hash: string } {
    const campSnap = this.campaign.getSnapshot(
      this.screenwriter.getSnapshot().cast,
      this.world.cash,
      this.world.coins,
    );
    const transitSnap = this.transit.getSnapshot(this.world.atmosphere.weather);
    const exactMinute = Math.round(transitSnap.minuteOfDay * 100) / 100;
    const krSnap = this.keepReceipt.getSnapshot();
    const { packet, hash } = this.duetBoardwalk.createTravelPacket({
      walletCredits: 0,
      glowingShells: 0,
      timeOfDay: this.world.atmosphere.timeOfDay,
      weather: this.world.atmosphere.weather,
      clockMinute: Math.round(transitSnap.minuteOfDay),
      minuteOfDay: exactMinute,
      actNumber: campSnap.act,
      skyEntropyLevel: campSnap.skyEntropyLevel,
      installedApps: this.screenwriter.getSnapshot().frayApps.map((a) => a.uri),
      extras: { keepYourReceipt: receiptExtras(krSnap.receipts, krSnap.newcomerName) },
      extraFields: {
        cartoonTrace: {
          newcomerName: krSnap.newcomerName,
          dayNumber: krSnap.dayNumber,
          hasKey14: krSnap.hasKey14,
          sightingsLogged: krSnap.sightingsLogged,
          mode: krSnap.cartoonYou.mode,
        },
      },
    });
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(DUET_TRAVEL_STORAGE_KEY, JSON.stringify(packet));
      } catch {
        // ignore storage quota
      }
    }
    this.lastFeedback = `Exported Mainland Ferry Travel Pass (local purse ${Math.round(this.world.cash)} CR and ${Math.round(this.world.coins)} Shells remain here, Chronos ${transitSnap.formattedTime})!`;
    this.emitHudSnapshot();
    return { packet, hash };
  }

  public registerApprovedDestination(
    worldId: CrossWorldId,
    baseUrl: string,
  ): { ok: boolean; error?: string } {
    const ok = this.duetBoardwalk.registerApprovedDestination(worldId, baseUrl);
    const error = ok
      ? undefined
      : 'Rejected destination URL — use an explicit https:// or http://localhost origin.';
    this.lastFeedback = ok
      ? `Approved destination registered for ${worldId.replace(/_/g, ' ')}.`
      : error!;
    this.emitHudSnapshot();
    return { ok, error };
  }

  public departCrossWorldFerry(
    destinationWorld: CrossWorldId,
    holderName?: string,
    travelId?: string,
  ): {
    ok: boolean;
    receipt?: FerryCrossingReceipt;
    navigationUrl?: string;
    idempotentReplay?: boolean;
    error?: string;
  } {
    const campSnap = this.campaign.getSnapshot(
      this.screenwriter.getSnapshot().cast,
      this.world.cash,
      this.world.coins,
    );
    const transitSnap = this.transit.getSnapshot(this.world.atmosphere.weather);
    const exactMinute = Math.round(transitSnap.minuteOfDay * 100) / 100;
    const krSnap = this.keepReceipt.getSnapshot();
    const res = this.duetBoardwalk.departOnCrossWorldFerry({
      destinationWorld,
      holderName,
      travelId,
      backUrl: typeof window !== 'undefined' ? localPassportReturnUrl(window.location.href) ?? undefined : undefined,
      playerCash: this.world.cash,
      glowingShells: this.world.coins,
      timeOfDay: this.world.atmosphere.timeOfDay,
      weather: this.world.atmosphere.weather,
      clockMinute: Math.round(transitSnap.minuteOfDay),
      minuteOfDay: exactMinute,
      actNumber: campSnap.act,
      skyEntropyLevel: campSnap.skyEntropyLevel,
      installedApps: this.screenwriter.getSnapshot().frayApps.map((a) => a.uri),
      extras: { keepYourReceipt: receiptExtras(krSnap.receipts, krSnap.newcomerName) },
      extraFields: {
        cartoonTrace: {
          newcomerName: krSnap.newcomerName,
          dayNumber: krSnap.dayNumber,
          hasKey14: krSnap.hasKey14,
          sightingsLogged: krSnap.sightingsLogged,
          mode: krSnap.cartoonYou.mode,
        },
      },
      freeTransitActive: transitSnap.freeTransitActive,
    });
    if (!res.ok || !res.receipt || (!res.idempotentReplay && !res.packet)) {
      this.lastFeedback = res.error ?? 'Unable to stamp Cross-World Ferry Passport.';
      this.emitHudSnapshot();
      return { ok: false, error: res.error };
    }

    // Only deduct fare on initial validated departure (idempotent retries charge 0 CR)
    if (res.fareCharged > 0) {
      this.world.cash = Math.max(0, this.world.cash - res.fareCharged);
    }
    if (typeof window !== 'undefined' && res.packet) {
      try {
        window.localStorage.setItem(DUET_TRAVEL_STORAGE_KEY, JSON.stringify(res.packet));
      } catch {
        // ignore storage quota
      }
    }
    if (!res.idempotentReplay && res.packet) {
      this.personalPhone.recordFerryPassportSms({
        kind: 'departure',
        holderName: res.receipt.holderName,
        worldName: destinationWorld,
        farePaid: res.fareCharged,
        ferryAccount: res.ferryAccount,
        walletCredits: res.receipt.walletAfterFare,
        timeLabel: transitSnap.formattedTime,
        passportId: res.receipt.passportId,
        skillsSummary: this.formatSkillsSummary(res.packet.skills),
      });
      this.persistPersonalPhone();
      soundEngine.playCoin();
      this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.6, this.playerPos.z, 0x38bdf8, 14);
    }
    this.lastFeedback = res.idempotentReplay
      ? `Passport already stamped (idempotent ${res.receipt.travelId}) — 0 extra CR charged. Verified departure link ready.`
      : `Cross-World Ferry Passport stamped for ${destinationWorld.replace(/_/g, ' ')} (-$${res.fareCharged} CR -> ${res.ferryAccount}) — receipt sent to FrayPhone [U]!`;
    this.emitHudSnapshot();
    return {
      ok: true,
      receipt: res.receipt,
      navigationUrl: res.navigationUrl,
      idempotentReplay: res.idempotentReplay,
    };
  }

  public importTravelPacket(rawHashOrJson: string): boolean {
    const parsed = decodeTravelPacketHash(rawHashOrJson, {
      approvedBackOrigins: this.duetBoardwalk.getApprovedBackOrigins(),
      seenNonces: this.duetBoardwalk.seenPassportNonces,
    });
    if (!parsed) {
      this.lastFeedback = "That passport didn't work. It may be damaged, too big, changed after it was stamped, or already used here.";
      this.emitHudSnapshot();
      return false;
    }
    this.duetBoardwalk.recordImportedPassport(parsed);

    // Zero-trust rule: NEVER inflate local wallet cash or shells from untrusted URL-supplied credits.
    // Local purse remains authoritative; URL-supplied credits are recorded strictly as an unverified declaration.
    this.world.atmosphere.timeOfDay = parsed.timeOfDay;
    this.world.atmosphere.weather = parsed.weather;
    if (this.cityClimates[this.activeCityId]) {
      this.cityClimates[this.activeCityId].weather = parsed.weather;
      this.cityClimates[this.activeCityId].timeOfDay = parsed.timeOfDay;
    }
    this.applyAtmosphereVisuals(false);
    const transitSnap = this.transit.getSnapshot(this.world.atmosphere.weather);
    this.personalPhone.recordFerryPassportSms({
      kind: 'arrival',
      holderName: parsed.holderName ?? 'Traveler',
      worldName: parsed.originWorld,
      farePaid: parsed.farePaid ?? CROSSING_FERRY_FARE,
      ferryAccount: parsed.ferryAccount ?? CANONICAL_FERRY_ACCOUNT,
      walletCredits: Math.round(this.world.cash),
      timeLabel: transitSnap.formattedTime,
      passportId: parsed.passportId,
      skillsSummary: this.formatSkillsSummary(parsed.skills),
    });
    this.persistPersonalPhone();
    soundEngine.playPromptMagic();
    const who = parsed.holderName ? `${parsed.holderName} · ` : '';
    const backWarn = parsed.rejectedBackUrl ? ' (unapproved return URL dropped)' : '';
    this.lastFeedback = `Passport stamped! ${who}Arrived from ${parsed.originWorld.replace(/_/g, ' ')}. ${PASSPORT_ARRIVAL_COPY}${backWarn}`;
    this.emitHudSnapshot();
    return true;
  }

  private tryImportHashTravelPacket() {
    if (typeof window === 'undefined') return;
    if (
      window.location.search &&
      (window.location.search.includes('passport=') || window.location.search.includes('duet='))
    ) {
      this.importTravelPacket(window.location.search);
      return;
    }
    if (
      window.location.hash &&
      (window.location.hash.includes('passport=') || window.location.hash.includes('duet='))
    ) {
      this.importTravelPacket(window.location.hash);
    }
  }

  public toggleClockSyncMode() {
    const mode = this.transit.toggleSyncMode(new Date());
    this.clockHours = this.transit.clock.getHours();
    this.world.atmosphere.timeOfDay = this.transit.getSnapshot(this.world.atmosphere.weather).skyPhase;
    if (mode === 'live_wall_mirror') {
      const mirrorEvent = this.worldMirror.syncCalendar(new Date());
      this.transit.setWorldMirrorFlags(
        mirrorEvent.transitModifier.freePublicTransit,
        mirrorEvent.transitModifier.groundAviation,
      );
      this.transitModels.holidayLanternsGroup.visible = mirrorEvent.lanternsLit;
    }
    this.applyAtmosphereVisuals(false);
    soundEngine.playPlace();
    this.lastFeedback =
      this.transit.getSnapshot(this.world.atmosphere.weather).lastTransitAlert ??
      `Switched clock mode to ${mode}.`;
    this.emitHudSnapshot();
  }

  public boardTransit(mode: TransitMode) {
    if (this.activeChamber !== 'overworld' && mode !== 'subway_red') {
      this.exitChamber();
    }
    if (this.drivingCarId) this.exitCar();
    const res = this.transit.boardTransit(mode, this.world.atmosphere.weather, this.world.cash);
    if (!res.ok) {
      this.lastFeedback = res.summary;
      this.emitHudSnapshot();
      return;
    }
    if (res.farePaid > 0) {
      this.world.cash = Math.max(0, this.world.cash - res.farePaid);
      this.streetEconomy.grantTownCredits(res.farePaid);
    }
    if (mode === 'subway_red') {
      this.activeChamber = 'under_grid';
      this.campaign.setInUnderGrid(true);
    } else {
      this.activeChamber = 'overworld';
      if (this.campaign.isInUnderGrid()) this.campaign.setInUnderGrid(false);
    }
    this.playMode = 'roam';
    this.controls.enabled = false;
    this.ghostCursor.visible = false;
    soundEngine.playCoin();
    this.lastFeedback = res.summary;
    this.emitHudSnapshot();
  }

  public disembarkTransit() {
    const wasMode = this.transit.getRidingMode();
    if (!wasMode) return;
    this.transit.disembarkTransit();
    if (wasMode === 'subway_red') {
      this.playerPos.set(0, UNDER_GRID_Y + 0.1, -11.2);
      this.playerMesh.position.copy(this.playerPos);
    } else if (wasMode === 'seaplane_air') {
      this.playerPos.set(24, groundHeightAt(24, -20.5) + 0.1, -20.5);
      this.playerMesh.position.copy(this.playerPos);
    } else if (wasMode === 'amtrak_zephyr') {
      const destX = this.playerPos.x > 36 ? 76 : -6;
      const destZ = this.playerPos.x > 36 ? -10.5 : -20.2;
      this.playerPos.set(destX, groundHeightAt(destX, destZ) + 0.1, destZ);
      this.playerMesh.position.copy(this.playerPos);
    }
    soundEngine.playPlace();
    this.lastFeedback = 'Stepped off onto the station platform.';
    this.emitHudSnapshot();
  }

  public activateWorldMirrorPulse(category: MirrorSignalCategory) {
    const ev = this.worldMirror.activatePulse(category);
    this.transit.setWorldMirrorFlags(
      ev.transitModifier.freePublicTransit,
      ev.transitModifier.groundAviation,
    );
    this.transitModels.holidayLanternsGroup.visible = ev.lanternsLit;
    if (ev.suggestedWeather) {
      this.world.atmosphere.weather = ev.suggestedWeather;
      this.applyAtmosphereVisuals(false);
    }
    this.screenwriter.addAutoSocialPost({
      authorId: ev.radioCommentary.speaker,
      authorName: ev.radioCommentary.speakerName,
      accentHex: '#38bdf8',
      district: 'World Mirror Broadcast',
      caption: `${ev.title}: ${ev.radioCommentary.line}`,
    });
    soundEngine.playPromptMagic();
    this.lastFeedback = `World Mirror Active: ${ev.title} — ${ev.radioCommentary.line}`;
    this.emitHudSnapshot();
  }

  public claimWorldMirrorBonus() {
    const res = this.worldMirror.claimActiveDividendBonus();
    if (res.ok && res.amount > 0) {
      this.world.cash += res.amount;
      soundEngine.playCoin();
      this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.8, this.playerPos.z, 0xfacc15, 18);
    }
    this.lastFeedback = res.summary;
    this.emitHudSnapshot();
  }

  public teleportToLocation(
    spot:
      | 'boardwalk'
      | 'riverboat'
      | 'mainland_ferry'
      | 'cast_plaza'
      | 'union_station'
      | 'seaplane_dock'
      | 'ferry_pier',
  ) {
    if (this.transit.getRidingMode()) this.transit.disembarkTransit();
    if (this.activeChamber !== 'overworld') this.exitChamber();
    this.drivingCarId = null;
    this.playerMesh.visible = true;
    this.playMode = 'roam';
    this.controls.enabled = false;
    if (spot === 'boardwalk') {
      this.playerPos.set(0, 0.72, 31.2);
      this.playerYaw = 0;
      this.camera.position.set(0, 6.2, 23.8);
      this.camera.lookAt(0, 3.0, 36.5);
      this.lastFeedback = 'Arrived at South Boardwalk Carnival Pier!';
    } else if (spot === 'riverboat') {
      const p = this.currentRiverboatPose;
      this.playerPos.set(p.x, p.deckY, p.z);
      this.playerYaw = 0;
      this.camera.position.set(p.x - 10.5, 6.2, p.z - 8.5);
      this.camera.lookAt(p.x, 2.2, p.z);
      this.lastFeedback = 'Stepped aboard the SS Commonwealth Sailing Riverboat Casino!';
    } else if (spot === 'mainland_ferry') {
      this.playerPos.set(WEST_MAINLAND_TERMINAL.x + 2.5, 0.45, WEST_MAINLAND_TERMINAL.z);
      this.playerYaw = -Math.PI / 2;
      this.camera.position.set(WEST_MAINLAND_TERMINAL.x + 10.5, 5.2, WEST_MAINLAND_TERMINAL.z + 6.5);
      this.camera.lookAt(WEST_MAINLAND_TERMINAL.x, 1.8, WEST_MAINLAND_TERMINAL.z);
      this.lastFeedback = 'Arrived at West Bay Mainland Ferry Terminal!';
    } else if (spot === 'ferry_pier') {
      this.playerPos.set(22.6, 0.45, 9.6);
      this.playerYaw = Math.PI;
      this.camera.position.set(22.6, 3.8, 15.8);
      this.camera.lookAt(22.6, 2.35, 5.15);
      this.lastFeedback = 'Arrived at East Harbor Pier 1 — live Split-Flap Ferry Departure Board!';
    } else if (spot === 'union_station') {
      this.playerPos.set(-6, 0.55, -19.2);
      this.playerYaw = Math.PI;
      this.camera.position.set(-14.5, 6.4, -12.2);
      this.camera.lookAt(-6, 2.8, -23.5);
      this.lastFeedback = 'Arrived at Harborblock Central Union Station (Strait Zephyr & Red Line Metro)!';
    } else if (spot === 'seaplane_dock') {
      this.playerPos.set(20.5, 0.45, -21.5);
      this.playerYaw = Math.PI / 2;
      this.camera.position.set(14.0, 7.4, -13.0);
      this.camera.lookAt(26.0, 2.8, -24.0);
      this.lastFeedback = 'Arrived at Harborblock Seaplane Float Dock (Flight HB-402)!';
    } else {
      // Face-to-face close-up with cast members near First Street Plaza
      const firstCast = this.castRigs[0];
      const cx = firstCast ? firstCast.rig.group.position.x : 0;
      const cz = firstCast ? firstCast.rig.group.position.z : 6;
      const sy = groundHeightAt(cx, cz);
      this.playerPos.set(cx, sy, cz + 2.1);
      this.playerYaw = Math.PI;
      this.camera.position.set(cx + 0.9, sy + 2.1, cz + 3.4);
      this.camera.lookAt(cx, sy + 1.5, cz);
      this.lastFeedback = 'Walked up to First Street Plaza Cast!';
    }
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    this.controls.target.set(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);
    this.applyAtmosphereVisuals(false);
    this.emitHudSnapshot();
  }

  public decryptUnderGridTerminal(terminalId: UnderGridTerminal['id']) {
    const res = this.campaign.decryptTerminal(terminalId);
    if (!res.ok || !res.terminal) return;
    if (res.rewardCash > 0) this.world.cash += res.rewardCash;
    if (res.rewardShells > 0) this.world.coins += res.rewardShells;

    const visual = this.underGridRefs.terminalMeshes.get(terminalId);
    if (visual) {
      visual.screenMat.color.setHex(0x34d399);
      visual.screenMat.emissive.setHex(0x10b981);
      visual.screenMat.emissiveIntensity = 1.65;
      const ringMat = visual.ring.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(0x34d399);
      this.spawnBurst(visual.pos.x, UNDER_GRID_Y + 1.5, visual.pos.z, 0x34d399, 18);
    }

    soundEngine.playPromptMagic();
    this.lastFeedback = res.alreadyDecrypted
      ? `Reviewed ${res.terminal.code} log.`
      : `Decrypted ${res.terminal.code}! (+$${res.rewardCash} & +${res.rewardShells} Shells)${res.allDecrypted ? ' ALL 3 RELAYS UNLOCKED!' : ''}`;
    this.emitHudSnapshot();
  }

  public clearUnderGridLore() {
    this.campaign.clearLoreReveal();
    this.emitHudSnapshot();
  }

  public setPlayMode(mode: PlayMode) {
    if (mode !== 'roam' && this.activeChamber !== 'overworld') {
      this.exitChamber();
    }
    this.playMode = mode;
    this.controls.enabled = this.phase === 'playing' && mode !== 'roam';
    if (mode !== 'build') {
      this.ghostCursor.visible = false;
    }
    if (mode === 'roam') {
      this.selectedRef = null;
      this.lastFeedback = 'Roam Mode — WASD move, Space jump, E drive nearby car or drop down a Harbor Tunnel.';
    } else if (mode === 'demolish') {
      this.lastFeedback = 'Demolish Mode — click placed blocks, trees, or props to remove them.';
    } else {
      this.lastFeedback = 'Build Mode — click land or water to place objects, or click a shop/citizen to manage.';
    }
    this.emitHudSnapshot();
  }

  public setActiveTool(tool: BuildToolId) {
    this.activeTool = tool;
    if (this.playMode !== 'build') {
      this.setPlayMode('build');
    } else {
      this.emitHudSnapshot();
    }
  }

  public setAtmosphere(patch: Partial<WorldAtmosphere>, cityId?: CityId) {
    const targetId = cityId ?? this.activeCityId;
    const cur = this.cityClimates[targetId];
    const nextWeather = patch.weather ?? cur.weather;
    const nextSeason = patch.season ?? cur.season;
    const nextTime = patch.timeOfDay ?? cur.timeOfDay;
    const seasonChanged = patch.season !== undefined && patch.season !== cur.season;
    this.cityClimates[targetId] = {
      ...cur,
      weather: nextWeather,
      season: nextSeason,
      timeOfDay: nextTime,
      temperatureC: computeTemperatureC(targetId, nextWeather, nextSeason, nextTime),
    };
    this.world.cityClimates = this.cityClimates;
    this.applyAtmosphereVisuals(seasonChanged);
    if (patch.weather === 'storm') soundEngine.playThunder();
    else soundEngine.playPromptMagic();
    this.emitHudSnapshot();
  }

  public applyWorldPrompt(text: string): { matched: boolean; summary: string } {
    const parsed = parseWorldPrompt(text);
    if (!parsed.matched) {
      this.lastFeedback = parsed.summary;
      this.emitHudSnapshot();
      return { matched: false, summary: parsed.summary };
    }

    const targetCity: CityId = parsed.targetCity ?? this.activeCityId;
    const curClimate = this.cityClimates[targetCity];
    const nextWeather = parsed.weather ?? curClimate.weather;
    const nextTime = parsed.timeOfDay ?? curClimate.timeOfDay;
    const nextSeason = parsed.season ?? curClimate.season;
    const seasonChanged = parsed.season !== undefined && parsed.season !== curClimate.season;

    this.cityClimates[targetCity] = {
      ...curClimate,
      weather: nextWeather,
      timeOfDay: nextTime,
      season: nextSeason,
      temperatureC: computeTemperatureC(targetCity, nextWeather, nextSeason, nextTime),
    };
    this.world.cityClimates = this.cityClimates;

    // If user explicitly targeted the other city by name, smoothly glide camera to show their changes
    if (parsed.targetCity && parsed.targetCity !== this.activeCityId) {
      this.quickTripTo(parsed.targetCity === 'frostspire' ? 'frostspire_plaza' : 'central_plaza');
    }

    this.applyAtmosphereVisuals(seasonChanged);

    const occupiedLand = () => [
      ...this.world.trees.map((t) => ({ x: t.x, z: t.z })),
      ...this.world.shops.map((s) => ({ x: s.x, z: s.z })),
      ...this.world.lighthouses.map((l) => ({ x: l.x, z: l.z })),
    ];

    const cityCenterX = targetCity === 'frostspire' ? FROSTSPIRE_CENTER_X : 0;

    // Spawn Trees
    for (const batch of parsed.spawns.trees) {
      for (let i = 0; i < batch.count; i++) {
        const spot = findOpenSpotFor(batch.kind === 'palm' ? 'coast' : 'land', occupiedLand(), Math.random, targetCity);
        const tree: TreeEntity = {
          id: this.nextId('tree'),
          x: spot.x,
          z: spot.z,
          kind: batch.kind,
          scale: 0.9 + Math.random() * 0.3,
          rotation: Math.random() * Math.PI * 2,
        };
        this.world.trees.push(tree);
        this.mountTree(tree, true);
      }
    }

    // Spawn Lighthouses on scenic coastal headlands
    for (let i = 0; i < parsed.spawns.lighthouses; i++) {
      const spot = findOpenSpotFor('coast', occupiedLand(), Math.random, targetCity);
      const lh: LighthouseEntity = {
        id: this.nextId('lh'),
        x: spot.x,
        z: spot.z,
        rotation: Math.atan2(-spot.z, cityCenterX - spot.x),
      };
      this.world.lighthouses.push(lh);
      this.mountLighthouse(lh, true);
    }

    // Spawn Boats in the targeted city's harbor water
    const boatColors = ['#e11d48', '#0284c7', '#f59e0b', '#10b981', '#8b5cf6', '#f97316'];
    for (const batch of parsed.spawns.boats) {
      for (let i = 0; i < batch.count; i++) {
        const boat: BoatEntity = {
          id: this.nextId('boat'),
          kind: batch.kind,
          orbitRadius: 31 + Math.random() * 14,
          orbitCenterX: cityCenterX + (Math.random() - 0.5) * 6,
          orbitCenterZ: (Math.random() - 0.5) * 6,
          angle: Math.random() * Math.PI * 2,
          speed: (Math.random() > 0.5 ? 1 : -1) * (0.1 + Math.random() * 0.1),
          color: boatColors[(this.world.boats.length + i) % boatColors.length],
        };
        this.world.boats.push(boat);
        this.mountBoat(boat, true);
      }
    }

    // Spawn Shops & Businesses
    for (const batch of parsed.spawns.shops) {
      for (let i = 0; i < batch.count; i++) {
        const spot = findOpenSpotFor('land', occupiedLand(), Math.random, targetCity);
        const shop: ShopEntity = {
          id: this.nextId('shop'),
          name: createDefaultShopName(batch.kind, this.world.shops.length),
          kind: batch.kind,
          x: spot.x,
          z: spot.z,
          rotation: Math.atan2(cityCenterX - spot.x, -spot.z),
          level: 1,
          storedCash: 15,
          visitors: 1,
        };
        this.world.shops.push(shop);
        this.mountShop(shop, true);
      }
    }

    // Spawn Citizens
    for (let i = 0; i < parsed.spawns.citizens; i++) {
      const spot = findOpenSpotFor('land', [], Math.random, targetCity);
      const cit = createCitizen(this.nextId('cit'), spot.x, spot.z, this.world.citizens.length);
      this.world.citizens.push(cit);
      this.mountCitizen(cit, true);
    }

    // Spawn Cars
    const carColors = ['#ef4444', '#facc15', '#3b82f6', '#10b981', '#ec4899'];
    for (let i = 0; i < parsed.spawns.cars; i++) {
      const spot = findOpenSpotFor('road', [], Math.random, targetCity);
      const car: CarEntity = {
        id: this.nextId('car'),
        x: spot.x,
        z: spot.z,
        heading: Math.random() * Math.PI * 2,
        speed: 4.5,
        color: carColors[(this.world.cars.length + i) % carColors.length],
        kind: i % 2 === 0 ? 'coupe' : 'taxi',
        isTraffic: i > 0,
        laneSign: i % 2 === 0 ? 1 : -1,
      };
      this.world.cars.push(car);
      this.mountCar(car, true);
    }

    // Spawn Mario Warp Pipes & ? Blocks & Coins
    for (let i = 0; i < parsed.spawns.warpPipes; i++) {
      const spot = findOpenSpotFor('land', occupiedLand(), Math.random, targetCity);
      const pipe: MarioPropEntity = {
        id: this.nextId('pipe'),
        kind: 'warp_pipe',
        x: spot.x,
        y: groundHeightAt(spot.x, spot.z),
        z: spot.z,
        pairIndex: 0,
      };
      this.world.marioProps.push(pipe);
      this.mountMarioProp(pipe, true);
    }
    for (let i = 0; i < parsed.spawns.questionBlocks; i++) {
      const spot = findOpenSpotFor('land', occupiedLand());
      const qb: MarioPropEntity = {
        id: this.nextId('qblk'),
        kind: 'question_block',
        x: spot.x,
        y: groundHeightAt(spot.x, spot.z),
        z: spot.z,
        used: false,
      };
      this.world.marioProps.push(qb);
      this.mountMarioProp(qb, true);
    }
    for (let i = 0; i < parsed.spawns.coins; i++) {
      const spot = findOpenSpotFor('land', []);
      const coin: CoinEntity = {
        id: this.nextId('coin'),
        x: spot.x,
        y: 1.35,
        z: spot.z,
        collected: false,
        respawnTimer: 0,
      };
      this.coins.push(coin);
      this.mountCoin(coin);
    }

    if (parsed.weather === 'storm') soundEngine.playThunder();
    else soundEngine.playPromptMagic();

    // Fourth-Wall Sky Prompt Anomaly: Harbor FM interrupts live & Nyx measures Shannon entropy
    const anomaly = this.campaign.recordSkyPromptAnomaly(
      text,
      nextWeather,
      this.cityClimates[targetCity].temperatureC,
      Math.floor(this.elapsed),
    );
    if (anomaly.stepRewardCash > 0) this.world.cash += anomaly.stepRewardCash;
    if (anomaly.stepRewardShells > 0) this.world.coins += anomaly.stepRewardShells;

    this.lastFeedback = `${anomaly.event.radioInterrupt}`;
    this.emitHudSnapshot();
    return { matched: true, summary: parsed.summary };
  }

  public previewSkyPromptOps(text: string): SceneOpsPlan {
    return planSkyPromptSceneOps(text, this.sceneOpsLedger.getRevision(), this.activeCityId);
  }

  public applySkyPromptOps(
    plan: SceneOpsPlan,
    replayed = false,
  ): { ok: boolean; revision?: number; summary?: string; error?: string } {
    const commit = this.sceneOpsLedger.commitPlan(plan, replayed);
    if (!commit.ok) {
      this.lastFeedback = commit.error;
      this.emitHudSnapshot();
      return { ok: false, error: commit.error };
    }
    const res = this.applyWorldPrompt(plan.prompt);
    this.lastFeedback = `SceneOps Rev #${commit.entry.revision} applied (${commit.entry.opCount} ops, digest ${commit.entry.digest.slice(0, 8)}): ${res.summary}`;
    this.emitHudSnapshot();
    return { ok: true, revision: commit.entry.revision, summary: res.summary };
  }

  public collectShopCash(shopId: string) {
    const shop = this.world.shops.find((s) => s.id === shopId);
    if (!shop || shop.storedCash <= 0) return;
    const earned = shop.storedCash;
    this.world.cash += earned;
    shop.storedCash = 0;
    const mesh = this.shopMeshes.get(shop.id);
    if (mesh && mesh.userData.cashOrb) {
      (mesh.userData.cashOrb as THREE.Object3D).visible = false;
    }
    this.spawnBurst(shop.x, 4.2, shop.z, 0xfacc15, 14);
    soundEngine.playCash();
    this.lastFeedback = `Collected $${earned} from ${shop.name}!`;
    this.emitHudSnapshot();
  }

  public upgradeShop(shopId: string) {
    const shop = this.world.shops.find((s) => s.id === shopId);
    if (!shop) return;
    const cost = getShopUpgradeCost(shop.level);
    if (this.world.cash < cost) {
      this.lastFeedback = `Need $${cost} to upgrade ${shop.name}.`;
      this.emitHudSnapshot();
      return;
    }
    this.world.cash -= cost;
    shop.level += 1;
    // Rebuild mesh for taller multi-story facade
    const oldMesh = this.shopMeshes.get(shop.id);
    if (oldMesh) this.shopsGroup.remove(oldMesh);
    this.mountShop(shop, true);
    soundEngine.playPromptMagic();
    this.lastFeedback = `Upgraded ${shop.name} to Level ${shop.level}!`;
    this.emitHudSnapshot();
  }

  public renameShop(shopId: string, newName: string) {
    const clean = newName.trim().slice(0, 32);
    if (!clean) return;
    const shop = this.world.shops.find((s) => s.id === shopId);
    if (!shop) return;
    shop.name = clean;
    this.lastFeedback = `Renamed business to ${clean}.`;
    this.emitHudSnapshot();
  }

  public boostCitizenMood(citizenId: string) {
    const cit = this.world.citizens.find((c) => c.id === citizenId);
    if (!cit) return;
    cit.needs.mood = 100;
    cit.needs.fun = Math.min(100, cit.needs.fun + 30);
    cit.needs.energy = Math.min(100, cit.needs.energy + 30);
    cit.activity = 'Feeling inspired!';
    this.spawnBurst(cit.x, 2.2, cit.z, 0x22c55e, 10);
    const emo = classifyCitizenEmotion(cit.needs, cit.activity, 'CheerWave');
    soundEngine.playCitizenVoice(emo.emotion, emo.vad, { x: cit.x, y: 1.5, z: cit.z });
    this.lastFeedback = `Cheered up ${cit.name} — feeling ${emo.emotion}!`;
    this.emitHudSnapshot();
  }

  public greetCitizen(citizenId: string) {
    const cit = this.world.citizens.find((c) => c.id === citizenId);
    if (!cit) return;
    const reactionEntry = this.citizenReactions.get(cit.id);
    const emo = classifyCitizenEmotion(cit.needs, cit.activity, reactionEntry?.cycle);
    soundEngine.playCitizenVoice(emo.emotion, emo.vad, { x: cit.x, y: 1.5, z: cit.z });
    this.spawnBurst(cit.x, 2.1, cit.z, emo.emotion === 'happy' ? 0x38bdf8 : 0xf59e0b, 6);
    this.lastFeedback = `${cit.name} replied (${emo.emotion} · V${emo.vad.valence}/A${emo.vad.arousal}/D${emo.vad.dominance}).`;
    this.emitHudSnapshot();
  }

  public toggleRadio(): boolean {
    const playing = soundEngine.toggleRadio();
    this.lastFeedback = playing
      ? 'Harbor Radio FM ON — chill coastal synth chords playing.'
      : 'Harbor Radio FM OFF.';
    this.logger.info('Audio', `Harbor Radio ${playing ? 'ON' : 'OFF'}`);
    this.emitHudSnapshot();
    return playing;
  }

  public answerPayphone() {
    if (this.activeJob) {
      this.lastFeedback = `Active job: ${this.activeJob.title} — ${this.activeJob.objective}`;
      this.emitHudSnapshot();
      return;
    }
    this.payphoneState = advancePayphoneState('Left'); // PickingUp
    this.payphoneState = advancePayphoneState(this.payphoneState); // Talking
    this.payphoneRinging = false;
    const job = createPayphoneJob(this.completedJobs);
    this.activeJob = job;
    this.checkpointMesh.position.set(
      job.targetX,
      groundHeightAt(job.targetX, job.targetZ),
      job.targetZ,
    );
    this.checkpointMesh.visible = true;
    soundEngine.playSfxAt(SFX_ID.ITEM_PICKUP, {
      x: this.payphonePos.x,
      y: 1.5,
      z: this.payphonePos.z,
    });
    this.spawnBurst(this.payphonePos.x, 2.2, this.payphonePos.z, 0x22d3ee, 10);
    this.payphoneState = advancePayphoneState(this.payphoneState); // HangingUp
    this.payphoneState = advancePayphoneState(this.payphoneState); // Left
    this.lastFeedback = `${job.callerLine} (+$${job.reward})`;
    this.logger.info('Payphone', `Accepted job ${job.id}: ${job.title}`);
    this.emitHudSnapshot();
  }

  public commissionJingle(occasion: string): { ok: boolean; error?: string } {
    try {
      const order = this.streetEconomy.commissionJingle(occasion, 'town');
      soundEngine.playCash();
      this.spawnBurst(this.recordingStudioPos.x, 3.6, this.recordingStudioPos.z, 0x34d399, 12);
      this.lastFeedback = `Commissioned "${order.occasion}" jingle at Pi's Studio (${order.held} credits held in escrow).`;
      this.logger.info('Studio', `Queued jingle order #${order.id}: ${order.occasion}`);
      this.emitHudSnapshot();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not place jingle order.';
      this.lastFeedback = msg;
      this.emitHudSnapshot();
      return { ok: false, error: msg };
    }
  }

  public queueRadioShow(): { ok: boolean; error?: string } {
    try {
      const order = this.streetEconomy.queueNewShow();
      soundEngine.playPlace({ x: this.radioStationPos.x, y: 2.5, z: this.radioStationPos.z });
      this.spawnBurst(this.radioStationPos.x, 5.2, this.radioStationPos.z, 0xf43f5e, 10);
      this.lastFeedback = `Queued new Street Radio show "${order.occasion}" for Ikenna & Nyx!`;
      this.emitHudSnapshot();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not queue show.';
      this.lastFeedback = msg;
      this.emitHudSnapshot();
      return { ok: false, error: msg };
    }
  }

  public grantTownCredits(amount: number) {
    try {
      this.streetEconomy.grantTownCredits(amount);
      soundEngine.playCash();
      this.lastFeedback = `Granted ${amount} credits to the Town Treasury ledger!`;
      this.emitHudSnapshot();
    } catch (err) {
      this.lastFeedback = err instanceof Error ? err.message : 'Invalid credit grant.';
      this.emitHudSnapshot();
    }
  }

  public playMediaSeed(seed: number, title?: string) {
    soundEngine.playSeededJingle(seed);
    if (title) {
      this.lastFeedback = `Playing "${title}" (seeded pentatonic studio master #${seed}).`;
      this.emitHudSnapshot();
    }
  }

  public toggleCitizenFollow(citizenId: string) {
    const cit = this.world.citizens.find((c) => c.id === citizenId);
    if (!cit) return;
    if (cit.aiGoal === 'FollowLeader') {
      cit.aiGoal = 'TrafficWander';
      cit.activity = 'Strolling Harborblock';
      this.lastFeedback = `${cit.name} returned to exploring the city.`;
    } else {
      cit.aiGoal = 'FollowLeader';
      cit.targetShopId = null;
      cit.activity = 'Following you';
      this.lastFeedback = `${cit.name} is now following you! Switch to Roam to lead them.`;
    }
    soundEngine.playCoin();
    this.emitHudSnapshot();
  }

  public toggleAdrenaline() {
    if (this.adrenalineTimer > 0) {
      this.adrenalineTimer = 0;
      this.lastFeedback = 'Normal speed restored.';
    } else {
      this.adrenalineTimer = 10;
      this.lastFeedback = 'Adrenaline Slow-Mo active (0.3x world speed for 10s)!';
      soundEngine.playPromptMagic();
    }
    this.emitHudSnapshot();
  }

  public toggleDebugOverlay() {
    this.debugOverlay = !this.debugOverlay;
    this.debugGroup.visible = this.debugOverlay;
    this.lastFeedback = this.debugOverlay
      ? 'AI Traffic & Sidewalk Debug Graph ON (cyan = roads, green = sidewalks).'
      : 'AI Debug Graph hidden.';
    this.emitHudSnapshot();
  }

  public toggleCinematicMode() {
    this.cinematicMode = !this.cinematicMode;
    if (this.cinematicMode) {
      this.preCutsceneCamPos.copy(this.camera.position);
      this.preCutsceneCamTarget.copy(this.controls.target);
      this.cutsceneTime = 0;
      this.cutsceneCaption = getActiveCutsceneCaption(this.cutsceneTrack, 0);
      this.controls.enabled = false;
      this.lastFeedback = 'Cinematic Aerial Cutscene Tour ON (press V to exit).';
    } else {
      this.cutsceneCaption = null;
      this.camera.fov = 45;
      this.camera.rotation.z = 0;
      this.camera.updateProjectionMatrix();
      if (this.playMode !== 'roam') {
        this.camera.position.copy(this.preCutsceneCamPos);
        this.controls.target.copy(this.preCutsceneCamTarget);
        this.controls.enabled = this.phase === 'playing';
        this.controls.update();
      }
      this.lastFeedback = 'Cinematic Tour OFF.';
    }
    this.emitHudSnapshot();
  }

  public toggleChaseMode() {
    if (this.chaseCoordinator.isActive()) {
      this.chaseCoordinator.stop();
      if (this.chaseCruiserMesh) this.chaseCruiserMesh.visible = false;
      this.lastFeedback = 'Harbor Boulevard Chase Patrol ended.';
    } else {
      this.chaseCoordinator.start();
      if (this.chaseCruiserMesh) this.chaseCruiserMesh.visible = true;
      soundEngine.playHorn();
      this.lastFeedback = 'Harbor Stunt Chase live! Patrol cruiser racing Harbor Boulevard.';
    }
    this.emitHudSnapshot();
  }

  public cycleGadget() {
    const idx = GADGET_ORDER.indexOf(this.combat.activeGadget);
    const next = GADGET_ORDER[(idx + 1) % GADGET_ORDER.length];
    this.combat.activeGadget = next;
    const spec = GADGET_SPECS[next];
    this.lastFeedback = `Equipped ${spec.label} (${spec.scanType}) — press F in Roam to use!`;
    soundEngine.playPlace();
    this.emitHudSnapshot();
  }

  public useActiveGadget() {
    if (this.phase !== 'playing' || this.playMode !== 'roam' || this.drivingCarId) return;
    if (this.gadgetCooldown > 0) return;

    const id = this.combat.activeGadget;
    const spec = GADGET_SPECS[id];
    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);

    if (id === 'firework') {
      if (this.combat.ammo.firework <= 0) {
        this.lastFeedback = 'Out of Firework rounds! Grab the glowing orange launcher pickup or hop into a coupe.';
        this.emitHudSnapshot();
        return;
      }
      this.combat.ammo.firework -= 1;
      this.gadgetCooldown = spec.cooldown;

      const proj: ProjectileEntity = {
        id: this.nextId('proj'),
        x: this.playerPos.x + fwdX * 0.9,
        y: this.playerPos.y + 1.45,
        z: this.playerPos.z + fwdZ * 0.9,
        vx: fwdX * 15.5,
        vy: 7.2,
        vz: fwdZ * 15.5,
        fuseTimer: 2.8,
        splashRadius: spec.splashRadius,
        damage: spec.damage,
        exploded: false,
      };
      this.projectiles.push(proj);
      const mesh = buildProjectileModel();
      mesh.position.set(proj.x, proj.y, proj.z);
      this.projectilesGroup.add(mesh);
      this.projectileMeshes.set(proj.id, mesh);
      soundEngine.playJump();
      this.lastFeedback = `Launched Firework (${this.combat.ammo.firework} left)!`;
      this.emitHudSnapshot();
      return;
    }

    if (id === 'blaster') {
      this.gadgetCooldown = spec.cooldown;
      const origin = new THREE.Vector3(
        this.playerPos.x + fwdX * 0.7,
        this.playerPos.y + 1.35,
        this.playerPos.z + fwdZ * 0.7,
      );
      const end = new THREE.Vector3(
        origin.x + fwdX * spec.range,
        Math.max(0.5, origin.y - 0.6),
        origin.z + fwdZ * spec.range,
      );

      // Ported OpenRW ClosestNotMeRayResultCallback hitscan across citizens, cars & uprootable lamps
      const rayTargets = [
        { id: 'player', x: this.playerPos.x, z: this.playerPos.z, radius: 0.7 },
        ...this.world.citizens.map((c) => ({ id: `cit:${c.id}`, x: c.x, z: c.z, radius: 1.05 })),
        ...this.dynamicLamps.filter((l) => !l.uprooted).map((l) => ({ id: `lamp:${l.id}`, x: l.x, z: l.z, radius: 0.75 })),
        ...this.world.cars.map((c) => ({ id: `car:${c.id}`, x: c.x, z: c.z, radius: 1.5 })),
      ];
      const rayHit = closestNotMeRayHit('player', origin.x, origin.z, fwdX, fwdZ, spec.range, rayTargets);

      let hitPoint = end;
      let hitLabel = 'Zapper beam fired!';
      if (rayHit) {
        hitPoint = new THREE.Vector3(rayHit.hitX, groundHeightAt(rayHit.hitX, rayHit.hitZ) + 1.1, rayHit.hitZ);
        if (rayHit.id.startsWith('cit:')) {
          const citId = rayHit.id.slice(4);
          const cit = this.world.citizens.find((c) => c.id === citId);
          if (cit) {
            cit.needs.fun = Math.min(100, cit.needs.fun + 20);
            cit.needs.mood = Math.min(100, cit.needs.mood + 15);
            cit.activity = 'Energized by Zapper!';
            this.citizenReactions.set(cit.id, { cycle: 'CheerWave', timer: 2.6 });
            hitLabel = `Zapped ${cit.name} with happy energy!`;
          }
        } else if (rayHit.id.startsWith('lamp:')) {
          const lampId = rayHit.id.slice(5);
          const lamp = this.dynamicLamps.find((l) => l.id === lampId);
          if (lamp && applyImpactToDynamicProp(lamp, 5.2, origin.x, origin.z)) {
            hitLabel = 'Zapped streetlamp loose! It will self-repair shortly.';
          }
        } else if (rayHit.id.startsWith('car:')) {
          soundEngine.playHorn();
          hitLabel = 'Zapped passing car — horn honked!';
        }
      }

      this.spawnTracerBeam(origin, hitPoint, 0x38bdf8);
      this.spawnShockwave(hitPoint.x, hitPoint.y - 0.5, hitPoint.z, 0x38bdf8, 2.4);
      this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, 0x38bdf8, 8);
      soundEngine.playZap();
      this.lastFeedback = hitLabel;
      this.emitHudSnapshot();
      return;
    }

    // Melee Radius Bash
    this.gadgetCooldown = spec.cooldown;
    this.spawnShockwave(this.playerPos.x, this.playerPos.y, this.playerPos.z, 0xfacc15, 3.6);
    this.spawnBurst(this.playerPos.x, this.playerPos.y + 0.9, this.playerPos.z, 0xfacc15, 12);
    const hits = evaluateSplashScan(
      this.playerPos.x,
      this.playerPos.z,
      spec.splashRadius,
      spec.damage,
      this.world.citizens.map((c) => ({ id: c.id, x: c.x, z: c.z })),
    );
    for (const h of hits) {
      const cit = this.world.citizens.find((c) => c.id === h.id);
      if (cit) {
        cit.needs.fun = Math.min(100, cit.needs.fun + 25);
        cit.activity = 'High-fived!';
      }
    }
    this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.25);
    soundEngine.playSpring();
    this.lastFeedback = hits.length > 0 ? `Dash Bash cheered ${hits.length} nearby citizen(s)!` : 'Dash Bash shockwave!';
    this.emitHudSnapshot();
  }

  private detonateProjectile(proj: ProjectileEntity) {
    this.spawnShockwave(proj.x, proj.y, proj.z, 0xf97316, proj.splashRadius);
    this.spawnBurst(proj.x, proj.y + 0.5, proj.z, 0xf97316, 18);
    this.spawnBurst(proj.x, proj.y + 0.8, proj.z, 0xfef08a, 10);
    soundEngine.playExplosion();
    this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.45);

    // Apply OpenRW PedData threat reactions (SprintPanic vs CheerWave) + uproot nearby streetlamps
    for (const cit of this.world.citizens) {
      const stats = getPedStatsForCitizenId(cit.id);
      const react = evaluatePedReaction(cit.x, cit.z, stats, proj.x, proj.z, PedThreat.EXPLOSION);
      if (react.reaction === 'flee') {
        cit.targetX = react.fleeTargetX;
        cit.targetZ = react.fleeTargetZ;
        cit.targetShopId = null;
        cit.activity = 'Sprinting from blast!';
        this.citizenReactions.set(cit.id, { cycle: react.cycle, timer: react.durationSec });
      } else if (react.reaction === 'cheer') {
        cit.needs.fun = 100;
        cit.needs.mood = Math.min(100, cit.needs.mood + 20);
        cit.activity = 'Cheering fireworks!';
        this.citizenReactions.set(cit.id, { cycle: react.cycle, timer: react.durationSec });
      }
    }

    for (const lamp of this.dynamicLamps) {
      const dist = Math.hypot(lamp.x - proj.x, lamp.z - proj.z);
      if (dist <= proj.splashRadius) {
        const force = (1 - dist / proj.splashRadius) * 8.5;
        if (applyImpactToDynamicProp(lamp, force, proj.x, proj.z)) {
          this.spawnBurst(lamp.x, groundHeightAt(lamp.x, lamp.z) + 1.5, lamp.z, 0xfef08a, 8);
        }
      }
    }
  }

  public async importGlbFile(
    file: File,
    slot: GlbOverrideSlot,
    tripoFix: boolean,
    expectedSha256?: string,
  ): Promise<LoadedGlbAsset> {
    if (/\.json$/i.test(file.name)) return this.importThingText(await file.text(), file.name);
    const buffer = await file.arrayBuffer();
    const kept = buffer.slice(0);
    const asset = await parseGlbArrayBuffer(buffer, file.name, slot, tripoFix, this.textures, {
      expectedSha256: expectedSha256?.trim() || undefined,
    });
    this.loadedGlbAssets.set(asset.id, asset);
    this.keptAssets.set(asset.id, { id: asset.id, name: file.name, slot, tripoFix, kind: 'glb', data: kept });
    this.keepShelf();

    // Record in SceneManifest catalog as `staged` (NEVER auto-approves or auto-swaps accepted scene slots!)
    this.manifestStore = {
      ...this.manifestStore,
      catalog: {
        ...this.manifestStore.catalog,
        [asset.sha256]: { ...asset.assetRef },
      },
    };
    this.persistSceneManifestStore();

    if (slot === 'prop') {
      this.activeGlbPropId = asset.id;
      this.lastFeedback = `Staged prop "${asset.name}" (sha256 ${asset.sha256.slice(0, 10)}…, ${asset.triangleCount.toLocaleString()} tris). Verify & select to place.`;
    } else {
      this.lastFeedback = `Staged "${asset.name}" for ${slot} slot (sha256 ${asset.sha256.slice(0, 10)}…, fit ${asset.fit.mode}=${asset.fit.target}m). Review & Approve before promoting to SceneManifest.`;
    }

    soundEngine.playPlace();
    this.emitHudSnapshot();
    return asset;
  }

  public markGlbAssetStatus(
    assetId: string,
    nextStatus: Extract<AssetStatus, 'verified' | 'approved' | 'retired'>,
    reviewNotes?: string,
  ): { ok: boolean; error?: string } {
    const asset = this.loadedGlbAssets.get(assetId);
    if (!asset) {
      return { ok: false, error: 'Asset not loaded in current session.' };
    }
    asset.assetRef = {
      ...asset.assetRef,
      status: nextStatus,
      reviewNotes: reviewNotes ?? asset.assetRef.reviewNotes,
    };
    this.manifestStore = {
      ...this.manifestStore,
      catalog: {
        ...this.manifestStore.catalog,
        [asset.sha256]: { ...asset.assetRef },
      },
    };
    this.persistSceneManifestStore();
    this.lastFeedback = `Marked "${asset.name}" as ${nextStatus.toUpperCase()} (${asset.sha256.slice(0, 10)}…).`;
    this.emitHudSnapshot();
    return { ok: true };
  }

  private applyManifestSlotToWorld(role: SlotRole) {
    const digest = this.manifestStore.current.slots[role];
    const asset = this.findLoadedAssetByDigest(digest);

    if (role === 'lighthouse') {
      // Tandem Contract: swap ONLY meshSlot in place — root Group, entityId, beaconPivot, beamMat & weather opacity survive!
      this.lighthouseMeshes.forEach((root) => {
        this.applyLighthouseMeshSlotSwap(root, asset);
      });
      this.applyAtmosphereVisuals(false);
    } else if (role === 'boat') {
      this.boatMeshes.forEach((mesh) => this.releaseMeshSlotGpuRef(mesh));
      this.clearGroup(this.boatsGroup, this.boatMeshes);
      this.world.boats.forEach((b) => this.mountBoat(b, false));
    } else if (role === 'tree') {
      this.treeMeshes.forEach((mesh) => this.releaseMeshSlotGpuRef(mesh));
      this.clearGroup(this.treesGroup, this.treeMeshes);
      this.world.trees.forEach((t) => this.mountTree(t, false));
    }
  }

  public promoteGlbAssetToSlot(
    assetId: string,
    expectedRevision: number,
  ): { ok: boolean; revision?: number; error?: string } {
    const asset = this.loadedGlbAssets.get(assetId);
    if (!asset) {
      return { ok: false, error: 'Asset bytes not loaded in memory.' };
    }
    try {
      this.manifestStore = promoteInManifestStore(this.manifestStore, asset.assetRef, expectedRevision);
      this.persistSceneManifestStore();
      const role = asset.assetRef.role as SlotRole;
      this.glbOverrides[role] = asset.id;
      this.applyManifestSlotToWorld(role);
      soundEngine.playPromptMagic();
      this.lastFeedback = `Promoted "${asset.name}" into accepted SceneManifest Rev #${this.manifestStore.current.revision} (${role} slot).`;
      this.emitHudSnapshot();
      return { ok: true, revision: this.manifestStore.current.revision };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Promotion rejected.';
      this.lastFeedback = `Manifest promotion blocked: ${msg}`;
      this.emitHudSnapshot();
      return { ok: false, error: msg };
    }
  }

  public rollbackSceneManifest(): { ok: boolean; revision?: number; error?: string } {
    const res = rollbackManifestStore(this.manifestStore);
    if (!res.ok) {
      this.lastFeedback = res.error ?? 'No earlier manifest revision to roll back to.';
      this.emitHudSnapshot();
      return { ok: false, error: res.error };
    }
    this.manifestStore = res.store;
    this.persistSceneManifestStore();
    this.applyManifestSlotToWorld('lighthouse');
    this.applyManifestSlotToWorld('boat');
    this.applyManifestSlotToWorld('tree');
    soundEngine.playPlace();
    this.lastFeedback = `Rolled back accepted SceneManifest to Rev #${this.manifestStore.current.revision}.`;
    this.emitHudSnapshot();
    return { ok: true, revision: this.manifestStore.current.revision };
  }

  public clearSceneManifestSlot(role: SlotRole) {
    this.manifestStore = clearSlotInManifestStore(this.manifestStore, role);
    delete this.glbOverrides[role];
    this.persistSceneManifestStore();
    this.applyManifestSlotToWorld(role);
    this.lastFeedback = `Restored procedural fallback for ${role} slot (Manifest Rev #${this.manifestStore.current.revision}).`;
    this.emitHudSnapshot();
  }

  public async exportProceduralPropGlb(
    kind: 'lighthouse' | 'boat' | 'tree',
  ): Promise<ExportedGlbPropArtifact> {
    const source =
      kind === 'lighthouse'
        ? buildLighthouseProceduralMesh(this.textures)
        : kind === 'boat'
          ? buildBoatModel('sailboat', '#0284c7')
          : buildTreeModel('oak', this.world.atmosphere.season, this.textures);
    const label =
      kind === 'lighthouse'
        ? 'Harborblock Procedural Lighthouse'
        : kind === 'boat'
          ? 'Harborblock Procedural Sailboat'
          : 'Harborblock Procedural Oak Tree';
    const artifact = await exportSelectedPropToGlb(source, label, {
      provenance: `Harborblock City original procedural ${kind} (y-up meters, bottom-center pivot)`,
      license: 'CC0-1.0 / Owner Original Procedural Asset',
    });
    this.lastExportedGlb = {
      fileName: artifact.fileName,
      sha256: artifact.sha256,
      provenance: artifact.provenance,
      license: artifact.license,
      approved: false,
      reviewRequired: true,
      exportedAtIso: artifact.exportedAtIso,
    };
    this.lastFeedback = `Exported ${artifact.fileName} (sha256 ${artifact.sha256.slice(0, 10)}…, approved: false — requires review).`;
    this.emitHudSnapshot();
    return artifact;
  }

  public selectGlbProp(assetId: string) {
    const asset = this.loadedGlbAssets.get(assetId);
    if (!asset) return;
    this.activeGlbPropId = assetId;
    this.activeTool = 'custom_glb';
    this.playMode = 'build';
    this.lastFeedback = `Selected custom 3D prop "${asset.name}" — click the island to place.`;
    this.emitHudSnapshot();
  }

  public removeGlbAsset(assetId: string) {
    const asset = this.loadedGlbAssets.get(assetId);
    if (!asset) return;
    this.loadedGlbAssets.delete(assetId);
    this.keptAssets.delete(assetId);

    for (const role of ['lighthouse', 'boat', 'tree'] as const) {
      if (this.manifestStore.current.slots[role] === asset.sha256) {
        this.manifestStore = clearSlotInManifestStore(this.manifestStore, role);
        delete this.glbOverrides[role];
        this.applyManifestSlotToWorld(role);
      }
    }
    this.persistSceneManifestStore();

    // Remove any placed custom props using this asset and release ref-counted GPU resources
    this.customPropMeshes.forEach((mesh, propId) => {
      if (mesh.userData.assetId === assetId) {
        this.releaseMeshSlotGpuRef(mesh);
        this.customPropsGroup.remove(mesh);
        this.customPropMeshes.delete(propId);
      }
    });

    if (this.activeGlbPropId === assetId) {
      this.activeGlbPropId = null;
      if (this.activeTool === 'custom_glb') this.activeTool = 'shop_cafe';
    }

    this.keepShelf();
    this.lastFeedback = `Removed staged 3D asset "${asset.name}" and released GPU references.`;
    this.emitHudSnapshot();
  }

  public clearSelection() {
    this.selectedRef = null;
    this.emitHudSnapshot();
  }

  /** The city keeps itself while you play, so a reload gives back neither the credits you spent nor the shop you bought. */
  private keepCity() {
    if (!this.cityPlayed || this.disposed) return;
    this.cityKeptAt = this.elapsed;
    // The fog belongs to the story, not to the city.
    const world = this.keepReceipt.isActive()
      ? { ...this.world, atmosphere: { ...this.world.atmosphere, weather: 'clear' as const } }
      : this.world;
    try {
      window.localStorage.setItem(AUTO_SAVE_STORAGE_KEY, serializeWorld(world));
    } catch {
      // private mode or a full disk: the Save button says so when it is pressed
    }
  }

  public saveWorldToStorage(): boolean {
    try {
      const payload = serializeWorld(this.world);
      window.localStorage.setItem(SAVE_STORAGE_KEY, payload);
      const living = this.livingCity.save(this.world, JSON.parse(payload).savedAt);
      if (living) window.localStorage.setItem(LIVING_CITY_STORAGE_KEY, living);
      soundEngine.playCash();
      this.lastFeedback = `City saved (${this.world.shops.length} shops, ${this.world.citizens.length} citizens, ${this.world.trees.length} trees).`;
      this.emitHudSnapshot();
      return true;
    } catch {
      this.lastFeedback = 'Could not save to browser storage.';
      this.emitHudSnapshot();
      return false;
    }
  }

  public loadWorldFromStorage(): boolean {
    const restored = deserializeWorld(window.localStorage.getItem(SAVE_STORAGE_KEY));
    if (!restored) {
      this.lastFeedback = 'No saved city found yet — click Save first.';
      this.emitHudSnapshot();
      return false;
    }
    this.world = restored;
    this.cityClimates = restored.cityClimates ?? createDefaultCityClimates();
    this.world.cityClimates = this.cityClimates;
    this.selectedRef = null;
    this.drivingCarId = null;
    this.rebuildAllDynamicMeshes();
    this.applyAtmosphereVisuals(false);
    soundEngine.playPromptMagic();
    this.lastFeedback = 'Loaded saved multi-city world!';
    this.emitHudSnapshot();
    return true;
  }

  public exportPortableSaveFile(): boolean {
    const envelope = buildPortableCitySaveEnvelope(
      this.world,
      this.sceneOpsLedger.getSnapshot().history,
      this.keepReceipt.serialize(),
    );
    const filename = `harborblock-save-${new Date().toISOString().slice(0, 10)}.json`;
    const ok = triggerUtf8JsonDownload(filename, envelope);
    if (ok) {
      soundEngine.playCash();
      this.lastFeedback = `Downloaded portable UTF-8 save file (${filename}) with city, SceneOps & Keep Your Receipt ledger.`;
      this.emitHudSnapshot();
    }
    return ok;
  }

  public importPortableSaveJson(raw: string): boolean {
    const parsed = parsePortableCitySaveEnvelope(raw);
    if (!parsed) {
      this.lastFeedback = 'Rejected portable save JSON — expected a valid fraymus.harborblock.save.v1 or WorldSaveData file.';
      this.emitHudSnapshot();
      return false;
    }
    this.world = parsed.cityState;
    this.cityClimates = parsed.cityState.cityClimates ?? createDefaultCityClimates();
    this.world.cityClimates = this.cityClimates;
    if (parsed.keepReceiptState) {
      this.keepReceipt = new KeepYourReceiptEngine(parsed.keepReceiptState);
      this.persistKeepReceipt();
    }
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, serializeWorld(this.world));
    } catch {
      // ignore storage quota
    }
    this.selectedRef = null;
    this.drivingCarId = null;
    this.rebuildAllDynamicMeshes();
    this.applyAtmosphereVisuals(false);
    soundEngine.playPromptMagic();
    this.lastFeedback = `Imported portable Harborblock save ($${Math.round(this.world.cash)} CR, ${this.world.shops.length} shops, ${this.world.citizens.length} citizens)!`;
    this.emitHudSnapshot();
    return true;
  }

  public resetWorld() {
    this.world = createStarterWorld();
    this.cityClimates = this.world.cityClimates ?? createDefaultCityClimates();
    this.coins = createStarterCoins();
    this.selectedRef = null;
    this.drivingCarId = null;
    this.playerPos.set(0, groundHeightAt(0, 3.6), 3.6);
    this.playerVel.set(0, 0, 0);
    this.rebuildAllDynamicMeshes();
    this.applyAtmosphereVisuals(false);
    soundEngine.playPlace();
    this.keepCity();
    this.lastFeedback = 'Reset to fresh Harborblock & Frostspire Archipelago.';
    this.emitHudSnapshot();
  }

  public toggleMute(): boolean {
    soundEngine.setMuted(!soundEngine.muted);
    return soundEngine.muted;
  }

  public quickTripTo(landmarkId: string) {
    const lm = WORLD_LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return;

    if (this.drivingCarId) {
      this.exitCar();
    }
    if (this.cinematicMode) {
      this.toggleCinematicMode();
    }

    const pose = computeWorldLandmarkPose(lm);
    const groundY = groundHeightAt(pose.x, pose.z);
    if (lm.id !== 'world_overview') {
      this.playerPos.set(pose.x, groundY, pose.z);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = pose.yaw;
      this.playerMesh.position.copy(this.playerPos);
      this.playerMesh.rotation.y = this.playerYaw;
    }

    // Smooth camera focus onto the destination landmark in Build mode (and immediate snap on software WebGL)
    if (this.playMode !== 'roam') {
      if (this.isSoftwareGl) {
        this.camera.position.set(pose.cameraX, pose.cameraY, pose.cameraZ);
        this.controls.target.set(pose.lookX, pose.lookY, pose.lookZ);
        this.controls.update();
        this.quickTripCameraGlide = null;
      } else {
        this.quickTripCameraGlide = {
          camPos: new THREE.Vector3(pose.cameraX, pose.cameraY, pose.cameraZ),
          target: new THREE.Vector3(pose.lookX, pose.lookY, pose.lookZ),
          remaining: 1.35,
        };
      }
    }

    // Immediately sync climate to the destination city
    if (lm.cityScope === 'frostspire') {
      this.controls.target.x = pose.lookX;
      this.applyAtmosphereVisuals(false);
    } else if (lm.cityScope === 'harborblock') {
      this.controls.target.x = pose.lookX;
      this.applyAtmosphereVisuals(false);
    } else {
      this.applyAtmosphereVisuals(false);
    }

    this.spawnBurst(pose.x, groundY + 1.1, pose.z, 0x38bdf8, 12);
    soundEngine.playPromptMagic();
    this.lastFeedback = `World Travel: ${lm.name} (${WORLD_CITIES[this.activeCityId].shortName} · ${this.activeTemperatureC}°C)`;
    this.emitHudSnapshot();
  }

  private getCinemaBroadcastOverride(): CinemaBroadcastOverride | undefined {
    const snap = this.screenwriter.getSnapshot();
    if (snap.activeTvChannel === 2) {
      const beat = snap.activeBeat;
      return {
        channel: 2,
        badge: beat ? `CH 2 · ${beat.kind.replace(/_/g, ' ').slice(0, 18)}` : 'CH 2 · LIVE DRAMA',
        headline: beat?.headline ?? '10,000 CR COMMONWEALTH RACE',
        subline: beat?.broadcastLine ?? 'All 10 citizens hustling across Harborblock & Frostspire!',
        accentHex: '#fbbf24',
      };
    }
    if (snap.activeTvChannel === 3) {
      const app =
        snap.frayApps.find((a) => a.id === snap.activeCommercialAppId) ?? snap.frayApps[0];
      return {
        channel: 3,
        badge: `CH 3 · ${app.uri.toUpperCase()}`,
        headline: app.name.toUpperCase(),
        subline: app.commercialHook,
        accentHex: '#2dd4bf',
      };
    }
    return undefined;
  }

  public cycleCinemaChannel(delta = 1) {
    this.cinemaChannelOffset += delta;
    const active = getActiveCinemaReel(FIRST_STREET_REELS, this.elapsed, this.cinemaChannelOffset);
    renderCinemaScreenFrame(
      this.cinemaScreen,
      active.reel,
      active.localSec,
      this.cinemaSoundOn,
      this.getCinemaBroadcastOverride(),
    );
    if (this.cinemaSoundOn) {
      soundEngine.playSeededJingle(active.reel.seed, {
        x: this.cinemaPos.x,
        y: 5.4,
        z: this.cinemaPos.z,
      });
    } else {
      soundEngine.playPlace();
    }
    this.spawnBurst(this.cinemaPos.x, 5.5, this.cinemaPos.z + 0.8, 0xfbbf24, 10);
    this.lastFeedback = `First Street TV: Now playing "${active.reel.title}" by ${active.reel.maker}.`;
    this.emitHudSnapshot();
  }

  public toggleCinemaSound(): boolean {
    this.cinemaSoundOn = !this.cinemaSoundOn;
    const active = getActiveCinemaReel(FIRST_STREET_REELS, this.elapsed, this.cinemaChannelOffset);
    renderCinemaScreenFrame(
      this.cinemaScreen,
      active.reel,
      active.localSec,
      this.cinemaSoundOn,
      this.getCinemaBroadcastOverride(),
    );
    soundEngine.playPlace();
    this.lastFeedback = this.cinemaSoundOn
      ? `First Street TV sound ON ("${active.reel.title}").`
      : 'First Street TV muted.';
    this.emitHudSnapshot();
    return this.cinemaSoundOn;
  }

  // -------------------------------------------------------------------------
  // Commonwealth of Signals: FrayPhone OS & Screenwriter AI Public Controls
  // -------------------------------------------------------------------------

  public triggerScreenwriterBeat() {
    const beat = this.screenwriter.triggerBeat();
    this.screenwriter.setTvChannel(2);
    const rigEntry = this.castRigs.find((c) => c.rig.id === beat.subjectId);
    if (rigEntry) {
      rigEntry.poseOverride = { mode: 'cheer', timer: 3.8 };
      this.spawnBurst(rigEntry.rig.group.position.x, rigEntry.rig.group.position.y + 1.8, rigEntry.rig.group.position.z, 0xfbbf24, 12);
    }
    soundEngine.playPromptMagic();
    this.lastFeedback = `Screenwriter AI: ${beat.headline}`;
    this.emitHudSnapshot();
  }

  public simulateAgentLoss(castId: CastId) {
    const beat = this.screenwriter.simulateAgentLoss(castId);
    const agent = this.screenwriter.getCastMember(castId);
    if (beat) {
      this.screenwriter.setTvChannel(2);
      soundEngine.playPromptMagic();
      this.lastFeedback = `Underdog Arc Triggered: ${beat.headline}`;
    } else {
      soundEngine.playPlace();
      this.lastFeedback = `${agent?.shortName ?? castId} took a loss (${agent?.consecutiveLosses ?? 1}/2 toward Underdog Rescue).`;
    }
    this.emitHudSnapshot();
  }

  public simulateAgentBoredom(castId: CastId) {
    const beat = this.screenwriter.simulateAgentBoredom(castId);
    if (beat) {
      this.screenwriter.setTvChannel(2);
      soundEngine.playPromptMagic();
      this.lastFeedback = `Anti-Sandbagging Hook: ${beat.headline}`;
    }
    this.emitHudSnapshot();
  }

  public acceptScreenwriterBeat() {
    const res = this.screenwriter.acceptActiveBeat();
    if (!res.ok) {
      this.lastFeedback = res.summary;
      this.emitHudSnapshot();
      return;
    }
    this.world.cash += res.rewardCash;
    this.world.coins += res.rewardShells;
    const beatStep = this.campaign.completeStep('resolve_screenwriter_beat');
    if (beatStep.newlyCompleted) {
      this.world.cash += beatStep.rewardCash;
      this.world.coins += beatStep.rewardShells;
    }
    for (const c of this.castRigs) {
      c.poseOverride = { mode: 'cheer', timer: 3.2 };
    }
    this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z, 0x34d399, 16);
    soundEngine.playCoin();
    this.lastFeedback = res.summary;
    this.emitHudSnapshot();
  }

  public setRadioStation(stationId: RadioStationId) {
    const station = this.screenwriter.setRadioStation(stationId);
    if (!soundEngine.radioPlaying) {
      soundEngine.toggleRadio();
    }
    soundEngine.playSeededJingle(station.freq.charCodeAt(0) * 19 + station.name.length * 7);
    this.lastFeedback = `Tuned ${station.freq} ${station.name} with ${station.hostName}.`;
    this.emitHudSnapshot();
  }

  public setTvChannel(channelId: TvChannelId) {
    const ch = this.screenwriter.setTvChannel(channelId);
    const active = getActiveCinemaReel(FIRST_STREET_REELS, this.elapsed, this.cinemaChannelOffset);
    renderCinemaScreenFrame(
      this.cinemaScreen,
      active.reel,
      active.localSec,
      this.cinemaSoundOn,
      this.getCinemaBroadcastOverride(),
    );
    soundEngine.playPlace();
    this.lastFeedback = `First Street TV switched to ${ch.code} — ${ch.name}.`;
    this.emitHudSnapshot();
  }

  public launchMockCommercial(appId: string) {
    const spot = this.screenwriter.launchCommercial(appId);
    if (!spot) return;
    const active = getActiveCinemaReel(FIRST_STREET_REELS, this.elapsed, this.cinemaChannelOffset);
    renderCinemaScreenFrame(
      this.cinemaScreen,
      active.reel,
      active.localSec,
      this.cinemaSoundOn,
      this.getCinemaBroadcastOverride(),
    );
    soundEngine.playSeededJingle(spot.id.length * 41 + 17, {
      x: this.cinemaPos.x,
      y: 5.4,
      z: this.cinemaPos.z,
    });
    this.spawnBurst(this.cinemaPos.x, 5.4, this.cinemaPos.z + 0.8, 0x2dd4bf, 14);
    const adStep = this.campaign.completeStep('air_fray_commercial');
    if (adStep.newlyCompleted) {
      this.world.cash += adStep.rewardCash;
      this.world.coins += adStep.rewardShells;
    }
    this.lastFeedback = `Airing CH 3 Commercial for ${spot.uri} on First Street TV!`;
    this.emitHudSnapshot();
  }

  public voteDemocracyPoll(proposalId: string) {
    const poll = this.screenwriter.votePoll(proposalId);
    const voteStep = this.campaign.completeStep('vote_town_referendum');
    if (voteStep.newlyCompleted) {
      this.world.cash += voteStep.rewardCash;
      this.world.coins += voteStep.rewardShells;
    }
    soundEngine.playPromptMagic();
    this.lastFeedback = `Direct Democracy vote recorded! Leading policy: ${poll.enactedTitle ?? 'Counting'}.`;
    this.emitHudSnapshot();
  }

  public claimUniversalDividend() {
    const payout = this.screenwriter.claimUniversalDividend();
    if (payout <= 0) {
      this.lastFeedback = 'Town Surplus UBD is still accruing — check back in a moment.';
      this.emitHudSnapshot();
      return;
    }
    this.world.cash += payout;
    this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z, 0x10b981, 14);
    soundEngine.playCoin();
    this.lastFeedback = `Claimed +$${payout} Universal Basic Dividend from Commonwealth Surplus!`;
    this.emitHudSnapshot();
  }

  public leaseApartment(tierId: ApartmentTierId) {
    const res = this.screenwriter.leaseApartment(tierId, this.world.cash);
    if (!res.ok) {
      this.lastFeedback = `Need $${res.cost} to lease ${res.spec?.name ?? 'apartment'}.`;
      this.emitHudSnapshot();
      return;
    }
    this.world.cash = Math.max(0, this.world.cash - res.cost);
    soundEngine.playPromptMagic();
    this.lastFeedback = `Leased ${res.spec?.name}! (${res.spec?.energyBonus})`;
    if (res.spec) {
      this.quickTripTo(res.spec.landmarkId);
    } else {
      this.emitHudSnapshot();
    }
  }

  public toggleVoltGlideScooter() {
    const riding = this.screenwriter.toggleScooter();
    this.playerScooterMesh.visible = riding;
    if (riding && this.playMode !== 'roam') {
      this.setPlayMode('roam');
    }
    if (riding) {
      const rideStep = this.campaign.completeStep('ride_scooter_or_bridge');
      if (rideStep.newlyCompleted) {
        this.world.cash += rideStep.rewardCash;
        this.world.coins += rideStep.rewardShells;
      }
    }
    soundEngine.playPlace();
    this.lastFeedback = riding
      ? 'Mounted VoltGlide E-Scooter! Cruise across Harborblock & the Grand Strait Bridge.'
      : 'Docked VoltGlide E-Scooter — battery recharging.';
    this.emitHudSnapshot();
  }

  public hailCommonsRide(landmarkId: string) {
    this.quickTripTo(landmarkId);
    this.lastFeedback = `CommonsRide autonomous dispatch arrived at destination!`;
    this.emitHudSnapshot();
  }

  public trainCommonwealthSkill(skillId: SkillId) {
    const res = this.screenwriter.trainSkill(skillId, this.world.cash);
    if (!res.ok) {
      this.lastFeedback = `Need $${res.cost} to train ${res.skill?.label ?? skillId}.`;
      this.emitHudSnapshot();
      return;
    }
    this.world.cash = Math.max(0, this.world.cash - res.cost);
    soundEngine.playCoin();
    this.lastFeedback = `Trained ${res.skill?.label} → Lv.${res.skill?.level} (${res.skill?.xp}/${res.skill?.nextXp} XP)`;
    this.emitHudSnapshot();
  }

  public interactCastRelationship(castId: CastId, action: 'hangout' | 'coffee_date' | 'pep_talk') {
    const res = this.screenwriter.interactRelationship(castId, action);
    const rigEntry = this.castRigs.find((c) => c.rig.id === castId);
    if (rigEntry) {
      rigEntry.poseOverride = { mode: action === 'coffee_date' ? 'cheer' : 'wave', timer: 3.4 };
      this.spawnBurst(
        rigEntry.rig.group.position.x,
        rigEntry.rig.group.position.y + 1.8,
        rigEntry.rig.group.position.z,
        0x34d399,
        10,
      );
    }
    soundEngine.playCoin();
    this.lastFeedback = res.message;
    this.emitHudSnapshot();
  }

  public publishFrameFeedPost(caption: string) {
    const post = this.screenwriter.publishFramePost(caption, this.currentDistrictName);
    if (!post) return;
    soundEngine.playPlace();
    this.lastFeedback = 'Posted to FrameFeed! Neighbors are reacting live.';
    this.emitHudSnapshot();
  }

  public toggleLikeFramePost(postId: string) {
    this.screenwriter.toggleLikePost(postId);
    this.emitHudSnapshot();
  }

  public focusCastMember(castId: CastId) {
    const rigEntry = this.castRigs.find((c) => c.rig.id === castId);
    if (!rigEntry) return;
    const pos = rigEntry.rig.group.position;
    rigEntry.poseOverride = { mode: 'wave', timer: 3.5 };
    if (this.playMode !== 'roam') {
      this.controls.target.set(pos.x, pos.y + 1.1, pos.z);
      this.camera.position.set(pos.x + 7.5, pos.y + 6.5, pos.z + 9.5);
      this.controls.update();
      this.applyAtmosphereVisuals(false);
    } else {
      this.playerPos.set(pos.x + 2.2, groundHeightAt(pos.x + 2.2, pos.z + 2.2), pos.z + 2.2);
      this.playerMesh.position.copy(this.playerPos);
    }
    this.spawnBurst(pos.x, pos.y + 1.8, pos.z, 0x38bdf8, 10);
    soundEngine.playPlace();
    this.lastFeedback = `Spotted ${rigEntry.rig.name} on patrol!`;
    this.emitHudSnapshot();
  }

  public clearFrayPhoneAlerts() {
    this.screenwriter.clearUnreadAlerts();
    this.emitHudSnapshot();
  }

  private hydratePersonalPhone() {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(this.phoneStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedPhoneState>;
      this.personalPhone.hydrate(parsed);
    } catch {
      // Ignore corrupt local storage entries cleanly
    }
  }

  private persistPersonalPhone() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        this.phoneStorageKey,
        JSON.stringify(this.personalPhone.serialize()),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  public sendPhoneMessage(friendId: CastId, text: string) {
    const timeLabel = this.transit.getSnapshot(this.world.atmosphere.weather).formattedTime;
    const res = this.personalPhone.sendMessage(friendId, text, timeLabel);
    if (!res.ok) return;
    const rigEntry = this.castRigs.find((c) => c.rig.id === friendId);
    if (rigEntry) {
      rigEntry.poseOverride = { mode: 'wave', timer: 3.0 };
    }
    soundEngine.playPlace();
    this.persistPersonalPhone();
    this.lastFeedback = res.reply
      ? `${res.reply.senderName} texted back!`
      : 'Message sent.';
    this.emitHudSnapshot();
  }

  // --- All-3 approved 4th engine touch (approved by Vaughn, Round 3): receiveHarborText and spendCredits.
  // Phone texts from the ledger and the 14 First Street lease payment. Pass-through only, no logic:
  // the spine decides in src/shared; these hand the result to the phone and the wallet.
  /** Pass-through: a ledger event's phone text into the existing phone thread (no logic here). */
  public receiveHarborText(key: string, text: string) {
    const timeLabel = this.transit.getSnapshot(this.world.atmosphere.weather).formattedTime;
    if (!this.personalPhone.recordHarborText({ key, text, timeLabel })) return;
    this.persistPersonalPhone();
    this.emitHudSnapshot();
  }

  /** Pass-through: take credits from the player's wallet; false when they cannot afford it. */
  public spendCredits(amount: number): boolean {
    if (!Number.isFinite(amount) || amount <= 0) return amount === 0;
    if (this.world.cash < amount) return false;
    this.world.cash -= amount;
    this.keepCity();
    this.emitHudSnapshot();
    return true;
  }

  public markPhoneThreadRead(friendId: CastId) {
    this.personalPhone.markThreadRead(friendId);
    this.persistPersonalPhone();
    this.emitHudSnapshot();
  }

  public respondToPhoneInvitation(invitationId: string, decision: 'accepted' | 'declined') {
    const timeLabel = this.transit.getSnapshot(this.world.atmosphere.weather).formattedTime;
    const res = this.personalPhone.respondToInvitation(invitationId, decision, timeLabel);
    if (!res.ok) return;
    if (res.rewardCash > 0) {
      this.world.cash += res.rewardCash;
      soundEngine.playCoin();
    } else {
      soundEngine.playPlace();
    }
    this.persistPersonalPhone();
    this.lastFeedback =
      decision === 'accepted'
        ? `Accepted ${res.invitation?.fromName}'s invite to ${res.invitation?.placeName}${res.rewardCash > 0 ? ` (+$${res.rewardCash})` : ''}!`
        : `Sent a raincheck to ${res.invitation?.fromName}.`;
    this.emitHudSnapshot();
  }

  public meetPhoneFriend(friendId: CastId) {
    const friend = this.personalPhone.getFriend(friendId);
    if (!friend) return;
    if (this.activeChamber !== 'overworld') this.exitChamber();
    if (this.transit.getSnapshot(this.world.atmosphere.weather).ridingMode) {
      this.disembarkTransit();
    }
    const rigEntry = this.castRigs.find((c) => c.rig.id === friendId);
    const fx = rigEntry ? rigEntry.rig.group.position.x : friend.spotX;
    const fz = rigEntry ? rigEntry.rig.group.position.z : friend.spotZ;
    const px = fx + 2.0;
    const pz = fz + 2.0;
    const py = groundHeightAt(px, pz);

    this.drivingCarId = null;
    this.playerMesh.visible = true;
    this.playerPos.set(px, py, pz);
    this.playerMesh.position.copy(this.playerPos);
    this.playerYaw = Math.atan2(fx - px, fz - pz);
    this.playerMesh.rotation.y = this.playerYaw;
    this.setPlayMode('roam');
    this.controls.target.set(fx, py + 1.2, fz);
    this.camera.position.set(px + 5.8, py + 5.2, pz + 7.4);
    this.camera.lookAt(fx, py + 1.2, fz);
    if (rigEntry) {
      rigEntry.poseOverride = { mode: 'cheer', timer: 4.0 };
      this.spawnBurst(fx, rigEntry.rig.group.position.y + 1.8, fz, 0x34d399, 14);
    }
    this.applyAtmosphereVisuals(false);
    soundEngine.playCoin();
    this.lastFeedback = `Met up with ${friend.fullName} at ${friend.spotName}!`;
    this.emitHudSnapshot();
  }

  public callPhoneRide(
    optionId: RideDriverOption['id'],
    destName: string,
    destX: number,
    destZ: number,
  ) {
    if (this.activeChamber !== 'overworld') this.exitChamber();
    if (this.transit.getSnapshot(this.world.atmosphere.weather).ridingMode) {
      this.disembarkTransit();
    }
    if (this.drivingCarId) {
      this.drivingCarId = null;
      this.playerMesh.visible = true;
    }

    const res = this.personalPhone.requestRide({
      optionId,
      destinationName: destName,
      originX: this.playerPos.x,
      originZ: this.playerPos.z,
      destX,
      destZ,
      playerCash: this.world.cash,
    });
    if (!res.ok || !res.ride) {
      this.lastFeedback = res.error ?? 'Could not dispatch ride.';
      this.emitHudSnapshot();
      return;
    }

    this.world.cash = Math.max(0, this.world.cash - res.cost);
    this.phoneCabBodyMat.color.set(res.ride.vehicleColorHex);
    this.phoneCabMesh.visible = true;
    this.phoneCabMesh.position.set(
      res.ride.carX,
      groundHeightAt(res.ride.carX, res.ride.carZ) + 0.04,
      res.ride.carZ,
    );
    this.phoneCabMesh.rotation.y = res.ride.carHeading;

    this.setPlayMode('roam');
    soundEngine.playCoin();
    this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z, 0xfacc15, 10);
    this.lastFeedback = `${res.ride.driverName} (${res.ride.serviceName}) is pulling up — heading to ${destName} (-$${res.cost})!`;
    this.emitHudSnapshot();
  }

  public cancelPhoneRide() {
    const res = this.personalPhone.cancelRide();
    if (!res.ok) return;
    if (res.refund > 0) {
      this.world.cash += res.refund;
    }
    this.phoneCabMesh.visible = false;
    this.playerMesh.visible = true;
    soundEngine.playPlace();
    this.lastFeedback =
      res.refund > 0
        ? `Ride canceled — $${res.refund} refunded.`
        : 'Ride canceled.';
    this.emitHudSnapshot();
  }

  public skipPhoneRideToDropoff() {
    const timeLabel = this.transit.getSnapshot(this.world.atmosphere.weather).formattedTime;
    const completed = this.personalPhone.skipToDropoff(timeLabel);
    if (!completed) return;
    const ride = this.personalPhone.getSnapshot().activeRide;
    const destX = ride?.destX ?? this.playerPos.x;
    const destZ = ride?.destZ ?? this.playerPos.z;
    const curbX = destX + 1.8;
    const curbZ = destZ + 1.2;
    const curbY = groundHeightAt(curbX, curbZ);

    this.playerPos.set(curbX, curbY, curbZ);
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.visible = true;
    this.phoneCabMesh.visible = true;
    this.phoneCabMesh.position.set(destX, groundHeightAt(destX, destZ) + 0.04, destZ);
    this.controls.target.set(curbX, curbY + 1.2, curbZ);
    this.camera.position.set(curbX + 7.0, curbY + 5.8, curbZ + 8.5);
    this.camera.lookAt(curbX, curbY + 1.2, curbZ);
    this.applyAtmosphereVisuals(false);
    this.spawnBurst(curbX, curbY + 1.6, curbZ, 0x34d399, 14);
    soundEngine.playCoin();
    this.persistPersonalPhone();
    this.lastFeedback = `Arrived at ${completed.destinationName} with ${completed.driverName}!`;
    this.emitHudSnapshot();
  }

  public ratePhoneRide(rideId: string) {
    if (!this.personalPhone.rateRecentRide(rideId)) return;
    soundEngine.playCoin();
    this.persistPersonalPhone();
    this.lastFeedback = 'Left a 5-star thank-you for your driver!';
    this.emitHudSnapshot();
  }

  public dismissPhoneToast() {
    this.personalPhone.dismissToast();
    this.emitHudSnapshot();
  }

  public runAffectiveClarityCheck(input: string): Affective7AxisResult {
    const res = analyzeWithFraynixRouter(input);
    this.lastAffect = {
      input: input.trim(),
      primary: res.primary,
      opposite: res.opposite,
      intensity: res.intensity,
      sentiment: res.sentiment,
      sarcasm: res.sarcasm,
      socketName: res.socketName,
      trits: res.trits,
      tag: res.tag,
      clarityVerdict: res.clarityVerdict,
    };
    const poseMode: 'cheer' | 'wave' = res.primary === 'joy' ? 'cheer' : 'wave';
    for (const c of this.castRigs) {
      c.poseOverride = { mode: poseMode, timer: 3.6 };
    }
    soundEngine.playPromptMagic();
    this.lastFeedback = `Fraynix Router [${res.socketName}]: ${res.clarityVerdict}`;
    this.emitHudSnapshot();
    return res;
  }

  public toggleBandJam(bpm?: number): boolean {
    if (typeof bpm === 'number' && Number.isFinite(bpm)) {
      this.bandBpm = Math.max(80, Math.min(150, Math.round(bpm)));
    }
    const validation = validateBandJamSession(DEFAULT_FRAYBAND_ROSTER, this.bandBpm);
    if (!validation.ok) {
      this.lastFeedback = validation.error ?? 'Band clock sync failed.';
      this.emitHudSnapshot();
      return false;
    }
    this.bandJamming = !this.bandJamming;
    this.bandBarTimer = 0;
    if (this.bandJamming) {
      this.bandBarCount += 1;
      soundEngine.playBandJamBar(this.bandBpm, 1000 + this.bandBarCount, {
        x: this.theatrePos.x,
        y: 2.2,
        z: this.theatrePos.z,
      });
      for (const c of this.castRigs) {
        c.poseOverride = { mode: 'cheer', timer: 4.0 };
      }
      this.spawnBurst(this.theatrePos.x, 4.2, this.theatrePos.z - 2.0, 0x38bdf8, 12);
      this.cityCoordinator.addMemory(
        `FrayBand started collaborative jam at ${this.bandBpm} BPM (clock owner: ${validation.clockOwner}).`,
      );
      this.lastFeedback = `FrayBand Jam LIVE at ${this.bandBpm} BPM — Pi holding master BeatClockSync!`;
    } else {
      this.lastFeedback = 'FrayBand Jam paused.';
    }
    this.emitHudSnapshot();
    return this.bandJamming;
  }

  public setBandBpm(bpm: number) {
    this.bandBpm = Math.max(80, Math.min(150, Math.round(bpm)));
    this.lastFeedback = `FrayBand BeatClockSync set to ${this.bandBpm} BPM.`;
    this.emitHudSnapshot();
  }

  public runStereoPhaseTest(inverted: boolean) {
    const left: number[] = [];
    const right: number[] = [];
    for (let i = 0; i < 64; i++) {
      const s = Math.sin((i / 64) * Math.PI * 4);
      left.push(s);
      right.push(inverted ? -s * 0.95 : s * 0.9 + Math.cos((i / 64) * Math.PI * 2) * 0.25);
    }
    const analysis = analyzeStereoMidSide(left, right);
    this.bandPhaseCorr = analysis.phaseCorrelation;
    this.bandMonoSafe = analysis.monoSafe;
    soundEngine.playPlace();
    this.lastFeedback = analysis.monoSafe
      ? `Mid/Side Stereo Matrix: Mono-Safe (corr ${analysis.phaseCorrelation}).`
      : `Mid/Side Stereo Warning: Phase cancellation detected (corr ${analysis.phaseCorrelation})!`;
    this.emitHudSnapshot();
  }

  public compileCinemaOtioAndAscii() {
    const editPlan = planMultiAngleEdit(
      90,
      [
        { id: 'CAM_WIDE', angleDeg: 110, lensMm: 24 },
        { id: 'CAM_CLOSE', angleDeg: 145, lensMm: 50 },
        { id: 'CAM_STAGE', angleDeg: 195, lensMm: 85 },
      ],
      [0, 6, 12, 18],
    );
    let cursorFrame = 0;
    const clips = FIRST_STREET_REELS.map((reel) => {
      const frames = reel.durationSec * 24;
      const entry = { name: reel.title, startFrame: cursorFrame, durationFrames: frames };
      cursorFrame += frames;
      return entry;
    });
    const otio = exportOtioTimeline('harborblock_first_street_reel', 24, clips, [
      { name: 'Title Card', frame: 0, color: 'CYAN', comment: 'First Street TV Open' },
      { name: 'Beat Drop', frame: 144, color: 'GREEN', comment: 'FrayBand Sync Cue' },
    ]);
    const asciiChain = buildAsciiAnimaticChain(
      FIRST_STREET_REELS.map((r) => ({
        caption: r.title,
        durationMs: r.durationSec * 1000,
        grid: `[=== ${r.maker.toUpperCase()} ===]`,
      })),
    );
    const verified = verifyAsciiChain(asciiChain.slots, asciiChain.rootHash);
    this.lastCinemaExport = {
      otioSchemaVersion: otio.otioSchemaVersion,
      durationFrames: otio.durationFrames,
      sha256: otio.sha256,
      asciiValid: verified.valid,
      asciiRootHash: verified.rootHash,
      axisViolations: editPlan.axisViolations.length,
    };
    this.cityCoordinator.addMemory(
      `Exported OTIO ${otio.otioSchemaVersion} timeline (${otio.durationFrames}f, hash ${otio.sha256.slice(0, 8)}) & verified ASCII animatic chain.`,
    );
    const downloadableOtio = buildDownloadableOtioTimeline(
      'harborblock_first_street_reel',
      24,
      FIRST_STREET_REELS.map((reel) => ({
        name: reel.title,
        targetUrl: `fray://first-street-tv/${reel.id}`,
        frames: reel.durationSec * 24,
        sha256: otio.sha256,
      })),
    );
    triggerUtf8JsonDownload('harborblock_first_street_reel.otio', downloadableOtio);
    soundEngine.playPromptMagic();
    this.lastFeedback = `Downloaded harborblock_first_street_reel.otio (${otio.durationFrames} frames, SHA ${otio.sha256.slice(0, 8)}) — ASCII chain verified!`;
    this.emitHudSnapshot();
  }

  public runAgencyQuoteAndBrief(
    clientOrg: string,
    brief: string,
    points: number,
    tier: 'local' | 'hybrid' | 'cloud',
  ) {
    const intake = intakeClientBrief(brief, clientOrg);
    const quote = generateDeterministicQuote(points, tier, 1);
    const clearance = auditRightsClearance([
      { assetId: 'harborblock_theme_stem', category: 'music', cleared: true },
      { assetId: 'first_street_cast_rig', category: 'likeness', cleared: true },
    ]);
    this.lastBriefFlags = intake.ambiguityFlags;
    this.lastQuote = quote;
    this.cityCoordinator.addMemory(
      `Quoted ${intake.clientOrg}: $${quote.totalUsd} (${quote.quoteId}, clearance ${clearance.cleared ? 'PASS' : 'BLOCKED'}).`,
    );
    soundEngine.playCash();
    this.lastFeedback = `Agency Quote ${quote.quoteId}: $${quote.totalUsd} (${quote.computeTier} tier, hash ${quote.formulaHash.slice(0, 8)}).`;
    this.emitHudSnapshot();
  }

  public runBrandSafeRewrite(prompt: string) {
    const cleaned = rewriteBrandSafePrompt(prompt);
    this.lastBrandSafe = cleaned;
    soundEngine.playPlace();
    this.lastFeedback =
      cleaned.strippedReferences.length > 0
        ? `Brand-Safe Rewriter stripped ${cleaned.strippedReferences.length} protected reference(s).`
        : 'Prompt already passed Brand-Safe clearance with zero protected references.';
    this.emitHudSnapshot();
  }

  public runReaForensicsScan(sampleText: string) {
    const src = sampleText.trim() || 'fetch("/api/city/sync"); // clean bundle';
    const bytes: number[] = [];
    if (/\bpacked\b/i.test(src)) {
      // Deterministic full-spectrum 256-byte high-entropy vector (H = 8.0)
      for (let i = 0; i < 256; i++) bytes.push((i * 131 + 17) & 0xff);
    } else {
      for (let i = 0; i < src.length; i++) bytes.push(src.charCodeAt(i) & 0xff);
    }
    const entropy = computeSlidingShannonEntropy(bytes, 64, 7.2);
    const scan = scanStaticBundle(src);
    this.lastReaScan = {
      globalEntropy: entropy.globalEntropy,
      packedLikely: entropy.packedLikely,
      endpoints: scan.endpoints,
      cweCount: scan.findings.length,
      astDigest: scan.astDigest,
    };
    soundEngine.playPlace();
    this.lastFeedback = `REA Scan complete: Shannon H=${entropy.globalEntropy} (${entropy.packedLikely ? 'PACKED' : 'CLEAR'}), ${scan.endpoints.length} endpoints, ${scan.findings.length} CWE.`;
    this.emitHudSnapshot();
  }

  public resolveCoordinatorItem(itemId: string, option: string) {
    const resolved = this.cityCoordinator.resolveItem(itemId, option);
    if (!resolved) return;
    if (itemId === 'work_1') {
      this.cycleCinemaChannel(1);
    } else if (itemId === 'work_2') {
      const nextBpm = option.includes('126') ? 126 : 118;
      this.bandBpm = nextBpm;
      if (!this.bandJamming) {
        this.toggleBandJam(nextBpm);
        return;
      }
    }
    soundEngine.playCoin();
    this.lastFeedback = `Coordinator resolved "${resolved.title}" -> ${option}.`;
    this.emitHudSnapshot();
  }

  public setUiOverlayBlocked(blocked: boolean) {
    this.uiOverlayBlocked = blocked;
    if (blocked) {
      this.clearInputs();
    }
  }

  public triggerContextAction() {
    if (this.phase !== 'playing') return;
    if (this.transit.getRidingMode()) {
      this.disembarkTransit();
      return;
    }
    const activePhoneRide = this.personalPhone.getSnapshot().activeRide;
    if (activePhoneRide) {
      if (activePhoneRide.phase === 'driver_en_route') {
        const boarded = this.personalPhone.boardWaitingRide();
        if (boarded) {
          this.drivingCarId = null;
          this.playerMesh.visible = false;
          this.playMode = 'roam';
          this.controls.enabled = false;
          soundEngine.playPlace();
          this.persistPersonalPhone();
          this.lastFeedback = `Hopped into ${boarded.driverName}'s ${boarded.vehicleLabel} toward ${boarded.destinationName}!`;
          this.emitHudSnapshot();
          return;
        }
      } else if (activePhoneRide.phase === 'in_ride') {
        this.skipPhoneRideToDropoff();
        return;
      }
    }
    if (this.activeChamber === 'coop_apartment') {
      // Check proximity to Bed (left) or Desk Workstation (right), else exit to street
      const relX = this.playerPos.x - INTERIOR_CHAMBERS.coop_apartment.centerX;
      const relZ = this.playerPos.z - INTERIOR_CHAMBERS.coop_apartment.centerZ;
      if (Math.hypot(relX - 4.1, relZ + 3.0) < 3.0) {
        this.callbacks.onOpenWorkstationModal?.();
        return;
      }
      if (Math.hypot(relX + 4.1, relZ + 2.9) < 3.0) {
        this.sleepToDawnInApartment();
        return;
      }
      this.exitChamber();
      return;
    }
    if (this.activeChamber === 'polytechnic_lab' || this.activeChamber === 'commons_house_set') {
      this.exitChamber();
      return;
    }
    if (this.campaign.isInUnderGrid()) {
      if (this.nearUnderGridTerminalId) {
        this.decryptUnderGridTerminal(this.nearUnderGridTerminalId);
        return;
      }
      if (this.nearUnderGridExit) {
        this.exitUnderGrid();
        return;
      }
      return;
    }
    if (this.drivingCarId) {
      this.exitCar();
      return;
    }
    if (this.nearInteriorDoor && this.nearInteriorDoor.id !== 'overworld') {
      this.enterChamber(this.nearInteriorDoor.id);
      return;
    }
    if (this.nearMainlandFerry || this.nearFerryPier) {
      this.callbacks.onOpenPassportTerminal?.();
      return;
    }
    if (this.nearPayphone && this.payphoneRinging && !this.activeJob) {
      this.answerPayphone();
      return;
    }
    if (this.nearCarId) {
      this.enterCar(this.nearCarId);
      return;
    }
    if (this.nearPipeId) {
      this.useWarpPipe(this.nearPipeId);
      return;
    }
    if (this.facingLandmarkId === 'first_street_tv') {
      this.cycleCinemaChannel(1);
    } else if (this.facingLandmarkId === 'radio_station' || this.facingLandmarkId === 'jingle_studio') {
      this.callbacks.onOpenStudioModal?.();
    } else if (this.facingLandmarkId === 'harmonicus_theatre' || this.facingLandmarkId === 'pipet_shop') {
      for (const c of this.castRigs) {
        c.poseOverride = { mode: 'cheer', timer: 3.2 };
      }
      soundEngine.playCoin();
      this.lastFeedback = `Visited ${this.facingLandmarkName}! First Street cast cheered!`;
      this.emitHudSnapshot();
    }
  }

  private mountFlatpackDepotAndLivingPersonas() {
    // Harbor Flatpack Depot (IKEA-inspired blue & warm-yellow move-in depot + stacked boxes)
    const depot = new THREE.Group();
    const dx = -13.8;
    const dz = -12.0;
    depot.position.set(dx, groundHeightAt(dx, dz), dz);

    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55, metalness: 0.12 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.08 });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xc29b6e, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.2, metalness: 0.25 });

    const hall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.1, 4.0), blueMat);
    hall.position.set(0, 1.55, 0);
    hall.castShadow = true;
    hall.receiveShadow = true;
    depot.add(hall);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.72, 0.55, 4.12), yellowMat);
    stripe.position.set(0, 2.75, 0);
    depot.add(stripe);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.1), yellowMat);
    awning.position.set(0, 1.85, 2.35);
    depot.add(awning);

    const storefrontWindow = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.25, 0.12), glassMat);
    storefrontWindow.position.set(0, 0.95, 2.02);
    depot.add(storefrontWindow);

    // Stacked flatpack moving cartons & birch desk bundle outside pickup bay
    const boxPositions: Array<[number, number, number, number, number, number]> = [
      [-1.7, 0.25, 2.55, 0.9, 0.5, 0.6],
      [-1.65, 0.68, 2.55, 0.72, 0.36, 0.52],
      [1.75, 0.22, 2.6, 1.15, 0.44, 0.55],
      [1.8, 0.58, 2.6, 0.85, 0.28, 0.48],
    ];
    for (const [bx, by, bz, bw, bh, bd] of boxPositions) {
      const carton = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), boxMat);
      carton.position.set(bx, by, bz);
      carton.castShadow = true;
      depot.add(carton);
    }
    this.scene.add(depot);

    // Spawn 9 trackable turning-20 persona avatars synced to PersonaLifeEngine
    const snap = this.personaLife.getSnapshot();
    const pantsPalette = ['#1e293b', '#334155', '#1e3a5f', '#27272a'];
    const hairPalette = ['#1f2937', '#451a03', '#3f2e21', '#18181b', '#78350f'];
    snap.personas.forEach((p, idx) => {
      const avatar = buildCitizenModel(
        {
          shirtColor: p.jacketHex,
          pantsColor: pantsPalette[idx % pantsPalette.length],
          hairColor: hairPalette[idx % hairPalette.length],
        },
        this.textures,
        false,
      );
      // Subtle floating accent ring under feet so tracked residents read clearly on CH 06
      const markerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 20),
        new THREE.MeshBasicMaterial({
          color: p.accentHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        }),
      );
      markerRing.rotation.x = -Math.PI / 2;
      markerRing.position.y = 0.04;
      avatar.add(markerRing);

      const y = groundHeightAt(p.worldX, p.worldZ);
      avatar.position.set(p.worldX, y, p.worldZ);
      this.scene.add(avatar);
      this.personaAvatars.set(p.slug, {
        group: avatar,
        walkPhase: idx * 0.9,
        prevX: p.worldX,
        prevZ: p.worldZ,
      });
    });
  }

  public setHomeTvChannel(channel: HomeTvChannelNumber) {
    this.homeTvChannel = channel;
    soundEngine.playPlace();
    this.emitHudSnapshot();
  }

  public stepHomeTvChannel(delta: 1 | -1) {
    this.homeTvChannel = stepTvChannel(this.homeTvChannel, delta);
    soundEngine.playPlace();
    this.emitHudSnapshot();
  }

  public trackLivingPersona(slug: PersonaSlug, switchToChannel6 = true) {
    this.trackedPersonaSlug = slug;
    if (switchToChannel6) {
      this.homeTvChannel = 6;
    }
    const p = this.personaLife.getPersona(slug);
    if (p) {
      this.lastFeedback = `Tracking ${p.fullName} (20) — ${p.activeBlock.title} at ${p.activeBlock.locationName}.`;
    }
    soundEngine.playPlace();
    this.emitHudSnapshot();
  }

  public focusLivingPersonaInWorld(slug: PersonaSlug) {
    this.trackedPersonaSlug = slug;
    const p = this.personaLife.getPersona(slug);
    if (!p) return;
    if (this.phase === 'title') {
      this.homeTvChannel = 6;
    } else {
      this.controls.target.set(p.worldX, groundHeightAt(p.worldX, p.worldZ) + 1.2, p.worldZ);
      this.camera.position.set(p.worldX + 9.5, 9.0, p.worldZ + 11.0);
      this.controls.update();
    }
    this.lastFeedback = `Camera locked on ${p.fullName} — ${p.activeBlock.title} (${p.emotion.label}).`;
    soundEngine.playPlace();
    this.emitHudSnapshot();
  }

  public helpPersonaMoveIn(slug: PersonaSlug) {
    const res = this.personaLife.helpMoveIn(slug);
    if (res.ok) {
      const p = this.personaLife.getPersona(slug);
      if (p) {
        this.spawnBurst(p.worldX, groundHeightAt(p.worldX, p.worldZ) + 1.4, p.worldZ, 0xfacc15, 14);
      }
      soundEngine.playPlace();
      this.lastFeedback = res.message;
      this.emitHudSnapshot();
    }
    return res;
  }

  public joinPersonaStudyGroup(slug: PersonaSlug) {
    const res = this.personaLife.joinStudyGroup(slug);
    if (res.ok) {
      const p = this.personaLife.getPersona(slug);
      if (p) {
        this.spawnBurst(p.worldX, groundHeightAt(p.worldX, p.worldZ) + 1.4, p.worldZ, 0x38bdf8, 12);
      }
      soundEngine.playCoin();
      this.lastFeedback = res.message;
      this.emitHudSnapshot();
    }
    return res;
  }

  public contributePersonaMutualAid(slug: PersonaSlug) {
    const res = this.personaLife.contributeMutualAid(slug, 10);
    if (res.ok) {
      const p = this.personaLife.getPersona(res.recipientSlug);
      if (p) {
        this.spawnBurst(p.worldX, groundHeightAt(p.worldX, p.worldZ) + 1.6, p.worldZ, 0x34d399, 16);
      }
      soundEngine.playCoin();
      this.lastFeedback = res.message;
      this.emitHudSnapshot();
    }
    return res;
  }

  public toggleHomeTvAudio() {
    this.toggleRadio();
  }

  // --- All-3 hooks: the only three engine touches for CH 00, 14 First Street and the Chronos sky.
  // The director, the shop and the clock decide in src/shared; these only show what they decided.

  private findActorPosition(actorId: string): { x: number; z: number } | null {
    const rig = this.castRigs.find((c) => c.rig.id === actorId);
    if (rig) return { x: rig.rig.group.position.x, z: rig.rig.group.position.z };
    const avatar = this.personaAvatars.get(actorId as PersonaSlug);
    if (avatar) return { x: avatar.group.position.x, z: avatar.group.position.z };
    const kr = this.keepReceiptModels;
    if (kr?.overworldGroup.visible) {
      const g = actorId === 'double' ? kr.cartoonYouGroup : actorId === 'pi' ? kr.cartoonPiGroup : null;
      if (g) return { x: g.position.x, z: g.position.z };
    }
    if (actorId === 'ferry') {
      const pose = sampleFerryPose(this.transit.clock.minuteOfDay, 0);
      return { x: pose.x, z: pose.z };
    }
    return null;
  }

  private ch00ShotPose(placeId: string, actorId: string) {
    const place = harborPlace(placeId);
    const actor = this.findActorPosition(actorId);
    return shotPose(place, actor?.x ?? place.signX, actor?.z ?? place.signZ);
  }

  /** Hook 1. CH 00 frames the actor if present, else the place sign. With spawnPlayer, Step off the
   *  ferry lands the player in front of that place, facing the same actor or sign. */
  public focusCamera(placeId: string, actorId: string, spawnPlayer = false): 'actor' | 'sign' {
    const place = harborPlace(placeId);
    const actor = this.findActorPosition(actorId);
    const tx = actor?.x ?? place.signX;
    const tz = actor?.z ?? place.signZ;
    if (!spawnPlayer) {
      this.ch00Focus = { placeId, actorId };
      return actor ? 'actor' : 'sign';
    }
    this.ch00Focus = null;
    const y = groundHeightAt(place.spawnX, place.spawnZ);
    this.playerPos.set(place.spawnX, y, place.spawnZ);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = facingYaw(place.spawnX, place.spawnZ, tx, tz);
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    this.camera.position.set(place.spawnX - Math.sin(this.playerYaw) * 8, y + 5.6, place.spawnZ - Math.cos(this.playerYaw) * 8);
    this.camera.lookAt(tx, y + 1.5, tz);
    this.lastFeedback = `Stepped off the ferry at ${place.name}.`;
    this.emitHudSnapshot();
    return actor ? 'actor' : 'sign';
  }

  /** Hook 2. Dresses 14 First Street from stageVisual(state): lease sign, scaffold, crates, counter,
   *  menu board, lantern, and the waiting object on a counter. No shop logic here. */
  public renderStageVisual(d: {
    stage: string;
    signText: string;
    scaffoldLevel: number;
    progress01: number;
    props: string[];
    counterObject?: string | null;
  }) {
    const key = JSON.stringify(d);
    if (key === this.stageVisualKey) return;
    this.stageVisualKey = key;
    this.keepReceiptModels.shop14Group.visible = d.stage !== 'open';
    if (!this.stageVisualGroup) {
      this.stageVisualGroup = new THREE.Group();
      this.stageVisualGroup.position.set(
        FIRST_STREET_STAGE.x,
        groundHeightAt(FIRST_STREET_STAGE.x, FIRST_STREET_STAGE.z),
        FIRST_STREET_STAGE.z,
      );
      this.scene.add(this.stageVisualGroup);
    }
    const group = this.stageVisualGroup;
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
    });
    group.clear();

    const label = (text: string, w: number, h: number, bg: string, ink: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = Math.round((512 * h) / w);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let size = Math.round(canvas.height * 0.42);
      ctx.font = `bold ${size}px system-ui, sans-serif`;
      while (ctx.measureText(text).width > canvas.width * 0.9 && size > 12) {
        size -= 2;
        ctx.font = `bold ${size}px system-ui, sans-serif`;
      }
      ctx.fillText(text, canvas.width / 2, canvas.height / 2);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    };
    const box = (w: number, h: number, dd: number, color: number, x: number, y: number, z: number, glow = false) => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...(glow ? { emissive: new THREE.Color(color), emissiveIntensity: 1.2 } : {}) });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };

    // The sign out front always carries stageVisual's words: FOR LEASE 0 / 120, COMING SOON, OPEN.
    const signX = HARBOR_PLACES['14-first'].signX - FIRST_STREET_STAGE.x;
    box(0.12, 1.5, 0.12, 0x3a2a35, signX, 0.75, 2.75);
    const sign = label(d.signText, 2.2, 0.8, d.stage === 'open' ? '#17142a' : '#f3e4c8', d.stage === 'open' ? '#ffd27a' : '#17142a');
    sign.position.set(signX, 1.75, 2.82);
    group.add(sign);
    if (d.stage === 'vacant' || d.stage === 'pooling') {
      box(2.0, 0.08, 0.04, 0x3a2a35, signX, 1.3, 2.84);
      const fill = Math.max(0.02, Math.min(1, d.progress01));
      box(2.0 * fill, 0.08, 0.06, 0x2f8178, signX - (2.0 * (1 - fill)) / 2, 1.3, 2.86);
    }
    for (let i = 0; i < d.scaffoldLevel; i++) {
      box(4.6, 0.1, 0.5, 0x8a5f42, 0, 1.15 * (i + 1), 1.95);
    }
    if (d.scaffoldLevel > 0) {
      for (const x of [-2.25, 2.25]) box(0.1, 1.15 * d.scaffoldLevel + 0.5, 0.1, 0x9aa3ad, x, (1.15 * d.scaffoldLevel + 0.5) / 2, 1.95);
    }
    if (d.props.includes('crates')) {
      box(0.7, 0.6, 0.7, 0xa47148, 1.7, 0.3, 2.7);
      box(0.6, 0.5, 0.6, 0x8a5f42, 1.1, 0.25, 3.1);
    }
    if (d.props.includes('ladder')) box(0.5, 2.6, 0.08, 0xc89b5a, -2.0, 1.3, 2.3).rotation.x = -0.25;
    if (d.props.includes('counter')) box(2.4, 0.95, 0.7, 0x92400e, 0, 0.48, FIRST_STREET_COUNTER.z - FIRST_STREET_STAGE.z);
    if (d.props.includes('menu-board')) {
      const menu = label('MENU', 0.9, 1.1, '#1f2a24', '#fff1d6');
      menu.position.set(1.9, 0.9, 2.9);
      group.add(menu);
    }
    if (d.props.includes('lantern')) box(0.34, 0.42, 0.34, 0xffc46e, 1.0, 2.5, 2.3, true);

    // What your double left while you were gone sits on a counter: 14 First's once it has one, else Mina's.
    if (d.counterObject) {
      const spot = d.props.includes('counter') ? FIRST_STREET_COUNTER : MINA_COUNTER;
      const lx = spot.x - FIRST_STREET_STAGE.x;
      const lz = spot.z - FIRST_STREET_STAGE.z;
      const base = groundHeightAt(spot.x, spot.z) - group.position.y;
      box(0.32, 0.22, 0.24, 0xd9a441, lx, base + spot.y + 0.11, lz, true);
      const tag = label(d.counterObject.toUpperCase(), 1.6, 0.34, '#fff8e6', '#17142a');
      tag.position.set(lx, base + spot.y + 0.62, lz + 0.05);
      group.add(tag);
    }
  }

  /** Hook 4. The outposts the Ferry Desk stamped, drawn on their lots of the CH 08 shore. */
  public showOutposts(list: readonly FjordOutpost[]) {
    this.fjord.showOutposts(list);
  }

  /** Hook 3. Sky lighting from a Chronos minute of day. The caller skips it while a sky prompt rules. */
  public setSkyMinute(minuteOfDay: number) {
    const phase = minuteOfDayToSkyPhase(minuteOfDay);
    for (const id of Object.keys(this.cityClimates) as CityId[]) {
      this.cityClimates[id] = { ...this.cityClimates[id], timeOfDay: phase };
    }
    this.world.cityClimates = this.cityClimates;
    this.applyAtmosphereVisuals(false);
    this.emitHudSnapshot();
  }

  // --- "Keep Your Receipt" Parallel Dusk Universe ---

  private persistKeepReceipt() {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(KEEP_RECEIPT_STORAGE_KEY, this.keepReceipt.serialize());
      } catch {
        // ignore storage quota errors
      }
    }
    const snap = this.keepReceipt.getSnapshot();
    this.keepReceiptModels?.updateReceiptWall(snap.receipts, snap.newcomerName);
  }

  public enterKeepYourReceiptWorld() {
    this.keepReceipt.setActive(true);
    this.phase = 'playing';
    this.playMode = 'roam';
    this.world.atmosphere.timeOfDay = 'sunset';
    this.world.atmosphere.weather = 'fog';
    this.applyAtmosphereVisuals(true);

    const spawn = DUSK_LANDMARKS.ferrySpawn;
    this.playerPos.set(spawn.x, groundHeightAt(spawn.x, spawn.z), spawn.z);
    this.playerYaw = Math.atan2(
      DUSK_LANDMARKS.minaSoupShop.x - spawn.x,
      DUSK_LANDMARKS.minaSoupShop.z - spawn.z,
    );
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    if (this.keepReceiptModels) {
      this.keepReceiptModels.overworldGroup.visible = true;
    }
    this.persistKeepReceipt();
    this.lastFeedback = 'Parallel Dusk: Step off the ferry toward Mina’s Dusk Soup Shop on First Street.';
    soundEngine.playPlace();
    this.emitHudSnapshot();
  }

  public exitKeepYourReceiptWorld() {
    this.keepReceipt.setActive(false);
    this.world.atmosphere.weather = 'clear';
    this.applyAtmosphereVisuals(true);
    this.playerPos.set(0, groundHeightAt(0, 3.6), 3.6);
    this.playerMesh.position.copy(this.playerPos);
    if (this.camera.position.y < this.playerPos.y) this.snapRoamCamera();
    if (this.keepReceiptModels) {
      this.keepReceiptModels.overworldGroup.visible = false;
    }
    this.lastFeedback = 'Returned to main Harborblock City.';
    soundEngine.playPlace();
    this.emitHudSnapshot();
  }

  public buySoupAtMina() {
    const timeLabel = this.personaLife.getSnapshot().formattedTime;
    const mx = DUSK_LANDMARKS.minaSoupShop.x;
    const mz = DUSK_LANDMARKS.minaSoupShop.z + 2.6;
    this.keepReceipt.exitBasement();
    if (this.world.cash < SOUP_PRICE) {
      this.lastFeedback = `Mina keeps the ladle still. Soup is ${SOUP_PRICE} credits, and you have ${Math.floor(this.world.cash)}.`;
      soundEngine.playPlace();
      this.emitHudSnapshot();
      return;
    }
    this.playerPos.set(mx, groundHeightAt(mx, mz), mz);
    this.playerYaw = Math.PI;
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    if (this.camera.position.y < this.playerPos.y) this.snapRoamCamera();

    this.world.cash -= SOUP_PRICE;
    const res = this.keepReceipt.buySoupAtMina(timeLabel);
    this.spawnBurst(mx, groundHeightAt(mx, mz) + 1.5, DUSK_LANDMARKS.minaSoupShop.z + 1.4, 0xf59e0b, 16);
    soundEngine.playCoin();
    this.persistKeepReceipt();
    this.lastFeedback = res.grantedKey14
      ? 'Mina handed you clam soup—and billed you for Brass Key #14 (14 First Street) you never ordered!'
      : 'Mina remembered your order and pinned another thermal receipt in your name.';
    this.emitHudSnapshot();
  }

  public triggerTwoPisEncounter() {
    const cx = DUSK_LANDMARKS.cartoonPiSpot.x;
    const cz = DUSK_LANDMARKS.cartoonPiSpot.z + 2.4;
    this.keepReceipt.exitBasement();
    this.playerPos.set(cx, groundHeightAt(cx, cz), cz);
    this.playerYaw = Math.PI;
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    if (this.camera.position.y < this.playerPos.y) this.snapRoamCamera();

    this.keepReceipt.triggerTwoPisEncounter();
    this.spawnBurst(cx, groundHeightAt(cx, cz) + 1.6, DUSK_LANDMARKS.cartoonPiSpot.z, 0x22d3ee, 16);
    soundEngine.playPlace();
    this.persistKeepReceipt();
    this.lastFeedback = 'Cartoon Pi asked about the holes in everyone’s skin—and the REAL Pi just walked up behind him.';
    this.emitHudSnapshot();
  }

  public unlock14FirstStreet() {
    const res = this.keepReceipt.unlockAndEnter14FirstStreet();
    if (res.ok) {
      this.playerPos.set(
        FOURTEEN_FIRST_BASEMENT_COORDS.spawnX,
        FOURTEEN_FIRST_BASEMENT_COORDS.floorY,
        FOURTEEN_FIRST_BASEMENT_COORDS.spawnZ,
      );
      this.playerMesh.position.copy(this.playerPos);
      this.camera.position.set(
        FOURTEEN_FIRST_BASEMENT_COORDS.centerX,
        FOURTEEN_FIRST_BASEMENT_COORDS.floorY + 2.45,
        FOURTEEN_FIRST_BASEMENT_COORDS.centerZ + 3.45,
      );
      this.camera.lookAt(
        FOURTEEN_FIRST_BASEMENT_COORDS.centerX,
        FOURTEEN_FIRST_BASEMENT_COORDS.floorY + 2.2,
        FOURTEEN_FIRST_BASEMENT_COORDS.centerZ - 4.95,
      );
      this.persistKeepReceipt();
      soundEngine.playCoin();
      this.lastFeedback = 'Unlocked 14 First Street. Downstairs: a wall of receipts in your name and your face drawn as a cartoon.';
    } else {
      const s14 = DUSK_LANDMARKS.shop14FirstStreet;
      this.playerPos.set(s14.x, groundHeightAt(s14.x, s14.z + 2.8), s14.z + 2.8);
      this.playerMesh.position.copy(this.playerPos);
      soundEngine.playPlace();
      this.lastFeedback = res.error ?? '14 First Street is locked.';
    }
    this.emitHudSnapshot();
    return res;
  }

  public inspectReceiptWall() {
    this.keepReceipt.inspectReceiptWall();
    this.persistKeepReceipt();
    soundEngine.playPlace();
    this.lastFeedback = 'Inspected the Wall of Receipts below 14 First Street. The cat-and-mouse hunt with Cartoon You is live.';
    this.emitHudSnapshot();
  }

  /** Puts the walking camera behind you at once. Without it the camera drifts up through the ground. */
  private snapRoamCamera() {
    this.clearViewAt = -1;
    this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z).add(ROAM_CAMERA);
    this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z);
  }

  public exit14FirstStreetBasement() {
    this.keepReceipt.exitBasement();
    const s14 = DUSK_LANDMARKS.shop14FirstStreet;
    this.playerPos.set(s14.x, groundHeightAt(s14.x, s14.z + 3.0), s14.z + 3.0);
    this.playerYaw = 0;
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    if (this.camera.position.y < this.playerPos.y) this.snapRoamCamera();
    soundEngine.playPlace();
    this.lastFeedback = 'Stepped back onto First Street outside 14 First Street.';
    this.emitHudSnapshot();
  }

  public confrontCartoonYou() {
    this.keepReceipt.exitBasement();
    const snap = this.keepReceipt.getSnapshot();
    const cx = snap.cartoonYou.x;
    const cz = snap.cartoonYou.z;
    this.playerPos.set(cx, groundHeightAt(cx, cz + 2.4), cz + 2.4);
    this.playerYaw = Math.PI;
    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    if (this.camera.position.y < this.playerPos.y) this.snapRoamCamera();

    this.spawnBurst(cx, groundHeightAt(cx, cz) + 1.5, cz, 0xf43f5e, 20);
    this.keepReceipt.confrontCartoonYou();
    soundEngine.playCoin();
    this.persistKeepReceipt();
    this.lastFeedback = 'You cornered Cartoon You under a streetlight—they slipped a warm receipt into your palm and bolted!';
    this.emitHudSnapshot();
  }

  public simulateKeepReceiptAway() {
    const res = this.keepReceipt.simulateWhileAway(1);
    this.persistKeepReceipt();
    soundEngine.playCoin();
    this.lastFeedback = `Day ${res.newDay}: While you were away, Cartoon You forged "${res.newReceipt.item}" at ${res.newReceipt.shopName}.`;
    this.emitHudSnapshot();
  }

  public dismissKeepReceiptDialogue() {
    this.keepReceipt.dismissDialogue();
    this.emitHudSnapshot();
  }

  public setKeepReceiptNewcomerName(name: string) {
    this.keepReceipt.setNewcomerName(name);
    this.persistKeepReceipt();
    this.emitHudSnapshot();
  }

  // --- Event Listeners & Interactions ---

  private bindEvents() {
    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('hashchange', this.boundHashChange);
    window.addEventListener('pagehide', this.boundPageHide);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointerup', this.boundPointerUp);
  }

  private clearInputs() {
    this.keys.clear();
    this.justPressed.clear();
  }

  private onResize() {
    if (this.disposed) return;
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onKeyDown(e: KeyboardEvent) {
    // Ignore typing in text inputs or when a UI overlay/drawer (FrayPhone, Workstation, Modals) is open
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || this.uiOverlayBlocked) return;

    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);

    if (this.phase === 'playing') {
      if (e.code === 'Space') {
        this.jumpBufferTimer = 0.14;
      }
      if (e.code === 'KeyE') {
        this.triggerContextAction();
      }
      if (e.code === 'KeyF' && this.playMode === 'roam') {
        this.useActiveGadget();
      }
      if (e.code === 'KeyQ' && this.playMode === 'roam') {
        this.cycleGadget();
      }
      if (e.code === 'KeyH' && this.drivingCarId) {
        soundEngine.playHorn();
      }
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    // Variable jump cut when releasing Space early while ascending
    if (e.code === 'Space' && this.playerVel.y > 2.5 && !this.drivingCarId) {
      this.playerVel.y *= 0.48;
    }
  }

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerMove(e: PointerEvent) {
    if (this.phase !== 'playing' || this.playMode !== 'build') {
      this.ghostCursor.visible = false;
      return;
    }
    const now = performance.now();
    if (now - this.lastRaycastMs < 45) return;
    this.lastRaycastMs = now;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const targets: THREE.Object3D[] =
      this.activeTool === 'boat_sailboat'
        ? [this.envRefs.waterMesh]
        : [
            this.envRefs.landMesh,
            this.secondCityRefs.landMesh,
            ...this.bridgeRefs.deckMeshes,
            this.envRefs.waterMesh,
          ];
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) {
      this.ghostCursor.visible = false;
      return;
    }
    const pt = hits[0].point;
    const isBoat = this.activeTool === 'boat_sailboat';
    const isBlock = this.activeTool.startsWith('block_');
    const gx = isBlock ? snapToGrid(pt.x) : pt.x;
    const gz = isBlock ? snapToGrid(pt.z) : pt.z;

    if (isBoat) {
      this.ghostCursor.visible = getTerrainZone(gx, gz) === 'water';
      this.ghostCursor.position.set(gx, 0.35, gz);
      this.ghostCursor.scale.set(1.3, 0.6, 2.0);
    } else if (isOnLand(gx, gz)) {
      this.ghostCursor.visible = true;
      const gy = isBlock
        ? computeBlockStackY(this.world.blocks, gx, gz) + 0.75
        : groundHeightAt(gx, gz) + 0.75;
      this.ghostCursor.position.set(gx, gy, gz);
      const s = this.activeTool.startsWith('shop_')
        ? 2.4
        : this.activeTool === 'lighthouse'
          ? 2.0
          : this.activeTool === 'custom_glb'
            ? 1.8
            : 1.0;
      this.ghostCursor.scale.set(s, s * 0.85, s);
    } else {
      this.ghostCursor.visible = false;
    }
  }

  private onPointerDown(e: PointerEvent) {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  }

  private onPointerUp(e: PointerEvent) {
    if (this.phase !== 'playing' || e.button !== 0) return;
    // Ignore orbit drags
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 6) return;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    if (this.playMode === 'demolish') {
      this.handleDemolishClick();
      return;
    }

    if (this.playMode === 'build') {
      // First check if user clicked First Street landmarks, Payphone, Radio/Studio, a Shop, or a Citizen
      const interactHits = this.raycaster.intersectObjects(
        [
          this.payphoneMesh,
          this.radioStationMesh,
          this.recordingStudioMesh,
          this.cinemaScreen.group,
          this.harmonicusTheatreMesh,
          this.pipetShopMesh,
          this.shopsGroup,
          this.citizensGroup,
        ],
        true,
      );
      if (interactHits.length > 0) {
        let cur: THREE.Object3D | null = interactHits[0].object;
        while (
          cur &&
          cur !== this.payphoneMesh &&
          cur !== this.radioStationMesh &&
          cur !== this.recordingStudioMesh &&
          cur !== this.cinemaScreen.group &&
          cur !== this.harmonicusTheatreMesh &&
          cur !== this.pipetShopMesh &&
          !cur.userData.entityType
        ) {
          cur = cur.parent;
        }
        if (cur === this.payphoneMesh) {
          this.answerPayphone();
          return;
        }
        if (cur === this.radioStationMesh || cur === this.recordingStudioMesh) {
          this.callbacks.onOpenStudioModal?.();
          return;
        }
        if (cur === this.cinemaScreen.group) {
          this.cycleCinemaChannel(1);
          return;
        }
        if (cur === this.harmonicusTheatreMesh) {
          for (const c of this.castRigs) c.poseOverride = { mode: 'cheer', timer: 3.4 };
          this.spawnBurst(this.theatrePos.x, 4.2, this.theatrePos.z - 2.2, 0x2dd4bf, 14);
          soundEngine.playPromptMagic();
          this.lastFeedback = 'Harmonicus Grand Theatre: Tonight’s copper-dome showcase is live!';
          this.emitHudSnapshot();
          return;
        }
        if (cur === this.pipetShopMesh) {
          for (const c of this.castRigs) c.poseOverride = { mode: 'wave', timer: 3.0 };
          this.spawnBurst(this.pipetShopPos.x, 3.6, this.pipetShopPos.z - 1.5, 0xfacc15, 12);
          soundEngine.playCoin();
          this.lastFeedback = "PiPet's Pet Shop: Pi waves from behind the golden paw counter!";
          this.emitHudSnapshot();
          return;
        }
        if (cur?.userData.entityType === 'shop') {
          const shopId = cur.userData.entityId as string;
          this.selectedRef = { type: 'shop', id: shopId };
          const shop = this.world.shops.find((s) => s.id === shopId);
          if (shop && shop.storedCash > 0) {
            this.collectShopCash(shopId);
          } else {
            this.emitHudSnapshot();
          }
          return;
        }
        if (cur?.userData.entityType === 'citizen') {
          const citId = cur.userData.entityId as string;
          this.selectedRef = { type: 'citizen', id: citId };
          this.greetCitizen(citId);
          return;
        }
      }

      // Otherwise place the selected Build Tool on the terrain/water
      this.handleBuildPlacement();
    }
  }

  private handleDemolishClick() {
    const groups = [
      this.blocksGroup,
      this.treesGroup,
      this.shopsGroup,
      this.lighthousesGroup,
      this.boatsGroup,
      this.marioGroup,
      this.customPropsGroup,
    ];
    const hits = this.raycaster.intersectObjects(groups, true);
    if (hits.length === 0) return;

    let cur: THREE.Object3D | null = hits[0].object;
    while (cur && !cur.userData.entityType) cur = cur.parent;
    if (!cur) return;

    const { entityType, entityId } = cur.userData as { entityType: string; entityId: string };
    const pos = cur.position.clone();

    if (entityType === 'block') {
      this.world.blocks = this.world.blocks.filter((b) => b.id !== entityId);
      this.blocksGroup.remove(cur);
      this.blockMeshes.delete(entityId);
    } else if (entityType === 'tree') {
      this.world.trees = this.world.trees.filter((t) => t.id !== entityId);
      this.treesGroup.remove(cur);
      this.treeMeshes.delete(entityId);
    } else if (entityType === 'shop') {
      this.world.shops = this.world.shops.filter((s) => s.id !== entityId);
      this.shopsGroup.remove(cur);
      this.shopMeshes.delete(entityId);
      if (this.selectedRef?.id === entityId) this.selectedRef = null;
    } else if (entityType === 'lighthouse') {
      this.world.lighthouses = this.world.lighthouses.filter((l) => l.id !== entityId);
      this.lighthousesGroup.remove(cur);
      this.lighthouseMeshes.delete(entityId);
    } else if (entityType === 'boat') {
      this.world.boats = this.world.boats.filter((b) => b.id !== entityId);
      this.boatsGroup.remove(cur);
      this.boatMeshes.delete(entityId);
    } else if (entityType === 'mario') {
      this.world.marioProps = this.world.marioProps.filter((p) => p.id !== entityId);
      this.marioGroup.remove(cur);
      this.marioMeshes.delete(entityId);
    } else if (entityType === 'custom_glb') {
      this.customPropsGroup.remove(cur);
      this.customPropMeshes.delete(entityId);
      this.keepShelf();
    } else {
      return;
    }

    this.spawnBurst(pos.x, pos.y + 0.9, pos.z, 0xf87171, 14);
    soundEngine.playBreak();
    this.lastFeedback = `Demolished ${entityType === 'custom_glb' ? '3D prop' : entityType}.`;
    this.emitHudSnapshot();
  }

  private handleBuildPlacement() {
    if (this.activeTool === 'custom_glb') {
      const asset = this.activeGlbPropId ? this.loadedGlbAssets.get(this.activeGlbPropId) : undefined;
      if (!asset) {
        this.lastFeedback = 'Import a .glb 3D model first via the 3D .glb button.';
        this.emitHudSnapshot();
        return;
      }
      const hits = this.raycaster.intersectObjects(
        [this.envRefs.landMesh, this.secondCityRefs.landMesh, ...this.bridgeRefs.deckMeshes],
        false,
      );
      if (hits.length === 0) return;
      const pt = hits[0].point;
      if (!isOnLand(pt.x, pt.z)) {
        this.lastFeedback = 'Click on either city island to place your custom 3D prop.';
        this.emitHudSnapshot();
        return;
      }
      this.mountCustomGlbProp(asset, pt.x, pt.z, true);
      soundEngine.playPlace();
      this.lastFeedback = `Placed custom 3D prop "${asset.name}".`;
      this.emitHudSnapshot();
      return;
    }

    const toolSpec = BUILD_TOOLS.find((t) => t.id === this.activeTool);
    if (!toolSpec) return;

    const hits = this.raycaster.intersectObjects(
      [
        this.envRefs.landMesh,
        this.secondCityRefs.landMesh,
        ...this.bridgeRefs.deckMeshes,
        this.envRefs.waterMesh,
      ],
      false,
    );
    if (hits.length === 0) return;

    const pt = hits[0].point;
    const isBoat = this.activeTool === 'boat_sailboat';

    if (isBoat && getTerrainZone(pt.x, pt.z) !== 'water') {
      this.lastFeedback = 'Click the harbor water to launch a boat!';
      this.emitHudSnapshot();
      return;
    }
    if (!isBoat && !isOnLand(pt.x, pt.z)) {
      this.lastFeedback = 'Click on the city island to build there.';
      this.emitHudSnapshot();
      return;
    }

    if (this.world.cash < toolSpec.cost) {
      this.lastFeedback = `Need $${toolSpec.cost} to place ${toolSpec.label} (collect cash from shops or glowing shells!).`;
      this.emitHudSnapshot();
      return;
    }
    this.world.cash -= toolSpec.cost;

    if (this.activeTool.startsWith('block_')) {
      const mat = this.activeTool.replace('block_', '') as BlockMaterial;
      const gx = snapToGrid(pt.x);
      const gz = snapToGrid(pt.z);
      const gy = computeBlockStackY(this.world.blocks, gx, gz);
      const block: PlacedBlock = { id: this.nextId('blk'), x: gx, y: gy, z: gz, material: mat };
      this.world.blocks.push(block);
      this.mountBlock(block, true);
      soundEngine.playPlace();
      this.lastFeedback = `Placed ${toolSpec.label} block.`;
    } else if (this.activeTool === 'tree_oak' || this.activeTool === 'tree_pine') {
      const kind: TreeKind = this.activeTool === 'tree_pine' ? 'pine' : 'oak';
      const tree: TreeEntity = {
        id: this.nextId('tree'),
        x: pt.x,
        z: pt.z,
        kind,
        scale: 0.95 + Math.random() * 0.22,
        rotation: Math.random() * Math.PI * 2,
      };
      this.world.trees.push(tree);
      this.mountTree(tree, true);
      soundEngine.playPlace();
      this.lastFeedback = `Planted ${toolSpec.label}.`;
    } else if (this.activeTool === 'lighthouse') {
      const lh: LighthouseEntity = {
        id: this.nextId('lh'),
        x: pt.x,
        z: pt.z,
        rotation: Math.atan2(-pt.z, -pt.x),
      };
      this.world.lighthouses.push(lh);
      this.mountLighthouse(lh, true);
      soundEngine.playPromptMagic();
      this.lastFeedback = 'Constructed coastal Lighthouse!';
    } else if (this.activeTool === 'boat_sailboat') {
      const radius = Math.max(29, Math.hypot(pt.x, pt.z));
      const angle = Math.atan2(pt.z, pt.x);
      const boat: BoatEntity = {
        id: this.nextId('boat'),
        kind: this.world.boats.length % 3 === 0 ? 'sailboat' : this.world.boats.length % 3 === 1 ? 'yacht' : 'tugboat',
        orbitRadius: radius,
        orbitCenterX: 0,
        orbitCenterZ: 0,
        angle,
        speed: 0.14,
        color: ['#e11d48', '#0284c7', '#f59e0b', '#10b981'][this.world.boats.length % 4],
      };
      this.world.boats.push(boat);
      this.mountBoat(boat, true);
      soundEngine.playPromptMagic();
      this.lastFeedback = 'Launched a harbor boat!';
    } else if (this.activeTool.startsWith('shop_')) {
      const kind = this.activeTool.replace('shop_', '') as ShopKind;
      const shop: ShopEntity = {
        id: this.nextId('shop'),
        name: createDefaultShopName(kind, this.world.shops.length),
        kind,
        x: pt.x,
        z: pt.z,
        rotation: Math.atan2(-pt.x, -pt.z),
        level: 1,
        storedCash: 10,
        visitors: 0,
      };
      this.world.shops.push(shop);
      this.mountShop(shop, true);
      this.selectedRef = { type: 'shop', id: shop.id };
      soundEngine.playCash();
      this.lastFeedback = `Opened ${shop.name}! Citizens will visit and earn you cash.`;
    } else if (this.activeTool === 'citizen') {
      const cit = createCitizen(this.nextId('cit'), pt.x, pt.z, this.world.citizens.length);
      this.world.citizens.push(cit);
      this.mountCitizen(cit, true);
      this.selectedRef = { type: 'citizen', id: cit.id };
      soundEngine.playCoin();
      this.lastFeedback = `Welcomed ${cit.name} to Harborblock City!`;
    } else if (this.activeTool === 'car') {
      const car: CarEntity = {
        id: this.nextId('car'),
        x: pt.x,
        z: pt.z,
        heading: 0,
        speed: 0,
        color: ['#ef4444', '#3b82f6', '#facc15', '#10b981'][this.world.cars.length % 4],
        kind: 'coupe',
        isTraffic: false,
        laneSign: 1,
      };
      this.world.cars.push(car);
      this.mountCar(car, true);
      soundEngine.playHorn();
      this.lastFeedback = 'Spawned a drivable car! Switch to Roam & press E to drive.';
    } else if (this.activeTool === 'warp_pipe') {
      const pipe: MarioPropEntity = {
        id: this.nextId('pipe'),
        kind: 'warp_pipe',
        x: pt.x,
        y: groundHeightAt(pt.x, pt.z),
        z: pt.z,
        pairIndex: 0,
      };
      this.world.marioProps.push(pipe);
      this.mountMarioProp(pipe, true);
      soundEngine.playWarpPipe();
      this.lastFeedback = 'Placed Harbor Tunnel! Press E near it in Roam mode to travel across town.';
    } else if (this.activeTool === 'question_block') {
      const qb: MarioPropEntity = {
        id: this.nextId('qblk'),
        kind: 'question_block',
        x: pt.x,
        y: groundHeightAt(pt.x, pt.z),
        z: pt.z,
        used: false,
      };
      this.world.marioProps.push(qb);
      this.mountMarioProp(qb, true);
      soundEngine.playCoin();
      this.lastFeedback = 'Set down harbor gear. Walk up to it in Roam mode to open it.';
    }

    this.emitHudSnapshot();
  }

  // --- Mario + GTA Roam Physics ---

  private enterCar(carId: string) {
    const car = this.world.cars.find((c) => c.id === carId);
    if (!car) return;
    this.drivingCarId = carId;
    car.isTraffic = false;
    this.playerMesh.visible = false;
    soundEngine.playHorn();

    // Ported VehicleObject::grantOccupantRewards
    const reward = grantVehicleOccupantReward(car.kind, !this.claimedCarSpecials.has(carId));
    if (reward.message) {
      this.claimedCarSpecials.add(carId);
      this.world.cash += reward.cashBonus;
      this.combat.armour = Math.min(100, this.combat.armour + reward.armourBonus);
      this.combat.ammo.firework += reward.ammoBonus;
      soundEngine.playCash();
      this.lastFeedback = `${reward.message} WASD steer, Shift boost, H horn, E exit.`;
    } else {
      this.lastFeedback = 'Driving! WASD steer, Shift turbo boost, H horn, E exit car.';
    }
    this.emitHudSnapshot();
  }

  private exitCar() {
    const car = this.world.cars.find((c) => c.id === this.drivingCarId);
    this.drivingCarId = null;
    this.playerMesh.visible = true;
    if (car) {
      car.speed = 0;
      const sideX = car.x + Math.cos(car.heading) * 1.9;
      const sideZ = car.z - Math.sin(car.heading) * 1.9;
      this.playerPos.set(sideX, groundHeightAt(sideX, sideZ), sideZ);
      this.playerVel.set(0, 0, 0);
    }
    this.lastFeedback = 'Exited vehicle. Back on foot!';
    this.emitHudSnapshot();
  }

  private useWarpPipe(pipeId: string) {
    if (this.warpCooldown > 0) return;
    // Dropping down any stone Harbor Tunnel enters The Under-Grid vault beneath the bay!
    this.enterUnderGrid(pipeId);
  }

  private updateRoamPlayer(dt: number) {
    if (this.warpCooldown > 0) this.warpCooldown -= dt;
    if (this.gadgetCooldown > 0) this.gadgetCooldown = Math.max(0, this.gadgetCooldown - dt);

    const moveF = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const moveR = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // Dedicated Sub-Surface Under-Grid Vault physics, terminal proximity & tight indoor camera
    if (this.campaign.isInUnderGrid()) {
      this.camera.getWorldDirection(_vec3A);
      _vec3A.y = 0;
      if (_vec3A.lengthSq() < 0.001) _vec3A.set(0, 0, -1);
      _vec3A.normalize();
      _vec3B.set(-_vec3A.z, 0, _vec3A.x);

      _vec3C.set(0, 0, 0).addScaledVector(_vec3A, moveF).addScaledVector(_vec3B, moveR);
      const spd = sprinting ? 9.5 : 6.4;
      if (_vec3C.lengthSq() > 0.001) {
        _vec3C.normalize();
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vec3C.x * spd, 14, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vec3C.z * spd, 14, dt);
        const targetYaw = Math.atan2(_vec3C.x, _vec3C.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 14);
      } else {
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 14, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 14, dt);
      }

      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      if (this.grounded && this.jumpBufferTimer > 0) {
        this.playerVel.y = 8.4;
        this.grounded = false;
        this.jumpBufferTimer = 0;
        soundEngine.playJump();
      }
      this.playerVel.y -= 24 * dt;

      this.playerPos.x = THREE.MathUtils.clamp(
        this.playerPos.x + this.playerVel.x * dt,
        -(UNDER_GRID_BOUNDS.halfW - 1.1),
        UNDER_GRID_BOUNDS.halfW - 1.1,
      );
      this.playerPos.z = THREE.MathUtils.clamp(
        this.playerPos.z + this.playerVel.z * dt,
        -(UNDER_GRID_BOUNDS.halfD - 1.1),
        UNDER_GRID_BOUNDS.halfD - 1.1,
      );
      this.playerPos.y += this.playerVel.y * dt;
      if (this.playerPos.y <= UNDER_GRID_Y) {
        this.playerPos.y = UNDER_GRID_Y;
        this.playerVel.y = 0;
        this.grounded = true;
      }

      const horizSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (horizSpd > 0.2 && this.grounded) {
        this.playerWalkPhase += horizSpd * dt * 1.9;
      }
      const swing = horizSpd > 0.2 && this.grounded ? Math.sin(this.playerWalkPhase) * 0.6 : 0;
      (this.playerMesh.userData.legL as THREE.Mesh).rotation.x = swing;
      (this.playerMesh.userData.legR as THREE.Mesh).rotation.x = -swing;
      (this.playerMesh.userData.armL as THREE.Mesh).rotation.x = -swing * 0.8;
      (this.playerMesh.userData.armR as THREE.Mesh).rotation.x = swing * 0.8;
      this.playerMesh.position.copy(this.playerPos);
      this.playerMesh.rotation.y = this.playerYaw;
      this.playerMesh.scale.set(1, 1, 1);

      // Proximity to the 3 Under-Grid Signal Terminals & Surface Exit Tunnel
      this.nearUnderGridTerminalId = null;
      let bestTermDist = 3.2;
      for (const [termId, ref] of this.underGridRefs.terminalMeshes.entries()) {
        const d = Math.hypot(ref.pos.x - this.playerPos.x, ref.pos.z - this.playerPos.z);
        if (d < bestTermDist) {
          bestTermDist = d;
          this.nearUnderGridTerminalId = termId as UnderGridTerminal['id'];
        }
      }
      this.nearUnderGridExit =
        Math.hypot(UNDER_GRID_BOUNDS.exitX - this.playerPos.x, UNDER_GRID_BOUNDS.exitZ - this.playerPos.z) < 2.9;
      this.nearCarId = null;
      this.nearPipeId = null;
      this.nearPayphone = false;
      this.facingLandmarkId = null;
      this.facingLandmarkName = null;

      // Clamped indoor third-person camera cleanly inside vault (in front of Exit Tunnel at z=8.6)
      const camX = THREE.MathUtils.clamp(this.playerPos.x * 0.72, -8.5, 8.5);
      const camZ = THREE.MathUtils.clamp(this.playerPos.z + 3.2, -3.5, 7.1);
      _vec3A.set(camX, UNDER_GRID_Y + 3.8, camZ);
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-6.0 * dt));
      _vec3B.set(this.playerPos.x * 0.85, UNDER_GRID_Y + 1.6, this.playerPos.z - 4.2);
      this.camera.lookAt(_vec3B);
      return;
    }

    // Dedicated Walk-In 3D Interior Chamber Physics (Co-op Apartment, Polytechnic Lab, CH 2 Commons House)
    if (this.activeChamber !== 'overworld' && this.activeChamber !== 'under_grid') {
      const cfg = INTERIOR_CHAMBERS[this.activeChamber];
      this.camera.getWorldDirection(_vec3A);
      _vec3A.y = 0;
      if (_vec3A.lengthSq() < 0.001) _vec3A.set(0, 0, -1);
      _vec3A.normalize();
      _vec3B.set(-_vec3A.z, 0, _vec3A.x);

      _vec3C.set(0, 0, 0).addScaledVector(_vec3A, moveF).addScaledVector(_vec3B, moveR);
      const spd = sprinting ? 7.8 : 5.4;
      if (_vec3C.lengthSq() > 0.001) {
        _vec3C.normalize();
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vec3C.x * spd, 14, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vec3C.z * spd, 14, dt);
        this.playerYaw = Math.atan2(_vec3C.x, _vec3C.z);
      } else {
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 14, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 14, dt);
      }

      this.playerPos.x = THREE.MathUtils.clamp(
        this.playerPos.x + this.playerVel.x * dt,
        cfg.centerX - cfg.boundsHalfX,
        cfg.centerX + cfg.boundsHalfX,
      );
      this.playerPos.z = THREE.MathUtils.clamp(
        this.playerPos.z + this.playerVel.z * dt,
        cfg.centerZ - cfg.boundsHalfZ,
        cfg.centerZ + cfg.boundsHalfZ,
      );
      this.playerPos.y = cfg.floorY;

      const horizSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (horizSpd > 0.2) this.playerWalkPhase += horizSpd * dt * 1.9;
      const swing = horizSpd > 0.2 ? Math.sin(this.playerWalkPhase) * 0.58 : 0;
      (this.playerMesh.userData.legL as THREE.Object3D).rotation.x = swing;
      (this.playerMesh.userData.legR as THREE.Object3D).rotation.x = -swing;
      (this.playerMesh.userData.armL as THREE.Object3D).rotation.x = -swing * 0.8;
      (this.playerMesh.userData.armR as THREE.Object3D).rotation.x = swing * 0.8;
      this.playerMesh.position.copy(this.playerPos);
      this.playerMesh.rotation.y = this.playerYaw;
      this.playerMesh.scale.set(1, 1, 1);

      const camX = THREE.MathUtils.clamp(
        cfg.centerX + (this.playerPos.x - cfg.centerX) * 0.65,
        cfg.centerX - cfg.boundsHalfX + 1.0,
        cfg.centerX + cfg.boundsHalfX - 1.0,
      );
      const camZ = THREE.MathUtils.clamp(this.playerPos.z + 3.6, cfg.centerZ - 1.0, cfg.centerZ + cfg.boundsHalfZ + 2.8);
      _vec3A.set(camX, cfg.floorY + 3.9, camZ);
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-6.0 * dt));
      _vec3B.set(this.playerPos.x * 0.6 + cfg.centerX * 0.4, cfg.floorY + 1.65, cfg.centerZ - 2.6);
      this.camera.lookAt(_vec3B);
      this.nearInteriorDoor = null;
      return;
    }

    // Commonwealth Transit Ride-Along Camera Mode (Amtrak Strait Zephyr / Subway / Gold Tram / Seaplane)
    const ridingTransit = this.transit.getRidingMode();
    if (ridingTransit) {
      const tSnap = this.transit.getSnapshot(this.world.atmosphere.weather);
      const veh = tSnap.vehicles.find((v) => v.mode === ridingTransit);
      if (veh) {
        const worldY = ridingTransit === 'subway_red' ? UNDER_GRID_Y + 0.25 : veh.y;
        this.playerPos.set(veh.x, worldY + 0.5, veh.z);
        this.playerYaw = veh.heading;
        this.playerMesh.position.copy(this.playerPos);
        this.playerMesh.rotation.y = veh.heading;

        const camDist = ridingTransit === 'seaplane_air' ? 14.0 : 11.5;
        const camElev = ridingTransit === 'seaplane_air' ? 5.2 : 4.6;
        _vec3A.set(
          veh.x - Math.sin(veh.heading) * camDist + 3.0,
          worldY + camElev,
          veh.z - Math.cos(veh.heading) * camDist + 4.5,
        );
        this.camera.position.lerp(_vec3A, 1 - Math.exp(-5.0 * dt));
        this.camera.lookAt(veh.x, worldY + 1.4, veh.z);
        return;
      }
    }

    // Passenger Chauffeur Glide Mode (handled on dispatch; keep clean no-op guard)
    const rideSnap = this.commonsRide.getSnapshot();
    if (rideSnap.status === 'passenger_ride' && rideSnap.passengerTargetName) {
      const destY = groundHeightAt(rideSnap.passengerTargetX, rideSnap.passengerTargetZ);
      this.playerPos.set(rideSnap.passengerTargetX, destY + 0.15, rideSnap.passengerTargetZ);
      this.playerMesh.position.copy(this.playerPos);
      this.commonsRide.finishPassengerChauffeur();
      return;
    }

    // Personal Phone Chauffeur Ride (Live 3D yellow cab / EV / SUV driving across city & Grand Strait Bridge)
    const phoneRideSnap = this.personalPhone.getSnapshot().activeRide;
    if (phoneRideSnap && phoneRideSnap.phase === 'in_ride') {
      const carY = groundHeightAt(phoneRideSnap.carX, phoneRideSnap.carZ);
      this.playerPos.set(phoneRideSnap.carX, carY + 0.75, phoneRideSnap.carZ);
      this.playerMesh.visible = false;
      this.applyAtmosphereVisuals(false);

      const camDist = 11.2;
      const camElev = 5.0;
      _vec3A.set(
        phoneRideSnap.carX - Math.sin(phoneRideSnap.carHeading) * camDist,
        carY + camElev,
        phoneRideSnap.carZ - Math.cos(phoneRideSnap.carHeading) * camDist,
      );
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-6.0 * dt));
      _vec3B.set(
        phoneRideSnap.carX + Math.sin(phoneRideSnap.carHeading) * 3.5,
        carY + 1.1,
        phoneRideSnap.carZ + Math.cos(phoneRideSnap.carHeading) * 3.5,
      );
      this.camera.lookAt(_vec3B);
      return;
    }

    if (this.drivingCarId) {
      const car = this.world.cars.find((c) => c.id === this.drivingCarId);
      if (!car) {
        this.drivingCarId = null;
        this.playerMesh.visible = true;
        return;
      }
      const handling = VEHICLE_HANDLING[car.kind];
      const maxSpeed = sprinting ? handling.maxSpeed * 1.25 : handling.maxSpeed * 0.85;
      const accel = moveF !== 0
        ? moveF * (sprinting ? handling.acceleration * 1.35 : handling.acceleration)
        : -car.speed * 3.8;
      car.speed = THREE.MathUtils.clamp(car.speed + accel * dt, -6.5, maxSpeed);

      if (Math.abs(car.speed) > 0.3) {
        const turnDir = car.speed >= 0 ? 1 : -1;
        car.heading -= moveR * handling.steeringLock * turnDir * dt;
      }

      const nextX = car.x + Math.sin(car.heading) * car.speed * dt;
      const nextZ = car.z + Math.cos(car.heading) * car.speed * dt;
      if (isOnLand(nextX, nextZ)) {
        car.x = nextX;
        car.z = nextZ;
      } else {
        car.speed *= -0.35;
        this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.35);
      }

      const mesh = this.carMeshes.get(car.id);
      if (mesh) {
        mesh.position.set(car.x, groundHeightAt(car.x, car.z) + 0.04, car.z);
        mesh.rotation.y = car.heading;
      }
      this.playerPos.set(car.x, groundHeightAt(car.x, car.z) + 0.8, car.z);

      // Uprootable streetlamp impact check (OpenRW DynamicObjectData::uprootForce)
      if (Math.abs(car.speed) > 4.2) {
        for (const lamp of this.dynamicLamps) {
          if (!lamp.uprooted && Math.hypot(car.x - lamp.x, car.z - lamp.z) < 1.8) {
            if (applyImpactToDynamicProp(lamp, Math.abs(car.speed), car.x, car.z)) {
              this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.35);
              this.spawnBurst(lamp.x, groundHeightAt(lamp.x, lamp.z) + 1.4, lamp.z, 0xfbbf24, 10);
              soundEngine.playBreak();
              this.lastFeedback = 'Uprooted a streetlamp! City crew will reset it shortly.';
              this.emitHudSnapshot();
            }
          }
        }
      }

      // Smooth third-person GTA chase camera with subtle FOV kick on turbo boost
      const targetFov = sprinting && Math.abs(car.speed) > 9 ? 53 : 45;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();

      const camDist = 11.5;
      const camHeight = 5.4;
      _vec3A.set(
        car.x - Math.sin(car.heading) * camDist,
        this.playerPos.y + camHeight,
        car.z - Math.cos(car.heading) * camDist,
      );
      const dampAlpha = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(_vec3A, dampAlpha);
      _vec3B.set(car.x + Math.sin(car.heading) * 3, this.playerPos.y + 0.8, car.z + Math.cos(car.heading) * 3);
      this.camera.lookAt(_vec3B);
      this.nearCarId = null;
      this.nearPipeId = null;
      return;
    }

    // Restore normal FOV on foot
    if (Math.abs(this.camera.fov - 45) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 45, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // Camera-relative ground movement
    this.camera.getWorldDirection(_vec3A);
    _vec3A.y = 0;
    if (_vec3A.lengthSq() < 0.001) _vec3A.set(0, 0, -1);
    _vec3A.normalize();
    _vec3B.set(-_vec3A.z, 0, _vec3A.x); // right vector

    _vec3C.set(0, 0, 0).addScaledVector(_vec3A, moveF).addScaledVector(_vec3B, moveR);
    const ridingScooter = this.playerScooterMesh?.visible ?? false;
    const speed = ridingScooter ? (sprinting ? 16.2 : 13.4) : sprinting ? 10.5 : 7.0;
    if (_vec3C.lengthSq() > 0.001) {
      _vec3C.normalize();
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vec3C.x * speed, 14, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vec3C.z * speed, 14, dt);
      const targetYaw = Math.atan2(_vec3C.x, _vec3C.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 14);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 14, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 14, dt);
    }

    // Coyote time & jump buffer
    if (this.grounded) this.coyoteTimer = 0.11;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.playerVel.y = 10.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squashScale.set(0.84, 1.22, 0.84);
      soundEngine.playJump();
      this.spawnBurst(this.playerPos.x, this.playerPos.y + 0.1, this.playerPos.z, 0xe2e8f0, 5);
    }

    // Gravity
    this.playerVel.y -= 26 * dt;

    // Moving Riverboat Deck-Floor Physics Tracking (Duet World B)
    const wasOnBoat = isPointOnRiverboatDeck(this.playerPos.x, this.playerPos.z, this.prevRiverboatPose);
    this.onRiverboatDeck = wasOnBoat;
    if (wasOnBoat) {
      const carried = carryPlayerWithRiverboat(
        this.playerPos.x,
        this.playerPos.z,
        this.prevRiverboatPose,
        this.currentRiverboatPose,
      );
      this.playerPos.x = carried.x;
      this.playerPos.z = carried.z;
    }

    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    const nextOnBoat = isPointOnRiverboatDeck(nextX, nextZ, this.currentRiverboatPose);
    if (isOnLand(nextX, nextZ) || nextOnBoat) {
      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;
      if (nextOnBoat) this.onRiverboatDeck = true;
    }

    const prevY = this.playerPos.y;
    this.playerPos.y += this.playerVel.y * dt;

    // Floor support (terrain + boardwalk pier + sailing riverboat deck + placed blocks + warp pipe rims)
    let floorY = this.onRiverboatDeck
      ? this.currentRiverboatPose.deckY
      : groundHeightAt(this.playerPos.x, this.playerPos.z);
    for (const b of this.world.blocks) {
      if (Math.abs(this.playerPos.x - b.x) < 0.92 && Math.abs(this.playerPos.z - b.z) < 0.92) {
        const top = b.y + 1.5;
        if (prevY >= top - 0.35 && top > floorY) floorY = top;
      }
    }

    // Harbor gear opens when you walk up to it; jump pads bounce
    this.nearPipeId = null;
    for (const p of this.world.marioProps) {
      const horiz = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);
      if (p.kind === 'question_block') {
        if (!p.used && horiz < 1.7 && Math.abs(this.playerPos.y - p.y) < 1.6) {
          p.used = true;
          this.world.coins += 5;
          this.world.cash += 50;
          soundEngine.playCoin();
          this.spawnBurst(p.x, p.y + 1.4, p.z, 0x5eead4, 16);
          const gear = this.marioMeshes.get(p.id)?.userData.harborProp as THREE.Object3D | undefined;
          if (gear) setHarborPropUsed(gear, true);
          this.lastFeedback =
            harborPropLook(p.id) === 'crab-pots'
              ? 'You emptied the crab pots: 5 glowing shells and $50 from the harbor.'
              : 'You lit the brass lantern: 5 glowing shells and $50 from the harbor.';
          this.emitHudSnapshot();
        }
      } else if (p.kind === 'jump_pad' && horiz < 1.05 && this.playerPos.y <= p.y + 0.8 && this.playerVel.y <= 0.5) {
        this.playerVel.y = 15.2;
        this.grounded = false;
        this.squashScale.set(0.78, 1.32, 0.78);
        soundEngine.playSpring();
        this.spawnBurst(p.x, p.y + 0.6, p.z, 0xfacc15, 12);
      } else if (p.kind === 'warp_pipe') {
        if (horiz < 1.05 && prevY >= p.y + 1.55) {
          floorY = Math.max(floorY, p.y + 1.72);
        }
        if (horiz < 2.2) {
          this.nearPipeId = p.id;
        }
      }
    }

    const wasAirborne = !this.grounded;
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.grounded = true;
      if (wasAirborne) {
        this.squashScale.set(1.22, 0.78, 1.22);
      }
    } else {
      this.grounded = false;
    }

    // Damped squash & stretch return to (1,1,1)
    this.squashScale.x = THREE.MathUtils.damp(this.squashScale.x, 1, 14, dt);
    this.squashScale.y = THREE.MathUtils.damp(this.squashScale.y, 1, 14, dt);
    this.squashScale.z = THREE.MathUtils.damp(this.squashScale.z, 1, 14, dt);

    // Sync avatar mesh + gait walk cycle
    const horizSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (horizSpd > 0.25 && this.grounded) {
      this.playerWalkPhase += horizSpd * dt * 1.9;
    }
    const swing = horizSpd > 0.25 && this.grounded ? Math.sin(this.playerWalkPhase) * 0.65 : 0;
    (this.playerMesh.userData.legL as THREE.Mesh).rotation.x = swing;
    (this.playerMesh.userData.legR as THREE.Mesh).rotation.x = -swing;
    (this.playerMesh.userData.armL as THREE.Mesh).rotation.x = -swing * 0.8;
    (this.playerMesh.userData.armR as THREE.Mesh).rotation.x = swing * 0.8;
    const pb = this.playerMesh.userData.plumbob as THREE.Mesh;
    pb.rotation.y += dt * 2.4;
    pb.position.y = 2.18 + Math.sin(this.elapsed * 3.5) * 0.08;

    this.playerMesh.position.copy(this.playerPos);
    this.playerMesh.rotation.y = this.playerYaw;
    this.playerMesh.scale.copy(this.squashScale);

    // Check proximity to Cars for GTA enter prompt
    this.nearCarId = null;
    let bestCarDist = 3.6;
    for (const c of this.world.cars) {
      const d = Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z);
      if (d < bestCarDist) {
        bestCarDist = d;
        this.nearCarId = c.id;
      }
    }

    // Check proximity to Harborblock Payphone Booth, Walk-In Doors, Boardwalk & Mainland Ferry
    this.nearPayphone =
      Math.hypot(this.payphonePos.x - this.playerPos.x, this.payphonePos.z - this.playerPos.z) < 3.1;

    this.nearInteriorDoor = null;
    for (const dp of this.interiorsHandle.doorPortals) {
      if (Math.hypot(dp.x - this.playerPos.x, dp.z - this.playerPos.z) < 2.6) {
        this.nearInteriorDoor = { id: dp.id, label: dp.label };
        break;
      }
    }
    this.nearBoardwalk = isPointOnBoardwalkPier(this.playerPos.x, this.playerPos.z) || this.onRiverboatDeck;
    this.nearMainlandFerry =
      Math.hypot(WEST_MAINLAND_TERMINAL.x - this.playerPos.x, WEST_MAINLAND_TERMINAL.z - this.playerPos.z) < 5.2;

    // Collect nearby Shop cash automatically when walking right past them!
    for (const s of this.world.shops) {
      if (s.storedCash > 0 && Math.hypot(s.x - this.playerPos.x, s.z - this.playerPos.z) < 3.4) {
        this.collectShopCash(s.id);
      }
    }

    // Crossing onto the Grand Strait Suspension Bridge completes Act I mobility mission!
    if (this.playerPos.x > 19 && this.playerPos.x < 57) {
      const bridgeStep = this.campaign.completeStep('ride_scooter_or_bridge');
      if (bridgeStep.newlyCompleted) {
        this.world.cash += bridgeStep.rewardCash;
        this.world.coins += bridgeStep.rewardShells;
        soundEngine.playCoin();
        this.lastFeedback = `Crossed onto the Grand Strait Bridge! (+$${bridgeStep.rewardCash} & +${bridgeStep.rewardShells} Shells)`;
        this.emitHudSnapshot();
      }
    }

    // Smooth street-level third-person Roam follow camera (tighter & more immersive than aerial diorama view)
    // It rises when a building or a tree would stand between it and you.
    if (this.elapsed - this.clearViewAt > 0.2 || this.elapsed < this.clearViewAt) {
      this.clearViewAt = this.elapsed;
      _vec3B.set(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z);
      this.clearView.offset(this.scene, this.playerMesh, _vec3B, ROAM_CAMERA, this.elapsed, this.roamOffset);
    }
    _vec3A.set(this.playerPos.x + this.roamOffset.x, this.playerPos.y + 1.5 + this.roamOffset.y, this.playerPos.z + this.roamOffset.z);
    const camAlpha = 1 - Math.exp(-5.5 * dt);
    this.camera.position.lerp(_vec3A, camAlpha);
    _vec3B.set(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z);
    this.camera.lookAt(_vec3B);
  }

  // --- Ambient World Simulation (Boats, Cars, Sims Citizens, Coins, Weather) ---

  private updateAmbientWorld(dt: number) {
    // 0. Cold Open Mateo incoming call timer + Under-Grid LED/ring animations
    if (this.phase === 'playing' && this.coldOpenTimer > 0) {
      this.coldOpenTimer = Math.max(0, this.coldOpenTimer - dt);
      if (this.coldOpenTimer === 0 && !this.campaign.hasColdOpenFired()) {
        this.campaign.triggerColdOpenCall();
        soundEngine.playSeededJingle(941);
        this.emitHudSnapshot();
      }
    }
    if (this.underGridRefs) {
      this.underGridRefs.serverLeds.forEach((mat, i) => {
        mat.emissiveIntensity = 0.65 + 0.65 * Math.sin(this.elapsed * 3.8 + i * 1.17);
      });
      this.underGridRefs.pulseRings.forEach((ring, i) => {
        const s = 1 + 0.12 * Math.sin(this.elapsed * 3.2 + i * 1.4);
        ring.scale.set(s, s, 1);
      });
    }

    // 1. Scroll ocean ripples + gentle WaterRenderer wave vertex displacement
    this.textures.waterBump.offset.x = (this.textures.waterBump.offset.x + dt * 0.03) % 1;
    this.textures.waterBump.offset.y = (this.textures.waterBump.offset.y + dt * 0.018) % 1;
    const waterPosAttr = this.envRefs.waterMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < waterPosAttr.count; i++) {
      const wx = waterPosAttr.getX(i);
      const wz = waterPosAttr.getZ(i);
      waterPosAttr.setY(i, getWaveHeightAt(wx, wz, this.elapsed));
    }
    waterPosAttr.needsUpdate = true;

    // 2. Fountain water jet pulse
    const jetScale = 0.85 + Math.sin(this.elapsed * 5.2) * 0.18;
    this.envRefs.fountainJet.scale.set(1, jetScale, 1);

    // 3. Rotate Lighthouse beacons
    this.lighthouseMeshes.forEach((lh) => {
      const pivot = lh.userData.beaconPivot as THREE.Object3D | undefined;
      if (pivot) pivot.rotation.y += dt * 1.15;
    });

    // 4. Animate Harbor Boats along orbits synced to wave buoyancy
    for (const boat of this.world.boats) {
      boat.angle += boat.speed * dt;
      const bx = boat.orbitCenterX + Math.cos(boat.angle) * boat.orbitRadius;
      const bz = boat.orbitCenterZ + Math.sin(boat.angle) * boat.orbitRadius;
      const mesh = this.boatMeshes.get(boat.id);
      if (mesh) {
        const waveY = getWaveHeightAt(bx, bz, this.elapsed);
        mesh.position.set(bx, -0.35 + waveY, bz);
        // Face tangent direction of travel
        const dir = boat.speed >= 0 ? 1 : -1;
        mesh.rotation.y = -boat.angle + (dir > 0 ? 0 : Math.PI);
        mesh.rotation.z = Math.sin(this.elapsed * 1.9 + boat.angle) * 0.055;
      }
    }

    // 4b. Animate Inter-City Commuter Ferries strictly from deterministic Chronos minuteOfDay
    const chronosMinute = this.transit.clock.minuteOfDay;
    for (const f of this.ferries) {
      const pose = sampleFerryPose(chronosMinute, f.routeIndex);
      const waveY = getWaveHeightAt(pose.x, pose.z, this.elapsed);
      f.mesh.position.set(pose.x, -0.35 + waveY, pose.z);
      f.mesh.rotation.y = pose.heading;
      f.mesh.rotation.z = Math.sin(this.elapsed * 1.7 + f.routeIndex * 2.1) * (pose.docked ? 0.015 : 0.04);
      const wake = f.mesh.userData.wakeMesh as THREE.Mesh | undefined;
      if (wake) {
        wake.visible = pose.wakeActive;
        const ws = 0.9 + Math.sin(this.elapsed * 4.5 + f.routeIndex) * 0.16;
        wake.scale.set(0.75 * ws, 1.55 * ws, 1);
      }
    }
    this.secondCityRefs.observatoryDome.rotation.y = Math.sin(this.elapsed * 0.35) * 0.85;
    this.secondCityRefs.auroraRingMat.emissiveIntensity = 1.15 + Math.sin(this.elapsed * 2.6) * 0.45;
    const beaconPulse = 0.75 + 0.75 * Math.sin(this.elapsed * 4.2);
    for (const bm of this.bridgeRefs.beaconMats) {
      bm.emissiveIntensity = 0.65 + beaconPulse * 1.6;
    }

    // 5. Autonomous OpenRW AIGraph + HitTest Traffic Steering
    const collisionBodies: CollisionBody[] = [];
    for (const c of this.world.cars) {
      collisionBodies.push({
        id: c.id,
        kind: 'vehicle',
        x: c.x,
        y: groundHeightAt(c.x, c.z) + 0.6,
        z: c.z,
        halfX: 1.0,
        halfY: 0.9,
        halfZ: 1.8,
        heading: c.heading,
      });
    }
    for (const cit of this.world.citizens) {
      collisionBodies.push({
        id: cit.id,
        kind: 'citizen',
        x: cit.x,
        y: groundHeightAt(cit.x, cit.z) + 0.9,
        z: cit.z,
        halfX: 0.45,
        halfY: 0.9,
        halfZ: 0.45,
        heading: 0,
      });
    }
    if (this.playMode === 'roam' && !this.drivingCarId) {
      collisionBodies.push({
        id: 'player',
        kind: 'player',
        x: this.playerPos.x,
        y: this.playerPos.y + 0.9,
        z: this.playerPos.z,
        halfX: 0.5,
        halfY: 0.9,
        halfZ: 0.5,
        heading: this.playerYaw,
      });
    }

    let brakingCount = 0;
    for (const car of this.world.cars) {
      if (!car.isTraffic || car.id === this.drivingCarId) continue;

      let driver = this.aiDrivers.get(car.id);
      if (!driver) {
        driver = {
          targetNode: null,
          lastTargetNode: null,
          nextTargetNode: null,
          lane: car.laneSign > 0 ? 1 : 2,
          brakingForObstacle: false,
        };
        this.aiDrivers.set(car.id, driver);
      }

      const pose = {
        id: car.id,
        x: car.x,
        y: groundHeightAt(car.x, car.z) + 0.6,
        z: car.z,
        heading: car.heading,
        speed: car.speed,
      };
      stepTrafficDriver(pose, driver, this.aiGraph, collisionBodies, dt);

      car.x = pose.x;
      car.z = pose.z;
      car.heading = pose.heading;
      car.speed = pose.speed;

      // Safety rail: keep AI cars on either city's road network or the Suspension Bridge
      if (!isOnLand(car.x, car.z)) {
        const nearest = this.aiGraph.findNearestNode(car.x, car.z, 'Vehicle');
        if (nearest) {
          car.x = nearest.x;
          car.z = nearest.z;
          driver.targetNode = null;
        }
      }

      if (driver.brakingForObstacle) brakingCount += 1;

      const mesh = this.carMeshes.get(car.id);
      if (mesh) {
        mesh.position.set(car.x, groundHeightAt(car.x, car.z) + 0.04, car.z);
        mesh.rotation.y = car.heading;
      }
    }
    this.brakingCarsCount = brakingCount;

    // 6. Living City: everyone it knows is moved by it. The old wander below stays for anyone it does not.
    this.stepLivingCity();
    for (let i = 0; i < this.world.citizens.length; i++) {
      let cit = this.world.citizens[i];

      if (cit.aiGoal === 'FollowLeader') {
        const pDx = this.playerPos.x - cit.x;
        const pDz = this.playerPos.z - cit.z;
        const pDist = Math.hypot(pDx, pDz);
        cit.activity = 'Following you';
        if (pDist > 4.0) {
          const step = Math.min(pDist - 3.2, cit.speed * 1.45 * dt);
          cit.x += (pDx / pDist) * step;
          cit.z += (pDz / pDist) * step;
        }
        cit = stepCitizenNeeds(cit, dt, null);
        this.world.citizens[i] = cit;

        const mesh = this.citizenMeshes.get(cit.id);
        if (mesh) {
          mesh.position.set(cit.x, groundHeightAt(cit.x, cit.z), cit.z);
          mesh.rotation.y = Math.atan2(pDx, pDz);
          const swing = pDist > 4.0 ? Math.sin(this.elapsed * 8.0 + i * 1.7) * 0.6 : 0;
          (mesh.userData.legL as THREE.Mesh).rotation.x = swing;
          (mesh.userData.legR as THREE.Mesh).rotation.x = -swing;
          (mesh.userData.armL as THREE.Mesh).rotation.x = -swing * 0.7;
          (mesh.userData.armR as THREE.Mesh).rotation.x = swing * 0.7;
          const pb = mesh.userData.plumbob as THREE.Mesh;
          pb.visible = true;
          pb.rotation.y += dt * 3.0;
          pb.position.y = 2.15 + Math.sin(this.elapsed * 3.5 + i) * 0.07;
          const pbMat = mesh.userData.plumbobMat as THREE.MeshStandardMaterial;
          pbMat.color.setHex(0x38bdf8);
          pbMat.emissive.setHex(0x38bdf8);
        }
        continue;
      }

      const living = this.livingCity.view(cit.id);
      if (living) {
        this.drawResident(cit, i, dt, living.indoors);
        continue;
      }

      const dx = cit.targetX - cit.x;
      const dz = cit.targetZ - cit.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.6) {
        let visitedKind: ShopKind | null = null;
        if (cit.targetShopId) {
          const shop = this.world.shops.find((s) => s.id === cit.targetShopId);
          if (shop) {
            visitedKind = shop.kind;
            shop.visitors += 1;
            const revenue = getShopIncomePerTick(shop);
            shop.storedCash += revenue;
            const sMesh = this.shopMeshes.get(shop.id);
            if (sMesh?.userData.cashOrb) (sMesh.userData.cashOrb as THREE.Object3D).visible = true;
          }
          cit.targetShopId = null;
        }
        cit = stepCitizenNeeds(cit, dt, visitedKind);

        // Pick next destination inside the citizen's home city: local shop (58%) or local sidewalk node
        const citCity = getCityAtPoint(cit.x, cit.z);
        const localShops = this.world.shops.filter((s) => getCityAtPoint(s.x, s.z) === citCity);
        if (localShops.length > 0 && Math.random() < 0.58) {
          const shop = localShops[Math.floor(Math.random() * localShops.length)];
          cit.targetX = shop.x + Math.sin(shop.rotation) * 2.4;
          cit.targetZ = shop.z + Math.cos(shop.rotation) * 2.4;
          cit.targetShopId = shop.id;
          cit.activity = `Heading to ${shop.name}`;
        } else {
          const pedNodes = this.trafficDirector.findAvailableNodes(
            'Pedestrian',
            cit.x,
            cit.z,
            26,
            this.world.citizens,
          );
          if (pedNodes.length > 0) {
            const node = pedNodes[Math.floor(Math.random() * pedNodes.length)];
            cit.targetX = node.x;
            cit.targetZ = node.z;
            cit.activity = citCity === 'frostspire' ? 'Strolling Frostspire' : 'Walking sidewalk';
          } else {
            const spot = findOpenSpotFor('land', [], Math.random, citCity);
            cit.targetX = spot.x;
            cit.targetZ = spot.z;
            cit.activity = citCity === 'frostspire' ? 'Exploring Frostspire' : 'Strolling Harborblock';
          }
        }
        this.world.citizens[i] = cit;
      } else {
        const reactState = this.citizenReactions.get(cit.id);
        let speedMult = 1.0;
        if (reactState) {
          reactState.timer -= dt;
          if (reactState.timer <= 0) {
            this.citizenReactions.delete(cit.id);
          } else if (reactState.cycle === 'SprintPanic') {
            speedMult = 2.15;
          } else if (reactState.cycle === 'CheerWave') {
            speedMult = 0.0;
          }
        }

        const step = Math.min(dist, cit.speed * speedMult * dt);
        cit.x += (dx / dist) * step;
        cit.z += (dz / dist) * step;
        cit = stepCitizenNeeds(cit, dt, null);
        this.world.citizens[i] = cit;

        const mesh = this.citizenMeshes.get(cit.id);
        if (mesh) {
          const isCheer = reactState?.cycle === 'CheerWave';
          const isPanic = reactState?.cycle === 'SprintPanic';
          const hopY = isCheer ? Math.abs(Math.sin(this.elapsed * 9.5 + i)) * 0.45 : 0;
          mesh.position.set(cit.x, groundHeightAt(cit.x, cit.z) + hopY, cit.z);
          mesh.rotation.y = Math.atan2(dx, dz);

          const gaitFreq = isPanic ? 13.5 : 6.5;
          const swing = isCheer ? 0 : Math.sin(this.elapsed * gaitFreq + i * 1.7) * (isPanic ? 0.9 : 0.55);
          (mesh.userData.legL as THREE.Mesh).rotation.x = swing;
          (mesh.userData.legR as THREE.Mesh).rotation.x = -swing;
          if (isCheer) {
            (mesh.userData.armL as THREE.Mesh).rotation.x = -2.6 + Math.sin(this.elapsed * 12 + i) * 0.35;
            (mesh.userData.armR as THREE.Mesh).rotation.x = -2.6 - Math.sin(this.elapsed * 12 + i) * 0.35;
          } else if (isPanic) {
            (mesh.userData.armL as THREE.Mesh).rotation.x = -1.9 + swing * 0.5;
            (mesh.userData.armR as THREE.Mesh).rotation.x = -1.9 - swing * 0.5;
          } else {
            (mesh.userData.armL as THREE.Mesh).rotation.x = -swing * 0.7;
            (mesh.userData.armR as THREE.Mesh).rotation.x = swing * 0.7;
          }

          // Sims Plumbob color mirrors citizen mood
          const isSelected = this.selectedRef?.type === 'citizen' && this.selectedRef.id === cit.id;
          const pb = mesh.userData.plumbob as THREE.Mesh;
          pb.visible = isSelected || i < 2 || isPanic;
          if (pb.visible) {
            pb.rotation.y += dt * 2.2;
            pb.position.y = 2.15 + Math.sin(this.elapsed * 3 + i) * 0.07;
            const pbMat = mesh.userData.plumbobMat as THREE.MeshStandardMaterial;
            const moodHex = isPanic
              ? 0xf97316
              : cit.needs.mood >= 65
                ? 0x22c55e
                : cit.needs.mood >= 38
                  ? 0xf59e0b
                  : 0xef4444;
            pbMat.color.setHex(moodHex);
            pbMat.emissive.setHex(moodHex);
          }
        }
      }
    }

    // 7. Shop floating cash indicators & passive income drip
    this.economyAcc += dt;
    if (this.economyAcc >= 6.5) {
      this.economyAcc = 0;
      for (const s of this.world.shops) {
        if (!this.livingCity.isTownShop(s.id)) s.storedCash += Math.round(getShopIncomePerTick(s) * 0.5);
        const sMesh = this.shopMeshes.get(s.id);
        if (sMesh?.userData.cashOrb) (sMesh.userData.cashOrb as THREE.Object3D).visible = s.storedCash > 0;
      }
    }
    this.shopMeshes.forEach((m) => {
      const orb = m.userData.cashOrb as THREE.Object3D | undefined;
      if (orb && orb.visible) {
        orb.rotation.y += dt * 2.4;
      }
    });

    // 8. Spinning Mario Coins + Player Pickup
    for (const coin of this.coins) {
      const mesh = this.coinMeshes.get(coin.id);
      if (!mesh) continue;
      if (coin.collected) {
        coin.respawnTimer -= dt;
        if (coin.respawnTimer <= 0) {
          coin.collected = false;
          mesh.visible = true;
        }
        continue;
      }
      mesh.rotation.y += dt * 3.1;
      mesh.position.y = coin.y + Math.sin(this.elapsed * 3.5 + coin.x) * 0.14;

      if (this.phase === 'playing' && this.playMode === 'roam') {
        const d = Math.hypot(this.playerPos.x - coin.x, this.playerPos.z - coin.z);
        if (d < 1.35 && Math.abs(this.playerPos.y + 0.8 - coin.y) < 1.7) {
          coin.collected = true;
          coin.respawnTimer = 18;
          mesh.visible = false;
          this.world.coins += 1;
          this.world.cash += 15;
          soundEngine.playCoin();
          this.spawnBurst(coin.x, coin.y, coin.z, 0x5eead4, 10);
          this.emitHudSnapshot();
        }
      }
    }

    // 9. Weather precipitation (Rain / Storm / Snow) centered over active city focus X + Storm Lightning
    const precipCenterX = this.playMode === 'roam' ? this.playerPos.x : this.controls.target.x;
    if (this.precipMesh.visible) {
      const isSnow = this.world.atmosphere.weather === 'snow';
      const fallSpeed = isSnow ? 3.8 : 24;
      const windX = this.world.atmosphere.weather === 'storm' ? 7.5 : isSnow ? 1.4 : 1.5;

      for (let i = 0; i < this.precipCount; i++) {
        let px = this.precipPositions[i * 3] + windX * dt;
        let py = this.precipPositions[i * 3 + 1] - fallSpeed * dt;
        let pz = this.precipPositions[i * 3 + 2];
        if (py < 0 || Math.abs(px - precipCenterX) > 44) {
          py = 26 + Math.random() * 6;
          px = precipCenterX + (Math.random() - 0.5) * 76;
          pz = (Math.random() - 0.5) * 76;
        }
        this.precipPositions[i * 3] = px;
        this.precipPositions[i * 3 + 1] = py;
        this.precipPositions[i * 3 + 2] = pz;

        _vec3A.set(px, py, pz);
        if (isSnow) {
          _scale.set(2.2, 0.25, 2.2);
          _quat.identity();
        } else {
          _scale.set(0.75, 1.5, 0.75);
          _quat.setFromAxisAngle(_vec3B.set(0, 0, 1), -0.18);
        }
        _mat4.compose(_vec3A, _quat, _scale);
        this.precipMesh.setMatrixAt(i, _mat4);
      }
      this.precipMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.world.atmosphere.weather === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 4.5 + Math.random() * 6;
        this.lightningFlash = 1.0;
        if (this.phase === 'playing') soundEngine.playThunder();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 5.2);
        this.sunLight.intensity = 0.8 + this.lightningFlash * 3.8;
      }
    }

    // 10. Spring pop-in animations for newly spawned models
    for (let i = this.popAnims.length - 1; i >= 0; i--) {
      const a = this.popAnims[i];
      a.progress = Math.min(1, a.progress + dt * 3.4);
      // Elastic overshoot settle
      const t = a.progress;
      const overshoot = t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 1.6);
      a.obj.scale.setScalar(Math.max(0.05, a.targetScale * overshoot));
      if (a.progress >= 1) {
        a.obj.scale.setScalar(a.targetScale);
        this.popAnims.splice(i, 1);
      }
    }

    // 11. Pooled Particle Bursts
    let burstDirty = false;
    for (let i = 0; i < this.burstCapacity; i++) {
      const p = this.burstPool[i];
      if (!p.active) continue;
      burstDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.burstMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vel.y -= 12 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.size * (1 - p.life / p.maxLife);
      _scale.setScalar(Math.max(0.01, s));
      _quat.identity();
      _mat4.compose(p.pos, _quat, _scale);
      this.burstMesh.setMatrixAt(i, _mat4);
    }
    if (burstDirty) {
      this.burstMesh.instanceMatrix.needsUpdate = true;
    }

    // 12. Ported OpenRW Pickups (Pulsing Corona, Rotation, Respawn & Touch Collection)
    const coronaPulse = computeCoronaPulse(this.elapsed);
    for (const pk of this.pickups) {
      const mesh = this.pickupMeshes.get(pk.id);
      if (!mesh) continue;
      if (!pk.enabled) {
        if (stepPickupRespawn(pk, dt)) {
          mesh.visible = true;
        }
        continue;
      }

      const pivot = mesh.userData.itemPivot as THREE.Object3D | undefined;
      if (pivot) {
        pivot.rotation.y = this.elapsed * 3.0;
        pivot.position.y = Math.sin(this.elapsed * 3.4 + pk.x) * 0.12;
      }
      const coronaMat = mesh.userData.coronaMat as THREE.MeshBasicMaterial | undefined;
      if (coronaMat) {
        coronaMat.opacity = coronaPulse;
      }

      if (this.phase === 'playing' && this.playMode === 'roam') {
        const touchDist = Math.hypot(this.playerPos.x - pk.x, this.playerPos.z - pk.z);
        if (touchDist < 1.55) {
          const outcome = applyPickupToPlayer(pk, this.combat);
          if (outcome.accepted) {
            pk.enabled = false;
            pk.collected = true;
            pk.enableTimer = pk.respawnTime;
            mesh.visible = false;
            this.world.cash += outcome.cashDelta;
            if (outcome.triggerAdrenaline) {
              this.adrenalineTimer = 10;
            }
            this.spawnBurst(pk.x, pk.y, pk.z, pk.colorHex, 14);
            soundEngine.playPickup();
            this.lastFeedback = outcome.feedback;
            this.emitHudSnapshot();
          }
        }
      }
    }

    // 13. Ported OpenRW Ballistic Projectiles (ProjectileObject::tick)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      const mesh = this.projectileMeshes.get(proj.id);
      const detonated = stepProjectile(proj, dt, groundHeightAt(proj.x, proj.z));
      if (mesh) {
        mesh.position.set(proj.x, proj.y, proj.z);
      }
      if (detonated) {
        this.detonateProjectile(proj);
        if (mesh) {
          this.projectilesGroup.remove(mesh);
          this.projectileMeshes.delete(proj.id);
        }
        this.projectiles.splice(i, 1);
      }
    }

    // 14. Expanding VisualFX Shockwaves & Hitscan Laser Tracers
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.maxAge);
      sw.mesh.scale.setScalar(0.35 + t * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (sw.age >= sw.maxAge) {
        this.fxGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      (b.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, 1 - b.age / b.maxAge);
      if (b.age >= b.maxAge) {
        this.fxGroup.remove(b.line);
        b.line.geometry.dispose();
        (b.line.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      }
    }

    // 15. Smooth 24-Hour Weather Interpolation & Celestial Sun Arc (OpenRW Weather::interpolate)
    let weatherDirty = false;
    if (this.weatherBlendAlpha < 1) {
      this.weatherBlendAlpha = Math.min(1, this.weatherBlendAlpha + dt * 0.72);
      weatherDirty = true;
    }
    if (Math.abs(this.clockHours - this.targetClockHours) > 0.02) {
      let diff = this.targetClockHours - this.clockHours;
      if (diff > 12) diff -= 24;
      if (diff < -12) diff += 24;
      this.clockHours = (this.clockHours + diff * Math.min(1, dt * 1.8) + 24) % 24;
      weatherDirty = true;
    }
    if (weatherDirty) {
      this.syncInterpolatedWeatherVisuals();
    }

    // 16. Hierarchical City District Zone Tracking & Dynamic Regional Climate Switching
    const focusX = this.playMode === 'roam' ? this.playerPos.x : this.controls.target.x;
    const focusZ = this.playMode === 'roam' ? this.playerPos.z : this.controls.target.z;
    const blended = resolveBlendedClimate(focusX, this.cityClimates);
    const climateKey = `${blended.dominantCityId}:${blended.effectiveWeather}:${blended.effectiveSeason}:${blended.effectiveTimeOfDay}:${Math.round(blended.blendToFrostspire * 10)}`;
    if (climateKey !== this.lastClimateVisualKey) {
      const cityChanged = blended.dominantCityId !== this.activeCityId;
      this.lastClimateVisualKey = climateKey;
      this.applyAtmosphereVisuals(false);
      if (cityChanged) {
        const cDef = WORLD_CITIES[blended.dominantCityId];
        this.lastFeedback = `Entered ${cDef.name} (${cDef.biome} · ${blended.temperatureC}°C · ${blended.effectiveWeather})`;
        this.emitHudSnapshot();
      }
    }

    const zone = findLeafZoneAtPoint(this.zoneTree, focusX, 1, focusZ);
    if (zone && zone.id !== this.currentDistrictId) {
      this.currentDistrictId = zone.id;
      this.currentDistrictName = zone.name;
      this.currentDistrictSubtitle = zone.subtitle;
      this.districtBannerTimer = 3.2;
      this.emitHudSnapshot();
    }
    if (this.districtBannerTimer > 0) {
      this.districtBannerTimer = Math.max(0, this.districtBannerTimer - dt);
    }

    // 17. Keyframe ChaseCoordinator Stunt Cruiser (30fps interpolated loop)
    if (this.chaseCoordinator.isActive() && this.chaseCruiserMesh) {
      const pose = this.chaseCoordinator.update(dt).get('harbor_chase_1');
      if (pose) {
        this.chasePos.x = pose.x;
        this.chasePos.z = pose.z;
        this.chaseCruiserMesh.position.set(pose.x, groundHeightAt(pose.x, pose.z) + 0.04, pose.z);
        this.chaseCruiserMesh.rotation.y = pose.heading;

        // Alternate flashing red/blue emergency roof beacons
        const redMat = this.chaseCruiserMesh.userData.lightRedMat as THREE.MeshStandardMaterial | undefined;
        const blueMat = this.chaseCruiserMesh.userData.lightBlueMat as THREE.MeshStandardMaterial | undefined;
        const flashPhase = Math.floor(this.elapsed * 9) % 2 === 0;
        if (redMat && blueMat) {
          redMat.emissiveIntensity = flashPhase ? 2.6 : 0.25;
          blueMat.emissiveIntensity = flashPhase ? 0.25 : 2.6;
        }

        // Puff drift tire smoke on handbrake hairpins
        if (pose.handbrake) {
          this.chaseSmokeAcc += dt;
          if (this.chaseSmokeAcc >= 0.09) {
            this.chaseSmokeAcc = 0;
            this.spawnBurst(pose.x, groundHeightAt(pose.x, pose.z) + 0.25, pose.z, 0xe2e8f0, 2);
          }
        }
        // Spatial chase cruiser siren
        soundEngine.pulseChaseSiren(this.elapsed, { x: pose.x, y: 1.5, z: pose.z });
      }
    }

    // 18. Timed Curb Vehicle Generators (OpenRW VehicleGenerator)
    this.generatorCheckAcc += dt;
    if (this.generatorCheckAcc >= 2.0) {
      this.generatorCheckAcc = 0;
      const spawns = stepVehicleGenerators(this.vehicleGenerators, this.world.cars, this.elapsed, 7);
      for (const req of spawns) {
        const car: CarEntity = {
          id: this.nextId('gen_car'),
          x: req.x,
          z: req.z,
          heading: req.heading,
          speed: 0,
          color: req.color,
          kind: req.kind,
          isTraffic: false,
          laneSign: 1,
        };
        this.world.cars.push(car);
        this.mountCar(car, true);
      }
    }

    // 19. Uprootable Streetlamp Physics & Self-Repair across Harborblock + Frostspire
    const allLampRefs = [...this.envRefs.streetLamps, ...this.secondCityRefs.streetLamps];
    for (let i = 0; i < this.dynamicLamps.length; i++) {
      const body = this.dynamicLamps[i];
      const ref = allLampRefs[i];
      if (!ref) continue;
      stepDynamicProp(body, dt);
      if (body.uprooted) {
        ref.group.rotation.y = body.fallYaw;
        ref.pivot.rotation.x = body.tiltAngle;
      } else if (ref.pivot.rotation.x !== 0) {
        ref.group.rotation.y = 0;
        ref.pivot.rotation.x = 0;
      }
    }

    // 20. Interactive Payphone Ring & Golden Job Checkpoint Beacon
    if (!this.activeJob && !this.payphoneRinging) {
      this.payphoneNextCallCooldown -= dt;
      if (this.payphoneNextCallCooldown <= 0) {
        this.payphoneRinging = true;
        this.payphoneRingTimer = 0.5;
      }
    }
    const ringBeaconMat = this.payphoneMesh?.userData.ringBeaconMat as THREE.MeshStandardMaterial | undefined;
    const ringHalo = this.payphoneMesh?.userData.ringHalo as THREE.Mesh | undefined;
    if (ringBeaconMat && ringHalo) {
      if (this.payphoneRinging) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 9.0);
        ringBeaconMat.emissiveIntensity = 0.9 + pulse * 2.1;
        ringHalo.visible = true;
        const s = 0.95 + pulse * 0.35;
        ringHalo.scale.set(s, s, 1);
        if (this.phase === 'playing') {
          this.payphoneRingTimer -= dt;
          if (this.payphoneRingTimer <= 0) {
            this.payphoneRingTimer = 4.6;
            soundEngine.playSfxAt(SFX_ID.PAYPHONE, {
              x: this.payphonePos.x,
              y: 1.6,
              z: this.payphonePos.z,
            });
          }
        }
      } else {
        ringBeaconMat.emissiveIntensity = 0.35;
        ringHalo.visible = false;
      }
    }

    if (this.activeJob && this.checkpointMesh.visible) {
      const marker = this.checkpointMesh.userData.beaconMarker as THREE.Mesh | undefined;
      if (marker) {
        marker.rotation.y += dt * 2.4;
        marker.position.y = 2.6 + Math.sin(this.elapsed * 3.8) * 0.35;
      }
      const activeCar = this.drivingCarId
        ? this.world.cars.find((c) => c.id === this.drivingCarId)
        : undefined;
      const px = activeCar ? activeCar.x : this.playerPos.x;
      const pz = activeCar ? activeCar.z : this.playerPos.z;
      if (this.playMode === 'roam' && isJobCheckpointReached(this.activeJob, px, pz)) {
        const finished = this.activeJob;
        this.activeJob = null;
        this.completedJobs += 1;
        this.checkpointMesh.visible = false;
        this.payphoneNextCallCooldown = 6.0;
        this.world.cash += finished.reward;
        this.world.coins += 5;
        soundEngine.playSfxAt(SFX_ID.CHECKPOINT, { x: finished.targetX, y: 2, z: finished.targetZ });
        this.spawnBurst(finished.targetX, 2.2, finished.targetZ, 0x5eead4, 20);
        this.lastFeedback = `Job Complete: ${finished.title}! +$${finished.reward} & +5 Shells!`;
        this.logger.info('Payphone', `Completed job ${finished.id}`);
        this.emitHudSnapshot();
      }
    }

    // 21. Street Radio Broadcast, Studio Production Queue & 3D Landmark Animations
    const { wentOnAir, delivered } = this.streetEconomy.step(dt);
    if (delivered) {
      this.spawnBurst(this.recordingStudioPos.x, 4.1, this.recordingStudioPos.z, 0x34d399, 14);
      this.logger.info('Studio', `Delivered ${delivered.kind}: ${delivered.title}`);
    }
    if (wentOnAir) {
      this.spawnBurst(this.radioStationPos.x, 8.2, this.radioStationPos.z, 0xf43f5e, 14);
      if (wentOnAir.kind === 'jingle' || soundEngine.radioPlaying) {
        soundEngine.playSeededJingle(wentOnAir.seed, {
          x: this.radioStationPos.x,
          y: 6.0,
          z: this.radioStationPos.z,
        });
      }
      this.lastFeedback = `On Air: ${wentOnAir.title}!`;
      this.emitHudSnapshot();
    }

    // Animate Radio Station broadcast wave ring & Studio neon equalizer bars
    const waveRing = this.radioStationMesh?.userData.waveRing as THREE.Mesh | undefined;
    const waveMat = this.radioStationMesh?.userData.waveMat as THREE.MeshBasicMaterial | undefined;
    if (waveRing && waveMat) {
      const cycle = (this.elapsed * 0.75) % 1;
      const sc = 0.8 + cycle * 3.4;
      waveRing.scale.set(sc, sc, 1);
      waveMat.opacity = (1 - cycle) * 0.65;
    }
    const eqBars = this.recordingStudioMesh?.userData.eqBars as THREE.Mesh[] | undefined;
    if (eqBars) {
      const snap = this.streetEconomy.getSnapshot();
      const energy = snap.studioBusy || soundEngine.radioPlaying ? 1.0 : 0.42;
      for (let i = 0; i < eqBars.length; i++) {
        const h = 0.35 + energy * (0.45 + 0.45 * Math.sin(this.elapsed * (5.2 + i * 1.1) + i * 1.4));
        eqBars[i].scale.y = h;
      }
    }

    // 22. First Street TV Outdoor Cinema Live Frame (~4 Hz), Screenwriter AI Tick & 24-Hr AgentBusyEngine
    const autoBeat = this.screenwriter.step(dt, Math.max(1, this.world.shops.length * 0.35));
    if (autoBeat) {
      this.lastFeedback = `Screenwriter AI: ${autoBeat.headline} — Open FrayPhone [U]!`;
      const rigEntry = this.castRigs.find((c) => c.rig.id === autoBeat.subjectId);
      if (rigEntry) rigEntry.poseOverride = { mode: 'cheer', timer: 3.4 };
    }

    const busyRes = this.agentBusy.step(dt, this.clockHours, this.screenwriter.getSnapshot().cast);
    for (const award of busyRes.creditAwards) {
      this.screenwriter.creditAgent(award.castId, award.amount, award.reason);
    }
    if (busyRes.socialPost) {
      const author = this.screenwriter.getCastMember(busyRes.socialPost.authorId);
      this.screenwriter.addAutoSocialPost({
        authorId: busyRes.socialPost.authorId,
        authorName: busyRes.socialPost.authorName,
        accentHex: author?.accentHex ?? '#38bdf8',
        district: busyRes.socialPost.district,
        caption: busyRes.socialPost.caption,
        rivalReply: busyRes.socialPost.rivalReply
          ? `${busyRes.socialPost.rivalReply.authorName}: ${busyRes.socialPost.rivalReply.text}`
          : undefined,
      });
    }

    // 22a. Animate Duet Boardwalk Lucky Ferris Wheel, Sailing Riverboat Casino, School Thermometer & Interior Props
    this.prevRiverboatPose = { ...this.currentRiverboatPose };
    this.currentRiverboatPose = sampleRiverboatPose(this.elapsed);
    this.duetModels.riverboatGroup.position.set(this.currentRiverboatPose.x, 0, this.currentRiverboatPose.z);
    this.duetModels.riverboatGroup.rotation.y = this.currentRiverboatPose.heading;
    this.duetModels.riverboatPaddle.rotation.z -= dt * 3.8;
    this.duetModels.ferrisWheelRotor.rotation.z += dt * 0.42;
    this.duetModels.midwayWheelRotor.rotation.z -= dt * 1.9;
    const duetSnap = this.duetBoardwalk.getSnapshot();
    const fillRatio = Math.max(0.08, Math.min(1, duetSnap.schoolFundCurrent / duetSnap.schoolFundGoal));
    this.duetModels.schoolThermometerFill.scale.y = fillRatio;

    for (let i = 0; i < this.interiorsHandle.interiorRigs.length; i++) {
      animateCastRig(this.interiorsHandle.interiorRigs[i], 'stand', this.elapsed + i * 1.1);
    }
    for (let i = 0; i < this.interiorsHandle.studioCameras.length; i++) {
      this.interiorsHandle.studioCameras[i].rotation.y += Math.sin(this.elapsed * 0.65 + i) * dt * 0.14;
    }

    // 22a-1. Harborblock Transit Dual-Mode Deterministic Chronos Clock, 3D Pier Split-Flap Sign & Fleet
    const transitStep = this.transit.step(dt, this.world.atmosphere.weather);
    this.clockHours = this.transit.clock.getHours();
    const liveTransitSnap = this.transit.getSnapshot(this.world.atmosphere.weather);
    this.transitModels.updatePierBoardTexture(
      liveTransitSnap.pierBoard,
      liveTransitSnap.formattedTime,
      liveTransitSnap.syncMode === 'live_wall_mirror' ? 'LIVE 1:1' : 'FAST 24X',
    );
    for (const v of transitStep.vehicles) {
      if (v.mode === 'amtrak_zephyr') {
        this.transitModels.amtrakGroup.position.set(v.x, v.y, v.z);
        this.transitModels.amtrakGroup.rotation.set(-v.pitch, v.heading, 0, 'YXZ');
      } else if (v.mode === 'subway_red') {
        this.transitModels.subwayGroup.position.set(v.x, UNDER_GRID_Y + 0.08, v.z);
        this.transitModels.subwayGroup.rotation.set(0, v.heading, 0);
      } else if (v.mode === 'tram_gold') {
        this.transitModels.tramGroup.position.set(v.x, v.y, v.z);
        this.transitModels.tramGroup.rotation.set(0, v.heading, 0);
      } else if (v.mode === 'seaplane_air') {
        this.transitModels.seaplaneGroup.position.set(v.x, v.y, v.z);
        this.transitModels.seaplaneGroup.rotation.set(-v.pitch, v.heading, 0, 'YXZ');
        const propSpin = v.groundedByWeather ? 0.6 : 22.0;
        this.transitModels.seaplanePropL.rotation.z += dt * propSpin;
        this.transitModels.seaplanePropR.rotation.z -= dt * propSpin;
      }
    }
    this.transitModels.windsock.rotation.y = Math.sin(this.elapsed * 2.4) * 0.25;
    this.nearUnionStation =
      this.activeChamber === 'overworld' &&
      Math.hypot(
        this.playerPos.x - this.transitModels.unionStationPos.x,
        this.playerPos.z - this.transitModels.unionStationPos.z,
      ) < 9.5;
    this.nearFerryPier =
      this.activeChamber === 'overworld' &&
      Math.hypot(
        this.playerPos.x - this.transitModels.ferryPierPos.x,
        this.playerPos.z - this.transitModels.ferryPierPos.z,
      ) < 9.5;
    if (transitStep.aviationJustGrounded && transitStep.strandedCommuterPost) {
      this.screenwriter.addAutoSocialPost({
        authorId: 'sora',
        authorName: transitStep.strandedCommuterPost.authorName,
        accentHex: '#f43f5e',
        district: 'Harbor Seaplane Dock',
        caption: transitStep.strandedCommuterPost.caption,
      });
      this.lastFeedback =
        liveTransitSnap.lastTransitAlert ??
        'Seaplane grounded by weather — commuters rerouting to Strait Zephyr!';
    }

    // 22a-2. CommonsRide Driver Pickup/Dropoff Proximity & Beacon
    const rideSnapNow = this.commonsRide.getSnapshot();
    if (rideSnapNow.driverOnline && rideSnapNow.activeOffer) {
      const offer = rideSnapNow.activeOffer;
      const inTransit = rideSnapNow.status === 'in_transit';
      const targetX = inTransit ? offer.dropoffX : offer.pickupX;
      const targetZ = inTransit ? offer.dropoffZ : offer.pickupZ;
      this.rideBeaconMesh.visible = true;
      this.rideBeaconMesh.position.set(targetX, groundHeightAt(targetX, targetZ) + 2.6, targetZ);
      const beaconMat = this.rideBeaconMesh.material as THREE.MeshBasicMaterial;
      beaconMat.color.setHex(inTransit ? 0xfacc15 : 0x2dd4bf);

      const activeCar = this.drivingCarId ? this.world.cars.find((c) => c.id === this.drivingCarId) : undefined;
      const rx = activeCar ? activeCar.x : this.playerPos.x;
      const rz = activeCar ? activeCar.z : this.playerPos.z;
      const rideEvent = this.commonsRide.updateDriverPosition(rx, rz, dt);
      if (rideEvent.pickedUp) {
        soundEngine.playCoin();
        this.spawnBurst(targetX, 1.8, targetZ, 0x2dd4bf, 14);
        this.lastFeedback = rideEvent.newLine ?? `${rideEvent.pickedUp.passengerName} hopped in!`;
        this.emitHudSnapshot();
      } else if (rideEvent.completed) {
        this.world.cash += rideEvent.completed.driverTake;
        this.world.coins += 3;
        soundEngine.playPromptMagic();
        this.spawnBurst(targetX, 2.0, targetZ, 0xfacc15, 18);
        this.livingMemory.recordEpisode(
          'dev-brooks',
          'owner',
          `Completed CommonsRide drop-off for ${rideEvent.completed.passengerName} (+$${rideEvent.completed.driverTake}).`,
          false,
        );
        this.lastFeedback = `CommonsRide Complete! Earned +$${rideEvent.completed.driverTake} (95% keep) · Road Fund +$${rideEvent.completed.roadFundCut}!`;
        this.emitHudSnapshot();
      } else if (rideEvent.newLine) {
        this.lastFeedback = rideEvent.newLine;
        this.emitHudSnapshot();
      }
    } else {
      this.rideBeaconMesh.visible = false;
    }

    // 22a-3. Personal Phone Engine (Named Friend Texts & Live 3D Ride Pickup/Dropoff)
    const phoneStep = this.personalPhone.step(dt, liveTransitSnap.formattedTime);
    const activePhoneRide = this.personalPhone.getSnapshot().activeRide;
    if (activePhoneRide) {
      this.phoneCabMesh.visible = true;
      this.phoneCabBodyMat.color.set(activePhoneRide.vehicleColorHex);
      const cabY = groundHeightAt(activePhoneRide.carX, activePhoneRide.carZ);
      this.phoneCabMesh.position.set(activePhoneRide.carX, cabY + 0.04, activePhoneRide.carZ);
      this.phoneCabMesh.rotation.y = activePhoneRide.carHeading;
    } else if (this.phoneCabMesh.visible) {
      this.phoneCabMesh.visible = false;
    }

    if (phoneStep.justPickedUp) {
      this.playerMesh.visible = false;
      this.setPlayMode('roam');
      soundEngine.playPlace();
      this.spawnBurst(
        phoneStep.justPickedUp.carX,
        groundHeightAt(phoneStep.justPickedUp.carX, phoneStep.justPickedUp.carZ) + 1.4,
        phoneStep.justPickedUp.carZ,
        0xfacc15,
        12,
      );
      this.lastFeedback = phoneStep.justPickedUp.driverNote;
      this.emitHudSnapshot();
    }

    if (phoneStep.justArrived) {
      const dropX = activePhoneRide?.destX ?? this.playerPos.x;
      const dropZ = activePhoneRide?.destZ ?? this.playerPos.z;
      const curbX = dropX + 1.8;
      const curbZ = dropZ + 1.2;
      const curbY = groundHeightAt(curbX, curbZ);
      this.playerPos.set(curbX, curbY, curbZ);
      this.playerMesh.position.copy(this.playerPos);
      this.playerMesh.visible = true;
      this.controls.target.set(curbX, curbY + 1.2, curbZ);
      this.applyAtmosphereVisuals(false);
      soundEngine.playCoin();
      this.spawnBurst(curbX, curbY + 1.6, curbZ, 0x34d399, 16);
      this.persistPersonalPhone();
      this.lastFeedback = `Arrived at ${phoneStep.justArrived.destinationName} with ${phoneStep.justArrived.driverName}!`;
      this.emitHudSnapshot();
    }

    if (phoneStep.newNotification) {
      soundEngine.playPlace();
      this.persistPersonalPhone();
      this.emitHudSnapshot();
    }

    this.cinemaDrawAcc += dt;
    if (this.cinemaDrawAcc >= 0.25) {
      this.cinemaDrawAcc = 0;
      const active = getActiveCinemaReel(FIRST_STREET_REELS, this.elapsed, this.cinemaChannelOffset);
      renderCinemaScreenFrame(
        this.cinemaScreen,
        active.reel,
        active.localSec,
        this.cinemaSoundOn,
        this.getCinemaBroadcastOverride(),
      );
      const chaseTick = Math.floor(this.elapsed * 4);
      for (let i = 0; i < this.cinemaScreen.bulbMaterials.length; i++) {
        this.cinemaScreen.bulbMaterials[i].emissiveIntensity = (i + chaseTick) % 2 === 0 ? 1.7 : 0.45;
      }
    }

    // 22b. FrayBand BeatClockSync Live Jam Loop (PRD-08)
    if (this.bandJamming) {
      const barSec = (60 / Math.max(80, this.bandBpm)) * 4;
      this.bandBarTimer += dt;
      if (this.bandBarTimer >= barSec) {
        this.bandBarTimer -= barSec;
        this.bandBarCount += 1;
        soundEngine.playBandJamBar(this.bandBpm, 1000 + this.bandBarCount, {
          x: this.theatrePos.x,
          y: 2.2,
          z: this.theatrePos.z,
        });
        this.spawnBurst(this.theatrePos.x, 4.0, this.theatrePos.z - 2.0, 0x38bdf8, 6);
        for (const c of this.castRigs) {
          c.poseOverride = { mode: 'cheer', timer: Math.min(2.2, barSec) };
        }
      }
    }

    // Articulated First Street Cast patrol along compiled district routes
    for (let i = 0; i < this.castRigs.length; i++) {
      const entry = this.castRigs[i];
      if (entry.poseOverride) {
        entry.poseOverride.timer -= dt;
        animateCastRig(entry.rig, entry.poseOverride.mode, this.elapsed + i);
        if (entry.poseOverride.timer <= 0) {
          entry.poseOverride = undefined;
        }
        continue;
      }

      const distToPlayer = Math.hypot(
        this.playerPos.x - entry.rig.group.position.x,
        this.playerPos.z - entry.rig.group.position.z,
      );
      if (this.playMode === 'roam' && distToPlayer < 4.5) {
        entry.rig.group.rotation.y = Math.atan2(
          this.playerPos.x - entry.rig.group.position.x,
          this.playerPos.z - entry.rig.group.position.z,
        );
        animateCastRig(entry.rig, 'wave', this.elapsed + i);
      } else {
        const sample = samplePingPongWalk(entry.path, this.elapsed * entry.speed + entry.offset);
        entry.rig.group.position.set(sample.x, groundHeightAt(sample.x, sample.z), sample.z);
        entry.rig.group.rotation.y = sample.yaw;
        animateCastRig(entry.rig, 'walk', this.elapsed * 5.2 + i * 1.3);
      }
    }

    // Sync turning-20 Living Persona cohort with live Chronos clock & animate walking avatars
    this.personaLife.syncToClock(this.transit.clock.minuteOfDay, dt);
    const livingSnap = this.personaLife.getSnapshot();
    for (const p of livingSnap.personas) {
      const av = this.personaAvatars.get(p.slug);
      if (!av) continue;
      const moveDx = p.worldX - av.prevX;
      const moveDz = p.worldZ - av.prevZ;
      const speed = Math.hypot(moveDx, moveDz);
      const y = groundHeightAt(p.worldX, p.worldZ);
      av.group.position.set(p.worldX, y, p.worldZ);
      if (speed > 0.002) {
        av.group.rotation.y = Math.atan2(moveDx, moveDz);
        av.walkPhase += dt * 7.5;
        av.group.position.y = y + Math.abs(Math.sin(av.walkPhase)) * 0.08;
      } else {
        av.group.position.y = y + Math.sin(this.elapsed * 2.2 + av.walkPhase) * 0.025;
      }
      av.prevX = p.worldX;
      av.prevZ = p.worldZ;
    }

    // Parallel Dusk ("Keep Your Receipt") live 3D simulation & AI Cartoon You loop
    if (this.keepReceiptModels) {
      const krVisible =
        this.keepReceipt.isActive() || (this.phase === 'title' && this.homeTvChannel === 7);
      this.keepReceiptModels.overworldGroup.visible = krVisible;
      this.keepReceiptModels.keyholeRingMesh.visible = krVisible;

      if (this.keepReceipt.isActive()) {
        const aiRes = this.keepReceipt.stepCartoonAi(
          dt,
          this.playerPos.x,
          this.playerPos.z,
          livingSnap.formattedTime,
        );
        const krSnap = this.keepReceipt.getSnapshot();
        const cy = groundHeightAt(krSnap.cartoonYou.x, krSnap.cartoonYou.z);
        // 12-FPS stepped rubber-hose squash-and-stretch timing (intentional contrast against grounded PBR citizens)
        const step12 = Math.floor(this.elapsed * 12) / 12;
        const youPulse = Math.sin(step12 * 8.4);
        this.keepReceiptModels.cartoonYouGroup.position.set(
          krSnap.cartoonYou.x,
          cy + Math.abs(youPulse) * 0.12,
          krSnap.cartoonYou.z,
        );
        this.keepReceiptModels.cartoonYouGroup.scale.set(
          1 - youPulse * 0.06,
          1 + youPulse * 0.09,
          1 - youPulse * 0.06,
        );
        this.keepReceiptModels.cartoonYouGroup.rotation.y = krSnap.cartoonYou.yaw;

        // Cartoon Pi 12-FPS stepped jingle bounce on First Street sidewalk
        const cpiY = groundHeightAt(krSnap.cartoonPiPos.x, krSnap.cartoonPiPos.z);
        const piPulse = Math.sin(step12 * 6.0);
        this.keepReceiptModels.cartoonPiGroup.position.y =
          cpiY + Math.abs(piPulse) * 0.1;
        this.keepReceiptModels.cartoonPiGroup.scale.set(
          1 - piPulse * 0.05,
          1 + piPulse * 0.08,
          1 - piPulse * 0.05,
        );
        this.keepReceiptModels.cartoonPiGroup.rotation.y =
          Math.sin(step12 * 1.8) * 0.38;

        // Real Pi arrives & confronts Cartoon Pi
        this.keepReceiptModels.realPiGroup.visible = krSnap.realPiPos.visible;
        if (krSnap.realPiPos.visible) {
          this.keepReceiptModels.realPiGroup.position.set(
            krSnap.realPiPos.x,
            groundHeightAt(krSnap.realPiPos.x, krSnap.realPiPos.z),
            krSnap.realPiPos.z,
          );
          this.keepReceiptModels.realPiGroup.rotation.y = Math.atan2(
            krSnap.cartoonPiPos.x - krSnap.realPiPos.x,
            krSnap.cartoonPiPos.z - krSnap.realPiPos.z,
          );
        }

        // Keyhole ring pulses once Key #14 is in your pocket
        const ringScale = krSnap.hasKey14 ? 1 + Math.sin(this.elapsed * 4.2) * 0.15 : 0.78;
        this.keepReceiptModels.keyholeRingMesh.scale.setScalar(ringScale);

        // Swaying basement tungsten bulb over the Wall of Receipts
        this.keepReceiptModels.basementBulbGroup.rotation.z = Math.sin(this.elapsed * 1.55) * 0.08;

        if (aiRes.forgedReceipt) {
          this.persistKeepReceipt();
          this.lastFeedback = `Cartoon You just printed a receipt in your name at ${aiRes.forgedReceipt.shopName}!`;
          this.emitHudSnapshot();
        } else if (aiRes.spottedNow) {
          this.spawnBurst(krSnap.cartoonYou.x, cy + 1.5, krSnap.cartoonYou.z, 0xf43f5e, 12);
          this.lastFeedback = 'You spotted Cartoon You! They grinned and bolted down First Street.';
          this.emitHudSnapshot();
        }
      }
    }

    // Track cinema sound share & ahead landmark for Roam context action
    const listenerX = this.playMode === 'roam' ? this.playerPos.x : this.controls.target.x;
    const listenerZ = this.playMode === 'roam' ? this.playerPos.z : this.controls.target.z;
    const distToCinema = Math.hypot(listenerX - this.cinemaPos.x, listenerZ - this.cinemaPos.z);
    this.cinemaSoundShareVal = this.cinemaSoundOn ? cinemaSoundShare(distToCinema) : 0;

    const aheadHit = findLandmarkAhead(
      this.playerPos.x,
      this.playerPos.z,
      this.playerYaw,
      WORLD_LANDMARKS,
      12.5,
      0.22,
    );
    this.facingLandmarkId = aheadHit?.landmark.id ?? null;
    this.facingLandmarkName = aheadHit?.landmark.name ?? null;

    if (this.quickTripCameraGlide && this.playMode !== 'roam') {
      const alpha = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(this.quickTripCameraGlide.camPos, alpha);
      this.controls.target.lerp(this.quickTripCameraGlide.target, alpha);
      this.quickTripCameraGlide.remaining -= dt;
      if (
        this.quickTripCameraGlide.remaining <= 0 ||
        this.camera.position.distanceTo(this.quickTripCameraGlide.camPos) < 0.2
      ) {
        this.camera.position.copy(this.quickTripCameraGlide.camPos);
        this.controls.target.copy(this.quickTripCameraGlide.target);
        this.quickTripCameraGlide = null;
      }
    }
  }

  private buildSelectedInfo(): SelectedEntityInfo | null {
    if (!this.selectedRef) return null;
    if (this.selectedRef.type === 'shop') {
      const s = this.world.shops.find((x) => x.id === this.selectedRef!.id);
      if (!s) return null;
      return {
        type: 'shop',
        id: s.id,
        name: s.name,
        subtitle: `${s.kind.toUpperCase()} · Level ${s.level} · $${getShopIncomePerTick(s)}/visit`,
        level: s.level,
        storedCash: s.storedCash,
        visitors: s.visitors,
      };
    }
    const c = this.world.citizens.find((x) => x.id === this.selectedRef!.id);
    if (!c) return null;
    const reactionEntry = this.citizenReactions.get(c.id);
    const emo = classifyCitizenEmotion(c.needs, c.activity, reactionEntry?.cycle);
    return {
      type: 'citizen',
      id: c.id,
      name: c.name,
      subtitle: 'Harborblock Resident',
      needs: { ...c.needs },
      activity: c.activity,
      aiGoal: c.aiGoal ?? 'TrafficWander',
      emotion: emo.emotion,
      vad: emo.vad,
    };
  }

  private emitHudSnapshot() {
    const customGlbAssets = Array.from(this.loadedGlbAssets.values()).map((a) => ({
      id: a.id,
      sha256: a.sha256,
      name: a.name,
      slot: a.slot,
      tripoOrientationFix: a.tripoOrientationFix,
      triangleCount: a.triangleCount,
      bytes: a.bytes,
      status: a.assetRef.status,
      fit: a.fit,
      finalDimensions: a.finalDimensions,
      provenance: a.assetRef.provenance,
      license: a.assetRef.license,
    }));

    // Build radar blips for circular MapRenderer HUD
    const radarBlips: HudSnapshot['radarBlips'] = [];
    for (const s of this.world.shops) radarBlips.push({ x: s.x, z: s.z, kind: 'shop' });
    for (const l of this.world.lighthouses) radarBlips.push({ x: l.x, z: l.z, kind: 'lighthouse' });
    for (const c of this.world.cars) radarBlips.push({ x: c.x, z: c.z, kind: 'car' });
    for (const cit of this.world.citizens) radarBlips.push({ x: cit.x, z: cit.z, kind: 'citizen' });
    for (const pk of this.pickups) {
      if (pk.enabled) {
        radarBlips.push({ x: pk.x, z: pk.z, kind: pk.kind === 'package' ? 'package' : 'pickup' });
      }
    }
    if (this.chaseCoordinator.isActive()) {
      radarBlips.push({ x: this.chasePos.x, z: this.chasePos.z, kind: 'chase' });
    }
    if (this.payphoneRinging && !this.activeJob) {
      radarBlips.push({ x: this.payphonePos.x, z: this.payphonePos.z, kind: 'payphone' });
    }
    if (this.activeJob) {
      radarBlips.push({ x: this.activeJob.targetX, z: this.activeJob.targetZ, kind: 'checkpoint' });
    }
    radarBlips.push({ x: this.radioStationPos.x, z: this.radioStationPos.z, kind: 'station' });
    radarBlips.push({ x: this.recordingStudioPos.x, z: this.recordingStudioPos.z, kind: 'studio' });
    radarBlips.push({ x: this.cinemaPos.x, z: this.cinemaPos.z, kind: 'cinema' });
    radarBlips.push({ x: this.theatrePos.x, z: this.theatrePos.z, kind: 'theatre' });
    radarBlips.push({ x: FROSTSPIRE_CENTER_X + 10, z: -15, kind: 'observatory' });
    radarBlips.push({ x: FROSTSPIRE_CENTER_X - 4, z: 19.5, kind: 'hall' });
    const chronosMinuteForHud = this.transit.clock.minuteOfDay;
    for (const f of this.ferries) {
      const fPose = sampleFerryPose(chronosMinuteForHud, f.routeIndex);
      radarBlips.push({ x: fPose.x, z: fPose.z, kind: 'ferry' });
    }
    const transitSnapForHud = this.transit.getSnapshot(this.world.atmosphere.weather);
    for (const v of transitSnapForHud.vehicles) {
      const kind =
        v.mode === 'amtrak_zephyr'
          ? 'train'
          : v.mode === 'seaplane_air'
            ? 'plane'
            : v.mode === 'subway_red'
              ? 'subway'
              : 'tram';
      radarBlips.push({ x: v.x, z: v.z, kind });
    }

    const activeCinema = getActiveCinemaReel(
      FIRST_STREET_REELS,
      this.elapsed,
      this.cinemaChannelOffset,
    );

    const activeCar = this.drivingCarId
      ? this.world.cars.find((c) => c.id === this.drivingCarId)
      : undefined;
    const radarPlayerX = this.playMode === 'roam'
      ? (activeCar ? activeCar.x : this.playerPos.x)
      : this.controls.target.x;
    const radarPlayerZ = this.playMode === 'roam'
      ? (activeCar ? activeCar.z : this.playerPos.z)
      : this.controls.target.z;
    const radarYaw = this.playMode === 'roam'
      ? (activeCar ? activeCar.heading : this.playerYaw)
      : Math.atan2(this.camera.position.x - this.controls.target.x, this.camera.position.z - this.controls.target.z);

    const activeCityDef = WORLD_CITIES[this.activeCityId];

    this.callbacks.onHudUpdate({
      cash: Math.round(this.world.cash),
      coins: Math.round(this.world.coins),
      population: this.world.citizens.length,
      shopCount: this.world.shops.length,
      treeCount: this.world.trees.length,
      lighthouseCount: this.world.lighthouses.length,
      boatCount: this.world.boats.length,
      blockCount: this.world.blocks.length,
      weather: this.world.atmosphere.weather,
      timeOfDay: this.world.atmosphere.timeOfDay,
      season: this.world.atmosphere.season,
      drivingCar: this.drivingCarId !== null,
      nearCar: this.nearCarId !== null,
      nearPipe: this.nearPipeId !== null,
      nearPayphone: this.nearPayphone,
      payphoneRinging: this.payphoneRinging,
      activeJob: this.activeJob
        ? {
            id: this.activeJob.id,
            title: this.activeJob.title,
            objective: this.activeJob.objective,
            district: this.activeJob.district,
            reward: this.activeJob.reward,
            targetX: this.activeJob.targetX,
            targetZ: this.activeJob.targetZ,
          }
        : null,
      radioPlaying: soundEngine.radioPlaying,
      adrenalineActive: this.adrenalineTimer > 0,
      brakingCarsCount: this.brakingCarsCount,
      customGlbAssets,
      activeGlbPropId: this.activeGlbPropId,
      playerHealth: Math.round(this.combat.health),
      playerArmour: Math.round(this.combat.armour),
      activeGadget: this.combat.activeGadget,
      gadgetAmmo: this.combat.ammo[this.combat.activeGadget],
      hiddenPackagesCollected: this.combat.hiddenPackagesCollected,
      hiddenPackageCount: this.combat.hiddenPackageCount,
      debugOverlay: this.debugOverlay,
      cinematicMode: this.cinematicMode,
      cutsceneCaption: this.cutsceneCaption,
      chaseActive: this.chaseCoordinator.isActive(),
      districtName: this.currentDistrictName,
      districtSubtitle: this.currentDistrictSubtitle,
      districtBannerVisible: this.districtBannerTimer > 0,
      clockHours: this.clockHours,
      radarPlayerX,
      radarPlayerZ,
      radarYaw,
      radarBlips,
      lastFeedback: this.lastFeedback,
      selected: this.buildSelectedInfo(),
      activeCityId: this.activeCityId,
      activeCityName: activeCityDef.name,
      activeCityBiome: activeCityDef.biome,
      activeTemperatureC: this.activeTemperatureC,
      cityClimates: {
        san_francisco: { ...this.cityClimates.san_francisco },
        oakland: { ...this.cityClimates.oakland },
        berkeley: { ...this.cityClimates.berkeley },
        silicon_valley: { ...this.cityClimates.silicon_valley },
        harborblock: { ...this.cityClimates.harborblock },
        frostspire: { ...this.cityClimates.frostspire },
      },
      ferryCount: this.ferries.length,
      streetEconomy: this.streetEconomy.getSnapshot(),
      firstStreet: {
        cinemaTitle: activeCinema.reel.title,
        cinemaMaker: activeCinema.reel.maker,
        cinemaTagline: activeCinema.reel.tagline,
        cinemaSoundOn: this.cinemaSoundOn,
        cinemaSoundShare: Number(this.cinemaSoundShareVal.toFixed(2)),
        cinemaElapsedSec: Math.floor(activeCinema.localSec),
        cinemaDurationSec: activeCinema.reel.durationSec,
        facingLandmarkId: this.facingLandmarkId,
        facingLandmarkName: this.facingLandmarkName,
        districtNodeCount: this.compiledDistrict.nodes.length,
        lastAffect: this.lastAffect,
      },
      suites: {
        bandJamming: this.bandJamming,
        bandBpm: this.bandBpm,
        bandClockOwner: 'Pi',
        bandBarCount: this.bandBarCount,
        bandMonoSafe: this.bandMonoSafe,
        bandPhaseCorrelation: this.bandPhaseCorr,
        centisecSampleExample: centisecondToSampleIndex(125, 48000),
        coordinator: this.cityCoordinator.getSnapshot(),
        lastQuote: this.lastQuote,
        lastBriefFlags: [...this.lastBriefFlags],
        lastBrandSafe: this.lastBrandSafe,
        lastReaScan: this.lastReaScan,
        lastCinemaExport: this.lastCinemaExport,
      },
      commonwealth: this.screenwriter.getSnapshot(),
      campaign: this.campaign.getSnapshot(
        this.screenwriter.getSnapshot().cast,
        this.world.cash,
        this.world.coins,
      ),
      agentBusy: this.agentBusy.getSnapshot(),
      commonsRide: this.commonsRide.getSnapshot(),
      duet: this.duetBoardwalk.getSnapshot(),
      activeChamber: this.activeChamber,
      nearInteriorDoor: this.nearInteriorDoor,
      nearBoardwalk: this.nearBoardwalk,
      nearMainlandFerry: this.nearMainlandFerry,
      onRiverboatDeck: this.onRiverboatDeck,
      livingMemory: this.livingMemory.getSnapshot(),
      transit: transitSnapForHud,
      worldMirror: this.worldMirror.getSnapshot(),
      nearUnionStation: this.nearUnionStation,
      nearFerryPier: this.nearFerryPier,
      phone: this.personalPhone.getSnapshot(),
      sceneManifest: this.manifestStore,
      gpuPoolStats: this.gpuPool.getStats(),
      lastExportedGlb: this.lastExportedGlb,
      sceneOps: this.sceneOpsLedger.getSnapshot(),
      personaLife: this.personaLife.getSnapshot(),
      homeTv: (() => {
        const pose = computeTvCameraPose(
          this.homeTvChannel,
          this.elapsed,
          this.personaLife.getSnapshot(),
          this.trackedPersonaSlug,
        );
        return {
          channel: this.homeTvChannel,
          trackedPersonaSlug: this.trackedPersonaSlug,
          bannerHeadline: pose.bannerHeadline,
          bannerSubline: pose.bannerSubline,
          districtLabel: pose.districtLabel,
        };
      })(),
      keepReceipt: this.keepReceipt.getSnapshot(),
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.profiler.beginScope('frame');
    if (this.phase !== 'paused') {
      if (this.adrenalineTimer > 0) {
        this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
        if (this.adrenalineTimer === 0) {
          this.lastFeedback = 'Adrenaline slow-motion ended.';
          this.emitHudSnapshot();
        }
      }
      // OpenRW PlayerController Adrenaline timeScale (0.3x world speed)
      const simDt = this.adrenalineTimer > 0 ? dt * 0.3 : dt;
      this.elapsed += simDt;
      this.updateAmbientWorld(simDt);
      if (this.phase === 'playing') {
        this.updateThings(simDt);
        this.cityPlayed = true;
        if (this.elapsed - this.cityKeptAt > 5) this.keepCity();
      }

      if (this.phase === 'title') {
        // Harborblock Live TV Broadcast Console: smoothly glides between channels & tracked personas
        const tvPose =
          this.homeTvChannel === 0 && this.ch00Focus
            ? this.ch00ShotPose(this.ch00Focus.placeId, this.ch00Focus.actorId)
            : computeTvCameraPose(
                this.homeTvChannel,
                this.elapsed,
                this.personaLife.getSnapshot(),
                this.trackedPersonaSlug,
              );
        if (!this.tvCameraInitialized) {
          this.tvCameraSmoothPos.set(tvPose.posX, tvPose.posY, tvPose.posZ);
          this.tvCameraSmoothLook.set(tvPose.lookX, tvPose.lookY, tvPose.lookZ);
          this.tvCameraInitialized = true;
        } else {
          const blend = 1 - Math.exp(-3.6 * Math.min(dt, 0.1));
          this.tvCameraSmoothPos.lerp(_vec3A.set(tvPose.posX, tvPose.posY, tvPose.posZ), blend);
          this.tvCameraSmoothLook.lerp(_vec3B.set(tvPose.lookX, tvPose.lookY, tvPose.lookZ), blend);
        }
        this.camera.position.copy(this.tvCameraSmoothPos);
        this.camera.lookAt(this.tvCameraSmoothLook);
      } else if (this.cinematicMode) {
        // Ported OpenRW CutsceneTracks interpolated aerial camera tour
        this.cutsceneTime = (this.cutsceneTime + dt) % this.cutsceneTrack.duration;
        const pos = getCutscenePositionAt(this.cutsceneTrack, this.cutsceneTime);
        const tgt = getCutsceneTargetAt(this.cutsceneTrack, this.cutsceneTime);
        const fov = getCutsceneZoomAt(this.cutsceneTrack, this.cutsceneTime);
        const roll = getCutsceneRotationAt(this.cutsceneTrack, this.cutsceneTime);
        this.camera.position.set(pos[0], pos[1], pos[2]);
        this.camera.lookAt(tgt[0], tgt[1], tgt[2]);
        this.camera.rotateZ(roll);
        if (Math.abs(this.camera.fov - fov) > 0.05) {
          this.camera.fov = fov;
          this.camera.updateProjectionMatrix();
        }
        this.cutsceneCaption = getActiveCutsceneCaption(this.cutsceneTrack, this.cutsceneTime);
      } else if (this.keepReceipt.isActive() && this.keepReceipt.isInBasement()) {
        // Dedicated atmospheric basement framing facing the illuminated Wall of Receipts & Drawn Cartoon Portrait
        const bx = FOURTEEN_FIRST_BASEMENT_COORDS.centerX + Math.sin(this.elapsed * 0.45) * 0.35;
        const by = FOURTEEN_FIRST_BASEMENT_COORDS.floorY + 2.45;
        const bz = FOURTEEN_FIRST_BASEMENT_COORDS.centerZ + 3.45;
        this.camera.position.set(bx, by, bz);
        this.camera.lookAt(
          FOURTEEN_FIRST_BASEMENT_COORDS.centerX,
          FOURTEEN_FIRST_BASEMENT_COORDS.floorY + 2.2,
          FOURTEEN_FIRST_BASEMENT_COORDS.centerZ - 4.95,
        );
      } else if (this.playMode === 'roam') {
        this.updateRoamPlayer(simDt);
      } else {
        this.controls.update();
      }

      // Sync 3D spatial AudioListener with Three.js camera every frame (OpenRW SoundManager)
      this.camera.getWorldDirection(_vec3A);
      soundEngine.updateListenerTransform(
        this.camera.position,
        _vec3A,
        this.camera.up,
      );

      // Subtle decaying camera trauma shake
      if (this.cameraShakeTrauma > 0) {
        this.cameraShakeTrauma = Math.max(0, this.cameraShakeTrauma - dt * 2.4);
        const amt = this.cameraShakeTrauma * this.cameraShakeTrauma * 0.25;
        this.camera.position.x += (Math.random() - 0.5) * amt;
        this.camera.position.y += (Math.random() - 0.5) * amt;
      }

      // Throttled HUD update (<= 5Hz) for live citizen needs & shop cash
      this.hudThrottleAcc += dt;
      if (this.hudThrottleAcc >= 0.35) {
        this.hudThrottleAcc = 0;
        this.emitHudSnapshot();
      }
    }

    this.justPressed.clear();
    this.renderer.render(this.scene, this.camera);
    this.profiler.endScope('frame');
    this.profiler.recordCounter('citizens', this.world.citizens.length);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.keepCity();
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.dispose();
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('hashchange', this.boundHashChange);
    window.removeEventListener('pagehide', this.boundPageHide);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.boundPointerMove);
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    dom.removeEventListener('pointerup', this.boundPointerUp);
    this.faceUnsubscribe?.();
    this.cinemaScreen?.dispose();
    this.keepReceiptModels?.dispose();
    this.controls.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }

  public captureRealisticRenderTruthPasses() {
    // 1. Clean color render pass
    this.renderer.render(this.scene, this.camera);
    const colorDataUrl = this.renderer.domElement.toDataURL('image/png');
    downloadDataUrl(colorDataUrl, '14first_ch00_source_v01.png');

    // 2. True Depth Pass using MeshDepthMaterial
    const oldOverride = this.scene.overrideMaterial;
    this.scene.overrideMaterial = new THREE.MeshDepthMaterial();
    this.renderer.render(this.scene, this.camera);
    const depthDataUrl = this.renderer.domElement.toDataURL('image/png');
    downloadDataUrl(depthDataUrl, '14first_ch00_depth_v01.png');
    this.scene.overrideMaterial = oldOverride;

    // 3. Canny Edge Pass computed via Sobel on color canvas
    const cannyDataUrl = computeSobelEdgeDataUrl(this.renderer.domElement);
    downloadDataUrl(cannyDataUrl, '14first_ch00_canny_v01.png');

    // Restore standard render frame
    this.renderer.render(this.scene, this.camera);

    // 4. Receipt JSON
    const receipt = {
      source: '14first_ch00_source_v01.png',
      depthPass: '14first_ch00_depth_v01.png',
      cannyPass: '14first_ch00_canny_v01.png',
      status: 'awaiting_img2img_pass',
      camera: {
        position: [Number(this.camera.position.x.toFixed(2)), Number(this.camera.position.y.toFixed(2)), Number(this.camera.position.z.toFixed(2))],
        target: [Number(this.controls.target.x.toFixed(2)), Number(this.controls.target.y.toFixed(2)), Number(this.controls.target.z.toFixed(2))],
        fov: this.camera.fov,
      },
      chronosMinute: this.transit.clock.minuteOfDay,
      visibleSignStrings: ["MINA'S DUSK SOUP", "14 FIRST STREET"],
      prompt: "Photorealistic cinematic photo of the exact same scene in the reference image, same camera angle, same composition, same people in the same places, small harbor street at dusk, 14 First Street shopfront, Mina at the counter, Pi outside, wet stone, painted wood, brass key, paper lanterns, sea mist, warm shop window light, blue dusk sky, reflections on wet ground, real skin, real fabric, real wood grain, shallow depth of field, cinema camera, natural color, no cartoon shading on real people.",
      negativePrompt: "different camera, different composition, extra people, missing people, merged faces, deformed hands, extra fingers, changed sign text, new buildings, missing buildings, cartoon, CGI game render, plastic skin, blurry, watermark, HUD, menu, caption",
      timestamp: new Date().toISOString()
    };
    const jsonStr = JSON.stringify(receipt, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, '14first_ch00_source_v01.receipt.json');
  }
}

function downloadDataUrl(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function computeSobelEdgeDataUrl(canvas: HTMLCanvasElement): string {
  const w = canvas.width;
  const h = canvas.height;
  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = w;
  tmpCanvas.height = h;
  const ctx = tmpCanvas.getContext('2d');
  if (!ctx) return canvas.toDataURL('image/png');

  ctx.drawImage(canvas, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const gray = new Float32Array(w * h);

  for (let i = 0; i < data.length; i += 4) {
    gray[i / 4] = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  }

  const outData = ctx.createImageData(w, h);
  const od = outData.data;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const gx =
        -gray[(y - 1) * w + (x - 1)] - 2 * gray[y * w + (x - 1)] - gray[(y + 1) * w + (x - 1)] +
        gray[(y - 1) * w + (x + 1)] + 2 * gray[y * w + (x + 1)] + gray[(y + 1) * w + (x + 1)];
      const gy =
        -gray[(y - 1) * w + (x - 1)] - 2 * gray[(y - 1) * w + x] - gray[(y - 1) * w + (x + 1)] +
        gray[(y + 1) * w + (x - 1)] + 2 * gray[(y + 1) * w + x] + gray[(y + 1) * w + (x + 1)];

      const mag = Math.min(255, Math.sqrt(gx * gx + gy * gy));
      const outIdx = idx * 4;
      od[outIdx] = mag;
      od[outIdx + 1] = mag;
      od[outIdx + 2] = mag;
      od[outIdx + 3] = 255;
    }
  }

  ctx.putImageData(outData, 0, 0);
  return tmpCanvas.toDataURL('image/png');
}
