import { useEffect, useRef, useState } from 'react';
import { Anchor, CheckCircle2, Clock } from 'lucide-react';
import type { PierDepartureRow, PierBoardStatus } from '../game/chronosFerry';

const FLAP_DRUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:- ';

interface SplitFlapTextProps {
  text: string;
  length: number;
  tone?: 'amber' | 'white' | 'cyan' | 'emerald' | 'rose';
}

/**
 * Mechanical Solari Split-Flap character strip.
 * Whenever any character position changes, only those flap tiles step rapidly
 * through 3 intermediate drum glyphs to emulate mechanical split-flap clatter.
 */
export function SplitFlapText({ text, length, tone = 'amber' }: SplitFlapTextProps) {
  const paddedTarget = text.toUpperCase().padEnd(length, ' ').slice(0, length);
  const [displayed, setDisplayed] = useState(paddedTarget);
  const [flippingMask, setFlippingMask] = useState<boolean[]>(() => Array(length).fill(false));
  const prevTargetRef = useRef(paddedTarget);

  useEffect(() => {
    if (paddedTarget === prevTargetRef.current) return;
    const prev = prevTargetRef.current;
    prevTargetRef.current = paddedTarget;

    const changedIndices: number[] = [];
    for (let i = 0; i < length; i++) {
      if (prev[i] !== paddedTarget[i]) changedIndices.push(i);
    }
    if (changedIndices.length === 0) return;

    const timers: number[] = [];
    const steps = 3;
    for (let step = 1; step <= steps; step++) {
      const id = window.setTimeout(() => {
        setDisplayed(() => {
          const chars = paddedTarget.split('');
          for (const idx of changedIndices) {
            if (step < steps) {
              const targetCode = Math.max(0, FLAP_DRUM.indexOf(paddedTarget[idx]));
              chars[idx] = FLAP_DRUM[(targetCode + step * 5 + idx) % FLAP_DRUM.length];
            }
          }
          return chars.join('');
        });
        setFlippingMask(
          Array.from({ length }, (_, idx) => step < steps && changedIndices.includes(idx)),
        );
      }, step * 45);
      timers.push(id);
    }
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [paddedTarget, length]);

  const toneClass =
    tone === 'emerald'
      ? 'text-emerald-300'
      : tone === 'rose'
        ? 'text-rose-300'
        : tone === 'cyan'
          ? 'text-cyan-300'
          : tone === 'white'
            ? 'text-slate-100'
            : 'text-amber-300';

  return (
    <span className="inline-flex items-center gap-[1.5px] font-mono-num select-none">
      {displayed.split('').map((ch, i) => (
        <span
          key={i}
          className={`relative inline-flex items-center justify-center w-[13px] h-[20px] rounded-[2px] bg-[#070b13] border border-white/12 text-[11px] font-bold leading-none transition-transform duration-75 ${toneClass} ${
            flippingMask[i] ? 'scale-y-75 border-amber-400/60' : 'scale-y-100'
          }`}
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 h-[1px] bg-black/70 pointer-events-none"
          />
          {ch === ' ' ? '\u00A0' : ch}
        </span>
      ))}
    </span>
  );
}

function statusTone(status: PierBoardStatus): 'emerald' | 'rose' | 'cyan' | 'amber' {
  if (status === 'BOARDING') return 'emerald';
  if (status === 'DEPARTED') return 'rose';
  if (status === 'ARRIVING') return 'amber';
  return 'cyan';
}

interface PierSplitFlapBoardProps {
  rows: PierDepartureRow[];
  formattedTime: string;
  isLiveMode: boolean;
  compact?: boolean;
  onToggleClockMode?: () => void;
  onVisitPier?: () => void;
}

/**
 * Readable Mechanical Split-Flap Departure Board for Harborblock Pier 1 & Transit Terminal.
 */
export function PierSplitFlapBoard({
  rows,
  formattedTime,
  isLiveMode,
  compact = false,
  onToggleClockMode,
  onVisitPier,
}: PierSplitFlapBoardProps) {
  return (
    <div
      className="bg-[#090e18] border-2 border-amber-400/50 rounded-xl p-3 sm:p-4 shadow-2xl space-y-2.5"
      data-testid="pier-split-flap-board"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Anchor className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="font-mono-num text-xs font-bold tracking-widest uppercase text-amber-300">
            PIER 1 · HARBOR FERRY SPLIT-FLAP BOARD
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-white">
            <Clock className="w-3.5 h-3.5 text-cyan-300" />
            <SplitFlapText text={formattedTime} length={5} tone="white" />
          </div>
          {onToggleClockMode && (
            <button
              type="button"
              onClick={onToggleClockMode}
              className={`px-2 py-0.5 rounded text-[10px] font-mono-num font-bold border cursor-pointer ${
                isLiveMode
                  ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                  : 'bg-[#142034] border-cyan-400/45 text-cyan-200 hover:bg-[#1b2c47]'
              }`}
            >
              {isLiveMode ? 'LIVE 1:1' : 'FAST 24X'}
            </button>
          )}
          {onVisitPier && (
            <button
              type="button"
              data-testid="btn-visit-ferry-pier"
              onClick={onVisitPier}
              className="px-2.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[10px] cursor-pointer"
            >
              View 3D Pier Sign
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5 overflow-x-auto">
        {rows.map((row) => (
          <div
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#101827] border border-white/10 min-w-[440px]"
          >
            <div className="flex items-center gap-2">
              <SplitFlapText text={row.routeName} length={14} tone="amber" />
              {!compact && <SplitFlapText text={row.destination} length={19} tone="white" />}
            </div>

            <div className="flex items-center gap-2">
              <SplitFlapText text={row.scheduledTime} length={5} tone="white" />
              <SplitFlapText
                text={row.countdownMinutes <= 0 ? 'NOW' : `${row.countdownMinutes}M`}
                length={3}
                tone="cyan"
              />
              <SplitFlapText text={row.status} length={8} tone={statusTone(row.status)} />
            </div>
          </div>
        ))}
      </div>

      {!compact && (
        <div className="pt-1 flex items-center justify-between text-[10px] font-mono-num text-slate-400">
          <span className="flex items-center gap-1 text-emerald-300/90">
            <CheckCircle2 className="w-3 h-3" />
            Pure f(minuteOfDay) Timetable · 30-Min Headway
          </span>
          <span>Harborblock Transit · Synchronized Across All Tabs</span>
        </div>
      )}
    </div>
  );
}
