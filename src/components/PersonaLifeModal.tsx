import { useRef, useState } from 'react';
import {
  X,
  MapPin,
  Package,
  BookOpen,
  HeartHandshake,
  Clock,
  Sparkles,
} from 'lucide-react';
import type { PersonaLifeSnapshot, PersonaSlug } from '../game/personaLifeEngine';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface PersonaLifeModalProps {
  open: boolean;
  life: PersonaLifeSnapshot;
  trackedSlug: PersonaSlug;
  onClose: () => void;
  onFocusPersona: (slug: PersonaSlug) => void;
  onHelpMoveIn: (slug: PersonaSlug) => void;
  onJoinStudyGroup: (slug: PersonaSlug) => void;
  onContributeMutualAid: (slug: PersonaSlug) => void;
}

export function PersonaLifeModal({
  open,
  life,
  trackedSlug,
  onClose,
  onFocusPersona,
  onHelpMoveIn,
  onJoinStudyGroup,
  onContributeMutualAid,
}: PersonaLifeModalProps) {
  const [selectedSlug, setSelectedSlug] = useState<PersonaSlug>(trackedSlug);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(open, dialogRef, onClose);

  if (!open) return null;

  const selected =
    life.personas.find((p) => p.slug === selectedSlug) ?? life.personas[0];

  return (
    <div className="fixed inset-0 z-40 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="persona-life-title"
        data-testid="persona-life-modal"
        className="w-full max-w-4xl max-h-[86vh] overflow-hidden bg-[#0c1424] border border-white/15 rounded-2xl shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 id="persona-life-title" className="font-display text-lg font-bold text-white">
              Residents, Daily Schedules &amp; Neighborhood Commons
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              Clock {life.formattedTime}
              <span aria-hidden="true" className="mx-1.5">·</span>
              Commons Solidarity {life.commons.solidarityIndex}%
              <span aria-hidden="true" className="mx-1.5">·</span>
              Shared Fund ${life.commons.sharedFundCredits} CR
              <span aria-hidden="true" className="mx-1.5">·</span>
              {life.commons.communityMealsServed} Co-op Meals
            </p>
          </div>
          <button
            type="button"
            aria-label="Close resident life tracker"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: 2-Column Cohort Roster + Trackable Life Sheet */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-y-auto">
          {/* Left Roster */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/10 p-3 space-y-1.5">
            {life.personas.map((p) => {
              const active = p.slug === selected.slug;
              return (
                <button
                  key={p.slug}
                  type="button"
                  data-testid={`life-roster-${p.slug}`}
                  onClick={() => setSelectedSlug(p.slug)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-400/50 text-white'
                      : 'bg-[#101b30] border-white/8 text-slate-300 hover:bg-[#162540]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm truncate">{p.fullName}</span>
                    <span className="text-[11px] text-amber-300 font-mono-num tabular-nums shrink-0">
                      Apt {p.apartmentProgress}%
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {p.activeBlock.title} · {p.emotion.label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Trackable Life Sheet */}
          <div className="md:col-span-8 p-5 space-y-4 overflow-y-auto">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-white">
                  {selected.fullName} <span className="text-sm font-normal text-slate-400">(Age {selected.age})</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  From {selected.hometown}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {selected.discipline}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {selected.apartmentName}
                </p>
              </div>
              <button
                type="button"
                data-testid="btn-focus-persona-camera"
                onClick={() => {
                  onFocusPersona(selected.slug);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Locate in City</span>
              </button>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">
              {selected.oneLineHook} <span className="text-slate-400">{selected.quirk}</span>
            </p>

            {/* Emotion & Life Progress Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="bg-[#111d33] rounded-xl p-3">
                <div className="text-slate-400">Feeling</div>
                <div className="mt-1 font-semibold text-white">{selected.emotion.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono-num tabular-nums">
                  Mood {Math.round(selected.emotion.mood)}%
                </div>
              </div>
              <div className="bg-[#111d33] rounded-xl p-3">
                <div className="text-slate-400">First Apt Move-In</div>
                <div className="mt-1 font-semibold text-amber-300 font-mono-num tabular-nums">
                  {selected.apartmentProgress}%
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">Flatpack &amp; setup</div>
              </div>
              <div className="bg-[#111d33] rounded-xl p-3">
                <div className="text-slate-400">Study Circle</div>
                <div className="mt-1 font-semibold text-sky-300 font-mono-num tabular-nums">
                  {selected.studyProgress}%
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">Classes &amp; notes</div>
              </div>
              <div className="bg-[#111d33] rounded-xl p-3">
                <div className="text-slate-400">Belonging / Stress</div>
                <div className="mt-1 font-semibold text-emerald-300 font-mono-num tabular-nums">
                  {Math.round(selected.emotion.belonging)}% / {Math.round(selected.emotion.stress)}%
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {selected.mutualAidHours}h co-op shared
                </div>
              </div>
            </div>

            {/* Interactive Mutual-Aid & Social Purpose Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="btn-modal-help-movein"
                onClick={() => onHelpMoveIn(selected.slug)}
                className="px-3.5 py-2 rounded-lg bg-[#16253c] hover:bg-[#203658] border border-amber-400/35 text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Package className="w-3.5 h-3.5" />
                <span>Help Haul Flatpack &amp; Move In</span>
              </button>
              <button
                type="button"
                data-testid="btn-modal-join-study"
                onClick={() => onJoinStudyGroup(selected.slug)}
                className="px-3.5 py-2 rounded-lg bg-[#16253c] hover:bg-[#203658] border border-sky-400/35 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Join Study Group</span>
              </button>
              <button
                type="button"
                data-testid="btn-modal-mutual-aid"
                onClick={() => onContributeMutualAid(selected.slug)}
                className="px-3.5 py-2 rounded-lg bg-[#16253c] hover:bg-[#203658] border border-emerald-400/35 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>Pool Neighborhood Mutual Aid</span>
              </button>
            </div>

            {/* 24-Hour Daily Schedule */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>24-Hour Daily Schedule</span>
              </div>
              <div className="space-y-1.5">
                {selected.schedule.map((block) => {
                  const isCurrent = block.id === selected.activeBlock.id;
                  return (
                    <div
                      key={block.id}
                      className={`px-3 py-2 rounded-xl border text-xs ${
                        isCurrent
                          ? 'bg-amber-500/12 border-amber-400/45 text-white'
                          : 'bg-[#101a2d] border-white/8 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">
                          {isCurrent ? 'Now · ' : ''}
                          {block.title}
                        </span>
                        <span className="font-mono-num text-[11px] text-slate-400 tabular-nums shrink-0">
                          {String(block.startHour).padStart(2, '0')}:00–{String(block.endHour).padStart(2, '0')}:00 · {block.locationName}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{block.detail}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Shared Neighborhood Life Timeline */}
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                <span>Recent Cohort &amp; Mutual-Aid Activity</span>
              </div>
              <div className="space-y-1">
                {life.timeline.slice(0, 5).map((entry) => (
                  <div key={entry.id} className="text-xs text-slate-300 flex gap-2">
                    <span className="font-mono-num text-slate-500 tabular-nums shrink-0">{entry.timeLabel}</span>
                    <span>
                      <strong className="text-slate-100">{entry.personaName}:</strong> {entry.summary}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
