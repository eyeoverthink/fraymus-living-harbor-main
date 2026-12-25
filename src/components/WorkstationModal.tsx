import { useRef, useState } from 'react';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { ProductionDeskPanel } from './ProductionDeskPanel';
import type { AssetStatus, SlotRole } from '../game/assetContract';
import type { ExportedGlbPropArtifact } from '../game/glbLoader';
import type { SceneOpsPlan } from '../game/sceneOps';
import {
  Anchor,
  Brain,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  DoorOpen,
  FerrisWheel,
  Globe2,
  Moon,
  Plane,
  Radio,
  Scale,
  ShieldAlert,
  Sparkles,
  TrainFront,
  Tv,
  Users,
  X,
} from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import type { CastId } from '../game/characterBible';
import {
  CROSSING_FERRY_FARE,
  decodePassport,
  newTravelId,
  type CrossWorldId,
  type FerryCrossingReceipt,
  type InteriorChamberId,
} from '../game/duetMerger';
import { RIDE_ROUTES } from '../game/commonsRide';
import {
  PROFESSION_CARDS,
  type GeniusPersonaSlug,
  type ProfessionCardId,
} from '../game/livingMemory';
import { formatMinuteOfDay, type TransitMode } from '../game/transitClock';
import type { MirrorSignalCategory } from '../game/worldMirror';
import { PierSplitFlapBoard } from './SplitFlapBoard';

export type WorkstationTabId =
  | 'places'
  | 'transit'
  | 'memory'
  | 'ch2'
  | 'ride'
  | 'duet'
  | 'production';

interface WorkstationModalProps {
  hud: HudSnapshot;
  initialTab?: WorkstationTabId;
  onEnterChamber: (id: Exclude<InteriorChamberId, 'overworld'>) => void;
  onExitChamber: () => void;
  onSleepToDawn: () => void;
  onTeleportLocation: (
    spot:
      | 'boardwalk'
      | 'riverboat'
      | 'mainland_ferry'
      | 'cast_plaza'
      | 'union_station'
      | 'seaplane_dock'
      | 'ferry_pier',
  ) => void;
  onToggleClockMode: () => void;
  onBoardTransit: (mode: TransitMode) => void;
  onDisembarkTransit: () => void;
  onActivateMirrorPulse: (category: MirrorSignalCategory) => void;
  onClaimMirrorBonus: () => void;
  onToggleCommonsRide: () => void;
  onHailChauffeur: (routeIndex: number) => void;
  onPlayBoardwalkGame: (game: 'lucky_wheel' | 'ring_toss' | 'riverboat_blackjack', wager: number) => void;
  onInterceptMarcusSkim: () => void;
  onVoteRealityImmunity: (castId: CastId) => void;
  onResolveRealityEpisode: () => void;
  onSwapProfession: (slug: GeniusPersonaSlug, prof: ProfessionCardId) => void;
  onRecordEpisode: (slug: GeniusPersonaSlug, text: string, isAnchor: boolean) => void;
  onRunSleepPass: () => void;
  onRunScrutinyCouncil: (subject: string) => void;
  onExportTravelPacket: () => string;
  onRegisterApprovedDestination: (
    worldId: CrossWorldId,
    baseUrl: string,
  ) => { ok: boolean; error?: string };
  onDepartCrossWorldFerry: (
    destinationWorld: CrossWorldId,
    holderName?: string,
    travelId?: string,
  ) => {
    ok: boolean;
    receipt?: FerryCrossingReceipt;
    navigationUrl?: string;
    idempotentReplay?: boolean;
    error?: string;
  };
  onImportTravelPacket: (raw: string) => boolean;
  onMarkGlbStatus: (
    assetId: string,
    status: Extract<AssetStatus, 'verified' | 'approved' | 'retired'>,
  ) => { ok: boolean; error?: string };
  onPromoteGlbSlot: (
    assetId: string,
    expectedRevision: number,
  ) => { ok: boolean; revision?: number; error?: string };
  onRollbackManifest: () => { ok: boolean; revision?: number; error?: string };
  onClearManifestSlot: (role: SlotRole) => void;
  onExportPropGlb: (kind: 'lighthouse' | 'boat' | 'tree') => Promise<ExportedGlbPropArtifact | undefined>;
  onOpenGlbModal: () => void;
  onPreviewPromptOps: (prompt: string) => SceneOpsPlan | undefined;
  onApplyPromptOps: (
    plan: SceneOpsPlan,
    replayed?: boolean,
  ) => { ok: boolean; revision?: number; error?: string };
  onClose: () => void;
}

const TABS: Array<{ id: WorkstationTabId; label: string }> = [
  { id: 'places', label: 'fray:// & Interiors' },
  { id: 'transit', label: 'Harbor Transit & Pier Board' },
  { id: 'production', label: 'Production Desk' },
  { id: 'memory', label: 'Living Memory & Council' },
  { id: 'ch2', label: 'CH 2 House & Agents' },
  { id: 'ride', label: 'CommonsRide 95/5' },
  { id: 'duet', label: 'Ferry Passport & Boardwalk' },
];

export function WorkstationModal({
  hud,
  initialTab = 'places',
  onEnterChamber,
  onExitChamber,
  onSleepToDawn,
  onTeleportLocation,
  onToggleClockMode,
  onBoardTransit,
  onDisembarkTransit,
  onActivateMirrorPulse,
  onClaimMirrorBonus,
  onToggleCommonsRide,
  onHailChauffeur,
  onPlayBoardwalkGame,
  onInterceptMarcusSkim,
  onVoteRealityImmunity,
  onResolveRealityEpisode,
  onSwapProfession,
  onRecordEpisode,
  onRunSleepPass,
  onRunScrutinyCouncil,
  onExportTravelPacket,
  onRegisterApprovedDestination,
  onDepartCrossWorldFerry,
  onImportTravelPacket,
  onMarkGlbStatus,
  onPromoteGlbSlot,
  onRollbackManifest,
  onClearManifestSlot,
  onExportPropGlb,
  onOpenGlbModal,
  onPreviewPromptOps,
  onApplyPromptOps,
  onClose,
}: WorkstationModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(true, dialogRef, onClose);

  const [tab, setTab] = useState<WorkstationTabId>(initialTab);
  const [selectedSlug, setSelectedSlug] = useState<GeniusPersonaSlug>(hud.livingMemory.selectedSlug);
  const [episodeDraft, setEpisodeDraft] = useState('');
  const [episodeAnchor, setEpisodeAnchor] = useState(false);
  const [councilSubject, setCouncilSubject] = useState('Harborblock Boardwalk & Co-op Rideshare Launch');
  const [exportedHash, setExportedHash] = useState<string>(
    hud.duet.lastPassportHash ?? hud.duet.lastTravelPacketHash ?? '',
  );
  const [destWorld, setDestWorld] = useState<CrossWorldId>('fraymus_city');
  const [destUrlDraft, setDestUrlDraft] = useState<string>(
    hud.duet.approvedDestinations.find((d) => d.id === 'fraymus_city')?.baseUrl ?? '',
  );
  const [holderNameDraft, setHolderNameDraft] = useState<string>(
    hud.duet.lastImportedHolder ?? 'Harborblock Resident',
  );
  const [attemptTravelId, setAttemptTravelId] = useState<string>(
    newTravelId,
  );
  const [verifiedNavUrl, setVerifiedNavUrl] = useState<string | null>(null);
  const [passportFeedback, setPassportFeedback] = useState<string | null>(null);
  const [copiedPass, setCopiedPass] = useState(false);
  const [importDraft, setImportDraft] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const activePersona =
    hud.livingMemory.personas.find((p) => p.canon.slug === selectedSlug) ?? hud.livingMemory.personas[0];

  const handleLogEpisode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = episodeDraft.trim();
    if (!cleaned) return;
    onRecordEpisode(selectedSlug, cleaned, episodeAnchor);
    setEpisodeDraft('');
    setEpisodeAnchor(false);
  };

  const handleCouncilSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = councilSubject.trim();
    if (!cleaned) return;
    onRunScrutinyCouncil(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-[#050912]/88 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workstation-modal-title"
      data-testid="workstation-modal"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-5xl max-h-[90vh] bg-[#0c1422] border border-cyan-400/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden outline-none"
      >
        {/* Header Bar */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#09101c] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4 text-cyan-300" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-mono-num uppercase tracking-widest text-cyan-300">
                fray://workstation.local · Day {hud.livingMemory.dayNumber} · Chamber:{' '}
                <span className="text-amber-300">{hud.activeChamber.replace(/_/g, ' ')}</span>
              </div>
              <h2
                id="workstation-modal-title"
                className="font-display font-bold text-base sm:text-lg text-white truncate"
              >
                Harborblock Commonwealth Desk OS
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-[#142034] border border-white/10 font-mono-num text-xs text-emerald-300">
              ${hud.cash} CR
            </span>
            <button
              type="button"
              data-testid="btn-close-workstation"
              aria-label="Close Workstation"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Strip */}
        <div className="px-4 py-2 bg-[#0a121f] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`workstation-tab-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-[#142034] text-slate-300 hover:text-white hover:bg-[#1b2b45]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* TAB 1: fray:// & Walk-In 3D Interiors */}
          {tab === 'places' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Walk-In 3D Interior Chambers */}
                <div className="bg-[#111c2e] border border-white/10 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                      <DoorOpen className="w-4 h-4 text-amber-300" />
                      Walk-In 3D Interior Chambers
                    </h3>
                    {hud.activeChamber !== 'overworld' && (
                      <button
                        type="button"
                        data-testid="btn-workstation-exit-chamber"
                        onClick={() => {
                          onExitChamber();
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Return to Street
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Step directly inside furnished 3D interiors beneath the street portals, or sleep to Dawn to run the
                    UBD settlement &amp; Living Memory Sleep Pass.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="btn-enter-coop-apartment"
                      onClick={() => {
                        onEnterChamber('coop_apartment');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-amber-400/35 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-amber-300">Co-op Harbor Apartment</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Bed, Wall TV, fray:// Desk &amp; Sleep Pass</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-enter-polytechnic-lab"
                      onClick={() => {
                        onEnterChamber('polytechnic_lab');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-cyan-400/35 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-cyan-300">Polytechnic Skill Lab</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">6-Track Workbenches &amp; Synthesis Rigs</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-enter-commons-house"
                      onClick={() => {
                        onEnterChamber('commons_house_set');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-rose-400/35 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-rose-300">CH 2 Commons House Set</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Glass Penthouse, Studio Cams &amp; Confessional</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-enter-under-grid"
                      onClick={() => {
                        onEnterChamber('under_grid');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-emerald-400/35 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-emerald-300">The Under-Grid (-28m)</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">3 Signal Relays &amp; Subterranean Vault</div>
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="btn-sleep-to-dawn"
                    onClick={onSleepToDawn}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Moon className="w-4 h-4" />
                    Sleep to 06:00 Dawn (Collect UBD + Run Living Memory Sleep Pass)
                  </button>
                </div>

                {/* Fast Visit Landmarks & Expressive Cast Close-Up */}
                <div className="bg-[#111c2e] border border-white/10 rounded-xl p-4 space-y-3">
                  <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                    <Compass className="w-4 h-4 text-teal-300" />
                    Fast Visit Coastal Landmarks
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Jump straight to the sculpted First Street cast plaza, the neon South Boardwalk Carnival Pier, the
                    sailing SS Commonwealth Riverboat Casino, or the West Bay Mainland Ferry Slip.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="btn-visit-cast-plaza"
                      onClick={() => {
                        onTeleportLocation('cast_plaza');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-teal-400/35 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-teal-300">First Street Cast Plaza</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Face-to-face close-up with sculpted cast</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-visit-boardwalk"
                      onClick={() => {
                        onTeleportLocation('boardwalk');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-amber-400/35 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-amber-300">Boardwalk Carnival Pier</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Ferris Wheel, Midway &amp; School Thermometer</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-visit-riverboat"
                      onClick={() => {
                        onTeleportLocation('riverboat');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-rose-400/35 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-rose-300">Sailing Riverboat Casino</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Board moving deck &amp; play Riverboat 21</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-visit-mainland-ferry"
                      onClick={() => {
                        onTeleportLocation('mainland_ferry');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-sky-400/35 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-sky-300">West Bay Mainland Ferry</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Mainland slip &amp; #duet= travel handshake</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-visit-ferry-pier"
                      onClick={() => {
                        onTeleportLocation('ferry_pier');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-emerald-400/45 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-emerald-300">East Harbor Pier 1</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">3D Split-Flap Ferry Board &amp; Harbor Ferry</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-visit-union-station"
                      onClick={() => {
                        onTeleportLocation('union_station');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-amber-400/45 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-amber-300">Union Central Station</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Strait Zephyr Rail Shed &amp; Red Line Metro</div>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-visit-seaplane-dock"
                      onClick={() => {
                        onTeleportLocation('seaplane_dock');
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#16253c] hover:bg-[#1e3250] border border-cyan-400/45 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-cyan-300">Seaplane Float Dock</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Flight HB-402 Floatplane &amp; Windsock</div>
                    </button>
                  </div>
                </div>
              </div>

              {/* fray:// Local Intranet Apps */}
              <div className="bg-[#111c2e] border border-white/10 rounded-xl p-4">
                <h3 className="font-display font-bold text-sm text-white mb-2.5 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-300" />
                  fray:// Commonwealth Intranet Directory
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {hud.commonwealth.frayApps.slice(0, 6).map((app) => (
                    <div key={app.id} className="p-3 rounded-xl bg-[#0c1524] border border-white/10">
                      <div className="font-mono-num text-[11px] text-cyan-300 truncate">{app.uri}</div>
                      <div className="font-display font-bold text-xs text-white mt-0.5">{app.name}</div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">{app.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 1B: Harborblock Transit Chronos Clock, Pier 1 Split-Flap Board & World Mirror */}
          {tab === 'transit' && (
            <div className="space-y-4">
              {/* Synchronized Dual-Mode Chronos Header */}
              <div className="bg-[#111c2e] border border-amber-400/35 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[10px] font-mono-num uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    HARBORBLOCK TRANSIT · DETERMINISTIC CHRONOS CLOCK
                  </div>
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-mono-num text-2xl font-bold text-white tracking-wider">
                      {hud.transit.formattedTime}
                    </span>
                    <span className="text-xs text-slate-300 font-medium">{hud.transit.dayLabel}</span>
                    <span className="text-[11px] font-mono-num text-cyan-300 uppercase">
                      {hud.transit.syncMode === 'live_wall_mirror'
                        ? 'Live Mode (1:1 Local System Clock)'
                        : 'Fast Mode (24 Game Mins / Real Min)'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-workstation-clock-toggle"
                    onClick={onToggleClockMode}
                    className={`px-3.5 py-2 rounded-xl font-display font-bold text-xs cursor-pointer border ${
                      hud.transit.syncMode === 'live_wall_mirror'
                        ? 'bg-emerald-400 border-emerald-200 text-slate-950'
                        : 'bg-[#16253c] hover:bg-[#1e3250] border-cyan-400/45 text-cyan-200'
                    }`}
                  >
                    {hud.transit.syncMode === 'live_wall_mirror'
                      ? 'Switch to Fast Mode (24x)'
                      : 'Switch to Live Mode (1:1)'}
                  </button>
                  <button
                    type="button"
                    data-testid="btn-visit-ferry-pier-transit"
                    onClick={() => {
                      onTeleportLocation('ferry_pier');
                      onClose();
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-xs cursor-pointer"
                  >
                    Visit Pier 1 Sign
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTeleportLocation('union_station');
                      onClose();
                    }}
                    className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
                  >
                    Union Station
                  </button>
                  {hud.transit.ridingMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onDisembarkTransit();
                        onClose();
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-display font-bold text-xs cursor-pointer"
                    >
                      Disembark
                    </button>
                  )}
                </div>
              </div>

              {/* Mechanical Pier 1 Split-Flap Ferry Departure Board */}
              <PierSplitFlapBoard
                rows={hud.transit.pierBoard}
                formattedTime={hud.transit.formattedTime}
                isLiveMode={hud.transit.syncMode === 'live_wall_mirror'}
                onToggleClockMode={onToggleClockMode}
                onVisitPier={() => {
                  onTeleportLocation('ferry_pier');
                  onClose();
                }}
              />

              {/* Multi-Modal Archipelago Transit Departures */}
              <div
                className="bg-[#090e17] border border-amber-400/35 rounded-xl p-4 space-y-3 shadow-2xl"
                data-testid="split-flap-board"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <TrainFront className="w-4 h-4 text-amber-300" />
                    <h3 className="font-mono-num font-bold text-xs sm:text-sm tracking-widest uppercase text-amber-300">
                      HARBORBLOCK CENTRAL · LIVE DEPARTURES
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono-num">
                    <span className={hud.transit.freeTransitActive ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                      {hud.transit.freeTransitActive
                        ? 'FARE-FREE COMMONWEALTH DAY'
                        : `TREASURY FARES: $${hud.transit.totalFaresToTreasury} CR`}
                    </span>
                    <span className={hud.transit.aviationGrounded ? 'text-rose-400 font-bold' : 'text-sky-300'}>
                      AIRSPACE: {hud.transit.aviationGrounded ? 'WEATHER HOLD' : 'OPEN'}
                    </span>
                  </div>
                </div>

                {/* Split-Flap Column Headers */}
                <div className="hidden md:grid grid-cols-12 gap-2 px-2.5 text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
                  <div className="col-span-2">Trip ID</div>
                  <div className="col-span-3">Line &amp; Destination</div>
                  <div className="col-span-2">Departs / ETA</div>
                  <div className="col-span-1">Fare</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-2 text-right">Action</div>
                </div>

                <div className="space-y-1.5">
                  {hud.transit.departures.map((dep) => {
                    const isRidingThis = hud.transit.ridingMode === dep.mode;
                    const isHold = dep.status === 'WEATHER_HOLD';
                    const canBoard = dep.mode !== 'ferry' && !isHold;
                    return (
                      <div
                        key={dep.tripId}
                        className="grid grid-cols-1 md:grid-cols-12 items-center gap-2 px-3 py-2.5 rounded-lg bg-[#111927] border border-white/10"
                      >
                        <div className="md:col-span-2 font-mono-num text-xs font-bold text-amber-200 tracking-wider">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-[#070b12] border border-amber-400/25">
                            {dep.tripId}
                          </span>
                        </div>
                        <div className="md:col-span-3 min-w-0">
                          <div className="font-display font-bold text-xs text-white truncate">{dep.lineName}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {dep.originName} → <span className="text-slate-200">{dep.destinationName}</span>
                          </div>
                        </div>
                        <div className="md:col-span-2 font-mono-num text-xs text-white">
                          <span className="px-1.5 py-0.5 rounded bg-[#070b12] border border-white/10">
                            {formatMinuteOfDay(dep.scheduledMinuteOfDay)}
                          </span>{' '}
                          <span className="text-[11px] text-cyan-300">
                            {dep.etaMinutes === 0 ? 'NOW' : `in ${dep.etaMinutes}m`}
                          </span>
                        </div>
                        <div className="md:col-span-1 font-mono-num text-xs font-bold">
                          {dep.fareCredits === 0 ? (
                            <span className="text-emerald-300">FREE</span>
                          ) : (
                            <span className="text-amber-300">${dep.fareCredits}</span>
                          )}
                        </div>
                        <div className="md:col-span-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-mono-num text-[10px] font-bold uppercase tracking-wider ${
                              dep.status === 'WEATHER_HOLD'
                                ? 'bg-rose-500/25 text-rose-300 border border-rose-400/50'
                                : dep.status === 'BOARDING'
                                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                                  : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                            }`}
                          >
                            {dep.status.replace('_', ' ')}
                          </span>
                          {dep.delayReason && (
                            <div className="text-[10px] text-rose-300 mt-0.5 leading-tight">{dep.delayReason}</div>
                          )}
                        </div>
                        <div className="md:col-span-2 flex justify-end">
                          {dep.mode === 'ferry' ? (
                            <button
                              type="button"
                              onClick={() => {
                                onTeleportLocation('ferry_pier');
                                onClose();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#192840] hover:bg-[#233758] text-sky-200 font-display font-bold text-[11px] cursor-pointer"
                            >
                              Go to Pier 1
                            </button>
                          ) : isRidingThis ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDisembarkTransit();
                                onClose();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-display font-bold text-[11px] cursor-pointer"
                            >
                              Step Off
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canBoard}
                              data-testid={`btn-board-${dep.mode}`}
                              onClick={() => {
                                onBoardTransit(dep.mode);
                                onClose();
                              }}
                              className={`px-3 py-1.5 rounded-lg font-display font-bold text-[11px] flex items-center gap-1 cursor-pointer ${
                                canBoard
                                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {dep.mode === 'seaplane_air' ? (
                                <Plane className="w-3.5 h-3.5" />
                              ) : (
                                <TrainFront className="w-3.5 h-3.5" />
                              )}
                              {isHold ? 'Grounded' : 'Board Ride'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* World Mirror — AI's Way Real-World Event Refraction Engine */}
              <div
                className="bg-[#111c2e] border border-cyan-400/35 rounded-xl p-4 space-y-3"
                data-testid="world-mirror-panel"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono-num uppercase tracking-widest text-cyan-300 flex items-center gap-1.5">
                      <Globe2 className="w-3.5 h-3.5" />
                      WORLD MIRROR — AI&apos;S WAY · {hud.worldMirror.lastSyncedCalendarLabel}
                    </div>
                    <h3 className="font-display font-bold text-base text-white mt-0.5">
                      {hud.worldMirror.activeEvent.title}
                    </h3>
                    <div className="text-[11px] text-slate-400">
                      Refracted Signal: {hud.worldMirror.activeEvent.realWorldAnchor}
                    </div>
                  </div>

                  {hud.worldMirror.activeEvent.economyModifier.holidayDividendBonusCr > 0 && (
                    <button
                      type="button"
                      data-testid="btn-claim-mirror-bonus"
                      disabled={hud.worldMirror.claimedHolidayBonus}
                      onClick={onClaimMirrorBonus}
                      className={`px-3.5 py-2 rounded-xl font-display font-bold text-xs cursor-pointer ${
                        hud.worldMirror.claimedHolidayBonus
                          ? 'bg-slate-800 text-slate-400 cursor-default'
                          : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-lg'
                      }`}
                    >
                      {hud.worldMirror.claimedHolidayBonus
                        ? 'Solstice Bonus Claimed'
                        : `Claim +$${hud.worldMirror.activeEvent.economyModifier.holidayDividendBonusCr} CR Bonus`}
                    </button>
                  )}
                </div>

                {/* Diegetic First Street TV Ticker & Radio DJ Commentary */}
                <div className="p-3 rounded-xl bg-[#09111d] border border-amber-400/25 space-y-2">
                  <div className="font-mono-num text-[11px] font-bold text-amber-300 tracking-wide">
                    FIRST STREET TV TICKER: {hud.worldMirror.activeEvent.headlineOnFirstStreetTv}
                  </div>
                  <div className="flex items-start gap-2 text-xs text-slate-200">
                    <Radio className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
                    <p className="leading-snug">
                      <strong className="text-teal-300">
                        {hud.worldMirror.activeEvent.radioCommentary.speakerName}:
                      </strong>{' '}
                      &ldquo;{hud.worldMirror.activeEvent.radioCommentary.line}&rdquo;
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-white/10 text-[11px] font-mono-num text-cyan-200">
                    <span>
                      Payout Boost: {hud.worldMirror.activeEvent.economyModifier.payoutMultiplier.toFixed(2)}x (
                      {hud.worldMirror.activeEvent.economyModifier.boostedHustle.replace('_', ' ')})
                    </span>
                    <span>
                      CommonsRide Surge: {hud.worldMirror.activeEvent.transitModifier.rideshareDemandMultiplier.toFixed(2)}x
                    </span>
                    <span>
                      Harbor Lanterns: {hud.worldMirror.activeEvent.lanternsLit ? 'LIT' : 'STANDBY'}
                    </span>
                  </div>
                </div>

                {/* Switch Live World Mirror Refraction Pulse */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-300 mb-2">
                    Refract Real-World Pulse Into Harborblock Commonwealth:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {hud.worldMirror.availablePulses.map((pulse) => {
                      const active = pulse.id === hud.worldMirror.activeEvent.id;
                      return (
                        <button
                          key={pulse.id}
                          type="button"
                          data-testid={`btn-mirror-pulse-${pulse.realSignalCategory}`}
                          onClick={() => onActivateMirrorPulse(pulse.realSignalCategory)}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1a2e4a] border-cyan-400 text-white'
                              : 'bg-[#0c1524] border-white/10 hover:border-white/30 text-slate-300'
                          }`}
                        >
                          <div className="font-display font-bold text-xs text-white truncate">{pulse.title}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate">{pulse.realWorldAnchor}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Fraymus Living Memory, Layered Mutations & Scrutiny Council */}
          {tab === 'memory' && (
            <div className="space-y-4">
              {/* Top Stats & Sleep Pass Bar */}
              <div className="bg-[#111c2e] border border-cyan-400/25 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">In-World Day</div>
                    <div className="font-mono-num font-bold text-white">Day {hud.livingMemory.dayNumber}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Chained Episodes</div>
                    <div className="font-mono-num font-bold text-cyan-300">{hud.livingMemory.totalEpisodes}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Mutation Layers</div>
                    <div className="font-mono-num font-bold text-amber-300" data-testid="memory-layer-count">
                      {hud.livingMemory.totalMutationLayers}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Sleep Passes</div>
                    <div className="font-mono-num font-bold text-emerald-300">{hud.livingMemory.sleepPassesRun}</div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="btn-run-sleep-pass"
                  onClick={onRunSleepPass}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Brain className="w-4 h-4" />
                  Run Sleep Pass (Compile Layers)
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* 9 Canon Genius Personas Selector */}
                <div className="lg:col-span-5 bg-[#111c2e] border border-white/10 rounded-xl p-3.5 space-y-2">
                  <div className="text-xs font-display font-bold text-white">
                    9 Canon Genius Personas (Immutable Birth-to-19 Canon)
                  </div>
                  <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                    {hud.livingMemory.personas.map((p) => {
                      const active = p.canon.slug === activePersona.canon.slug;
                      return (
                        <button
                          key={p.canon.slug}
                          type="button"
                          onClick={() => setSelectedSlug(p.canon.slug)}
                          className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1a2b46] border-cyan-400'
                              : 'bg-[#0c1524] border-white/8 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-xs text-white flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: p.canon.accentHex }}
                              />
                              {p.canon.name}
                            </span>
                            <span className="font-mono-num text-[10px] text-teal-300">
                              Trust {p.ownerTrust} · L{p.layerCount}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
                            <span className="truncate">{p.canon.geniusDomain}</span>
                            <span className="uppercase text-amber-300 font-semibold shrink-0 ml-2">
                              {p.activeProfession}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Persona Details, Profession Card Swapper & Episode Logger */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="bg-[#111c2e] border border-white/10 rounded-xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono-num uppercase tracking-wider text-cyan-300">
                          {activePersona.canon.origin} · {activePersona.canon.diaryFormat}
                        </div>
                        <h3 className="font-display font-bold text-base text-white">{activePersona.canon.name}</h3>
                        <p className="text-xs text-slate-300 mt-1">{activePersona.canon.oneLineHook}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] text-slate-400">Owner Trust</div>
                        <div className="font-mono-num font-bold text-sm text-emerald-300">
                          {activePersona.ownerTrust}/100
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-amber-200/90 bg-[#0b1320] border border-amber-400/20 rounded-lg px-3 py-2">
                      <strong>Immutable Anchor:</strong> {activePersona.canon.immutableAnchor} ·{' '}
                      <span className="text-slate-300">Tell: {activePersona.canon.magicalLeak}</span>
                    </div>

                    {/* Hot-Swappable Profession Cards */}
                    <div>
                      <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                        Hot-Swap Profession Card (Changes Lens Without Touching Canon):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PROFESSION_CARDS.map((card) => (
                          <button
                            key={card.id}
                            type="button"
                            onClick={() => onSwapProfession(activePersona.canon.slug, card.id)}
                            title={card.lensHint}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                              activePersona.activeProfession === card.id
                                ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                                : 'bg-[#0c1524] border-white/12 text-slate-200 hover:border-cyan-400/50'
                            }`}
                          >
                            {card.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Append Hash-Chained Episode */}
                    <form onSubmit={handleLogEpisode} className="space-y-2 pt-2 border-t border-white/10">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={episodeDraft}
                          onChange={(e) => setEpisodeDraft(e.target.value)}
                          placeholder={`Log an owner episode with ${activePersona.canon.name}...`}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#0b1320] border border-white/12 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-display font-bold text-xs cursor-pointer shrink-0"
                        >
                          Log Episode
                        </button>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={episodeAnchor}
                          onChange={(e) => setEpisodeAnchor(e.target.checked)}
                          className="accent-amber-400"
                        />
                        Pin as Permanent Anchor (Ebbinghaus vividness locked at 1.00)
                      </label>
                    </form>
                  </div>

                  {/* 4-Seat Scrutiny Council Review */}
                  <div className="bg-[#111c2e] border border-amber-400/30 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display font-bold text-xs uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Scale className="w-4 h-4" />
                        4-Seat Scrutiny Council (Ezra · Maren · Dev · Nyx)
                      </h4>
                    </div>
                    <form onSubmit={handleCouncilSubmit} className="flex gap-2">
                      <input
                        type="text"
                        value={councilSubject}
                        onChange={(e) => setCouncilSubject(e.target.value)}
                        aria-label="Proposal for Scrutiny Council"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#0b1320] border border-white/12 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        data-testid="btn-run-council"
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer shrink-0"
                      >
                        Convene Council
                      </button>
                    </form>

                    {hud.livingMemory.lastCouncilVerdict && (
                      <div
                        className="p-3 rounded-xl bg-[#0b1320] border border-white/10 space-y-1.5 text-[11px]"
                        data-testid="council-verdict-box"
                      >
                        <div className="flex items-center justify-between font-display font-bold">
                          <span className="text-white">
                            Verdict: {hud.livingMemory.lastCouncilVerdict.subject}
                          </span>
                          <span
                            className={
                              hud.livingMemory.lastCouncilVerdict.approved ? 'text-emerald-300' : 'text-rose-300'
                            }
                          >
                            {hud.livingMemory.lastCouncilVerdict.score}/100 ·{' '}
                            {hud.livingMemory.lastCouncilVerdict.approved ? 'APPROVED' : 'REVISE'}
                          </span>
                        </div>
                        <p className="text-teal-200">{hud.livingMemory.lastCouncilVerdict.ezraNote}</p>
                        <p className="text-slate-200">{hud.livingMemory.lastCouncilVerdict.marenNote}</p>
                        <p className="text-amber-200">{hud.livingMemory.lastCouncilVerdict.devNote}</p>
                        <p className="text-purple-200">{hud.livingMemory.lastCouncilVerdict.nyxNote}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Recent Ebbinghaus Episodes & Compiled Mutation Layers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-[#111c2e] border border-white/10 rounded-xl p-3.5 space-y-2">
                  <div className="text-xs font-display font-bold text-white">Hash-Chained Episodes (Ebbinghaus Decay)</div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {hud.livingMemory.recentEpisodes.map((ep) => (
                      <div key={ep.id} className="p-2 rounded-lg bg-[#0b1320] border border-white/8 text-[11px]">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                          <span className="text-cyan-300">
                            {ep.personaSlug} · {ep.speaker}
                          </span>
                          <span className={ep.isAnchor ? 'text-amber-300 font-bold' : 'text-slate-400'}>
                            {ep.isAnchor ? 'ANCHOR 1.00' : `Vivid ${ep.vividness.toFixed(2)}`} · #{ep.hash.slice(0, 6)}
                          </span>
                        </div>
                        <p className="text-slate-200 mt-0.5">{ep.text}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#111c2e] border border-white/10 rounded-xl p-3.5 space-y-2">
                  <div className="text-xs font-display font-bold text-white">Compiled Mutation Layers (Canon Safe)</div>
                  {hud.livingMemory.recentLayers.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No layers compiled yet — click &ldquo;Run Sleep Pass&rdquo; above or sleep in the Co-op Apartment to
                      distill unconsumed episodes into clamped mutation layers.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {hud.livingMemory.recentLayers.map((l) => (
                        <div key={l.id} className="p-2 rounded-lg bg-[#0b1320] border border-amber-400/20 text-[11px]">
                          <div className="flex items-center justify-between text-[10px] font-mono-num text-amber-300">
                            <span>
                              {l.id} · {l.kind}
                            </span>
                            <span>delta +{l.traitDelta.toFixed(2)} (clamped)</span>
                          </div>
                          <p className="text-slate-200 mt-0.5">{l.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Channel 2 "The Commons House" & 24-Hr Autonomous Agent Pipelines */}
          {tab === 'ch2' && (
            <div className="space-y-4">
              {/* CH 2 Reality Show Control Card */}
              <div className="bg-[#111c2e] border border-rose-400/35 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono-num uppercase tracking-widest text-rose-300 flex items-center gap-1.5">
                      <Tv className="w-3.5 h-3.5" />
                      CH 2 LIVE BROADCAST · {hud.agentBusy.realityTv.activeCameraLabel}
                    </div>
                    <h3 className="font-display font-bold text-base text-white mt-0.5">
                      {hud.agentBusy.realityTv.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onEnterChamber('commons_house_set');
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1c2b46] hover:bg-[#24375a] border border-rose-400/40 text-rose-200 text-xs font-semibold cursor-pointer"
                    >
                      Step Onto Studio Set
                    </button>
                    <button
                      type="button"
                      data-testid="btn-resolve-reality"
                      onClick={onResolveRealityEpisode}
                      className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-display font-bold text-xs cursor-pointer"
                    >
                      Close Vote &amp; Crown Immunity
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#0b1320] border border-white/10 text-xs text-amber-100">
                  <strong className="text-rose-300">Confessional ({hud.agentBusy.realityTv.confessionalSpeaker}):</strong>{' '}
                  &ldquo;{hud.agentBusy.realityTv.confessionalQuote}&rdquo;
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {hud.agentBusy.realityTv.nomineeIds.map((nid) => {
                    const member = hud.commonwealth.cast.find((c) => c.id === nid);
                    const votes = hud.agentBusy.realityTv.votes[nid] ?? 0;
                    const voted = hud.agentBusy.realityTv.playerVotedFor === nid;
                    return (
                      <div
                        key={nid}
                        className="p-3 rounded-xl bg-[#0c1524] border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-display font-bold text-sm text-white">
                            {member?.fullName ?? nid}
                          </div>
                          <div className="font-mono-num text-xs text-teal-300">{votes} Immunity Votes</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onVoteRealityImmunity(nid)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            voted
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {voted ? 'Voted!' : 'Vote Safe (+15)'}
                        </button>
                      </div>
                    );
                  })}
                </div>
                {hud.agentBusy.realityTv.lastEliminationSummary && (
                  <p className="text-xs text-emerald-300 font-medium">
                    {hud.agentBusy.realityTv.lastEliminationSummary}
                  </p>
                )}
              </div>

              {/* 24-Hour Autonomous Agent Pipelines */}
              <div className="bg-[#111c2e] border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-teal-300" />
                    24-Hour Autonomous Cast Hustle Pipelines
                  </h3>
                  <span className="font-mono-num text-xs text-emerald-300">
                    Civic Duties Done: {hud.agentBusy.civicDutiesCompleted}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">{hud.agentBusy.activeCivicDutySummary}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {hud.agentBusy.agents.map((ag) => (
                    <div key={ag.castId} className="p-2.5 rounded-xl bg-[#0b1320] border border-white/10 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-xs text-white">{ag.fullName}</span>
                        <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200">
                          {ag.stage.replace('_', ' ')} · {Math.round(ag.stageProgress)}%
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">{ag.activeTaskLabel}</div>
                      <div className="text-[10px] text-amber-200/90 italic">&ldquo;{ag.speechBubble}&rdquo;</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CommonsRide Co-op Rideshare (95/5 Split + Passenger Chauffeur) */}
          {tab === 'ride' && (
            <div className="space-y-4">
              <div className="bg-[#111c2e] border border-teal-400/35 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono-num uppercase tracking-widest text-teal-300">
                      COMMONSRIDE CO-OP · 95% DRIVER KEEP / 5% ROAD &amp; TRANSIT FUND
                    </div>
                    <h3 className="font-display font-bold text-base text-white mt-0.5">
                      Status: {hud.commonsRide.driverOnline ? 'DRIVER ONLINE' : hud.commonsRide.status.toUpperCase()}
                    </h3>
                  </div>
                  <button
                    type="button"
                    data-testid="btn-toggle-commonsride"
                    onClick={() => {
                      onToggleCommonsRide();
                      onClose();
                    }}
                    className={`px-4 py-2 rounded-xl font-display font-bold text-xs flex items-center gap-2 cursor-pointer ${
                      hud.commonsRide.driverOnline
                        ? 'bg-rose-500 hover:bg-rose-400 text-white'
                        : 'bg-teal-500 hover:bg-teal-400 text-slate-950'
                    }`}
                  >
                    <Car className="w-4 h-4" />
                    {hud.commonsRide.driverOnline ? 'Go Offline [K]' : 'Go Online & Pick Up Fares [K]'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#0b1320] border border-white/10">
                    <div className="text-[10px] text-slate-400">Rides Completed</div>
                    <div className="font-mono-num font-bold text-white">{hud.commonsRide.completedRides}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0b1320] border border-white/10">
                    <div className="text-[10px] text-slate-400">Driver Earnings (95%)</div>
                    <div className="font-mono-num font-bold text-emerald-300">${hud.commonsRide.totalEarned}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0b1320] border border-white/10">
                    <div className="text-[10px] text-slate-400">Road Fund (5%)</div>
                    <div className="font-mono-num font-bold text-amber-300">
                      ${hud.commonsRide.roadFundContributed}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0b1320] border border-white/10">
                    <div className="text-[10px] text-slate-400">Co-op Rating</div>
                    <div className="font-mono-num font-bold text-cyan-300">{hud.commonsRide.averageRating} ★</div>
                  </div>
                </div>

                {hud.commonsRide.activeOffer && (
                  <div className="p-3 rounded-xl bg-[#0b1320] border border-teal-400/35 text-xs space-y-1">
                    <div className="font-display font-bold text-teal-300">
                      Active Fare: {hud.commonsRide.activeOffer.passengerName} (${hud.commonsRide.activeOffer.baseFare}{' '}
                      base)
                    </div>
                    <div className="text-slate-300">
                      Pickup: {hud.commonsRide.activeOffer.pickupName} → Dropoff:{' '}
                      {hud.commonsRide.activeOffer.dropoffName}
                    </div>
                    {hud.commonsRide.currentBackseatLine && (
                      <div className="text-amber-200 italic">{hud.commonsRide.currentBackseatLine}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Passenger Chauffeur Dispatch */}
              <div className="bg-[#111c2e] border border-white/10 rounded-xl p-4 space-y-2.5">
                <h3 className="font-display font-bold text-sm text-white">
                  Book a Passenger Chauffeur Ride ($18 Flat Co-op Fare)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RIDE_ROUTES.map((route, idx) => (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => {
                        onHailChauffeur(idx);
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#0c1524] hover:bg-[#172640] border border-white/10 text-left cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-white">{route.dropoffName}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Via {route.pickupName} · Hosted by {route.passengerName}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Duet Boardwalk Carnival, Riverboat Casino & Mainland Ferry Sync */}
          {tab === 'duet' && (
            <div className="space-y-4">
              {/* Public School & Transit Fund Thermometer */}
              <div className="bg-[#111c2e] border border-amber-400/35 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono-num uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                      <FerrisWheel className="w-3.5 h-3.5" />
                      SOUTH BOARDWALK CARNIVAL PIER &amp; SS COMMONWEALTH RIVERBOAT
                    </div>
                    <h3 className="font-display font-bold text-base text-white mt-0.5">
                      Public School &amp; Transit Fund: ${hud.duet.schoolFundCurrent} / ${hud.duet.schoolFundGoal} (
                      {hud.duet.schoolFundPercent}%)
                    </h3>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onTeleportLocation('boardwalk');
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#16253c] hover:bg-[#1f3352] border border-amber-400/40 text-amber-200 text-xs font-semibold cursor-pointer"
                    >
                      Visit Pier
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTeleportLocation('riverboat');
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#16253c] hover:bg-[#1f3352] border border-rose-400/40 text-rose-200 text-xs font-semibold cursor-pointer"
                    >
                      Board Riverboat
                    </button>
                  </div>
                </div>

                <div className="w-full h-3 rounded-full bg-[#09101c] border border-white/10 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${hud.duet.schoolFundPercent}%` }}
                  />
                </div>

                {/* Playable Games */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="btn-play-lucky-wheel"
                    onClick={() => onPlayBoardwalkGame('lucky_wheel', 20)}
                    className="p-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
                  >
                    Spin Lucky Wheel ($20)
                  </button>
                  <button
                    type="button"
                    data-testid="btn-play-ring-toss"
                    onClick={() => onPlayBoardwalkGame('ring_toss', 15)}
                    className="p-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
                  >
                    Midway Ring Toss ($15)
                  </button>
                  <button
                    type="button"
                    data-testid="btn-play-blackjack"
                    onClick={() => onPlayBoardwalkGame('riverboat_blackjack', 40)}
                    className="p-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-display font-bold text-xs cursor-pointer"
                  >
                    Riverboat Blackjack ($40)
                  </button>
                </div>

                {hud.duet.lastCarnivalResult && (
                  <div className="p-2.5 rounded-lg bg-[#0b1320] border border-white/10 text-xs text-amber-100">
                    {hud.duet.lastCarnivalResult.headline} (School Fund +${hud.duet.lastCarnivalResult.schoolFundAdded})
                  </div>
                )}

                {hud.duet.marcusSkimActive && (
                  <div className="p-3 rounded-xl bg-rose-950/75 border border-rose-400/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-rose-100 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
                      <span>
                        <strong>Alert:</strong> Marcus Vane is skimming ${hud.duet.marcusSkimAmount} from Boardwalk Escrow!
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid="btn-intercept-skim"
                      onClick={onInterceptMarcusSkim}
                      className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-xs cursor-pointer"
                    >
                      Intercept Skim (+$110 Bounty)
                    </button>
                  </div>
                )}
              </div>

              {/* End-to-End Cross-World Ferry Passport Terminal (4 CR -> civic-ferry, #passport= & #duet=) */}
              <div
                className="bg-[#111c2e] border border-sky-400/40 rounded-xl p-4 space-y-3.5"
                data-testid="ferry-passport-terminal"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono-num uppercase tracking-widest text-sky-300 flex items-center gap-1.5">
                      <Anchor className="w-3.5 h-3.5" />
                      CROSS-WORLD FERRY PASSPORT · {hud.duet.civicFerryAccount.toUpperCase()}
                    </div>
                    <h3 className="font-display font-bold text-sm text-white mt-0.5">
                      Board to Fraymus City, First Street, or Mainland Metropolis
                    </h3>
                  </div>
                  <div className="text-right font-mono-num text-[11px]">
                    <div className="text-emerald-300 font-bold" data-testid="civic-ferry-treasury">
                      Civic Ferry Ledger: ${hud.duet.civicFerryTreasury} CR
                    </div>
                    <div className="text-slate-400">
                      {hud.duet.crossingsCompleted} stamped crossing
                      {hud.duet.crossingsCompleted === 1 ? '' : 's'} · Fare ${hud.transit.freeTransitActive ? 0 : CROSSING_FERRY_FARE} CR · Chronos{' '}
                      {hud.transit.formattedTime}
                    </div>
                  </div>
                </div>

                {hud.duet.lastImportedSkills && Object.keys(hud.duet.lastImportedSkills).length > 0 && (
                  <div
                    className="rounded-lg bg-[#0b1320] border border-teal-400/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num"
                    data-testid="passport-synced-skills"
                  >
                    <span className="text-teal-300 font-semibold uppercase tracking-wider text-[10px]">
                      Preserved Fraymus Skills
                    </span>
                    <span className="text-slate-200">
                      {Object.entries(hud.duet.lastImportedSkills)
                        .filter(([, v]) => typeof v === 'number')
                        .map(([k, v]) => `${k} ${v}`)
                        .join(' · ')}
                    </span>
                  </div>
                )}

                {/* Destination World Picker & Holder Name */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase tracking-wider text-slate-400 mb-1">
                      Destination World
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'fraymus_city', label: 'Fraymus City' },
                          { id: 'fraymus_street', label: 'First Street' },
                          { id: 'mainland_metropolis', label: 'Mainland' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`btn-dest-${opt.id}`}
                          onClick={() => {
                            setDestWorld(opt.id);
                            setDestUrlDraft(
                              hud.duet.approvedDestinations.find((d) => d.id === opt.id)?.baseUrl ?? '',
                            );
                            setAttemptTravelId(newTravelId());
                            setVerifiedNavUrl(null);
                          }}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                            destWorld === opt.id
                              ? 'bg-sky-400 text-slate-950 border-sky-200 font-bold'
                              : 'bg-[#0b1320] text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="input-passport-holder-field"
                      className="block text-[10px] font-mono-num uppercase tracking-wider text-slate-400 mb-1"
                    >
                      Passport Holder Name
                    </label>
                    <input
                      id="input-passport-holder-field"
                      type="text"
                      value={holderNameDraft}
                      onChange={(e) => {
                        setHolderNameDraft(e.target.value);
                        setAttemptTravelId(newTravelId());
                        setVerifiedNavUrl(null);
                      }}
                      data-testid="input-passport-holder"
                      placeholder="Harborblock Resident"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0b1320] border border-white/12 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                </div>

                {/* Explicit Approved Destination Registry (Never guesses unconfigured URLs; validates before charging fare) */}
                <div className="p-3 rounded-xl bg-[#0b1320] border border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-200">
                      Approved Destination Registry ({destWorld.replace(/_/g, ' ')})
                    </span>
                    <span
                      className={`font-mono-num text-[10px] uppercase font-bold ${
                        hud.duet.approvedDestinations.find((d) => d.id === destWorld)?.configured
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }`}
                      data-testid="destination-registry-status"
                    >
                      {hud.duet.approvedDestinations.find((d) => d.id === destWorld)?.configured
                        ? 'CONFIGURED'
                        : 'UNCONFIGURED (FARE BLOCKED)'}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={destUrlDraft}
                      onChange={(e) => setDestUrlDraft(e.target.value)}
                      data-testid="input-approved-destination-url"
                      placeholder={`https://example.com/${destWorld.replace(/_/g, '-')}/ (explicit https:// or localhost)`}
                      aria-label="Approved destination URL"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#09101c] border border-white/12 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      data-testid="btn-register-destination"
                      onClick={() => {
                        const res = onRegisterApprovedDestination(destWorld, destUrlDraft);
                        if (res.ok) {
                          setAttemptTravelId(newTravelId());
                          setVerifiedNavUrl(null);
                        }
                        setPassportFeedback(
                          res.ok
                            ? `Registered approved destination for ${destWorld.replace(/_/g, ' ')}. Ready to stamp passport.`
                            : res.error ?? 'Invalid destination URL.',
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#16253c] hover:bg-[#1f3454] border border-sky-400/40 text-sky-200 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Register Destination
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-depart-passport-ferry"
                    onClick={() => {
                      const res = onDepartCrossWorldFerry(destWorld, holderNameDraft, attemptTravelId);
                      if (res.ok && res.receipt) {
                        const navUrl = res.navigationUrl ?? res.receipt.navigationUrl ?? res.receipt.passportHash;
                        setExportedHash(navUrl);
                        setVerifiedNavUrl(res.navigationUrl ?? res.receipt.navigationUrl ?? null);
                        const hasLocalReturn = Boolean(decodePassport(res.receipt.passportHash)?.back);
                        setPassportFeedback(
                          (res.idempotentReplay
                            ? `Idempotent replay (${res.receipt.travelId}): 0 extra CR charged. Verified departure URL ready.`
                            : `Stamped ${res.receipt.passportId}: paid $${res.receipt.fareCharged} CR to ${res.receipt.ferryAccount}. Local purse $${res.receipt.walletAfterFare} CR retained; passport carries $0 CR.`) +
                          (hasLocalReturn ? ' Local return address included.' : ' Return blocked: only a loopback source address is allowed.'),
                        );
                        setCopiedPass(false);
                      } else {
                        setVerifiedNavUrl(null);
                        setPassportFeedback(res.error ?? 'Could not stamp ferry passport.');
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
                  >
                    Stamp Passport &amp; Depart (${hud.transit.freeTransitActive ? 0 : CROSSING_FERRY_FARE} CR)
                  </button>

                  {verifiedNavUrl && (
                    <a
                      href={verifiedNavUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="link-verified-departure"
                      className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
                    >
                      Open Verified Crossing →
                    </a>
                  )}

                  <button
                    type="button"
                    data-testid="btn-export-duet-pass"
                    onClick={() => {
                      const hash = onExportTravelPacket();
                      setExportedHash(hash);
                      setPassportFeedback('Exported canonical URL-safe base64 #duet= travel packet (no crossing fare).');
                      setCopiedPass(false);
                    }}
                    className="px-3 py-2 rounded-lg bg-[#16253c] hover:bg-[#1f3454] border border-sky-400/35 text-sky-200 font-semibold text-xs cursor-pointer"
                  >
                    Export #duet= Only
                  </button>

                  {exportedHash && (
                    <button
                      type="button"
                      data-testid="btn-copy-passport"
                      onClick={() => {
                        if (navigator.clipboard?.writeText) {
                          void navigator.clipboard.writeText(exportedHash);
                        }
                        setCopiedPass(true);
                      }}
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
                    >
                      {copiedPass ? 'Copied Link!' : 'Copy Passport Link'}
                    </button>
                  )}
                </div>

                {passportFeedback && (
                  <p className="text-xs text-emerald-300 font-medium" data-testid="passport-departure-status">
                    {passportFeedback}
                  </p>
                )}

                {hud.duet.lastCrossingReceipt && (
                  <div
                    className="rounded-lg bg-[#0b1320] border border-emerald-400/35 p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-num"
                    data-testid="passport-receipt-card"
                  >
                    <div>
                      <div className="text-slate-500 text-[10px]">HOLDER</div>
                      <div className="text-white font-semibold truncate">
                        {hud.duet.lastCrossingReceipt.holderName}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 text-[10px]">LOCAL PURSE RETAINED</div>
                      <div className="text-emerald-300 font-bold">
                        ${hud.duet.lastCrossingReceipt.walletAfterFare} CR
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 text-[10px]">FARE COLLECTED</div>
                      <div className="text-amber-300 font-bold">
                        ${hud.duet.lastCrossingReceipt.fareCharged} →{' '}
                        {hud.duet.lastCrossingReceipt.ferryAccount}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 text-[10px]">PASS ID</div>
                      <div className="text-sky-300 truncate">
                        {hud.duet.lastCrossingReceipt.passportId}
                      </div>
                    </div>
                  </div>
                )}

                {exportedHash && (
                  <div className="p-2.5 rounded-lg bg-[#09101c] border border-sky-400/25 font-mono-num text-[11px] text-sky-200 break-all max-h-20 overflow-y-auto">
                    {exportedHash}
                  </div>
                )}

                {/* Arrive / Import Passport from Fraymus City, First Street, or Mainland */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-200">
                      Arrive with Passport (#passport= base64url, legacy #duet=, or JSON — local purse never inflated by URL)
                    </span>
                    {hud.duet.lastImportedFrom && (
                      <span className="font-mono-num text-teal-300">
                        Last arrival: {hud.duet.lastImportedHolder} ({hud.duet.lastImportedFrom.replace(/_/g, ' ')})
                        {hud.duet.lastImportedDeclaredCredits !== null
                          ? ` · declared ${hud.duet.lastImportedDeclaredCredits} CR (unverified)`
                          : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={importDraft}
                      onChange={(e) => setImportDraft(e.target.value)}
                      data-testid="input-import-passport"
                      placeholder="Paste #passport=... (base64url UTF-8 JSON), legacy #duet=..., or JSON..."
                      className="flex-1 px-3 py-2 rounded-lg bg-[#0b1320] border border-white/12 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      data-testid="btn-import-passport"
                      onClick={() => {
                        const ok = onImportTravelPacket(importDraft);
                        setImportStatus(
                          ok
                            ? 'Passport arrived! Local purse preserved (URL-supplied credits kept unverified).'
                            : 'Rejected passport — malformed, oversized, or invalid UTF-8 payload.',
                        );
                        if (ok) setImportDraft('');
                      }}
                      className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs cursor-pointer shrink-0 flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Arrive &amp; Sync
                    </button>
                  </div>
                  {importStatus && (
                    <p className="text-xs text-sky-200" data-testid="passport-import-status">
                      {importStatus}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: Production Desk (Offline Work-Order Exchange, Tandem SceneManifest, GLTFExporter, SceneOps Audit) */}
          {tab === 'production' && (
            <ProductionDeskPanel
              hud={hud}
              onMarkGlbStatus={onMarkGlbStatus}
              onPromoteGlbSlot={onPromoteGlbSlot}
              onRollbackManifest={onRollbackManifest}
              onClearManifestSlot={onClearManifestSlot}
              onExportPropGlb={onExportPropGlb}
              onOpenGlbModal={() => {
                onClose();
                onOpenGlbModal();
              }}
              onPreviewPromptOps={onPreviewPromptOps}
              onApplyPromptOps={onApplyPromptOps}
            />
          )}
        </div>
      </div>
    </div>
  );
}
