import { useRef, useState } from 'react';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  Compass,
  FileCode2,
  Film,
  Mic2,
  Music2,
  Play,
  Plus,
  Radio,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { StreetEconomySnapshot } from '../game/streetEconomy';
import type { FirstStreetHudState, FraymusSuitesHudState } from '../game/types';
import { DEFAULT_FRAYBAND_ROSTER } from '../game/fraymusSuites';

export type StudioTabId = 'studio' | 'cinema' | 'frayband' | 'agency' | 'ledger';

interface StreetStudioModalProps {
  economy: StreetEconomySnapshot;
  firstStreet: FirstStreetHudState;
  suites: FraymusSuitesHudState;
  radioPlaying: boolean;
  initialTab?: StudioTabId;
  onToggleRadio: () => void;
  onCommissionJingle: (occasion: string) => { ok: boolean; error?: string };
  onQueueShow: () => { ok: boolean; error?: string };
  onGrantCredits: (amount: number) => void;
  onPlaySeed: (seed: number, title: string) => void;
  onNextCinemaReel: () => void;
  onToggleCinemaSound: () => void;
  onGoToCinema: () => void;
  onRunClarityCheck: (input: string) => void;
  onCompileCinemaOtio: () => void;
  onToggleBandJam: () => void;
  onSetBandBpm: (bpm: number) => void;
  onRunStereoPhaseTest: (inverted: boolean) => void;
  onRunAgencyQuote: (
    clientOrg: string,
    brief: string,
    points: number,
    tier: 'local' | 'hybrid' | 'cloud',
  ) => void;
  onRunBrandSafeRewrite: (prompt: string) => void;
  onRunReaScan: (sampleText: string) => void;
  onResolveCoordinatorItem: (itemId: string, option: string) => void;
  onClose: () => void;
}

const SAMPLE_OCCASIONS = [
  'Grand Opening at Harbor Cafe',
  'Sunset Lighthouse Boat Parade',
  'Arcade High Score Party',
];

const SAMPLE_CLARITY_PROMPTS = [
  'Our highly intuitive seamless omnichannel system empowers self-onboarding!',
  'Sunny harbor jazz festival tonight at 7pm!',
  'Traffic is stuck on the north bridge and everyone is furious.',
];

export function StreetStudioModal({
  economy,
  firstStreet,
  suites,
  radioPlaying,
  initialTab = 'studio',
  onToggleRadio,
  onCommissionJingle,
  onQueueShow,
  onGrantCredits,
  onPlaySeed,
  onNextCinemaReel,
  onToggleCinemaSound,
  onGoToCinema,
  onRunClarityCheck,
  onCompileCinemaOtio,
  onToggleBandJam,
  onSetBandBpm,
  onRunStereoPhaseTest,
  onRunAgencyQuote,
  onRunBrandSafeRewrite,
  onRunReaScan,
  onResolveCoordinatorItem,
  onClose,
}: StreetStudioModalProps) {
  const [occasion, setOccasion] = useState('');
  const [clarityDraft, setClarityDraft] = useState('');
  const [clientOrg, setClientOrg] = useState('Harborblock Tourism Board');
  const [agencyBrief, setAgencyBrief] = useState('Produce a 30s sunset harbor cinema trailer for street broadcast by Friday');
  const [complexityPoints, setComplexityPoints] = useState(14);
  const [computeTier, setComputeTier] = useState<'local' | 'hybrid' | 'cloud'>('hybrid');
  const [brandPrompt, setBrandPrompt] = useState('Harbor promenade diorama in the style of Hayao Miyazaki with Pixar glow');
  const [reaSample, setReaSample] = useState('fetch("/api/v2/dispatch"); const run = eval(payload); // packed');
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<StudioTabId>(initialTab);
  const [loadedStem, setLoadedStem] = useState<{
    name: string;
    sha256: string;
    durationSec: number;
    playing: boolean;
  } | null>(null);
  const [stemError, setStemError] = useState<string | null>(null);
  const stemInputRef = useRef<HTMLInputElement>(null);
  const stemCtxRef = useRef<AudioContext | null>(null);
  const stemSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const handleLoadAudioStem = async (file: File | undefined) => {
    if (!file) return;
    setStemError(null);
    try {
      const buf = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const sha256 = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = stemCtxRef.current ?? new AudioCtx();
      stemCtxRef.current = ctx;
      if (ctx.state === 'suspended') await ctx.resume();
      const decoded = await ctx.decodeAudioData(buf.slice(0));
      try {
        stemSourceRef.current?.stop();
      } catch {
        // ignore already stopped
      }
      const src = ctx.createBufferSource();
      src.buffer = decoded;
      src.connect(ctx.destination);
      src.onended = () => setLoadedStem((prev) => (prev ? { ...prev, playing: false } : null));
      src.start(0);
      stemSourceRef.current = src;
      setLoadedStem({
        name: file.name,
        sha256,
        durationSec: Math.round(decoded.duration * 10) / 10,
        playing: true,
      });
    } catch {
      setStemError('Could not decode audio file — try a valid .wav, .ogg, or .mp3 stem.');
    }
  };

  const handleCommission = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onCommissionJingle(occasion);
    if (!res.ok) {
      setError(res.error ?? 'Could not commission jingle.');
      return;
    }
    setError(null);
    setOccasion('');
  };

  const handleClaritySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = clarityDraft.trim();
    if (!cleaned) return;
    onRunClarityCheck(cleaned);
  };

  const progressPct = Math.min(
    100,
    Math.round((economy.onAir.elapsedSec / Math.max(1, economy.onAir.durationSec)) * 100),
  );
  const cinemaPct = Math.min(
    100,
    Math.round((firstStreet.cinemaElapsedSec / Math.max(1, firstStreet.cinemaDurationSec)) * 100),
  );

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4"
      data-testid="street-studio-modal"
    >
      <div className="w-full max-w-2xl bg-[#101929] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/35 flex items-center justify-center">
              <Mic2 className="w-4.5 h-4.5 text-rose-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                Street Radio, First Street TV &amp; Pi&apos;s Studio
              </h2>
              <p className="text-xs text-slate-400">
                Live Harborblock broadcast, outdoor cinema reels, clarity counter &amp; credit ledger
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Street Studio"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live On-Air Banner */}
        <div className="px-5 py-3.5 bg-[#0b1220] border-b border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                {economy.onAir.rerun ? 'Rerun' : 'On Air'}
              </span>
              <span className="font-display text-sm font-bold text-white truncate" data-testid="studio-onair-title">
                {economy.onAir.title}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onPlaySeed(economy.onAir.seed, economy.onAir.title)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Play className="w-3 h-3" />
                Hear Track
              </button>
              <button
                type="button"
                onClick={onToggleRadio}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  radioPlaying
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                {radioPlaying ? 'Radio Live' : 'Tune In'}
              </button>
            </div>
          </div>

          {economy.onAir.currentLine && (
            <p className="mt-2 text-xs text-slate-200 leading-relaxed">
              <span className="font-bold text-amber-300">{economy.onAir.currentSpeaker}: </span>
              &ldquo;{economy.onAir.currentLine}&rdquo;
            </p>
          )}

          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('studio')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'studio' ? 'bg-teal-500 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Studio &amp; Cast
            </button>
            <button
              type="button"
              data-testid="tab-cinema-clarity"
              onClick={() => setTab('cinema')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'cinema' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              First Street TV &amp; Clarity
            </button>
            <button
              type="button"
              data-testid="tab-frayband"
              onClick={() => setTab('frayband')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'frayband' ? 'bg-violet-400 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              FrayBand &amp; Tape
            </button>
            <button
              type="button"
              data-testid="tab-agency-ops"
              onClick={() => setTab('agency')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'agency' ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Agency &amp; Ops
            </button>
            <button
              type="button"
              data-testid="tab-ledger"
              onClick={() => setTab('ledger')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'ledger' ? 'bg-sky-400 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Ledger ({economy.recentLedger.length})
            </button>
          </div>
          <div className="text-[11px] font-mono-num text-slate-400">
            Town: <span className="text-emerald-300 font-semibold">{economy.townBalance}</span> · Escrow:{' '}
            <span className="text-amber-300 font-semibold">{economy.heldBalance}</span>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'studio' ? (
            <>
              {/* Commission Custom Jingle Form */}
              <form onSubmit={handleCommission} className="bg-slate-900/80 border border-white/10 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                    <Music2 className="w-3.5 h-3.5" />
                    Commission a Custom Street Jingle at Pi&apos;s Shop (12 credits)
                  </div>
                  <button
                    type="button"
                    data-testid="btn-queue-show"
                    onClick={() => {
                      const r = onQueueShow();
                      if (!r.ok) setError(r.error ?? null);
                    }}
                    className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Record New Show
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value)}
                    placeholder="Occasion (e.g. Grand Opening at Harbor Cafe)..."
                    data-testid="jingle-occasion-input"
                    maxLength={120}
                    className="flex-1 bg-slate-950 border border-white/12 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-400/60"
                  />
                  <button
                    type="submit"
                    data-testid="btn-order-jingle"
                    className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Order Jingle
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SAMPLE_OCCASIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setOccasion(s)}
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>

                {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
                {economy.studioBusy && (
                  <p className="mt-2 text-xs text-amber-300 font-medium" data-testid="studio-busy-status">
                    Studio in session: {economy.studioStep} ({economy.queueLength} queued)
                  </p>
                )}
              </form>

              {/* Verified External Audio Stem Loader (.wav / .ogg / .mp3 + SHA-256) */}
              <div className="bg-slate-900/75 border border-white/10 rounded-xl p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-cyan-300">
                      Load Verified External Audio Stem (.wav / .ogg / .mp3)
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Decode real studio stems via Web Audio and verify SHA-256 locally
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={stemInputRef}
                      type="file"
                      accept=".wav,.ogg,.mp3,audio/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleLoadAudioStem(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      data-testid="btn-load-audio-stem"
                      onClick={() => stemInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Load Stem File
                    </button>
                    {loadedStem?.playing && (
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            stemSourceRef.current?.stop();
                          } catch {
                            // ignore
                          }
                          setLoadedStem((prev) => (prev ? { ...prev, playing: false } : null));
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Stop
                      </button>
                    )}
                  </div>
                </div>
                {loadedStem && (
                  <div className="text-[11px] font-mono-num text-emerald-300 bg-[#0b1220] border border-emerald-400/25 rounded-lg px-2.5 py-1.5 break-all">
                    {loadedStem.name} · {loadedStem.durationSec}s · SHA-256 {loadedStem.sha256.slice(0, 16)}…
                  </div>
                )}
                {stemError && <p className="text-xs text-rose-300">{stemError}</p>}
              </div>

              {/* Cast Residents Grid */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Station &amp; Studio Cast
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {economy.residents.map((r) => (
                    <div
                      key={r.id}
                      className="bg-slate-900/70 border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: r.accentColor }}
                          />
                          <span className="font-display text-sm font-bold text-white">{r.name}</span>
                          <span className="text-[11px] text-slate-400 truncate">{r.role}</span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5 truncate">{r.doing}</p>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-emerald-300 shrink-0">
                        {r.balance} cr
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Recorded Tracks */}
              {economy.recentMedia.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Recent Studio Masters
                  </h3>
                  <div className="space-y-1.5">
                    {economy.recentMedia.map((m) => (
                      <div
                        key={m.id}
                        className="bg-slate-900/60 border border-white/8 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-teal-300">
                            {m.kind}
                          </span>
                          <span className="text-xs font-medium text-slate-100 truncate">{m.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onPlaySeed(m.seed, m.title)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Volume2 className="w-3 h-3" />
                          Play
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : tab === 'cinema' ? (
            <div className="space-y-4">
              {/* First Street TV Outdoor Cinema Deck */}
              <div className="bg-slate-900/80 border border-amber-400/25 rounded-xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <Film className="w-3.5 h-3.5" />
                      First Street TV Outdoor Cinema
                    </div>
                    <h3
                      className="font-display text-base font-bold text-white mt-1"
                      data-testid="cinema-reel-title"
                    >
                      {firstStreet.cinemaTitle}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {firstStreet.cinemaMaker} · {firstStreet.cinemaTagline}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid="btn-next-reel"
                      onClick={onNextCinemaReel}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      Next Film
                    </button>
                    <button
                      type="button"
                      data-testid="btn-cinema-sound"
                      onClick={onToggleCinemaSound}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                        firstStreet.cinemaSoundOn
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {firstStreet.cinemaSoundOn ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                      {firstStreet.cinemaSoundOn ? 'Sound On' : 'Muted'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToCinema();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      Go to Cinema
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px] font-mono-num text-slate-400">
                  <span>
                    Reel progress: {firstStreet.cinemaElapsedSec}s / {firstStreet.cinemaDurationSec}s
                  </span>
                  <span>
                    Proximity Sound Share: {Math.round(firstStreet.cinemaSoundShare * 100)}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-teal-400 transition-all duration-300"
                    style={{ width: `${cinemaPct}%` }}
                  />
                </div>

                {/* PRD-07 OTIO 0.16 & Hash-Chained ASCII Animatic Verification */}
                <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-300">
                    <span className="font-semibold text-amber-200">Cinema Editorial Suite:</span>{' '}
                    180° Line-of-Action Planner · OTIO 0.16 · ASCII Animatic Hash-Chain
                  </div>
                  <button
                    type="button"
                    data-testid="btn-export-otio"
                    onClick={onCompileCinemaOtio}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-400/35 text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Export OTIO 0.16 &amp; Verify ASCII Chain
                  </button>
                </div>

                {suites.lastCinemaExport && (
                  <div
                    className="mt-2.5 bg-[#0b1220] border border-amber-400/25 rounded-lg px-3 py-2 text-[11px] font-mono-num text-slate-300 flex flex-wrap items-center justify-between gap-2"
                    data-testid="cinema-otio-result"
                  >
                    <span>
                      OTIO v{suites.lastCinemaExport.otioSchemaVersion} · {suites.lastCinemaExport.durationFrames}f · SHA{' '}
                      <strong className="text-amber-300">{suites.lastCinemaExport.sha256}</strong>
                    </span>
                    <span className="text-emerald-300 font-bold">
                      ASCII Chain: {suites.lastCinemaExport.asciiValid ? 'VERIFIED' : 'TAMPERED'} (
                      {suites.lastCinemaExport.asciiRootHash.slice(0, 8)}) · 180° Violations:{' '}
                      {suites.lastCinemaExport.axisViolations}
                    </span>
                  </div>
                )}
              </div>

              {/* Fraynix 7-Axis Affective & Dev Brooks 3-Second Clarity Counter */}
              <form
                onSubmit={handleClaritySubmit}
                className="bg-slate-900/80 border border-white/10 rounded-xl p-4"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-teal-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    Fraynix 7-Axis Affective &amp; 3-Second Clarity Counter
                  </div>
                  <span className="text-[10px] font-mono-num text-slate-400">
                    O(1) Socket Router · BitNet Ternary Trits
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-3">
                  Test a street sign, shop pitch, or broadcast line against the three-second clarity doctrine.
                </p>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={clarityDraft}
                    onChange={(e) => setClarityDraft(e.target.value)}
                    placeholder="Type a pitch, announcement, or street slogan..."
                    data-testid="clarity-input"
                    maxLength={220}
                    className="flex-1 bg-slate-950 border border-white/12 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-teal-400/60"
                  />
                  <button
                    type="submit"
                    data-testid="btn-check-clarity"
                    className="px-3.5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-display text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Check Clarity
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SAMPLE_CLARITY_PROMPTS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => {
                        setClarityDraft(sample);
                        onRunClarityCheck(sample);
                      }}
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer text-left"
                    >
                      {sample.length > 48 ? `${sample.slice(0, 48)}...` : sample}
                    </button>
                  ))}
                </div>

                {firstStreet.lastAffect && (
                  <div
                    className="mt-3 bg-[#0b1220] border border-teal-400/30 rounded-xl p-3 space-y-2"
                    data-testid="clarity-result"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-num text-amber-300 font-bold">
                        Socket: {firstStreet.lastAffect.socketName}
                      </span>
                      <span className="font-mono-num text-slate-300">
                        Primary: <strong className="text-white">{firstStreet.lastAffect.primary}</strong> · Opposite:{' '}
                        <strong className="text-rose-300">{firstStreet.lastAffect.opposite}</strong> · Trits:{' '}
                        <strong className="text-teal-300">[{firstStreet.lastAffect.trits.join(', ')}]</strong>
                      </span>
                    </div>
                    <p className="text-[11px] font-mono-num text-slate-400 break-all">
                      {firstStreet.lastAffect.tag}
                    </p>
                    <p className="text-xs text-slate-100 leading-relaxed font-medium">
                      {firstStreet.lastAffect.clarityVerdict}
                    </p>
                  </div>
                )}
              </form>
            </div>
          ) : tab === 'frayband' ? (
            <div className="space-y-4">
              {/* PRD-08 FrayBand Collaborative Jam & BeatClockSync */}
              <div className="bg-slate-900/80 border border-violet-400/25 rounded-xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-300">
                      <Music2 className="w-3.5 h-3.5" />
                      FrayBand BeatClockSync Multi-Agent Jam
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5" data-testid="band-status">
                      Master Clock: <strong className="text-white">{suites.bandClockOwner}</strong> · Tempo:{' '}
                      <strong className="text-violet-300 font-mono-num">{suites.bandBpm} BPM</strong> · Status:{' '}
                      <strong className={suites.bandJamming ? 'text-emerald-300' : 'text-slate-300'}>
                        {suites.bandJamming ? `LIVE (Bar #${suites.bandBarCount})` : 'Standby'}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-bpm-118"
                      onClick={() => onSetBandBpm(118)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-num font-bold cursor-pointer ${
                        suites.bandBpm === 118
                          ? 'bg-violet-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      118 BPM
                    </button>
                    <button
                      type="button"
                      data-testid="btn-bpm-126"
                      onClick={() => onSetBandBpm(126)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-num font-bold cursor-pointer ${
                        suites.bandBpm === 126
                          ? 'bg-violet-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      126 BPM
                    </button>
                    <button
                      type="button"
                      data-testid="btn-band-jam"
                      onClick={onToggleBandJam}
                      className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer ${
                        suites.bandJamming
                          ? 'bg-rose-500 hover:bg-rose-400 text-white'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      }`}
                    >
                      {suites.bandJamming ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {suites.bandJamming ? 'Stop Jam' : 'Run Band Jam'}
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEFAULT_FRAYBAND_ROSTER.map((member) => (
                    <div
                      key={member.id}
                      className="bg-[#0b1220] border border-white/10 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>{member.name}</span>
                          <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200">
                            {member.role}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{member.instrument}</p>
                      </div>
                      <span className="text-[11px] font-mono-num text-emerald-300 shrink-0">
                        ±{member.phaseDriftMs}ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* PRD-08 Mid/Side Stereo Phase Meter & Centisecond SFX Aligner */}
              <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                    <Activity className="w-3.5 h-3.5" />
                    FrayTape Mid/Side Stereo Matrix &amp; 10ms Centisecond Aligner
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-phase-clean"
                      onClick={() => onRunStereoPhaseTest(false)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold cursor-pointer"
                    >
                      Clean Stereo
                    </button>
                    <button
                      type="button"
                      data-testid="btn-phase-invert"
                      onClick={() => onRunStereoPhaseTest(true)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold cursor-pointer"
                    >
                      Test Phase-Invert
                    </button>
                  </div>
                </div>

                <div
                  className="bg-[#0b1220] border border-white/10 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num"
                  data-testid="band-phase-readout"
                >
                  <span className="text-slate-300">
                    Phase Correlation:{' '}
                    <strong className={suites.bandMonoSafe ? 'text-emerald-300' : 'text-rose-400'}>
                      {suites.bandPhaseCorrelation.toFixed(3)}
                    </strong>{' '}
                    ({suites.bandMonoSafe ? 'MONO-SAFE' : 'PHASE CANCEL'})
                  </span>
                  <span className="text-slate-400">
                    125cs @ 48kHz = <strong className="text-sky-300">{suites.centisecSampleExample}</strong> samples
                  </span>
                </div>
              </div>
            </div>
          ) : tab === 'agency' ? (
            <div className="space-y-4">
              {/* Orca City Coordinator & Bounded MEMORY.md Journal */}
              <div className="bg-slate-900/80 border border-emerald-400/25 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    City Coordinator · Needs-You Decisions &amp; Bounded MEMORY.md
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {suites.coordinator.memoryLines.length}/{suites.coordinator.memoryCap} lines
                  </span>
                </div>

                <div className="space-y-2">
                  {suites.coordinator.items.map((item) => (
                    <div
                      key={item.id}
                      className="bg-[#0b1220] border border-white/10 rounded-lg px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          {item.title} <span className="text-slate-400 font-normal">({item.worker})</span>
                        </span>
                        <span
                          className={`text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded font-bold ${
                            item.status === 'needs_you'
                              ? 'bg-amber-400/20 text-amber-300'
                              : item.status === 'done'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {item.status.replace('_', ' ')}
                        </span>
                      </div>
                      {item.ask && item.status === 'needs_you' && item.options && (
                        <div className="mt-2 space-y-1.5">
                          <p className="text-[11px] text-slate-300">{item.ask}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {item.options.map((opt, idx) => (
                              <button
                                key={opt}
                                type="button"
                                data-testid={`btn-coord-${item.id}-opt-${idx}`}
                                onClick={() => onResolveCoordinatorItem(item.id, opt)}
                                className="px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {item.chosenOption && (
                        <p className="mt-1 text-[11px] text-emerald-300">Resolved: {item.chosenOption}</p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="bg-[#080d17] border border-white/8 rounded-lg p-2.5 max-h-24 overflow-y-auto space-y-1">
                  {suites.coordinator.memoryLines.slice(-5).map((line, i) => (
                    <p key={i} className="text-[11px] font-mono-num text-slate-400">
                      {line}
                    </p>
                  ))}
                </div>
              </div>

              {/* PRD-10 Agency OS Deterministic Quote & Brand-Safe Rewriter */}
              <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Briefcase className="w-3.5 h-3.5" />
                  Agency OS · Brief Intake, Deterministic Quote &amp; Brand-Safe Rewriter
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={clientOrg}
                    onChange={(e) => setClientOrg(e.target.value)}
                    placeholder="Client org..."
                    className="bg-slate-950 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400/60"
                  />
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={complexityPoints}
                    onChange={(e) => setComplexityPoints(Number(e.target.value) || 10)}
                    className="bg-slate-950 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs font-mono-num text-white outline-none focus:border-amber-400/60"
                  />
                  <select
                    value={computeTier}
                    onChange={(e) => setComputeTier(e.target.value as 'local' | 'hybrid' | 'cloud')}
                    className="bg-slate-950 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                  >
                    <option value="local">Local Compute</option>
                    <option value="hybrid">Hybrid Compute</option>
                    <option value="cloud">Cloud Compute</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={agencyBrief}
                    onChange={(e) => setAgencyBrief(e.target.value)}
                    placeholder="Client brief..."
                    className="flex-1 bg-slate-950 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="button"
                    data-testid="btn-compute-quote"
                    onClick={() => onRunAgencyQuote(clientOrg, agencyBrief, complexityPoints, computeTier)}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Compute Quote
                  </button>
                </div>

                {suites.lastQuote && (
                  <div
                    className="bg-[#0b1220] border border-amber-400/25 rounded-lg px-3 py-2 text-[11px] font-mono-num text-slate-200 space-y-1"
                    data-testid="quote-result"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <span>
                        Quote <strong className="text-amber-300">{suites.lastQuote.quoteId}</strong> · Total:{' '}
                        <strong className="text-emerald-300">${suites.lastQuote.totalUsd}</strong> (
                        {suites.lastQuote.milestoneSplits.map((m) => `$${m}`).join(' / ')})
                      </span>
                      <span className="text-slate-400">Hash: {suites.lastQuote.formulaHash}</span>
                    </div>
                    {suites.lastBriefFlags.length > 0 && (
                      <p className="text-amber-300">Ambiguity flags: {suites.lastBriefFlags.join(', ')}</p>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={brandPrompt}
                    onChange={(e) => setBrandPrompt(e.target.value)}
                    placeholder="Test visual prompt for Brand-Safe clearance..."
                    className="flex-1 bg-slate-950 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-400/60"
                  />
                  <button
                    type="button"
                    data-testid="btn-brand-safe"
                    onClick={() => onRunBrandSafeRewrite(brandPrompt)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Rewrite Brand-Safe
                  </button>
                </div>

                {suites.lastBrandSafe && (
                  <div
                    className="bg-[#0b1220] border border-teal-400/25 rounded-lg px-3 py-2 text-[11px] text-slate-200"
                    data-testid="brand-safe-result"
                  >
                    <p className="text-teal-300 font-semibold">
                      Safe Prompt: <span className="text-slate-100 font-normal">{suites.lastBrandSafe.safePrompt}</span>
                    </p>
                    {suites.lastBrandSafe.strippedReferences.length > 0 && (
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Stripped: {suites.lastBrandSafe.strippedReferences.join(', ')}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* PRD-09 REA Forensics Scanner (Shannon Entropy & Zero-Eval Static AST) */}
              <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                  <FileCode2 className="w-3.5 h-3.5" />
                  REA Forensics Workbench · Shannon Entropy &amp; Zero-Eval Static Scanner
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={reaSample}
                    onChange={(e) => setReaSample(e.target.value)}
                    placeholder="Paste script snippet or include 'packed' to test high-entropy detection..."
                    className="flex-1 bg-slate-950 border border-white/12 rounded-lg px-2.5 py-1.5 text-xs font-mono-num text-white outline-none focus:border-sky-400/60"
                  />
                  <button
                    type="button"
                    data-testid="btn-rea-scan"
                    onClick={() => onRunReaScan(reaSample)}
                    className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Scan Entropy &amp; AST
                  </button>
                </div>

                {suites.lastReaScan && (
                  <div
                    className="bg-[#0b1220] border border-sky-400/25 rounded-lg px-3 py-2 text-[11px] font-mono-num text-slate-200 flex flex-wrap items-center justify-between gap-2"
                    data-testid="rea-scan-result"
                  >
                    <span>
                      Shannon H:{' '}
                      <strong className={suites.lastReaScan.packedLikely ? 'text-rose-400' : 'text-emerald-300'}>
                        {suites.lastReaScan.globalEntropy}
                      </strong>{' '}
                      ({suites.lastReaScan.packedLikely ? 'PACKED' : 'PLAIN'}) · CWE Findings:{' '}
                      <strong className="text-amber-300">{suites.lastReaScan.cweCount}</strong>
                    </span>
                    <span className="text-sky-300">
                      Endpoints: {suites.lastReaScan.endpoints.join(', ') || 'none'} · Digest{' '}
                      {suites.lastReaScan.astDigest.slice(0, 8)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 bg-slate-900/80 border border-white/10 rounded-xl px-3.5 py-2.5">
                <div className="text-xs text-slate-300">
                  Total Credits in Circulation:{' '}
                  <span className="font-mono-num font-bold text-white" data-testid="ledger-total">
                    {economy.ledgerTotal} cr
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="btn-grant-credits"
                  onClick={() => onGrantCredits(50)}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Grant +50 cr
                </button>
              </div>

              <div className="space-y-1.5">
                {economy.recentLedger.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-slate-900/60 border border-white/8 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-num text-slate-400">#{entry.id}</span>{' '}
                      <span className="font-semibold text-slate-200">{entry.from}</span>
                      <span className="text-slate-500"> &rarr; </span>
                      <span className="font-semibold text-teal-300">{entry.to}</span>
                      <span className="text-slate-400"> · {entry.reason}</span>
                    </div>
                    <span className="font-mono-num font-bold text-emerald-300 shrink-0">
                      +{entry.amount} cr
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

