import { useState } from 'react';
import { Stamp, X } from 'lucide-react';
import { AFTER_STAMP, BASEMENT_SCENE, SHOP_CHOICE } from '../shared/keepYourReceiptCopy.ts';
import type { ShopType } from '../shared/firstStreet.ts';

// The Keep Your Receipt basement scene: five beats, then the shop choice cards, then the stamp.
// Words come from keepYourReceiptCopy.ts; the choice goes back through onStamp to the ledger.

interface BasementSceneProps {
  onStamp: (shopType: ShopType, shopName: string, contribution: number) => { ok: boolean; error?: string };
  onClose: () => void;
  /** The last beat happens on the street, in front of the lease sign. */
  onGoUpstairs: () => void;
  /** Already upstairs: only the shop choice is left. */
  startUpstairs: boolean;
  /** The player's real credits: contributions they cannot cover are refused here and in the hook. */
  cash: number;
}

type Step = { kind: 'beat'; index: number } | { kind: 'choice' } | { kind: 'stamped' };

export function BasementScene({ onStamp, onClose, onGoUpstairs, startUpstairs, cash }: BasementSceneProps) {
  const [step, setStep] = useState<Step>({ kind: 'beat', index: startUpstairs ? BASEMENT_SCENE.length - 1 : 0 });
  const [shopType, setShopType] = useState<ShopType | null>(null);
  const [shopName, setShopName] = useState('');
  const [contribution, setContribution] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const card = SHOP_CHOICE.cards.find((c) => c.type === shopType) ?? null;

  const nextBeat = (from: number) => {
    if (from + 1 === BASEMENT_SCENE.length - 1) onGoUpstairs();
    setStep({ kind: 'beat', index: from + 1 });
  };

  const pickCard = (type: ShopType) => {
    const c = SHOP_CHOICE.cards.find((x) => x.type === type)!;
    setShopType(type);
    setShopName(c.names[0]);
    setStep({ kind: 'choice' });
  };

  return (
    <div
      data-testid="kr-basement-scene"
      className="pointer-events-auto w-full max-w-2xl max-h-[calc(100dvh-8rem)] overflow-y-auto bg-[#0a0d17]/95 backdrop-blur-md border border-rose-400/30 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-mono-num font-bold tracking-wide text-rose-300">
          {step.kind !== 'beat' ? SHOP_CHOICE.eyebrow : step.index < BASEMENT_SCENE.length - 1 ? '14 FIRST STREET, BASEMENT' : '14 FIRST STREET, UPSTAIRS'}
        </div>
        <button
          type="button"
          aria-label="Close the basement scene"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {step.kind === 'beat' && (() => {
        const beat = BASEMENT_SCENE[step.index];
        const last = step.index === BASEMENT_SCENE.length - 1;
        return (
          <>
            <h2 className="font-display text-base sm:text-lg font-bold text-white" data-testid="kr-beat-caption">
              {beat.caption}
            </h2>
            <div className="space-y-1.5">
              {beat.lines.map((line, i) => (
                <p key={i} className="text-xs sm:text-sm text-slate-100 leading-relaxed">{line}</p>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <span className="mr-auto text-[10px] font-mono-num text-slate-500" data-testid="kr-beat-counter">
                {step.index + 1} of {BASEMENT_SCENE.length}
              </span>
              {beat.choices.map((choice, i) => {
                const type = last ? SHOP_CHOICE.cards[i]?.type : undefined;
                return (
                  <button
                    key={i}
                    type="button"
                    data-testid={`btn-kr-beat-choice-${i}`}
                    onClick={() => (type ? pickCard(type as ShopType) : nextBeat(step.index))}
                    className="px-3.5 py-2 rounded-xl bg-[#131a2b] hover:bg-[#1c2640] border border-white/14 text-slate-100 text-xs font-semibold cursor-pointer"
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          </>
        );
      })()}

      {step.kind === 'choice' && (
        <>
          <h2 className="font-display text-base sm:text-lg font-bold text-white">{SHOP_CHOICE.title}</h2>
          <p className="text-xs sm:text-sm text-slate-300">{SHOP_CHOICE.body}</p>
          <p className="text-[11px] text-amber-200">{SHOP_CHOICE.leaseLine}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {SHOP_CHOICE.cards.map((c) => {
              const active = c.type === shopType;
              return (
                <button
                  key={c.type}
                  type="button"
                  data-testid={`btn-kr-shop-${c.type}`}
                  aria-pressed={active}
                  onClick={() => pickCard(c.type as ShopType)}
                  className={`text-left rounded-xl border p-3 space-y-1 cursor-pointer transition-colors ${
                    active ? 'bg-rose-500/20 border-rose-400' : 'bg-[#121a2d] border-white/12 hover:bg-[#1a2640]'
                  }`}
                >
                  <div className="text-sm font-bold text-white">{c.title}</div>
                  <div className="text-[11px] text-rose-200">{c.pushedBy}</div>
                  <div className="text-[11px] text-slate-300">{c.tagline}</div>
                  <div className="text-[11px] text-amber-200">{c.sells}</div>
                  <div className="text-[11px] text-slate-400">{c.promise} {c.risk}</div>
                </button>
              );
            })}
          </div>
          {card && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Shop name">
              {card.names.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === shopName}
                  onClick={() => setShopName(n)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer ${
                    n === shopName ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold' : 'bg-[#131f33] text-slate-200 border-white/10'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-200">{SHOP_CHOICE.contributionTitle}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SHOP_CHOICE.contributions.map((c) => (
                <button
                  key={c.amount}
                  type="button"
                  data-testid={`btn-kr-contribute-${c.amount}`}
                  aria-pressed={contribution === c.amount}
                  disabled={c.amount > cash}
                  title={c.amount > cash ? `You have ${Math.floor(cash)} credits.` : undefined}
                  onClick={() => {
                    setContribution(c.amount);
                    setError(null);
                  }}
                  className={`text-left rounded-xl border p-2.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    contribution === c.amount ? 'bg-teal-500/20 border-teal-400' : 'bg-[#121a2d] border-white/12 hover:bg-[#1a2640]'
                  }`}
                >
                  <div className="text-xs font-bold text-white">{c.label}</div>
                  <div className="text-[11px] text-slate-400">{c.note}</div>
                </button>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-slate-400">You have {Math.floor(cash)} credits.</p>
          {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#131a2b] border border-white/14 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              {SHOP_CHOICE.back}
            </button>
            <button
              type="button"
              data-testid="btn-kr-stamp-choice"
              disabled={!shopType || contribution === null}
              onClick={() => {
                if (!shopType || contribution === null) return;
                const r = onStamp(shopType, shopName, contribution);
                if (r.ok) setStep({ kind: 'stamped' });
                else setError(r.error ?? 'That did not stamp. Try again.');
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Stamp className="w-3.5 h-3.5" />
              {SHOP_CHOICE.confirm}
            </button>
          </div>
        </>
      )}

      {step.kind === 'stamped' && (
        <>
          <h2 className="font-display text-base font-bold text-white">{SHOP_CHOICE.afterChoice}</h2>
          <div className="space-y-1.5">
            {AFTER_STAMP.map((line, i) => (
              <p key={i} className="text-xs sm:text-sm text-slate-100">{line}</p>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              Continue
            </button>
          </div>
        </>
      )}
    </div>
  );
}
