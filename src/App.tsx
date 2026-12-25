import { useEffect, useRef, useState } from 'react';
import { DioramaEngine } from './game/DioramaEngine';
import { SAVE_STORAGE_KEY } from './game/worldLogic';
import type { BuildToolId, GamePhase, HudSnapshot, PlayMode } from './game/types';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { PauseModal } from './components/PauseModal';
import { GlbImportModal } from './components/GlbImportModal';
import { StreetStudioModal, type StudioTabId } from './components/StreetStudioModal';
import { QuickTripModal } from './components/QuickTripModal';
import { FrayPhoneDrawer, type MainPhoneTab } from './components/FrayPhoneDrawer';
import { WorkstationModal, type WorkstationTabId } from './components/WorkstationModal';
import { PersonaLifeModal } from './components/PersonaLifeModal';
import { MinecraftAiArenaModal } from './components/MinecraftAiArenaModal';
import { BlenderAiStudioModal } from './components/BlenderAiStudioModal';
import { RealisticRenderPanel } from './components/RealisticRenderPanel';
import { AvatarFactoryModal } from './components/AvatarFactoryModal';
import { FloatingAutonomousFeed } from './components/FloatingAutonomousFeed';
import { KeepYourReceiptPanel } from './components/KeepYourReceiptPanel';
import { ReturnReceiptCard } from './components/ReturnReceiptCard';
import { FerryDeskDrop } from './components/FerryDeskDrop';
import { useHarborSpine } from './hooks/useHarborSpine';
import { StreetEconomy } from './game/streetEconomy';
import { FIRST_STREET_REELS } from './game/firstStreetCore';
import { CityCoordinator, centisecondToSampleIndex } from './game/fraymusSuites';
import { createDefaultCityClimates } from './game/multiCityWorld';
import { ScreenwriterDirector, type CastId } from './game/characterBible';
import { StoryCampaignEngine, type MissionStepId } from './game/storyCampaign';
import { AgentBusyEngine } from './game/agentBusyEngine';
import { CommonsRideEngine } from './game/commonsRide';
import { DuetBoardwalkEngine } from './game/duetMerger';
import { LivingMemoryEngine } from './game/livingMemory';
import { TransitAuthorityEngine } from './game/transitClock';
import { WorldMirrorEngine } from './game/worldMirror';
import { PersonalPhoneEngine } from './game/personalPhone';
import { PersonaLifeEngine } from './game/personaLifeEngine';
import { computeTvCameraPose } from './game/tvBroadcastChannels';
import { KeepYourReceiptEngine } from './game/keepYourReceiptEngine';
import type { GlbOverrideSlot } from './game/glbLoader';
import { homeLink, readPassport } from './shared/passport.ts';
import { createInitialSceneManifestStore } from './game/assetContract';

const _initScreenwriter = new ScreenwriterDirector();
const _initCommonwealth = _initScreenwriter.getSnapshot();
const _initCampaign = new StoryCampaignEngine().getSnapshot(_initCommonwealth.cast, 450, 0);
const _initAgentBusy = new AgentBusyEngine(_initCommonwealth.cast).getSnapshot();
const _initCommonsRide = new CommonsRideEngine().getSnapshot();
const _initDuet = new DuetBoardwalkEngine().getSnapshot();
const _initLivingMemory = new LivingMemoryEngine().getSnapshot();
const _initWorldMirror = new WorldMirrorEngine().getSnapshot();
const _initTransitEngine = new TransitAuthorityEngine();
_initTransitEngine.setWorldMirrorFlags(
  _initWorldMirror.activeEvent.transitModifier.freePublicTransit,
  _initWorldMirror.activeEvent.transitModifier.groundAviation,
);
const _initTransit = _initTransitEngine.getSnapshot('clear');
const _initPhone = new PersonalPhoneEngine().getSnapshot();
const _initPersonaLife = new PersonaLifeEngine().getSnapshot();
const _initTvPose = computeTvCameraPose(0, 0, _initPersonaLife, 'tamsin-wrey');
const _initKeepReceipt = new KeepYourReceiptEngine().getSnapshot();

const INITIAL_HUD: HudSnapshot = {
  cash: 450,
  coins: 0,
  population: 6,
  shopCount: 4,
  treeCount: 8,
  lighthouseCount: 1,
  boatCount: 3,
  blockCount: 3,
  weather: 'clear',
  timeOfDay: 'sunset',
  season: 'summer',
  drivingCar: false,
  nearCar: false,
  nearPipe: false,
  nearPayphone: false,
  payphoneRinging: true,
  activeJob: null,
  radioPlaying: false,
  adrenalineActive: false,
  brakingCarsCount: 0,
  customGlbAssets: [],
  activeGlbPropId: null,
  playerHealth: 100,
  playerArmour: 25,
  activeGadget: 'firework',
  gadgetAmmo: 12,
  hiddenPackagesCollected: 0,
  hiddenPackageCount: 5,
  debugOverlay: false,
  cinematicMode: false,
  cutsceneCaption: null,
  chaseActive: false,
  districtName: 'Central Fountain Plaza',
  districtSubtitle: 'Town Square & Arcade Commons',
  districtBannerVisible: false,
  clockHours: 17.75,
  radarPlayerX: 0,
  radarPlayerZ: 3.6,
  radarYaw: Math.PI,
  radarBlips: [],
  lastFeedback: 'Ready — type a weather or landscape idea below, or click to build.',
  selected: null,
  streetEconomy: new StreetEconomy().getSnapshot(),
  firstStreet: {
    cinemaTitle: FIRST_STREET_REELS[0].title,
    cinemaMaker: FIRST_STREET_REELS[0].maker,
    cinemaTagline: FIRST_STREET_REELS[0].tagline,
    cinemaSoundOn: true,
    cinemaSoundShare: 0,
    cinemaElapsedSec: 0,
    cinemaDurationSec: FIRST_STREET_REELS[0].durationSec,
    facingLandmarkId: null,
    facingLandmarkName: null,
    districtNodeCount: 9,
    lastAffect: null,
  },
  activeCityId: 'harborblock',
  activeCityName: 'Harborblock Bay',
  activeCityBiome: 'Temperate Coastal Metropolis',
  activeTemperatureC: 23,
  cityClimates: createDefaultCityClimates(),
  ferryCount: 2,
  suites: {
    bandJamming: false,
    bandBpm: 118,
    bandClockOwner: 'Pi',
    bandBarCount: 0,
    bandMonoSafe: true,
    bandPhaseCorrelation: 0.86,
    centisecSampleExample: centisecondToSampleIndex(125, 48000),
    coordinator: new CityCoordinator().getSnapshot(),
    lastQuote: null,
    lastBriefFlags: [],
    lastBrandSafe: null,
    lastReaScan: null,
    lastCinemaExport: null,
  },
  commonwealth: _initCommonwealth,
  campaign: _initCampaign,
  agentBusy: _initAgentBusy,
  commonsRide: _initCommonsRide,
  duet: _initDuet,
  activeChamber: 'overworld',
  nearInteriorDoor: null,
  nearBoardwalk: false,
  nearMainlandFerry: false,
  onRiverboatDeck: false,
  livingMemory: _initLivingMemory,
  transit: _initTransit,
  worldMirror: _initWorldMirror,
  nearUnionStation: false,
  nearFerryPier: false,
  phone: _initPhone,
  sceneManifest: createInitialSceneManifestStore(),
  gpuPoolStats: { activeKeys: 0, totalAcquires: 0, totalReleases: 0, totalDisposals: 0 },
  lastExportedGlb: null,
  sceneOps: { revision: 0, history: [] },
  personaLife: _initPersonaLife,
  homeTv: {
    channel: 0,
    trackedPersonaSlug: 'tamsin-wrey',
    bannerHeadline: _initTvPose.bannerHeadline,
    bannerSubline: _initTvPose.bannerSubline,
    districtLabel: _initTvPose.districtLabel,
  },
  keepReceipt: _initKeepReceipt,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DioramaEngine | null>(null);
  const promptInputRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [playMode, setPlayMode] = useState<PlayMode>('build');
  const [activeTool, setActiveTool] = useState<BuildToolId>('shop_cafe');
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [visitor] = useState(() => readPassport(window.location.hash));
  const [dropError, setDropError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [hasSavedCity, setHasSavedCity] = useState(false);
  const [glbModalOpen, setGlbModalOpen] = useState(false);
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [studioInitialTab, setStudioInitialTab] = useState<StudioTabId>('studio');
  const [quickTripOpen, setQuickTripOpen] = useState(false);
  const [frayPhoneOpen, setFrayPhoneOpen] = useState(false);
  const [phoneInitialTab, setPhoneInitialTab] = useState<MainPhoneTab>('messages');
  const [phoneInitialThreadId, setPhoneInitialThreadId] = useState<CastId | null>(null);
  const [workstationOpen, setWorkstationOpen] = useState(false);
  const [workstationTab, setWorkstationTab] = useState<WorkstationTabId>('places');
  const [personaLifeOpen, setPersonaLifeOpen] = useState(false);
  const [minecraftArenaOpen, setMinecraftArenaOpen] = useState(false);
  const [blenderStudioOpen, setBlenderStudioOpen] = useState(false);
  const [realisticRenderOpen, setRealisticRenderOpen] = useState(false);
  const [avatarFactoryOpen, setAvatarFactoryOpen] = useState(false);
  const [ferryDesk, setFerryDesk] = useState<{ open: boolean; file: File | null }>({ open: false, file: null });

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const glbModalOpenRef = useRef(glbModalOpen);
  glbModalOpenRef.current = glbModalOpen;
  const studioModalOpenRef = useRef(studioModalOpen);
  studioModalOpenRef.current = studioModalOpen;
  const quickTripOpenRef = useRef(quickTripOpen);
  quickTripOpenRef.current = quickTripOpen;
  const frayPhoneOpenRef = useRef(frayPhoneOpen);
  frayPhoneOpenRef.current = frayPhoneOpen;
  const workstationOpenRef = useRef(workstationOpen);
  workstationOpenRef.current = workstationOpen;
  const personaLifeOpenRef = useRef(personaLifeOpen);
  personaLifeOpenRef.current = personaLifeOpen;
  const ferryDeskOpenRef = useRef(ferryDesk.open);
  ferryDeskOpenRef.current = ferryDesk.open;
  // Enter or Space on the title: on CH 00 that is stepping off the ferry, on every other channel walking in.
  const enterRef = useRef(() => {});

  // Mount Three.js WebGL engine exactly once in an isolated ref container
  useEffect(() => {
    setHasSavedCity(Boolean(window.localStorage.getItem(SAVE_STORAGE_KEY)));

    const container = mountRef.current;
    if (!container) return;

    const engine = new DioramaEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onWebglError: (msg) => setWebglError(msg),
      onOpenStudioModal: () => setStudioModalOpen(true),
      onOpenWorkstationModal: () => {
        setWorkstationTab('places');
        setWorkstationOpen(true);
      },
      onOpenPassportTerminal: () => {
        setWorkstationTab('duet');
        setWorkstationOpen(true);
      },
    });
    engineRef.current = engine;
    (window as any).__dioramaEngine = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.setPhase('playing');
      setPhase('playing');
    } else {
      engine.setPhase('title');
      setPhase('title');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // All-3 spine: ledger, CH 00 director, 14 First Street, return receipt, Chronos sky, Ferry Desk.
  // Declared after the engine mounts so its first effects find engineRef filled.
  const spine = useHarborSpine(engineRef, { hud, phase, visitorId: visitor?.id ?? null });

  const handleStepOffFerry = () => {
    spine.ch00.onStepOff();
    setPlayMode('roam');
    setPhase('playing');
  };

  // Global keyboard shortcuts (Title Enter/Space, Pause Esc/P, Mute M, Focus Prompt /, Collapse H)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA';

      if (phaseRef.current === 'title' && !inInput) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (ferryDeskOpenRef.current) return;
          enterRef.current();
        }
        return;
      }

      if (e.code === 'Escape') {
        if (personaLifeOpenRef.current) {
          setPersonaLifeOpen(false);
          return;
        }
        if (workstationOpenRef.current) {
          setWorkstationOpen(false);
          return;
        }
        if (frayPhoneOpenRef.current) {
          setFrayPhoneOpen(false);
          return;
        }
        if (quickTripOpenRef.current) {
          setQuickTripOpen(false);
          return;
        }
        if (studioModalOpenRef.current) {
          setStudioModalOpen(false);
          return;
        }
        if (glbModalOpenRef.current) {
          setGlbModalOpen(false);
          return;
        }
        if (inInput) {
          (e.target as HTMLElement).blur();
          return;
        }
        if (phaseRef.current === 'playing') {
          engineRef.current?.setPhase('paused');
          setPhase('paused');
        } else if (phaseRef.current === 'paused') {
          engineRef.current?.setPhase('playing');
          setPhase('playing');
        }
        return;
      }

      if (
        inInput ||
        glbModalOpenRef.current ||
        studioModalOpenRef.current ||
        quickTripOpenRef.current ||
        workstationOpenRef.current ||
        personaLifeOpenRef.current
      ) {
        return;
      }

      if (e.code === 'KeyO' && phaseRef.current === 'playing') {
        setWorkstationTab('places');
        setWorkstationOpen((prev) => !prev);
        return;
      }

      if (e.code === 'KeyU' && phaseRef.current === 'playing') {
        e.preventDefault();
        setFrayPhoneOpen((prev) => {
          const next = !prev;
          if (next) {
            setPhoneInitialTab('messages');
            setPhoneInitialThreadId(null);
            engineRef.current?.clearFrayPhoneAlerts();
            engineRef.current?.dismissPhoneToast();
          }
          return next;
        });
        return;
      }

      if (frayPhoneOpenRef.current) return;

      if (e.code === 'KeyP') {
        if (phaseRef.current === 'playing') {
          engineRef.current?.setPhase('paused');
          setPhase('paused');
        } else if (phaseRef.current === 'paused') {
          engineRef.current?.setPhase('playing');
          setPhase('playing');
        }
      } else if (e.code === 'KeyK' && phaseRef.current === 'playing') {
        engineRef.current?.toggleCommonsRideDriver();
        setPlayMode('roam');
      } else if (e.code === 'KeyM' && phaseRef.current === 'playing') {
        const nextMuted = engineRef.current?.toggleMute() ?? false;
        setMuted(nextMuted);
      } else if (e.code === 'KeyN' && phaseRef.current === 'playing') {
        setQuickTripOpen(true);
      } else if (e.code === 'KeyT' && phaseRef.current === 'playing') {
        engineRef.current?.toggleAdrenaline();
      } else if (e.code === 'KeyB' && phaseRef.current === 'playing') {
        engineRef.current?.toggleDebugOverlay();
      } else if (e.code === 'KeyV' && phaseRef.current === 'playing') {
        engineRef.current?.toggleCinematicMode();
      } else if (e.code === 'KeyG' && phaseRef.current === 'playing') {
        engineRef.current?.toggleChaseMode();
      } else if (e.code === 'KeyR' && phaseRef.current === 'playing') {
        engineRef.current?.toggleRadio();
      } else if (e.code === 'KeyJ' && phaseRef.current === 'playing') {
        engineRef.current?.answerPayphone();
      } else if (e.code === 'KeyL' && phaseRef.current === 'playing') {
        setStudioInitialTab('studio');
        setStudioModalOpen(true);
      } else if (e.key === '/' && phaseRef.current === 'playing') {
        e.preventDefault();
        setDockCollapsed(false);
        promptInputRef.current?.focus();
      } else if (e.code === 'KeyH' && phaseRef.current === 'playing' && !hud.drivingCar) {
        setDockCollapsed((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.drivingCar]);

  // Prevent 3D world hotkeys (E, Space, F, Q, WASD) from leaking beneath FrayPhone or open modals
  useEffect(() => {
    const blocked =
      frayPhoneOpen ||
      workstationOpen ||
      studioModalOpen ||
      quickTripOpen ||
      glbModalOpen ||
      personaLifeOpen ||
      ferryDesk.open;
    engineRef.current?.setUiOverlayBlocked(blocked);
  }, [frayPhoneOpen, workstationOpen, studioModalOpen, quickTripOpen, glbModalOpen, personaLifeOpen, ferryDesk.open]);

  const handleStart = () => {
    engineRef.current?.startActOne();
    setPlayMode('roam');
    setPhase('playing');
  };

  enterRef.current = () => (hud.homeTv.channel === 0 ? handleStepOffFerry() : handleStart());

  const handleLoadAndStart = () => {
    engineRef.current?.loadWorldFromStorage();
    engineRef.current?.startActOne();
    setPlayMode('roam');
    setPhase('playing');
  };

  const handleEnterKeepReceipt = () => {
    engineRef.current?.enterKeepYourReceiptWorld();
    setPlayMode('roam');
    setPhase('playing');
  };

  const handleMissionAction = (stepId: MissionStepId) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (stepId === 'answer_mateo_call') {
      engine.answerColdOpenCall();
    } else if (stepId === 'ride_scooter_or_bridge') {
      engine.toggleVoltGlideScooter();
      setPlayMode('roam');
    } else if (stepId === 'air_fray_commercial') {
      engine.launchMockCommercial('fray://jingle-studio');
    } else if (stepId === 'descend_under_grid' || stepId === 'decode_undergrid_core') {
      engine.enterUnderGrid();
      setPlayMode('roam');
    } else if (stepId === 'inspect_genesis_terminal') {
      if (hud.campaign.inUnderGrid) {
        engine.decryptUnderGridTerminal('term_genesis');
      } else {
        engine.enterUnderGrid();
        setPlayMode('roam');
      }
    } else if (stepId === 'vote_town_referendum' || stepId === 'resolve_screenwriter_beat') {
      engine.clearFrayPhoneAlerts();
      setFrayPhoneOpen(true);
    } else if (stepId === 'trigger_sky_anomaly') {
      setDockCollapsed(false);
      promptInputRef.current?.focus();
    }
  };

  const handleModeChange = (mode: PlayMode) => {
    setPlayMode(mode);
    setDockCollapsed(mode === 'roam');
    engineRef.current?.setPlayMode(mode);
  };

  const handleToolSelect = (tool: BuildToolId) => {
    setActiveTool(tool);
    setPlayMode('build');
    engineRef.current?.setActiveTool(tool);
  };

  const handleSave = () => {
    const ok = engineRef.current?.saveWorldToStorage() ?? false;
    if (ok) setHasSavedCity(true);
  };

  const handleImportGlb = async (
    file: File,
    slot: GlbOverrideSlot,
    tripoFix: boolean,
    expectedSha256?: string,
  ) => {
    return engineRef.current?.importGlbFile(file, slot, tripoFix, expectedSha256);
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    if (phase !== 'playing' && phase !== 'title') return;
    const file = e.dataTransfer.files?.[0];
    // A photo dropped on the city or the live channel goes to the Ferry Desk; it is read there and never kept.
    if (file && file.type.startsWith('image/')) {
      setFerryDesk({ open: true, file });
      return;
    }
    if (phase !== 'playing') return;
    if (file && /\.json$/i.test(file.name)) {
      setDropError(null);
      void handleImportGlb(file, 'prop', false).catch((err) => {
        setDropError(err instanceof Error ? err.message : 'That file could not be opened.');
      });
      return;
    }
    if (file && /\.(glb|gltf)$/i.test(file.name)) {
      const lower = file.name.toLowerCase();
      const autoSlot: GlbOverrideSlot = lower.includes('lighthouse')
        ? 'lighthouse'
        : lower.includes('boat') || lower.includes('ship')
          ? 'boat'
          : lower.includes('tree') || lower.includes('pine')
            ? 'tree'
            : 'prop';
      void handleImportGlb(file, autoSlot, true);
    }
  };

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#0e1520]"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleCanvasDrop}
    >
      {/* Dedicated isolated WebGL canvas container (never re-rendered by HUD state) */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Harborblock City 3D Interactive Diorama"
      />

      {webglError && (
        <div className="fixed inset-0 z-40 bg-[#0e1520] flex items-center justify-center p-6">
          <div className="max-w-md bg-[#162133] border border-white/15 rounded-2xl p-6 text-center">
            <h1 className="font-display text-xl font-bold text-white">3D Viewport Unavailable</h1>
            <p className="mt-2 text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {phase === 'title' && (
        <TitleOverlay
          hud={hud}
          hasSavedCity={hasSavedCity}
          onStart={handleStart}
          onLoadAndStart={handleLoadAndStart}
          onEnterKeepReceipt={handleEnterKeepReceipt}
          onSelectChannel={(ch) => engineRef.current?.setHomeTvChannel(ch)}
          onStepChannel={(delta) => engineRef.current?.stepHomeTvChannel(delta)}
          onTrackPersona={(slug) => engineRef.current?.trackLivingPersona(slug, true)}
          onHelpMoveIn={(slug) => engineRef.current?.helpPersonaMoveIn(slug)}
          onJoinStudyGroup={(slug) => engineRef.current?.joinPersonaStudyGroup(slug)}
          onContributeMutualAid={(slug) => engineRef.current?.contributePersonaMutualAid(slug)}
          onToggleTvAudio={() => engineRef.current?.toggleHomeTvAudio()}
          ch00={{ ...spine.ch00, onStepOff: handleStepOffFerry }}
          onOpenFerryDesk={() => setFerryDesk({ open: true, file: null })}
        />
      )}

      {phase === 'playing' && hud.keepReceipt.active && (
        <KeepYourReceiptPanel
          kr={hud.keepReceipt}
          cash={hud.cash}
          clockTime={hud.personaLife.formattedTime}
          onBuySoup={() => engineRef.current?.buySoupAtMina()}
          onTalkTwoPis={() => engineRef.current?.triggerTwoPisEncounter()}
          onUnlock14First={() => engineRef.current?.unlock14FirstStreet()}
          onInspectWall={() => engineRef.current?.inspectReceiptWall()}
          onExitBasement={() => engineRef.current?.exit14FirstStreetBasement()}
          onConfrontCartoonYou={() => engineRef.current?.confrontCartoonYou()}
          onSimulateTomorrow={() => {
            engineRef.current?.simulateKeepReceiptAway();
            spine.sleepUntilTomorrow();
          }}
          firstStreetStage={spine.firstStreet.stage}
          onStampShopChoice={spine.stampShopChoice}
          onDismissDialogue={() => engineRef.current?.dismissKeepReceiptDialogue()}
          onRenameNewcomer={(name) => engineRef.current?.setKeepReceiptNewcomerName(name)}
          onExitParallelWorld={() => engineRef.current?.exitKeepYourReceiptWorld()}
        />
      )}

      {phase === 'playing' && !hud.keepReceipt.active && (
        <GameHud
          hud={hud}
          playMode={playMode}
          activeTool={activeTool}
          muted={muted}
          dockCollapsed={dockCollapsed}
          frayPhoneOpen={frayPhoneOpen}
          promptInputRef={promptInputRef}
          onToggleDock={() => setDockCollapsed((c) => !c)}
          onModeChange={handleModeChange}
          onToolSelect={handleToolSelect}
          onSubmitPrompt={(text) => {
            spine.lockSky();
            engineRef.current?.applyWorldPrompt(text);
          }}
          onOpenFerryDesk={() => setFerryDesk({ open: true, file: null })}
          onPreviewPromptOps={(text) => engineRef.current?.previewSkyPromptOps(text)}
          onApplyPromptOps={(plan) => {
            spine.lockSky();
            return engineRef.current?.applySkyPromptOps(plan);
          }}
          onSave={handleSave}
          onToggleMute={() => setMuted(engineRef.current?.toggleMute() ?? false)}
          onPause={() => {
            engineRef.current?.setPhase('paused');
            setPhase('paused');
          }}
          onContextAction={() => engineRef.current?.triggerContextAction()}
          onCollectShop={(id) => engineRef.current?.collectShopCash(id)}
          onUpgradeShop={(id) => engineRef.current?.upgradeShop(id)}
          onRenameShop={(id, name) => engineRef.current?.renameShop(id, name)}
          onCheerCitizen={(id) => engineRef.current?.boostCitizenMood(id)}
          onGreetCitizen={(id) => engineRef.current?.greetCitizen(id)}
          onToggleCitizenFollow={(id) => engineRef.current?.toggleCitizenFollow(id)}
          onToggleAdrenaline={() => engineRef.current?.toggleAdrenaline()}
          onCycleGadget={() => engineRef.current?.cycleGadget()}
          onUseGadget={() => engineRef.current?.useActiveGadget()}
          onToggleDebugOverlay={() => engineRef.current?.toggleDebugOverlay()}
          onToggleCinematic={() => engineRef.current?.toggleCinematicMode()}
          onToggleChase={() => engineRef.current?.toggleChaseMode()}
          onToggleRadio={() => engineRef.current?.toggleRadio()}
          onAnswerPayphone={() => engineRef.current?.answerPayphone()}
          onOpenStudioModal={() => {
            setStudioInitialTab('studio');
            setStudioModalOpen(true);
          }}
          onOpenQuickTrip={() => setQuickTripOpen(true)}
          onOpenGlbModal={() => setGlbModalOpen(true)}
          onOpenFrayPhone={() => {
            setFrayPhoneOpen((prev) => {
              const next = !prev;
              if (next) {
                setPhoneInitialTab('messages');
                setPhoneInitialThreadId(null);
                engineRef.current?.clearFrayPhoneAlerts();
                engineRef.current?.dismissPhoneToast();
              }
              return next;
            });
          }}
          onOpenWorkstation={() => {
            setWorkstationTab('places');
            setWorkstationOpen(true);
          }}
          onOpenTransitBoard={() => {
            setWorkstationTab('transit');
            setWorkstationOpen(true);
          }}
          onToggleClockMode={() => engineRef.current?.toggleClockSyncMode()}
          onDisembarkTransit={() => engineRef.current?.disembarkTransit()}
          onExitChamber={() => engineRef.current?.exitChamber()}
          onSleepToDawn={() => engineRef.current?.sleepToDawnInApartment()}
          onToggleCommonsRide={() => {
            engineRef.current?.toggleCommonsRideDriver();
            setPlayMode('roam');
          }}
          onPlayBoardwalkGame={(g, w) => engineRef.current?.playBoardwalkGame(g, w)}
          onInterceptMarcusSkim={() => engineRef.current?.interceptMarcusSkim()}
          onAnswerCall={() => engineRef.current?.answerColdOpenCall()}
          onDismissCall={() => engineRef.current?.dismissColdOpenCall()}
          onEnterUnderGrid={() => {
            engineRef.current?.enterUnderGrid();
            setPlayMode('roam');
          }}
          onExitUnderGrid={() => engineRef.current?.exitUnderGrid()}
          onDecryptTerminal={(id) => engineRef.current?.decryptUnderGridTerminal(id)}
          onClearLore={() => engineRef.current?.clearUnderGridLore()}
          onMissionAction={handleMissionAction}
          onClearSelection={() => engineRef.current?.clearSelection()}
          onOpenPhoneNotification={() => {
            const toast = hud.phone.latestToast;
            setPhoneInitialTab(toast?.kind === 'ride' ? 'ride' : 'messages');
            setPhoneInitialThreadId(toast?.fromId ?? null);
            engineRef.current?.dismissPhoneToast();
            setFrayPhoneOpen(true);
          }}
          onDismissPhoneToast={() => engineRef.current?.dismissPhoneToast()}
          onSkipPhoneRide={() => engineRef.current?.skipPhoneRideToDropoff()}
          onOpenPassportTerminal={() => {
            setWorkstationTab('duet');
            setWorkstationOpen(true);
          }}
          onOpenPersonaLife={() => setPersonaLifeOpen(true)}
        />
      )}

      {phase === 'playing' && workstationOpen && (
        <WorkstationModal
          hud={hud}
          initialTab={workstationTab}
          onEnterChamber={(id) => {
            engineRef.current?.enterChamber(id);
            setPlayMode('roam');
          }}
          onExitChamber={() => engineRef.current?.exitChamber()}
          onSleepToDawn={() => engineRef.current?.sleepToDawnInApartment()}
          onTeleportLocation={(spot) => {
            engineRef.current?.teleportToLocation(spot);
            setPlayMode('roam');
          }}
          onToggleClockMode={() => engineRef.current?.toggleClockSyncMode()}
          onBoardTransit={(mode) => {
            engineRef.current?.boardTransit(mode);
            setPlayMode('roam');
          }}
          onDisembarkTransit={() => engineRef.current?.disembarkTransit()}
          onActivateMirrorPulse={(cat) => engineRef.current?.activateWorldMirrorPulse(cat)}
          onClaimMirrorBonus={() => engineRef.current?.claimWorldMirrorBonus()}
          onToggleCommonsRide={() => {
            engineRef.current?.toggleCommonsRideDriver();
            setPlayMode('roam');
          }}
          onHailChauffeur={(idx) => {
            engineRef.current?.hailPassengerChauffeur(idx);
            setPlayMode('roam');
          }}
          onPlayBoardwalkGame={(g, w) => engineRef.current?.playBoardwalkGame(g, w)}
          onInterceptMarcusSkim={() => engineRef.current?.interceptMarcusSkim()}
          onVoteRealityImmunity={(id) => engineRef.current?.voteRealityImmunity(id)}
          onResolveRealityEpisode={() => engineRef.current?.resolveRealityEpisode()}
          onSwapProfession={(slug, prof) => engineRef.current?.swapPersonaProfession(slug, prof)}
          onRecordEpisode={(slug, text, isAnchor) => engineRef.current?.recordLivingEpisode(slug, text, isAnchor)}
          onRunSleepPass={() => engineRef.current?.runLivingMemorySleepPass()}
          onRunScrutinyCouncil={(subject) => engineRef.current?.runScrutinyCouncil(subject)}
          onExportTravelPacket={() => engineRef.current?.exportTravelPacket().hash ?? ''}
          onRegisterApprovedDestination={(worldId, baseUrl) =>
            engineRef.current?.registerApprovedDestination(worldId, baseUrl) ?? {
              ok: false,
              error: 'Engine unavailable',
            }
          }
          onDepartCrossWorldFerry={(dest, holder, travelId) =>
            engineRef.current?.departCrossWorldFerry(dest, holder, travelId) ?? {
              ok: false,
              error: 'Engine unavailable',
            }
          }
          onImportTravelPacket={(raw) => engineRef.current?.importTravelPacket(raw) ?? false}
          onMarkGlbStatus={(id, status) =>
            engineRef.current?.markGlbAssetStatus(id, status) ?? {
              ok: false,
              error: 'Engine unavailable',
            }
          }
          onPromoteGlbSlot={(id, rev) =>
            engineRef.current?.promoteGlbAssetToSlot(id, rev) ?? {
              ok: false,
              error: 'Engine unavailable',
            }
          }
          onRollbackManifest={() =>
            engineRef.current?.rollbackSceneManifest() ?? {
              ok: false,
              error: 'Engine unavailable',
            }
          }
          onClearManifestSlot={(role) => engineRef.current?.clearSceneManifestSlot(role)}
          onExportPropGlb={async (kind) => engineRef.current?.exportProceduralPropGlb(kind)}
          onOpenGlbModal={() => setGlbModalOpen(true)}
          onPreviewPromptOps={(prompt) => engineRef.current?.previewSkyPromptOps(prompt)}
          onApplyPromptOps={(plan, replayed) => {
            spine.lockSky();
            return (
              engineRef.current?.applySkyPromptOps(plan, replayed) ?? {
                ok: false,
                error: 'Engine unavailable',
              }
            );
          }}
          onClose={() => setWorkstationOpen(false)}
        />
      )}

      {phase === 'playing' && frayPhoneOpen && (
        <FrayPhoneDrawer
          phone={hud.phone}
          clockTime={hud.transit.formattedTime}
          initialTab={phoneInitialTab}
          initialThreadId={phoneInitialThreadId}
          commonwealth={hud.commonwealth}
          campaign={hud.campaign}
          playerCash={hud.cash}
          radioPlaying={hud.radioPlaying}
          onSendPhoneMessage={(friendId, text) =>
            engineRef.current?.sendPhoneMessage(friendId, text)
          }
          onMarkPhoneThreadRead={(friendId) =>
            engineRef.current?.markPhoneThreadRead(friendId)
          }
          onRespondPhoneInvitation={(id, decision) =>
            engineRef.current?.respondToPhoneInvitation(id, decision)
          }
          onMeetPhoneFriend={(friendId) => {
            engineRef.current?.meetPhoneFriend(friendId);
            setPlayMode('roam');
          }}
          onCallPhoneRide={(optionId, destName, destX, destZ) => {
            engineRef.current?.callPhoneRide(optionId, destName, destX, destZ);
            setPlayMode('roam');
          }}
          onCancelPhoneRide={() => engineRef.current?.cancelPhoneRide()}
          onSkipPhoneRide={() => engineRef.current?.skipPhoneRideToDropoff()}
          onRatePhoneRide={(rideId) => engineRef.current?.ratePhoneRide(rideId)}
          onTriggerBeat={() => engineRef.current?.triggerScreenwriterBeat()}
          onSimulateLoss={(id) => engineRef.current?.simulateAgentLoss(id)}
          onSimulateBoredom={(id) => engineRef.current?.simulateAgentBoredom(id)}
          onAcceptBeat={() => engineRef.current?.acceptScreenwriterBeat()}
          onFocusCast={(id) => engineRef.current?.focusCastMember(id)}
          onSetRadioStation={(id) => engineRef.current?.setRadioStation(id)}
          onSetTvChannel={(ch) => engineRef.current?.setTvChannel(ch)}
          onLaunchCommercial={(id) => engineRef.current?.launchMockCommercial(id)}
          onVotePoll={(id) => engineRef.current?.voteDemocracyPoll(id)}
          onClaimUbd={() => engineRef.current?.claimUniversalDividend()}
          onLeaseApartment={(tier) => engineRef.current?.leaseApartment(tier)}
          onToggleScooter={() => {
            engineRef.current?.toggleVoltGlideScooter();
            setPlayMode('roam');
          }}
          onHailRide={(lm) => engineRef.current?.hailCommonsRide(lm)}
          onTrainSkill={(sk) => engineRef.current?.trainCommonwealthSkill(sk)}
          onInteractRelationship={(id, act) => engineRef.current?.interactCastRelationship(id, act)}
          onPublishPost={(cap) => engineRef.current?.publishFrameFeedPost(cap)}
          onToggleLikePost={(pid) => engineRef.current?.toggleLikeFramePost(pid)}
          onEnterUnderGrid={() => {
            engineRef.current?.enterUnderGrid();
            setPlayMode('roam');
            setFrayPhoneOpen(false);
          }}
          onExitUnderGrid={() => engineRef.current?.exitUnderGrid()}
          onDecryptTerminal={(id) => engineRef.current?.decryptUnderGridTerminal(id)}
          onClose={() => setFrayPhoneOpen(false)}
        />
      )}

      {phase === 'playing' && quickTripOpen && (
        <QuickTripModal
          firstStreet={hud.firstStreet}
          activeCityId={hud.activeCityId}
          cityClimates={hud.cityClimates}
          onTrip={(landmarkId) => engineRef.current?.quickTripTo(landmarkId)}
          onOpenCinemaControls={() => {
            setStudioInitialTab('cinema');
            setStudioModalOpen(true);
          }}
          onClose={() => setQuickTripOpen(false)}
        />
      )}

      {phase === 'playing' && studioModalOpen && (
        <StreetStudioModal
          economy={hud.streetEconomy}
          firstStreet={hud.firstStreet}
          suites={hud.suites}
          radioPlaying={hud.radioPlaying}
          initialTab={studioInitialTab}
          onToggleRadio={() => engineRef.current?.toggleRadio()}
          onCommissionJingle={(occ) =>
            engineRef.current?.commissionJingle(occ) ?? { ok: false, error: 'Engine unavailable' }
          }
          onQueueShow={() =>
            engineRef.current?.queueRadioShow() ?? { ok: false, error: 'Engine unavailable' }
          }
          onGrantCredits={(amt) => engineRef.current?.grantTownCredits(amt)}
          onPlaySeed={(seed, title) => engineRef.current?.playMediaSeed(seed, title)}
          onNextCinemaReel={() => engineRef.current?.cycleCinemaChannel(1)}
          onToggleCinemaSound={() => engineRef.current?.toggleCinemaSound()}
          onGoToCinema={() => engineRef.current?.quickTripTo('first_street_tv')}
          onRunClarityCheck={(text) => engineRef.current?.runAffectiveClarityCheck(text)}
          onCompileCinemaOtio={() => engineRef.current?.compileCinemaOtioAndAscii()}
          onToggleBandJam={() => engineRef.current?.toggleBandJam()}
          onSetBandBpm={(bpm) => engineRef.current?.setBandBpm(bpm)}
          onRunStereoPhaseTest={(inv) => engineRef.current?.runStereoPhaseTest(inv)}
          onRunAgencyQuote={(org, brief, pts, tier) =>
            engineRef.current?.runAgencyQuoteAndBrief(org, brief, pts, tier)
          }
          onRunBrandSafeRewrite={(prompt) => engineRef.current?.runBrandSafeRewrite(prompt)}
          onRunReaScan={(sample) => engineRef.current?.runReaForensicsScan(sample)}
          onResolveCoordinatorItem={(id, opt) => engineRef.current?.resolveCoordinatorItem(id, opt)}
          onClose={() => setStudioModalOpen(false)}
        />
      )}

      {phase === 'playing' && dropError && (
        <div
          role="alert"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 rounded-xl bg-rose-950/95 border border-rose-400/60 text-rose-100 text-xs shadow-xl"
        >
          <span>{dropError}</span>
          <button
            type="button"
            onClick={() => setDropError(null)}
            className="px-2 py-0.5 rounded bg-rose-900 hover:bg-rose-800 text-rose-100 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {phase === 'playing' && visitor?.back && (
        <a
          href={homeLink(visitor, null, hud.weather) ?? undefined}
          data-testid="sail-home"
          className="fixed bottom-3 left-4 z-20 px-3 py-2 rounded-xl bg-[#0e1522]/92 border border-sky-400/55 text-sky-100 text-xs font-bold"
        >
          Sail home
        </a>
      )}

      {phase === 'playing' && glbModalOpen && (
        <GlbImportModal
          onSaveShops={() => {
            const url = URL.createObjectURL(new Blob([engineRef.current?.shopsAsThings() ?? '[]'], { type: 'application/json' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'harborblock-shops.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
          }}
          assets={hud.customGlbAssets}
          activeGlbPropId={hud.activeGlbPropId}
          sceneManifest={hud.sceneManifest}
          lastExportedGlb={hud.lastExportedGlb}
          onImport={handleImportGlb}
          onMarkStatus={(id, status) =>
            engineRef.current?.markGlbAssetStatus(id, status) ?? {
              ok: false,
              error: 'Engine unavailable',
            }
          }
          onPromoteSlot={(id, rev) =>
            engineRef.current?.promoteGlbAssetToSlot(id, rev) ?? {
              ok: false,
              error: 'Engine unavailable',
            }
          }
          onRollbackManifest={() =>
            engineRef.current?.rollbackSceneManifest() ?? {
              ok: false,
              error: 'Engine unavailable',
            }
          }
          onExportPropGlb={async (kind) => engineRef.current?.exportProceduralPropGlb(kind)}
          onSelectProp={(id) => {
            engineRef.current?.selectGlbProp(id);
            setPlayMode('build');
            setActiveTool('custom_glb');
          }}
          onRemoveAsset={(id) => engineRef.current?.removeGlbAsset(id)}
          onClose={() => setGlbModalOpen(false)}
        />
      )}

      {phase === 'playing' && personaLifeOpen && (
        <PersonaLifeModal
          open={personaLifeOpen}
          life={hud.personaLife}
          trackedSlug={hud.homeTv.trackedPersonaSlug}
          onClose={() => setPersonaLifeOpen(false)}
          onFocusPersona={(slug) => engineRef.current?.focusLivingPersonaInWorld(slug)}
          onHelpMoveIn={(slug) => engineRef.current?.helpPersonaMoveIn(slug)}
          onJoinStudyGroup={(slug) => engineRef.current?.joinPersonaStudyGroup(slug)}
          onContributeMutualAid={(slug) => engineRef.current?.contributePersonaMutualAid(slug)}
        />
      )}

      {phase === 'playing' && (
        <div className="absolute top-4 right-4 z-40 flex items-center gap-2">
          <button
            onClick={() => setAvatarFactoryOpen(true)}
            className="px-4 py-2.5 bg-teal-950/90 hover:bg-teal-900 border border-teal-500/50 rounded-xl text-teal-300 font-bold text-xs shadow-xl flex items-center gap-2 backdrop-blur-md transition cursor-pointer"
          >
            <span>🦦</span> Avatar Factory
          </button>
          <button
            onClick={() => setRealisticRenderOpen(true)}
            className="px-4 py-2.5 bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-500/50 rounded-xl text-emerald-300 font-bold text-xs shadow-xl flex items-center gap-2 backdrop-blur-md transition cursor-pointer"
          >
            <span>📐</span> Realistic Render SOP
          </button>
          <button
            onClick={() => setBlenderStudioOpen(true)}
            className="px-4 py-2.5 bg-slate-900/90 hover:bg-slate-800 border border-amber-500/50 rounded-xl text-amber-300 font-bold text-xs shadow-xl flex items-center gap-2 backdrop-blur-md transition cursor-pointer"
          >
            <span>🎬</span> Blender AI Movie Studio
          </button>
          <button
            onClick={() => setMinecraftArenaOpen(true)}
            className="px-4 py-2.5 bg-amber-950/80 hover:bg-amber-900 border border-amber-500/50 rounded-xl text-amber-300 font-bold text-xs shadow-xl flex items-center gap-2 backdrop-blur-md transition cursor-pointer"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
            ⚡ Fraymus Minecraft AI Arena
          </button>
        </div>
      )}

      {phase === 'playing' && minecraftArenaOpen && (
        <MinecraftAiArenaModal onClose={() => setMinecraftArenaOpen(false)} />
      )}

      {phase === 'playing' && blenderStudioOpen && (
        <BlenderAiStudioModal hud={hud} onClose={() => setBlenderStudioOpen(false)} />
      )}

      {phase === 'playing' && realisticRenderOpen && (
        <RealisticRenderPanel hud={hud} onClose={() => setRealisticRenderOpen(false)} />
      )}

      {phase === 'playing' && avatarFactoryOpen && (
        <AvatarFactoryModal hud={hud} onClose={() => setAvatarFactoryOpen(false)} />
      )}

      {phase === 'playing' && (
        <FloatingAutonomousFeed onOpenFaceLab={() => setMinecraftArenaOpen(true)} />
      )}

      {phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => {
            engineRef.current?.setPhase('playing');
            setPhase('playing');
          }}
          onSave={handleSave}
          onLoad={() => {
            engineRef.current?.loadWorldFromStorage();
            engineRef.current?.setPhase('playing');
            setPhase('playing');
          }}
          onExportSaveJson={() => {
            engineRef.current?.exportPortableSaveFile();
          }}
          onImportSaveJson={(raw) => {
            const ok = engineRef.current?.importPortableSaveJson(raw) ?? false;
            if (ok) setHasSavedCity(true);
            return ok;
          }}
          onReset={() => {
            engineRef.current?.resetWorld();
            engineRef.current?.setPhase('playing');
            setPhase('playing');
          }}
          onTitle={() => {
            engineRef.current?.setPhase('title');
            setPhase('title');
          }}
        />
      )}

      {spine.receipt && <ReturnReceiptCard receipt={spine.receipt} onClose={spine.dismissReceipt} />}

      {ferryDesk.open && (
        <FerryDeskDrop
          initialFile={ferryDesk.file}
          readPhoto={spine.readPhoto}
          stampBlueprint={spine.stampBlueprint}
          onClose={() => setFerryDesk({ open: false, file: null })}
          onSee={() => {
            setFerryDesk({ open: false, file: null });
            if (phase === 'title') engineRef.current?.setHomeTvChannel(8);
            else {
              // Walking around: step onto the shore in front of the newest outpost.
              engineRef.current?.focusCamera('ch08-fjord', 'outpost', true);
              handleModeChange('roam');
            }
          }}
        />
      )}
    </main>
  );
}
