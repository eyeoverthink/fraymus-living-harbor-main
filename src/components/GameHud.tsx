import { useRef, useState } from 'react';
import {
  Box,
  Car,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Compass,
  Crosshair,
  DoorOpen,
  FerrisWheel,
  Hammer,
  Mic2,
  Monitor,
  Moon,
  Network,
  Pause,
  PhoneCall,
  Radio,
  Save,
  Shield,
  ShieldAlert,
  Siren,
  Smartphone,
  Sparkles,
  TrainFront,
  Trash2,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  BUILD_TOOLS,
  type BuildToolId,
  type BuildToolSpec,
  type HudSnapshot,
  type PlayMode,
} from '../game/types';
import { getShopUpgradeCost } from '../game/worldLogic';
import { GADGET_SPECS } from '../game/worldObjects';
import type { MissionStepId, UnderGridTerminal } from '../game/storyCampaign';
import { CashIcon, CoinIcon, PlumbobIcon, ShopIcon } from './HudIcons';
import { RadarMinimap } from './RadarMinimap';
import { PierSplitFlapBoard } from './SplitFlapBoard';
import { hudFocus } from '../shared/hudFocus.ts';
import type { SceneOpsPlan } from '../game/sceneOps';

interface GameHudProps {
  hud: HudSnapshot;
  playMode: PlayMode;
  activeTool: BuildToolId;
  muted: boolean;
  dockCollapsed: boolean;
  frayPhoneOpen: boolean;
  promptInputRef: React.RefObject<HTMLInputElement | null>;
  onToggleDock: () => void;
  onModeChange: (mode: PlayMode) => void;
  onToolSelect: (tool: BuildToolId) => void;
  onSubmitPrompt: (text: string) => void;
  onPreviewPromptOps: (text: string) => SceneOpsPlan | undefined;
  onApplyPromptOps: (plan: SceneOpsPlan) => { ok: boolean; revision?: number; error?: string } | undefined;
  onSave: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onContextAction: () => void;
  onCollectShop: (shopId: string) => void;
  onUpgradeShop: (shopId: string) => void;
  onRenameShop: (shopId: string, name: string) => void;
  onCheerCitizen: (citizenId: string) => void;
  onGreetCitizen: (citizenId: string) => void;
  onToggleCitizenFollow: (citizenId: string) => void;
  onToggleAdrenaline: () => void;
  onCycleGadget: () => void;
  onUseGadget: () => void;
  onToggleDebugOverlay: () => void;
  onToggleCinematic: () => void;
  onToggleChase: () => void;
  onToggleRadio: () => void;
  onAnswerPayphone: () => void;
  onOpenStudioModal: () => void;
  onOpenMinecraftArena?: () => void;
  onOpenQuickTrip: () => void;
  onOpenGlbModal: () => void;
  onOpenFrayPhone: () => void;
  onOpenWorkstation: () => void;
  onOpenTransitBoard: () => void;
  onToggleClockMode: () => void;
  onDisembarkTransit: () => void;
  onExitChamber: () => void;
  onSleepToDawn: () => void;
  onToggleCommonsRide: () => void;
  onPlayBoardwalkGame: (game: 'lucky_wheel' | 'ring_toss' | 'riverboat_blackjack', wager: number) => void;
  onInterceptMarcusSkim: () => void;
  onAnswerCall: () => void;
  onDismissCall: () => void;
  onEnterUnderGrid: () => void;
  onExitUnderGrid: () => void;
  onDecryptTerminal: (id: UnderGridTerminal['id']) => void;
  onClearLore: () => void;
  onMissionAction: (stepId: MissionStepId) => void;
  onClearSelection: () => void;
  onOpenPhoneNotification: () => void;
  onDismissPhoneToast: () => void;
  onSkipPhoneRide: () => void;
  onOpenPassportTerminal: () => void;
  /** Ferry Desk photo drop at Pier 1: a photo becomes a CH 08 kiosk. */
  onOpenFerryDesk?: () => void;
  onOpenPersonaLife: () => void;
}

const CATEGORIES: Array<{ id: BuildToolSpec['category']; label: string }> = [
  { id: 'blocks', label: 'Blocks' },
  { id: 'nature', label: 'Nature & Sea' },
  { id: 'shops', label: 'Shops' },
  { id: 'life', label: 'People & Cars' },
  { id: 'arcade', label: 'Harbor Gear' },
];

const QUICK_IDEAS = [
  'Sunset rainbow in Frostspire with 2 ferries',
  'Stormy sunset with 2 lighthouses & 3 boats',
  'Sakura dawn with 4 trees & a cafe',
  'Snowy night with a fleet of boats',
];

export function GameHud({
  hud,
  playMode,
  activeTool,
  muted,
  dockCollapsed,
  frayPhoneOpen,
  promptInputRef,
  onToggleDock,
  onModeChange,
  onToolSelect,
  onSubmitPrompt,
  onPreviewPromptOps,
  onApplyPromptOps,
  onSave,
  onToggleMute,
  onPause,
  onContextAction,
  onCollectShop,
  onUpgradeShop,
  onRenameShop,
  onCheerCitizen,
  onGreetCitizen,
  onToggleCitizenFollow,
  onToggleAdrenaline,
  onCycleGadget,
  onUseGadget,
  onToggleDebugOverlay,
  onToggleCinematic,
  onToggleChase,
  onToggleRadio,
  onAnswerPayphone,
  onOpenStudioModal,
  onOpenMinecraftArena,
  onOpenQuickTrip,
  onOpenGlbModal,
  onOpenFrayPhone,
  onOpenWorkstation,
  onOpenTransitBoard,
  onToggleClockMode,
  onDisembarkTransit,
  onExitChamber,
  onSleepToDawn,
  onToggleCommonsRide,
  onPlayBoardwalkGame,
  onInterceptMarcusSkim,
  onAnswerCall,
  onDismissCall,
  onEnterUnderGrid,
  onExitUnderGrid,
  onDecryptTerminal,
  onClearLore,
  onMissionAction,
  onClearSelection,
  onOpenPhoneNotification,
  onDismissPhoneToast,
  onSkipPhoneRide,
  onOpenPassportTerminal,
  onOpenFerryDesk,
  onOpenPersonaLife,
}: GameHudProps) {
  const [promptText, setPromptText] = useState('');
  const [category, setCategory] = useState<BuildToolSpec['category']>('shops');
  const [renameDraft, setRenameDraft] = useState('');
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [dismissedAnomalyId, setDismissedAnomalyId] = useState<string | null>(null);
  const [sceneOpsPreview, setSceneOpsPreview] = useState<SceneOpsPlan | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const visibleTools = BUILD_TOOLS.filter((t) => t.category === category);

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promptText.trim();
    if (!cleaned) return;
    onSubmitPrompt(cleaned);
    setPromptText('');
    promptInputRef.current?.blur();
  };

  const gadgetSpec = GADGET_SPECS[hud.activeGadget];
  const [boardOpen, setBoardOpen] = useState(false);
  const [missionDocked, setMissionDocked] = useState(true);
  const focus = hudFocus({
    mode: playMode,
    phoneOpen: frayPhoneOpen,
    callWaiting: Boolean(hud.campaign.incomingCall?.active),
    job: Boolean(hud.activeJob),
    dockOpen: !dockCollapsed,
    boardOpen: boardOpen && hud.nearFerryPier,
  });

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Ported OpenRW GameRenderer::renderLetterbox() + CutsceneData Subtitles */}
      {hud.cinematicMode && (
        <>
          <div className="fixed top-0 inset-x-0 h-[10vh] bg-black z-20 pointer-events-none" data-testid="cinematic-letterbox" />
          <div className="fixed bottom-0 inset-x-0 h-[10vh] bg-black z-20 pointer-events-none flex items-center justify-center px-6">
            {hud.cutsceneCaption && (
              <p
                className="text-center text-sm sm:text-base font-medium text-amber-100 tracking-wide max-w-2xl"
                data-testid="cutscene-caption"
              >
                {hud.cutsceneCaption}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCinematic();
            }}
            className="fixed top-3 right-4 z-30 pointer-events-auto px-3 py-1.5 rounded-lg bg-[#0e1522]/90 border border-white/20 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            Exit Cinematic [V]
          </button>
        </>
      )}

      {/* GTA-Style District Entry Banner (cleanly above bottom dock, hidden underground or when FrayPhone drawer is open) */}
      {hud.districtBannerVisible && !hud.cinematicMode && !frayPhoneOpen && !hud.campaign.inUnderGrid && (
        <div
          className="fixed bottom-[194px] right-4 z-10 pointer-events-none hidden sm:block text-right"
          data-testid="district-banner"
        >
          <div className="bg-[#0e1522]/90 border-r-4 border-amber-400 rounded-l-xl px-4 py-2 shadow-xl">
            <div className="font-display text-lg font-bold tracking-tight text-white leading-tight">
              {hud.districtName}
            </div>
            <div className="text-[11px] text-amber-200/90 mt-0.5">{hud.districtSubtitle}</div>
          </div>
        </div>
      )}

      {/* Active Payphone Job Card (top-right below utility strip, zero overlap on desktop) */}
      {focus.job && hud.activeJob && !hud.cinematicMode && (
        <div
          className="fixed top-[86px] right-4 z-10 pointer-events-none hidden sm:block w-60"
          data-testid="active-job-card"
        >
          <div className="bg-[#0e1522]/92 border border-amber-400/45 rounded-xl px-3.5 py-2.5 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                {hud.activeJob.title}
              </span>
              <span className="font-mono-num text-xs font-bold text-emerald-300">
                +${hud.activeJob.reward}
              </span>
            </div>
            <p className="text-[11px] text-slate-200 mt-1 leading-snug">
              {hud.activeJob.objective}
            </p>
          </div>
        </div>
      )}

      {/* Mateo Valdez Cold Open Incoming FrayPhone Call Popup */}
      {focus.call && hud.campaign.incomingCall?.active && !hud.cinematicMode && (
        <div
          className="fixed top-[188px] sm:top-[74px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(92vw,420px)]"
          data-testid="incoming-call-card"
        >
          <div className="bg-[#0b1322]/96 border-2 border-amber-400/75 rounded-2xl p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center shrink-0">
                  <PhoneCall className="w-4 h-4 text-amber-300" />
                </span>
                <div>
                  <div className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-amber-300">
                    Incoming FrayPhone · {hud.campaign.incomingCall.episodeCode}
                  </div>
                  <div className="font-display font-bold text-sm text-white leading-tight">
                    {hud.campaign.incomingCall.callerName}
                  </div>
                </div>
              </div>
              <span className="text-[10px] text-slate-400 shrink-0">94.1 Harbor FM</span>
            </div>
            <p className="mt-2.5 text-xs text-slate-200 leading-relaxed">
              &ldquo;{hud.campaign.incomingCall.message}&rdquo;
            </p>
            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDismissCall();
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
              >
                Later
              </button>
              <button
                type="button"
                data-testid="btn-answer-cold-open"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAnswerCall();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer shadow-lg"
              >
                Answer Mateo (+$95)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sky Prompt Anomaly Breaking Harbor FM Radio Interrupt Banner (positioned cleanly right of circular radar) */}
      {hud.campaign.lastAnomaly &&
        hud.campaign.lastAnomaly.id !== dismissedAnomalyId &&
        !hud.cinematicMode &&
        !hud.campaign.inUnderGrid && (
          <div
            className="fixed top-[188px] sm:top-[84px] left-[164px] z-20 pointer-events-auto w-[min(65vw,380px)]"
            data-testid="sky-anomaly-banner"
          >
            <div className="bg-[#160f1e]/95 border border-rose-400/65 rounded-xl px-3.5 py-2.5 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  <Radio className="w-3.5 h-3.5" />
                  Sky Prompt Anomaly · {hud.campaign.lastAnomaly.entropyBits} Bits Entropy
                </span>
                <button
                  type="button"
                  aria-label="Dismiss radio interrupt"
                  onClick={() => setDismissedAnomalyId(hud.campaign.lastAnomaly!.id)}
                  className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="mt-1 text-xs text-amber-100 leading-snug">
                {hud.campaign.lastAnomaly.radioInterrupt}
              </p>
              <div className="mt-1 flex items-center justify-between text-[10px] font-mono-num text-cyan-300">
                <span>Witness: {hud.campaign.lastAnomaly.witnessName}</span>
                <span>{hud.campaign.lastAnomaly.genesisTrace}</span>
              </div>
            </div>
          </div>
        )}

      {/* Personal Phone Non-Blocking Message Toast (when Phone is closed) */}
      {hud.phone.latestToast &&
        !frayPhoneOpen &&
        !hud.campaign.incomingCall?.active &&
        !hud.cinematicMode && (
          <div
            className="fixed top-[188px] sm:top-[74px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(92vw,390px)]"
            data-testid="phone-toast-banner"
          >
            <div className="bg-[#0c1424]/96 border border-teal-400/55 rounded-2xl px-3.5 py-2.5 shadow-2xl flex items-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPhoneNotification();
                }}
                className="flex-1 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center font-display font-bold text-[11px] text-slate-950 shrink-0"
                  style={{ backgroundColor: hud.phone.latestToast.accentHex }}
                >
                  {hud.phone.latestToast.title
                    .split(' ')
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join('')}
                </span>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xs text-white truncate">
                    {hud.phone.latestToast.title}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {hud.phone.latestToast.preview}
                  </div>
                </div>
              </button>
              <button
                type="button"
                aria-label="Dismiss phone notification"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDismissPhoneToast();
                }}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Active Personal Phone Ride Bar (when Phone drawer is closed so you can watch the 3D cab) */}
      {hud.phone.activeRide &&
        hud.phone.activeRide.phase !== 'dropped_off' &&
        !frayPhoneOpen &&
        !hud.campaign.incomingCall?.active &&
        !hud.cinematicMode && (
          <div
            className="fixed bottom-[194px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(92vw,440px)]"
            data-testid="hud-active-ride-bar"
          >
            <div className="bg-[#0b1322]/96 border border-amber-400/65 rounded-xl px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-[10px] font-mono-num uppercase tracking-wider text-amber-300 font-bold">
                  {hud.phone.activeRide.phase === 'driver_en_route'
                    ? `${hud.phone.activeRide.driverName} pulling up · [E] Hop In`
                    : `Riding with ${hud.phone.activeRide.driverName} · [E] Arrive`}
                </div>
                <div className="font-display font-bold text-xs text-white truncate">
                  {hud.phone.activeRide.serviceName} → {hud.phone.activeRide.destinationName}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSkipPhoneRide();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
                >
                  Arrive Now
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenFrayPhone();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#16253c] hover:bg-[#1f3454] border border-white/15 text-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Phone
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Active Harborblock Transit Ride-Along Banner */}
      {hud.transit.ridingMode && !hud.campaign.incomingCall?.active && !hud.cinematicMode && (
        <div
          className="fixed top-[188px] sm:top-[74px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(92vw,480px)]"
          data-testid="transit-riding-bar"
        >
          <div className="bg-[#0a1322]/96 border-2 border-amber-400/70 rounded-xl px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <div className="text-[10px] font-mono-num uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                <TrainFront className="w-3.5 h-3.5" />
                HARBORBLOCK TRANSIT RIDE-ALONG · {hud.transit.formattedTime}
              </div>
              <div className="font-display font-bold text-sm text-white">
                {hud.transit.ridingMode === 'amtrak_zephyr'
                  ? 'Strait Zephyr Panorama Car'
                  : hud.transit.ridingMode === 'seaplane_air'
                    ? 'Flight HB-402 Amphibious Seaplane'
                    : hud.transit.ridingMode === 'subway_red'
                      ? 'Red Line Under-Grid Metro (-8m)'
                      : 'Gold Line Boardwalk Tram'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenTransitBoard();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#16253c] hover:bg-[#1f3454] border border-cyan-400/40 text-cyan-200 text-xs font-semibold cursor-pointer"
              >
                Timetable
              </button>
              <button
                type="button"
                data-testid="btn-disembark-transit"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDisembarkTransit();
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
              >
                Disembark [E]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Walk-In 3D Interior Chamber Controls Bar (Co-op Apartment / Polytechnic Lab / CH 2 Commons House) */}
      {hud.activeChamber !== 'overworld' &&
        hud.activeChamber !== 'under_grid' &&
        !hud.transit.ridingMode &&
        !hud.campaign.incomingCall?.active &&
        !hud.cinematicMode && (
          <div
            className="fixed top-[188px] sm:top-[74px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(92vw,510px)]"
            data-testid="interior-chamber-bar"
          >
            <div className="bg-[#0b1424]/96 border border-amber-400/55 rounded-xl px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <div className="text-[10px] font-mono-num uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                  <DoorOpen className="w-3.5 h-3.5" />
                  WALK-IN INTERIOR · DAY {hud.livingMemory.dayNumber}
                </div>
                <div className="font-display font-bold text-sm text-white">
                  {hud.activeChamber === 'coop_apartment'
                    ? 'Co-op Harbor Apartment'
                    : hud.activeChamber === 'polytechnic_lab'
                      ? 'Polytechnic Skill Lab'
                      : 'CH 2 Commons House Glass Penthouse'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {hud.activeChamber === 'coop_apartment' && (
                  <button
                    type="button"
                    data-testid="btn-chamber-sleep"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSleepToDawn();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Moon className="w-3.5 h-3.5" />
                    Sleep to Dawn
                  </button>
                )}
                <button
                  type="button"
                  data-testid="btn-chamber-workstation"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenWorkstation();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-xs cursor-pointer"
                >
                  Open fray:// Desk
                </button>
                <button
                  type="button"
                  data-testid="btn-chamber-exit"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onExitChamber();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Exit [E]
                </button>
              </div>
            </div>
          </div>
        )}

      {/* CommonsRide Co-op Dispatch & Back-Seat Dialogue Card (cleanly positioned below Mission Tracker) */}
      {hud.commonsRide.driverOnline && !hud.cinematicMode && !frayPhoneOpen && (
        <div
          className="fixed top-[224px] right-4 z-10 pointer-events-auto hidden sm:block w-[276px]"
          data-testid="commonsride-card"
        >
          <div className="bg-[#0b1724]/95 border border-teal-400/50 rounded-xl p-3 shadow-xl space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-teal-300 flex items-center gap-1">
                <Car className="w-3.5 h-3.5" />
                COMMONSRIDE 95/5
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleCommonsRide();
                }}
                className="px-2 py-0.5 rounded bg-rose-500/85 hover:bg-rose-400 text-white text-[10px] font-bold cursor-pointer"
              >
                Offline [K]
              </button>
            </div>
            {hud.commonsRide.activeOffer && (
              <>
                <div className="font-display font-bold text-xs text-white">
                  {hud.commonsRide.status === 'in_transit' ? 'Dropoff: ' : 'Pickup: '}
                  {hud.commonsRide.activeOffer.passengerName}
                </div>
                <div className="text-[11px] text-slate-300">
                  {hud.commonsRide.status === 'in_transit'
                    ? hud.commonsRide.activeOffer.dropoffName
                    : hud.commonsRide.activeOffer.pickupName}{' '}
                  · <span className="text-emerald-300 font-mono-num">${hud.commonsRide.activeOffer.baseFare}</span>
                </div>
                {hud.commonsRide.currentBackseatLine && (
                  <p className="text-[11px] text-amber-200 italic leading-snug pt-1 border-t border-white/10">
                    {hud.commonsRide.currentBackseatLine}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Boardwalk Pier & Sailing Riverboat Casino Quick Action Strip */}
      {(hud.nearBoardwalk || hud.onRiverboatDeck) &&
        hud.activeChamber === 'overworld' &&
        !hud.campaign.inUnderGrid &&
        !hud.cinematicMode && (
          <div
            className="fixed bottom-[258px] left-1/2 -translate-x-1/2 z-10 pointer-events-auto max-w-[92vw]"
            data-testid="boardwalk-card"
          >
            <div className="bg-[#12192b]/95 border border-amber-400/55 rounded-xl px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-2 text-xs">
              <span className="font-display font-bold text-amber-300 flex items-center gap-1.5">
                <FerrisWheel className="w-4 h-4" />
                {hud.onRiverboatDeck ? 'SS Commonwealth Riverboat' : 'South Boardwalk Pier'}
              </span>
              <span className="font-mono-num text-[11px] text-emerald-300">
                Schools {hud.duet.schoolFundPercent}%
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPlayBoardwalkGame(hud.onRiverboatDeck ? 'riverboat_blackjack' : 'lucky_wheel', hud.onRiverboatDeck ? 40 : 20);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] cursor-pointer"
              >
                {hud.onRiverboatDeck ? 'Play Riverboat 21 ($40)' : 'Spin Lucky Wheel ($20)'}
              </button>
              {hud.duet.marcusSkimActive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onInterceptMarcusSkim();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-display font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Stop Marcus Skim (+$110)
                </button>
              )}
            </div>
          </div>
        )}

      {/* West Bay Cross-World Ferry Slip Passport Prompt (when near Mainland Ferry slip) */}
      {hud.nearMainlandFerry &&
        !hud.transit.ridingMode &&
        hud.activeChamber === 'overworld' &&
        !hud.campaign.inUnderGrid &&
        !hud.cinematicMode && (
          <div
            className="fixed bottom-[258px] left-1/2 -translate-x-1/2 z-10 pointer-events-auto max-w-[92vw]"
            data-testid="mainland-ferry-passport-bar"
          >
            <div className="bg-[#0b1322]/96 border border-sky-400/60 rounded-xl px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-display font-bold text-sky-300">
                West Bay Cross-World Ferry Slip
              </span>
              <span className="font-mono-num text-[11px] text-slate-200">
                Fraymus City &amp; First Street · $4 CR → {hud.duet.civicFerryAccount}
              </span>
              <button
                type="button"
                data-testid="btn-hud-open-passport"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPassportTerminal();
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-display font-bold text-[11px] cursor-pointer"
              >
                Ferry Passport [E]
              </button>
            </div>
          </div>
        )}

      {/* East Harbor Pier 1 Compact Mechanical Split-Flap Departure Board */}
      {hud.nearFerryPier &&
        !hud.transit.ridingMode &&
        hud.activeChamber === 'overworld' &&
        !hud.campaign.inUnderGrid &&
        !hud.cinematicMode && (
          <div
            className="fixed bottom-[216px] left-4 z-10 pointer-events-auto w-[min(92vw,492px)] flex flex-col gap-1.5 max-h-[calc(100dvh-330px)]"
            data-testid="pier-hud-board-container"
          >
            {/* The board and the radar share the left edge, so only one of them shows: while the board is
                open the radar steps aside, and closing the board brings it back. The board grows upward from
                bottom-216px and stops 114px from the top, under the city readout (216 + 114 = 330). */}
            {focus.board && (
              <div
                className="min-h-0 shrink overflow-y-auto rounded-xl"
                data-testid="pier-hud-board-scroll"
              >
                <PierSplitFlapBoard
                  compact
                  rows={hud.transit.pierBoard}
                  formattedTime={hud.transit.formattedTime}
                  isLiveMode={hud.transit.syncMode === 'live_wall_mirror'}
                  onToggleClockMode={onToggleClockMode}
                />
              </div>
            )}
            <div className="flex shrink-0 flex-wrap justify-start gap-1.5">
              <button
                type="button"
                data-testid="btn-pier-board"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setBoardOpen((o) => !o);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#0b1322]/96 border border-white/20 text-slate-100 font-bold text-[11px] cursor-pointer"
              >
                {focus.board ? 'Close departures' : 'Departures'}
              </button>
              <button
                type="button"
                data-testid="btn-pier-open-passport"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPassportTerminal();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#0b1322]/96 hover:bg-[#13223a] border border-sky-400/55 text-sky-200 font-display font-bold text-[11px] shadow-lg cursor-pointer"
              >
                Cross-World Ferry Passport ($4 CR) [E]
              </button>
              {onOpenFerryDesk && (
                <button
                  type="button"
                  data-testid="btn-pier-ferry-desk"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenFerryDesk();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0b1322]/96 hover:bg-[#13223a] border border-teal-400/55 text-teal-200 font-display font-bold text-[11px] shadow-lg cursor-pointer"
                >
                  Ferry Desk: stamp a photo
                </button>
              )}
            </div>
          </div>
        )}

      {/* Harborblock Central Union Station Quick Split-Flap Prompt */}
      {hud.nearUnionStation &&
        !hud.nearFerryPier &&
        !hud.transit.ridingMode &&
        hud.activeChamber === 'overworld' &&
        !hud.campaign.inUnderGrid &&
        !hud.cinematicMode && (
          <div
            className="fixed bottom-[258px] left-1/2 -translate-x-1/2 z-10 pointer-events-auto max-w-[92vw]"
            data-testid="union-station-card"
          >
            <div className="bg-[#0b1322]/96 border border-amber-400/60 rounded-xl px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-display font-bold text-amber-300 flex items-center gap-1.5">
                <TrainFront className="w-4 h-4" />
                Harborblock Central Union Station
              </span>
              <span className="font-mono-num text-[11px] text-cyan-200">
                {hud.transit.formattedTime} · {hud.transit.freeTransitActive ? 'FREE TRANSIT' : 'Strait Zephyr $4 CR'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenTransitBoard();
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] cursor-pointer"
              >
                Open Split-Flap Board
              </button>
            </div>
          </div>
        )}

      {/* Sub-Surface Under-Grid Vault HUD Banner (Terminal Decryptors + Return to Surface) */}
      {hud.campaign.inUnderGrid && !hud.transit.ridingMode && !hud.campaign.incomingCall?.active && !hud.cinematicMode && (
        <div
          className="fixed top-[188px] sm:top-[74px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(92vw,470px)]"
          data-testid="undergrid-hud"
        >
          <div className="bg-[#06111c]/95 border border-cyan-400/65 rounded-xl px-4 py-2.5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono-num font-bold uppercase tracking-widest text-cyan-300">
                  THE UNDER-GRID · -28m BENEATH HARBORBLOCK BAY
                </div>
                <div className="text-xs text-slate-200 mt-0.5">
                  Signal Relays Decrypted:{' '}
                  <strong className="font-mono-num text-emerald-300">
                    {hud.campaign.decryptedCount} / {hud.campaign.underGridTerminals.length}
                  </strong>
                </div>
              </div>
              <button
                type="button"
                data-testid="btn-exit-undergrid"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onExitUnderGrid();
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                Return to Surface
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {hud.campaign.underGridTerminals.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`btn-decrypt-${t.id}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onDecryptTerminal(t.id);
                  }}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-mono-num font-semibold cursor-pointer truncate transition-colors ${
                    t.decrypted
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#0e1c2e] border-cyan-400/40 text-cyan-100 hover:border-cyan-300'
                  }`}
                >
                  {t.decrypted ? '✓ ' : 'Decrypt '}
                  {t.code.split('·')[0].trim()}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Decrypted Under-Grid Terminal Lore Reveal Modal */}
      {hud.campaign.lastLoreReveal && !hud.cinematicMode && (
        <div
          className="fixed bottom-[216px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(92vw,520px)]"
          data-testid="lore-modal"
        >
          <div className="bg-[#071521]/96 border border-emerald-400/65 rounded-2xl p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono-num uppercase tracking-widest text-emerald-300">
                  DECRYPTED SIGNAL LOG · {hud.campaign.lastLoreReveal.code}
                </div>
                <div className="font-display font-bold text-sm text-white mt-0.5">
                  {hud.campaign.lastLoreReveal.title}
                </div>
              </div>
              <button
                type="button"
                onClick={onClearLore}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
              >
                Close Log
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-200 leading-relaxed">
              {hud.campaign.lastLoreReveal.text}
            </p>
          </div>
        </div>
      )}

      {/* Compact Act I-III Story Mission Tracker (Top-Right below Utility Strip, auto-hides when FrayPhone opens) */}
      {focus.mission && !hud.cinematicMode && (
        <div
          className={`${missionDocked ? 'fixed top-[68px] right-4' : 'absolute top-28 right-28'} z-10 pointer-events-auto hidden sm:block w-[276px] transition-all`}
          data-testid="mission-tracker"
        >
          <div className="bg-[#0c1422]/96 backdrop-blur-md border border-amber-400/45 rounded-2xl p-3.5 shadow-2xl space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title={missionDocked ? 'Undock / Float card' : 'Dock card'}
                  onClick={() => setMissionDocked((d) => !d)}
                  className="w-4 h-4 rounded bg-amber-500/20 hover:bg-amber-500/40 border border-amber-400/50 flex items-center justify-center text-[9px] text-amber-300 font-bold cursor-pointer"
                >
                  {missionDocked ? '⇲' : '📌'}
                </button>
                <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-amber-300">
                  {hud.campaign.actTitle} · Day {hud.campaign.dayNumber}
                </span>
              </div>
              <span className="font-mono-num text-[10px] text-teal-300 font-bold">
                #{hud.campaign.playerRank}/11 · {hud.campaign.completedCount}/{hud.campaign.totalSteps}
              </span>
            </div>

            {hud.campaign.activeStep ? (
              <>
                <div>
                  <div className="font-display font-bold text-xs text-white leading-snug">
                    {hud.campaign.activeStep.title}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    {hud.campaign.activeStep.objective}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="btn-mission-action"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onMissionAction(hud.campaign.activeStep!.id);
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] cursor-pointer truncate"
                  >
                    {hud.campaign.activeStep.actionLabel}
                  </button>
                  <button
                    type="button"
                    data-testid="btn-toggle-undergrid"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (hud.campaign.inUnderGrid) onExitUnderGrid();
                      else onEnterUnderGrid();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#16243b] hover:bg-[#1e3150] border border-cyan-400/35 text-cyan-200 font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                  >
                    {hud.campaign.inUnderGrid ? 'Surface' : 'Under-Grid'}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-xs text-emerald-300 font-semibold">
                Season Finale Complete — All 3 Under-Grid Relays &amp; Sky Anomalies Decoded!
              </div>
            )}

            <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[10px] font-mono-num text-slate-400">
              <span>Sky Entropy {hud.campaign.skyEntropyLevel}%</span>
              <span>Relays {hud.campaign.decryptedCount}/3</span>
            </div>
          </div>
        </div>
      )}

      {/* Circular GTA-Style Radar Minimap (hidden underground inside The Under-Grid) */}
      {!hud.cinematicMode && !hud.campaign.inUnderGrid && focus.radar && (
        <RadarMinimap
          playerX={hud.radarPlayerX}
          playerZ={hud.radarPlayerZ}
          yaw={hud.radarYaw}
          blips={hud.radarBlips}
          hiddenCollected={hud.hiddenPackagesCollected}
          hiddenTotal={hud.hiddenPackageCount}
        />
      )}

      {/* Top Perimeter Strip: Left Readout + Right Utility Buttons */}
      <div className={`flex flex-wrap sm:flex-nowrap items-start justify-between gap-x-3 gap-y-2 p-3 sm:p-4 ${hud.cinematicMode ? 'hidden' : ''}`}>
        {/* Top-Left Compact World Readout (Zero static pills, tabular numerals) */}
        <div
          className="pointer-events-auto bg-[#0e1522]/90 border border-white/12 rounded-xl px-3 py-2 shadow-lg max-w-[68vw] sm:max-w-none"
          data-testid="hud-stats"
        >
          <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1">
            <div className="flex items-center gap-1.5">
              <CashIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono-num text-base sm:text-lg font-bold text-emerald-300 leading-none" data-testid="stat-cash">
                ${hud.cash}
              </span>
            </div>

            <div className="flex items-center gap-1.5" title="Glowing Shells">
              <CoinIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono-num text-base sm:text-lg font-bold text-teal-200 leading-none" data-testid="stat-coins">
                {hud.coins}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <PlumbobIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono-num text-sm sm:text-base font-semibold text-slate-100 leading-none" data-testid="stat-population">
                {hud.population}
              </span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">Citizens</span>
            </div>

            <div className="flex items-center gap-1.5">
              <ShopIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono-num text-sm sm:text-base font-semibold text-slate-100 leading-none" data-testid="stat-shops">
                {hud.shopCount}
              </span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">Shops</span>
            </div>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-300/90">
            <span
              className={`font-semibold ${hud.activeCityId === 'frostspire' ? 'text-sky-300' : 'text-amber-300'}`}
              data-testid="active-city-badge"
            >
              {hud.activeCityName} · {hud.activeTemperatureC}°C
            </span>
            <span aria-hidden="true">·</span>
            <span className="capitalize font-medium text-teal-300" data-testid="stat-weather">
              {hud.weather}
            </span>
            <span aria-hidden="true">·</span>
            <span className="capitalize font-mono-num" data-testid="stat-time">
              {hud.transit.formattedTime} {hud.timeOfDay}
            </span>
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-toggle-clock-mode"
              title="Toggle Fast Mode (24 game mins / real min) vs Live Mode (1:1 local system clock)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleClockMode();
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold cursor-pointer border transition-colors ${
                hud.transit.syncMode === 'live_wall_mirror'
                  ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                  : 'bg-[#162338] border-white/15 text-cyan-200 hover:border-cyan-400/60'
              }`}
            >
              {hud.transit.syncMode === 'live_wall_mirror' ? 'LIVE 1:1' : 'FAST 24X'}
            </button>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline text-amber-200/95 font-medium" data-testid="stat-district">
              {hud.campaign.inUnderGrid ? 'The Under-Grid (-28m)' : hud.districtName}
            </span>
            <span aria-hidden="true" className="hidden lg:inline">·</span>
            <span className="hidden lg:inline font-mono-num text-slate-400" data-testid="stat-landmarks">
              {hud.treeCount} trees · {hud.lighthouseCount} lighthouses · {hud.boatCount} boats · {hud.ferryCount} ferries
            </span>
          </div>
        </div>

        {/* Top-Right Compact Utility Icon Buttons */}
        <div className={`pointer-events-auto ml-auto flex flex-wrap sm:flex-nowrap justify-end max-w-full items-center gap-1.5 sm:gap-2 shrink-0 ${focus.tools ? '' : 'hud-walking'}`}>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle AI traffic debug graph"
            title="AI Traffic & Sidewalk Graph [B]"
            data-testid="btn-debug-graph"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleDebugOverlay();
            }}
            className={`hidden md:flex w-10 h-10 rounded-xl border items-center justify-center shadow-lg transition-colors cursor-pointer ${
              hud.debugOverlay
                ? 'bg-sky-500 border-sky-300 text-slate-950'
                : 'bg-[#0e1522]/90 hover:bg-slate-800 border-white/14 text-sky-300'
            }`}
          >
            <Network className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Harbor Transit Split-Flap Board & Ferry Timetable"
            title="Harborblock Transit — Ferry Split-Flap Board, Strait Zephyr, Seaplane & World Mirror"
            data-testid="btn-open-transit"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenTransitBoard();
            }}
            className="h-10 px-2.5 sm:px-3 rounded-xl bg-amber-500 hover:bg-amber-400 border border-amber-300 text-slate-950 flex items-center gap-1.5 text-xs font-display font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <TrainFront className="w-4 h-4" />
            <span className="hidden sm:inline">Transit</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Residents, Daily Schedules & Mutual-Aid Commons"
            title="Residents — Turning-20 Schedules, First Apartments, Emotions & Mutual-Aid Commons"
            data-testid="btn-open-persona-life"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPersonaLife();
            }}
            className="h-10 px-2.5 sm:px-3 rounded-xl bg-[#162238] hover:bg-[#1f3150] border border-white/15 text-slate-100 flex items-center gap-1.5 text-xs font-display font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">Lives</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open fray:// Workstation OS"
            title="fray:// Workstation — Interiors, Living Memory, CH 2, CommonsRide & Boardwalk [O]"
            data-testid="btn-workstation"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenWorkstation();
            }}
            className="h-10 px-2.5 sm:px-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 border border-cyan-200 text-slate-950 flex items-center gap-1.5 text-xs font-display font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Monitor className="w-4 h-4" />
            <span className="hidden sm:inline">fray:// OS</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Phone"
            title="Phone — Messages, Invitations, Friends & Call a Ride [U]"
            data-testid="btn-frayphone"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenFrayPhone();
            }}
            className="relative h-10 px-2.5 sm:px-3 rounded-xl bg-teal-500 hover:bg-teal-400 border border-teal-300 text-slate-950 flex items-center gap-1.5 text-xs font-display font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-4 h-4" />
            <span className="hidden sm:inline">Phone</span>
            {hud.phone.totalBadgeCount > 0 && (
              <span
                className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono-num leading-none"
                data-testid="phone-badge-count"
              >
                {hud.phone.totalBadgeCount}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Quick Trip Map"
            title="Quick Trip Map — First Street & Landmarks [N]"
            data-testid="btn-quick-trip"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenQuickTrip();
            }}
            className="w-10 h-10 rounded-xl bg-[#0e1522]/90 hover:bg-slate-800 border border-white/14 text-amber-300 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Street Radio & Jingle Studio"
            title="Street Radio, First Street TV & Studio [L]"
            data-testid="btn-studio"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenStudioModal();
            }}
            className={`hidden md:flex w-10 h-10 rounded-xl border items-center justify-center shadow-lg transition-colors cursor-pointer ${
              hud.streetEconomy.studioBusy
                ? 'bg-rose-500 border-rose-300 text-white'
                : 'bg-[#0e1522]/90 hover:bg-slate-800 border-white/14 text-rose-300'
            }`}
          >
            <Mic2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Harbor Radio FM"
            title="Harbor Radio FM [R]"
            data-testid="btn-radio"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleRadio();
            }}
            className={`hidden md:flex w-10 h-10 rounded-xl border items-center justify-center shadow-lg transition-colors cursor-pointer ${
              hud.radioPlaying
                ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                : 'bg-[#0e1522]/90 hover:bg-slate-800 border-white/14 text-emerald-300'
            }`}
          >
            <Radio className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Answer Ringing Payphone"
            title={hud.activeJob ? `Active Job: ${hud.activeJob.title}` : 'Answer Harborblock Payphone [J]'}
            data-testid="btn-payphone"
            onClick={(e) => {
              e.currentTarget.blur();
              onAnswerPayphone();
            }}
            className={`hidden md:flex w-10 h-10 rounded-xl border items-center justify-center shadow-lg transition-colors cursor-pointer ${
              hud.activeJob
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : hud.payphoneRinging
                  ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                  : 'bg-[#0e1522]/90 hover:bg-slate-800 border-white/14 text-cyan-300'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Harbor Stunt Chase"
            title="Harbor Stunt Chase Patrol [G]"
            data-testid="btn-chase"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleChase();
            }}
            className={`hidden md:flex w-10 h-10 rounded-xl border items-center justify-center shadow-lg transition-colors cursor-pointer ${
              hud.chaseActive
                ? 'bg-rose-500 border-rose-300 text-white'
                : 'bg-[#0e1522]/90 hover:bg-slate-800 border-white/14 text-rose-300'
            }`}
          >
            <Siren className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle cinematic letterbox"
            title="Cinematic Aerial Cutscene Tour [V]"
            data-testid="btn-cinematic"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCinematic();
            }}
            className="hidden md:flex w-10 h-10 rounded-xl bg-[#0e1522]/90 hover:bg-slate-800 border border-white/14 text-slate-200 items-center justify-center shadow-lg transition-colors cursor-pointer"
          >
            <Clapperboard className="w-4 h-4 text-amber-300" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Import 3D .glb model"
            title="Import 3D .glb Assets (TripoSR / Blender)"
            data-testid="btn-import-glb"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGlbModal();
            }}
            className="h-10 px-2.5 sm:px-3 rounded-xl bg-[#0e1522]/90 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center gap-1.5 text-xs font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Box className="w-4 h-4 text-sky-300" />
            <span className="hidden sm:inline">3D .glb</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Save city"
            title="Save City"
            data-testid="btn-save-city"
            onClick={(e) => {
              e.currentTarget.blur();
              onSave();
            }}
            className="h-10 px-2.5 sm:px-3 rounded-xl bg-[#0e1522]/90 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center gap-1.5 text-xs font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4 text-teal-300" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute / Unmute [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 rounded-xl bg-[#0e1522]/90 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-slate-200" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause menu"
            title="Pause [Esc / P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-10 h-10 rounded-xl bg-[#0e1522]/90 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4 text-amber-300" />
          </button>
        </div>
      </div>

      {/* Contextual Roam Action Prompt (positioned cleanly above Hide Controls tab) */}
      {playMode === 'roam' &&
        !hud.campaign.inUnderGrid &&
        hud.activeChamber === 'overworld' &&
        (hud.drivingCar ||
          Boolean(hud.nearInteriorDoor) ||
          (hud.nearPayphone && hud.payphoneRinging && !hud.activeJob) ||
          hud.nearCar ||
          hud.nearPipe ||
          Boolean(hud.firstStreet.facingLandmarkName)) && (
        <div className="fixed bottom-[214px] left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onContextAction();
            }}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm shadow-xl cursor-pointer whitespace-nowrap"
          >
            {hud.drivingCar
              ? 'Press [E] to Exit Car · [K] CommonsRide · [Shift] Boost'
              : hud.nearInteriorDoor
                ? `Press [E] to Enter ${hud.nearInteriorDoor.label}`
                : hud.nearPayphone && hud.payphoneRinging && !hud.activeJob
                  ? 'Press [E] to Answer Ringing Payphone'
                  : hud.nearCar
                    ? 'Press [E] to Drive Car'
                    : hud.nearPipe
                      ? 'Press [E] to Enter Harbor Tunnel'
                      : hud.firstStreet.facingLandmarkId === 'first_street_tv'
                        ? 'Press [E] for Next Film on First Street TV'
                        : `Press [E] to interact with ${hud.firstStreet.facingLandmarkName}`}
          </button>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Centered cleanly via inset-x-0 flex justify-center) */}
      <div className={`fixed bottom-3 inset-x-0 px-2.5 sm:px-4 flex justify-center pointer-events-none ${hud.cinematicMode ? 'hidden' : ''}`}>
        <div
          className="w-full max-w-[920px] flex flex-col items-center transition-transform duration-200"
          style={{
            transform: dockCollapsed ? 'translateY(calc(100% - 34px))' : 'translateY(0)',
          }}
        >
        {/* Contextual Shop or Citizen Inspector neatly docked above the main bar */}
        {!dockCollapsed && hud.selected && (
          <div
            className="pointer-events-auto mb-2 w-full max-w-xl bg-[#101929]/95 border border-amber-400/35 rounded-xl px-4 py-2.5 shadow-xl flex flex-wrap items-center justify-between gap-3"
            data-testid="entity-inspector"
          >
            <div className="min-w-0">
              {editingShopId === hud.selected.id ? (
                <form
                  className="flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onRenameShop(hud.selected!.id, renameDraft);
                    setEditingShopId(null);
                  }}
                >
                  <input
                    type="text"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    aria-label="Business name"
                    className="px-2 py-1 text-xs rounded bg-slate-900 border border-slate-600 text-white w-40"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 text-xs font-semibold rounded bg-teal-500 text-slate-950 cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-sm text-white truncate">
                    {hud.selected.name}
                  </span>
                  <span className="text-[11px] text-slate-400">{hud.selected.subtitle}</span>
                </div>
              )}

              {hud.selected.type === 'citizen' && hud.selected.needs && (
                <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-slate-300">
                  <span>Mood {Math.round(hud.selected.needs.mood)}%</span>
                  <span>Hunger {Math.round(hud.selected.needs.hunger)}%</span>
                  <span>Fun {Math.round(hud.selected.needs.fun)}%</span>
                  <span>Energy {Math.round(hud.selected.needs.energy)}%</span>
                  {hud.selected.emotion && hud.selected.vad && (
                    <span className="capitalize text-amber-300 font-semibold" data-testid="citizen-emotion">
                      · {hud.selected.emotion} (V{hud.selected.vad.valence}/A{hud.selected.vad.arousal}/D{hud.selected.vad.dominance})
                    </span>
                  )}
                  <span className="text-teal-300 font-sans">· {hud.selected.activity}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hud.selected.type === 'shop' && (
                <>
                  <button
                    type="button"
                    onClick={() => onCollectShop(hud.selected!.id)}
                    disabled={(hud.selected.storedCash ?? 0) <= 0}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Collect ${hud.selected.storedCash ?? 0}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpgradeShop(hud.selected!.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Upgrade (${getShopUpgradeCost(hud.selected.level ?? 1)})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenameDraft(hud.selected!.name);
                      setEditingShopId(hud.selected!.id);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                  >
                    Rename
                  </button>
                </>
              )}

              {hud.selected.type === 'citizen' && (
                <>
                  <button
                    type="button"
                    data-testid="btn-greet-citizen"
                    onClick={() => onGreetCitizen(hud.selected!.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Greet
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCitizenFollow(hud.selected!.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      hud.selected.aiGoal === 'FollowLeader'
                        ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                    }`}
                  >
                    {hud.selected.aiGoal === 'FollowLeader' ? 'Stop Following' : 'Follow Me'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCheerCitizen(hud.selected!.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Boost Mood
                  </button>
                </>
              )}

              <button
                type="button"
                aria-label="Close inspector"
                onClick={onClearSelection}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Top-Edge Collapse / Expand Toggle */}
        <button
          type="button"
          tabIndex={-1}
          aria-expanded={!dockCollapsed}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleDock();
          }}
          className="pointer-events-auto mb-1 px-3 py-1 rounded-t-lg bg-[#0e1522]/92 hover:bg-slate-800 border border-b-0 border-white/14 text-[11px] font-medium text-slate-200 flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {/* Main Dock Panel */}
        <div className="pointer-events-auto w-full bg-[#0e1522]/94 border border-white/14 rounded-2xl p-2.5 sm:p-3 shadow-2xl">
          {/* Deterministic Sky Prompt SceneOps Preview Drawer (explicit review before apply; zero eval/code-gen) */}
          {sceneOpsPreview && (
            <div
              className="mb-2 p-2.5 rounded-xl bg-[#09101c] border border-cyan-400/45 text-xs space-y-1.5"
              data-testid="sceneops-preview-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display font-bold text-cyan-300">
                  SceneOps Preview · Base Rev #{sceneOpsPreview.baseRevision} → Rev #{sceneOpsPreview.nextRevision} ·{' '}
                  <span className="font-mono-num text-[10px] text-slate-300">
                    #{sceneOpsPreview.digest.slice(0, 8)}
                  </span>
                </span>
                <div className="flex items-center gap-1.5">
                  {sceneOpsPreview.matched && (
                    <button
                      type="button"
                      data-testid="btn-apply-sceneops"
                      onClick={() => {
                        onApplyPromptOps(sceneOpsPreview);
                        setSceneOpsPreview(null);
                        setPromptText('');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-[11px] cursor-pointer"
                    >
                      Apply Rev #{sceneOpsPreview.nextRevision}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSceneOpsPreview(null)}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <div className="text-[11px] text-slate-200">{sceneOpsPreview.summary}</div>
              {sceneOpsPreview.ops.length > 0 && (
                <div className="flex flex-wrap gap-1.5 font-mono-num text-[10px]">
                  {sceneOpsPreview.ops.map((op, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-[#152236] border border-white/10 text-amber-200"
                    >
                      {op.kind} ({op.city})
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Row 1: Real-Time Weather & Landscape Idea Prompt Bar */}
          <form
            ref={formRef}
            onSubmit={handlePromptSubmit}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <div className="relative flex-1 flex items-center">
              <Sparkles className="w-4 h-4 text-amber-400 absolute left-3 pointer-events-none" />
              <input
                ref={promptInputRef}
                type="text"
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                aria-label="Sky prompt or landscape command"
                placeholder="Bend the sky or summon landmarks (e.g. stormy sunset with 2 lighthouses — Harbor FM notices!)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#162133] border border-white/12 focus:border-amber-400/70 focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="btn-preview-sceneops"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const plan = onPreviewPromptOps(promptText || 'Stormy sunset with 2 lighthouses');
                  if (plan) setSceneOpsPreview(plan);
                }}
                className="px-3 py-2 rounded-xl bg-[#16253c] hover:bg-[#1f3454] border border-cyan-400/40 text-cyan-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Preview Ops
              </button>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Apply Idea
              </button>

              {/* Mode Switcher: Build / Roam / Demolish */}
              <div className="flex items-center bg-[#162133] p-0.5 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onModeChange('build');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    playMode === 'build'
                      ? 'bg-teal-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>Build</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onModeChange('roam');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    playMode === 'roam'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Roam</span>
                </button>
                <button
                  type="button"
                  aria-label="Demolish tool"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onModeChange('demolish');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    playMode === 'demolish'
                      ? 'bg-rose-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Break</span>
                </button>
              </div>
            </div>
          </form>

          {/* Row 2: Quick Idea Triggers + Live Status Line */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 overflow-x-auto dock-scroll pb-0.5 max-w-full">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSubmitPrompt(idea);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#162133] hover:bg-[#1e2d45] border border-white/10 text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {idea}
                </button>
              ))}
            </div>
            <span className="text-slate-400 truncate max-w-xs hidden lg:inline" data-testid="hud-feedback">
              {hud.lastFeedback}
            </span>
          </div>

          {/* Row 3: Category Filter + Build Hotbar (shown in Build mode) */}
          {playMode === 'build' && (
            <div className="mt-2 pt-2 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex items-center gap-1 overflow-x-auto dock-scroll shrink-0">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setCategory(cat.id);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      category === cat.id
                        ? 'bg-slate-100 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800/80'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto dock-scroll flex-1">
                {activeTool === 'custom_glb' && hud.activeGlbPropId && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenGlbModal();
                    }}
                    className="px-3 py-1.5 rounded-lg border bg-sky-500/20 border-sky-400 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Box className="w-3.5 h-3.5 text-sky-300" />
                    <span>
                      {hud.customGlbAssets.find((a) => a.id === hud.activeGlbPropId)?.name ?? 'Custom 3D'}
                    </span>
                  </button>
                )}
                {visibleTools.map((tool) => {
                  const selected = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      title={tool.hint}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToolSelect(tool.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-teal-500/20 border-teal-400 text-white font-semibold'
                          : 'bg-[#162133] border-white/10 text-slate-200 hover:border-white/25'
                      }`}
                    >
                      <span>{tool.label}</span>
                      <span className="font-mono-num text-[11px] text-amber-300">${tool.cost}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Roam Mode Compact Controls Bar (Health/Armor, Gadgets, Slow-Mo) */}
          {playMode === 'roam' && (
            <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono-num text-emerald-300 font-semibold">
                  HP {hud.playerHealth}
                </span>
                <span className="font-mono-num text-sky-300 font-semibold flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" />
                  {hud.playerArmour}
                </span>
                <span className="hidden lg:inline text-slate-200 bg-[#070c16]/90 border border-white/10 rounded-lg px-2.5 py-1">
                  <strong className="text-white">WASD</strong> Move ·{' '}
                  <strong className="text-white">Space</strong> Jump ·{' '}
                  <strong className="text-white">E</strong> Drive / Tunnel
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-cycle-gadget"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleGadget();
                  }}
                  className="px-2.5 py-1 rounded-lg border border-white/12 bg-[#162133] hover:border-sky-400/60 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  [Q] {gadgetSpec.label}
                  {hud.activeGadget === 'firework' ? ` (${hud.gadgetAmmo})` : ''}
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-use-gadget"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUseGadget();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Use [F]</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-adrenaline"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleAdrenaline();
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    hud.adrenalineActive
                      ? 'bg-amber-500 border-amber-300 text-slate-950'
                      : 'bg-[#162133] border-white/12 text-amber-300 hover:border-amber-400/60'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{hud.adrenalineActive ? 'Slow-Mo ON [T]' : 'Slow-Mo [T]'}</span>
                </button>
              </div>
            </div>
          )}

          {playMode === 'demolish' && (
            <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-xs text-rose-200 bg-[#070c16]/85 rounded-lg px-3 py-1.5">
              <span>Click any placed block, tree, shop, lighthouse, boat, harbor gear, or harbor tunnel to demolish it.</span>
              <button
                type="button"
                onClick={() => onModeChange('build')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700 cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
