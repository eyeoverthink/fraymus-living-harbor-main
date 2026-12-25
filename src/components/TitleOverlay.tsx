import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Users,
  Volume2,
  VolumeX,
  BookOpen,
  Package,
  HeartHandshake,
  X,
} from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import type { PersonaSlug } from '../game/personaLifeEngine';
import {
  HOME_TV_CHANNELS,
  getHomeTvChannel,
  type HomeTvChannelNumber,
} from '../game/tvBroadcastChannels';

interface TitleOverlayProps {
  hud: HudSnapshot;
  hasSavedCity: boolean;
  onStart: () => void;
  onLoadAndStart: () => void;
  onEnterKeepReceipt: () => void;
  onSelectChannel: (channel: HomeTvChannelNumber) => void;
  onStepChannel: (delta: 1 | -1) => void;
  onTrackPersona: (slug: PersonaSlug) => void;
  onHelpMoveIn: (slug: PersonaSlug) => void;
  onJoinStudyGroup: (slug: PersonaSlug) => void;
  onContributeMutualAid: (slug: PersonaSlug) => void;
  onToggleTvAudio: () => void;
  /** CH 00 Living Harbor: the director's caption and the way in. Both stay visible while the rest fades. */
  ch00?: { caption: string; placeName: string; hudAlpha: number; onStepOff: () => void };
  /** CH 08: open the Ferry Desk to stamp a photo onto the fjord's shore. */
  onOpenFerryDesk?: () => void;
}

export function TitleOverlay({
  hud,
  hasSavedCity,
  onStart,
  onLoadAndStart,
  onEnterKeepReceipt,
  onSelectChannel,
  onStepChannel,
  onTrackPersona,
  onHelpMoveIn,
  onJoinStudyGroup,
  onContributeMutualAid,
  onToggleTvAudio,
  ch00,
  onOpenFerryDesk,
}: TitleOverlayProps) {
  const [guideOpen, setGuideOpen] = useState(false);

  const activeChannelSpec = getHomeTvChannel(hud.homeTv.channel);
  const trackedPersona =
    hud.personaLife.personas.find((p) => p.slug === hud.homeTv.trackedPersonaSlug) ??
    hud.personaLife.personas[0];

  // Auto-open the resident guide when switching to CH 06 (Life Tracker)
  useEffect(() => {
    if (hud.homeTv.channel === 6) {
      setGuideOpen(true);
    }
  }, [hud.homeTv.channel]);

  // Tactile TV remote keyboard navigation while on the Home TV screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === ']') {
        e.preventDefault();
        onStepChannel(1);
      } else if (e.key === 'ArrowLeft' || e.key === '[') {
        e.preventDefault();
        onStepChannel(-1);
      } else if (e.key >= '0' && e.key <= '8') {
        onSelectChannel(Number(e.key) as HomeTvChannelNumber);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSelectChannel, onStepChannel]);

  const activeRadio =
    hud.commonwealth.radioStations.find((s) => s.id === hud.commonwealth.activeRadioId) ??
    hud.commonwealth.radioStations[0];

  // On CH 00 the chrome fades after 12 s without input (hudOpacity); caption and Step off do not.
  const onCh00 = hud.homeTv.channel === 0 && !!ch00;
  const chromeAlpha = onCh00 ? ch00!.hudAlpha : 1;
  const chromeStyle = {
    opacity: chromeAlpha,
    transition: 'opacity 300ms linear',
    // Faded-out chrome must not take clicks. pointer-events on the wrapper is not enough, because the
    // children set pointer-events-auto; visibility hidden is inherited and removes them from hit testing.
    ...(chromeAlpha === 0 ? { visibility: 'hidden' as const } : {}),
  };

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6"
      data-testid="home-tv-overlay"
    >
      {/* Top Broadcast Bar: Corner Channel Bug (Left) & Audio / People Guide Controls (Right) */}
      <div className="flex items-start justify-between gap-4" style={chromeStyle}>
        <div className="pointer-events-auto bg-[#09101d]/88 backdrop-blur-sm border border-white/14 rounded-xl px-4 py-3 shadow-xl max-w-md">
          <div className="flex items-center gap-2 text-xs font-mono-num text-amber-300 tabular-nums">
            <span className="font-semibold" data-testid="tv-channel-code">
              {activeChannelSpec.code}
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-slate-200">{activeChannelSpec.name}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-slate-300">{hud.personaLife.formattedTime}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-slate-300 capitalize">{hud.weather}</span>
          </div>
          <h1 className="mt-1 font-display text-lg sm:text-xl font-bold tracking-tight text-white">
            Harborblock Public TV
          </h1>
          <p className="mt-0.5 text-xs text-slate-300">
            {hud.homeTv.districtLabel}
            <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span>
            Commons Solidarity {hud.personaLife.commons.solidarityIndex}%
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="btn-tv-audio"
            onClick={onToggleTvAudio}
            aria-label={hud.radioPlaying ? 'Mute Harbor FM broadcast audio' : 'Listen to Harbor FM broadcast audio'}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              hud.radioPlaying
                ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                : 'bg-[#09101d]/88 border-white/14 text-slate-200 hover:bg-[#142034]'
            }`}
          >
            {hud.radioPlaying ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span className="hidden sm:inline">{hud.radioPlaying ? `${activeRadio.freq} On Air` : 'Listen to Radio'}</span>
          </button>

          <button
            type="button"
            data-testid="btn-toggle-tv-guide"
            aria-label="People and schedules"
            onClick={() => setGuideOpen((v) => !v)}
            aria-expanded={guideOpen}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              guideOpen
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-[#09101d]/88 border-white/14 text-slate-100 hover:bg-[#142034]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">People &amp; Schedules ({hud.personaLife.personas.length})</span>
          </button>
        </div>
      </div>

      {/* Middle Zone: Unobstructed 3D Live Broadcast on Left/Center + Optional Right Resident Life Guide */}
      <div className="flex-1 flex items-center justify-end my-3 min-h-0" style={chromeStyle}>
        {guideOpen && trackedPersona && (
          <aside
            data-testid="tv-persona-guide"
            aria-label="Turning-20 resident lives and daily schedules"
            className="pointer-events-auto w-full max-w-[390px] max-h-full overflow-y-auto bg-[#09101d]/92 backdrop-blur-md border border-white/14 rounded-2xl p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-white">
                  Year 20 · First Apartments &amp; Schedules
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select a resident to follow them live on CH 06
                </p>
              </div>
              <button
                type="button"
                aria-label="Close people and schedules guide"
                onClick={() => setGuideOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 9 Turning-20 Resident Selector Buttons */}
            <div className="grid grid-cols-3 gap-1.5">
              {hud.personaLife.personas.map((p) => {
                const selected = p.slug === trackedPersona.slug;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    data-testid={`tv-persona-${p.slug}`}
                    onClick={() => onTrackPersona(p.slug)}
                    className={`px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer border ${
                      selected
                        ? 'bg-amber-500/20 border-amber-400/60 text-white'
                        : 'bg-[#101a2d] border-white/10 text-slate-300 hover:bg-[#17253e] hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{p.shortName}</div>
                    <div className="text-[10px] text-slate-400 truncate">{p.emotion.label}</div>
                  </button>
                );
              })}
            </div>

            {/* Tracked Resident Profile & Live Life State */}
            <div className="pt-2 border-t border-white/10 space-y-2.5">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-white" data-testid="tv-tracked-name">
                    {trackedPersona.fullName}
                  </h3>
                  <span className="text-xs font-mono-num text-amber-300 tabular-nums">
                    Age {trackedPersona.age}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  {trackedPersona.hometown}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {trackedPersona.apartmentName}
                </p>
                <p className="mt-1 text-xs text-slate-200 leading-relaxed">
                  {trackedPersona.oneLineHook}
                </p>
              </div>

              {/* Current Activity & Emotion Readout */}
              <div className="bg-[#101a2d] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-teal-300">
                    Now · {trackedPersona.activeBlock.title}
                  </span>
                  <span className="font-mono-num text-slate-400 tabular-nums">
                    {String(trackedPersona.activeBlock.startHour).padStart(2, '0')}:00–
                    {String(trackedPersona.activeBlock.endHour).padStart(2, '0')}:00
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-snug">
                  {trackedPersona.activeBlock.detail}
                </p>
                <div className="text-[11px] text-slate-400">
                  Location: <span className="text-slate-200">{trackedPersona.activeBlock.locationName}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  Next: <span className="text-slate-200">{trackedPersona.nextBlock.title}</span>
                </div>
              </div>

              {/* Trackable Progress & Emotions (Tabular Numerals) */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-[#101a2d] rounded-lg px-2.5 py-2">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>First Apt Move-In</span>
                    <span className="font-mono-num text-amber-300 tabular-nums" data-testid="tv-apt-progress">
                      {trackedPersona.apartmentProgress}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{ width: `${trackedPersona.apartmentProgress}%` }}
                    />
                  </div>
                </div>
                <div className="bg-[#101a2d] rounded-lg px-2.5 py-2">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Study Momentum</span>
                    <span className="font-mono-num text-sky-300 tabular-nums">
                      {trackedPersona.studyProgress}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{ width: `${trackedPersona.studyProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-300 px-1 tabular-nums">
                <span>Feeling: <strong className="text-white">{trackedPersona.emotion.label}</strong></span>
                <span className="font-mono-num text-[11px] text-slate-400">
                  Belonging {Math.round(trackedPersona.emotion.belonging)}% · Stress {Math.round(trackedPersona.emotion.stress)}%
                </span>
              </div>

              {/* Direct Mutual-Aid & Social Support Controls */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="btn-tv-help-movein"
                  onClick={() => onHelpMoveIn(trackedPersona.slug)}
                  className="px-2 py-2 rounded-lg bg-[#16253c] hover:bg-[#1e3354] border border-amber-400/30 text-amber-200 text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Help Move In</span>
                </button>
                <button
                  type="button"
                  data-testid="btn-tv-join-study"
                  onClick={() => onJoinStudyGroup(trackedPersona.slug)}
                  className="px-2 py-2 rounded-lg bg-[#16253c] hover:bg-[#1e3354] border border-sky-400/30 text-sky-200 text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Study Group</span>
                </button>
                <button
                  type="button"
                  data-testid="btn-tv-mutual-aid"
                  onClick={() => onContributeMutualAid(trackedPersona.slug)}
                  className="px-2 py-2 rounded-lg bg-[#16253c] hover:bg-[#1e3354] border border-emerald-400/30 text-emerald-200 text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                >
                  <HeartHandshake className="w-3.5 h-3.5" />
                  <span>Mutual Aid</span>
                </button>
              </div>

              {/* Today's Compact Schedule */}
              <div className="pt-1 border-t border-white/10">
                <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
                  Today’s Schedule
                </div>
                <div className="space-y-1">
                  {trackedPersona.schedule.slice(1).map((block) => {
                    const isCurrent = block.id === trackedPersona.activeBlock.id;
                    return (
                      <div
                        key={block.id}
                        className={`flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded ${
                          isCurrent ? 'bg-amber-500/15 text-amber-200 font-medium' : 'text-slate-400'
                        }`}
                      >
                        <span className="truncate">{block.title}</span>
                        <span className="font-mono-num shrink-0 tabular-nums">
                          {String(block.startHour).padStart(2, '0')}:00
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* CH 00 lower third: sits in the flow just above the deck, so it never covers it, and stays
          at full opacity when the deck fades. */}
      {onCh00 && (
        <div
          className="self-center mb-3 pointer-events-none flex flex-col items-center gap-3 w-[min(92vw,640px)]"
          data-testid="ch00-lower-third"
        >
          <p
            className="pointer-events-none text-center bg-[#09101d]/80 backdrop-blur-sm border border-white/12 rounded-xl px-4 py-2.5 text-sm sm:text-base text-white shadow-xl"
            data-testid="ch00-caption"
            aria-live="polite"
          >
            <span className="block font-mono-num text-amber-300 text-xs">CH 00 · {ch00!.placeName}</span>
            <span className="block text-balance sm:whitespace-nowrap">{ch00!.caption}</span>
          </p>
          <button
            type="button"
            data-testid="btn-ch00-step-off"
            onClick={(e) => {
              e.currentTarget.blur();
              ch00!.onStepOff();
            }}
            className="pointer-events-auto px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-bold text-sm sm:text-base tracking-tight shadow-lg transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            Step off the ferry
          </button>
        </div>
      )}

      {/* Bottom Broadcast Deck: Live Lower-Third Program Info + Channel Switcher + Enter World CTA */}
      <div
        className="pointer-events-auto w-full bg-[#09101d]/90 backdrop-blur-md border border-white/14 rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 shadow-2xl"
        style={chromeStyle}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Program Lower-Third + Channel Remote */}
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="font-semibold text-amber-300">{activeChannelSpec.code}</span>
                <span aria-hidden="true">·</span>
                <span>{activeChannelSpec.name}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  {hud.radioPlaying
                    ? `On Air: ${activeRadio.name} (${activeRadio.nowPlaying})`
                    : `First Street Screen: ${hud.firstStreet.cinemaTitle}`}
                </span>
              </div>
              <h2
                className="mt-0.5 font-display text-base sm:text-lg font-bold text-white truncate"
                data-testid="tv-banner-headline"
              >
                {hud.homeTv.bannerHeadline}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 truncate">
                {hud.homeTv.bannerSubline}
              </p>
            </div>

            {/* Channel Switcher Strip */}
            <div className="flex sm:flex-wrap items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0" role="group" aria-label="TV Channel Switcher">
              <button
                type="button"
                data-testid="btn-tv-ch-prev"
                aria-label="Previous channel"
                onClick={() => onStepChannel(-1)}
                className="p-2 rounded-lg bg-[#131f33] hover:bg-[#1c2d48] border border-white/12 text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {HOME_TV_CHANNELS.map((ch) => {
                const active = ch.channel === hud.homeTv.channel;
                return (
                  <button
                    key={ch.channel}
                    type="button"
                    data-testid={`btn-tv-ch-${ch.channel}`}
                    onClick={() => onSelectChannel(ch.channel)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                        : 'bg-[#131f33] hover:bg-[#1c2d48] text-slate-200 border-white/10'
                    }`}
                  >
                    {ch.code} · {ch.name}
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="btn-tv-ch-next"
                aria-label="Next channel"
                onClick={() => onStepChannel(1)}
                className="p-2 rounded-lg bg-[#131f33] hover:bg-[#1c2d48] border border-white/12 text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Primary Entry Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 lg:border-l lg:border-white/10 lg:pl-5">
            {hud.homeTv.channel === 8 && onOpenFerryDesk && (
              <button
                type="button"
                data-testid="btn-tv-ferry-desk"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenFerryDesk();
                }}
                className="px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 active:scale-[0.98] text-slate-950 font-display font-bold text-sm sm:text-base tracking-tight shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                Stamp a photo here
              </button>
            )}

            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-bold text-sm sm:text-base tracking-tight shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              Enter Harborblock City
            </button>

            <button
              type="button"
              data-testid="btn-enter-keep-receipt"
              onClick={(e) => {
                e.currentTarget.blur();
                onEnterKeepReceipt();
              }}
              className="px-4 py-3 rounded-xl bg-rose-600/90 hover:bg-rose-500 active:scale-[0.98] text-white font-display font-bold text-sm tracking-tight border border-rose-400/50 shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              Keep Your Receipt · Parallel Dusk
            </button>

            {hasSavedCity && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onLoadAndStart();
                }}
                className="px-4 py-3 rounded-xl bg-[#162238] hover:bg-[#1e2f4d] text-slate-100 font-medium text-sm border border-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Resume Saved City
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
