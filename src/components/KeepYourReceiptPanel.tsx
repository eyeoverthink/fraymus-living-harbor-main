import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  DoorOpen,
  Eye,
  KeyRound,
  Moon,
  Receipt,
  Soup,
  Sparkles,
  UserRoundSearch,
  X,
} from 'lucide-react';
import type { KeepYourReceiptSnapshot } from '../game/keepYourReceiptEngine';
import type { ShopType, Stage } from '../shared/firstStreet.ts';
import { BasementScene } from './BasementScene';

interface KeepYourReceiptPanelProps {
  kr: KeepYourReceiptSnapshot;
  cash: number;
  clockTime: string;
  onBuySoup: () => void;
  onTalkTwoPis: () => void;
  onUnlock14First: () => void;
  onInspectWall: () => void;
  onExitBasement: () => void;
  onConfrontCartoonYou: () => void;
  onSimulateTomorrow: () => void;
  onDismissDialogue: () => void;
  onRenameNewcomer: (name: string) => void;
  onExitParallelWorld: () => void;
  /** 14 First Street's stage; while vacant the basement scene leads to the shop choice. */
  firstStreetStage: Stage;
  onStampShopChoice: (shopType: ShopType, shopName: string, contribution: number) => { ok: boolean; error?: string };
}

export function KeepYourReceiptPanel({
  kr,
  cash,
  clockTime,
  onBuySoup,
  onTalkTwoPis,
  onUnlock14First,
  onInspectWall,
  onExitBasement,
  onConfrontCartoonYou,
  onSimulateTomorrow,
  onDismissDialogue,
  onRenameNewcomer,
  onExitParallelWorld,
  firstStreetStage,
  onStampShopChoice,
}: KeepYourReceiptPanelProps) {
  const [sceneOpen, setSceneOpen] = useState(false);
  const leaseOpen = firstStreetStage === 'vacant';
  // The first time the player reaches the basement while 14 First is still for lease, the scene plays.
  useEffect(() => {
    if (kr.inBasement && leaseOpen) setSceneOpen(true);
  }, [kr.inBasement, leaseOpen]);
  const [receiptBookOpen, setReceiptBookOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(kr.newcomerName);

  const forgedCount = kr.receipts.filter((r) => r.issuedBy === 'cartoon_you').length;

  const handleSaveName = () => {
    const clean = nameDraft.trim();
    if (clean) onRenameNewcomer(clean);
    setEditingName(false);
  };

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-5"
      data-testid="keep-receipt-hud"
    >
      {/* Top Row: Left Story & Investigation Deck + Right Receipt Book & Return Controls */}
      <div className="flex items-start justify-between gap-4">
        <section className="pointer-events-auto w-full max-w-[385px] bg-[#0a0d17]/90 backdrop-blur-md border border-white/14 rounded-2xl p-4 shadow-2xl space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-rose-300 tabular-nums">
                <span className="font-semibold">KEEP YOUR RECEIPT</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span data-testid="kr-day-label">Day {kr.dayNumber}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-slate-300">{clockTime}</span>
              </div>
              <h1 className="mt-1 font-display text-base font-bold text-white leading-tight" data-testid="kr-objective-title">
                {kr.objectiveTitle}
              </h1>
            </div>
            <div className="text-right font-mono-num text-xs text-amber-300 tabular-nums shrink-0">
              ${cash}
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {kr.objectiveDetail}
          </p>

          {/* Newcomer Identity & Pocket Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-slate-300">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Newcomer:</span>
              {editingName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSaveName();
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    maxLength={24}
                    aria-label="Newcomer name"
                    className="w-28 px-1.5 py-0.5 rounded bg-slate-900 border border-white/20 text-white text-[11px] focus:outline-none focus:border-amber-400"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(kr.newcomerName);
                    setEditingName(true);
                  }}
                  className="font-semibold text-white underline decoration-white/30 hover:decoration-amber-400 cursor-pointer"
                >
                  {kr.newcomerName}
                </button>
              )}
            </div>

            <div className="font-mono-num tabular-nums text-slate-300">
              <span className={kr.hasKey14 ? 'text-amber-300 font-semibold' : 'text-slate-400'} data-testid="kr-key-status">
                {kr.hasKey14 ? 'Key #14 Ready' : 'No Key Yet'}
              </span>
              <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
              <span>Forged {forgedCount}</span>
              <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
              <span>Caught {kr.confrontations}</span>
            </div>
          </div>

          {/* First Ten Minutes & Cat-and-Mouse Action Grid */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              data-testid="btn-kr-mina-soup"
              onClick={onBuySoup}
              className={`px-2.5 py-2 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                kr.beat === 'ferry_dusk_arrival' || kr.beat === 'mina_soup_and_key'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[#131a2b] hover:bg-[#1c2640] text-slate-100 border-white/12'
              }`}
            >
              <Soup className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Mina’s Soup ($6)</span>
            </button>

            <button
              type="button"
              data-testid="btn-kr-two-pis"
              onClick={onTalkTwoPis}
              className={`px-2.5 py-2 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                kr.beat === 'street_two_pis'
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-[#131a2b] hover:bg-[#1c2640] text-slate-100 border-white/12'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Talk to Cartoon Pi</span>
            </button>

            {kr.inBasement ? (
              <>
                <button
                  type="button"
                  data-testid="btn-kr-inspect-wall"
                  onClick={onInspectWall}
                  className="px-2.5 py-2 rounded-xl border bg-rose-500 hover:bg-rose-400 text-white border-rose-400 text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Inspect Receipt Wall</span>
                </button>
                {leaseOpen && (
                  <button
                    type="button"
                    data-testid="btn-kr-basement-scene"
                    onClick={() => setSceneOpen(true)}
                    className="col-span-2 px-2.5 py-2 rounded-xl border bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400 text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Somebody kept your receipts. Pick the shop.</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="btn-kr-exit-basement"
                  onClick={onExitBasement}
                  className="px-2.5 py-2 rounded-xl border bg-[#131a2b] hover:bg-[#1c2640] text-slate-100 border-white/12 text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Back to First St</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="btn-kr-14-first"
                  onClick={onUnlock14First}
                  className={`px-2.5 py-2 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                    kr.beat === 'unlock_14_first_street'
                      ? 'bg-rose-500 text-white border-rose-400'
                      : 'bg-[#131a2b] hover:bg-[#1c2640] text-slate-100 border-white/12'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {kr.unlocked14FirstStreet ? 'Enter 14 First St' : 'Unlock 14 First St'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="btn-kr-confront"
                  onClick={onConfrontCartoonYou}
                  className="px-2.5 py-2 rounded-xl border bg-[#131a2b] hover:bg-[#23192c] text-rose-200 border-rose-400/30 text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <UserRoundSearch className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Hunt Cartoon You</span>
                </button>
              </>
            )}

            <button
              type="button"
              data-testid="btn-kr-sleep-away"
              onClick={onSimulateTomorrow}
              className="col-span-2 px-3 py-2 rounded-xl border bg-[#121a2d] hover:bg-[#1a2640] text-amber-200 border-amber-400/30 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              <span>Sleep to Tomorrow (Let AI Play Cartoon You While Away)</span>
            </button>
          </div>

          {/* Live AI Cartoon You Radar Line */}
          <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2 pt-1 border-t border-white/8 tabular-nums">
            <span className="truncate">
              Other You: <strong className="text-rose-300">{kr.cartoonYou.mode.replace(/_/g, ' ')}</strong>
            </span>
            <span className="font-mono-num shrink-0">
              {kr.inBasement ? 'Upstairs' : `${kr.cartoonYou.lastSpottedDist.toFixed(1)}m`}
            </span>
          </div>
        </section>

        {/* Top-Right Compact Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="btn-kr-receipt-book"
            onClick={() => setReceiptBookOpen((v) => !v)}
            aria-expanded={receiptBookOpen}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              receiptBookOpen
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-[#0a0d17]/90 border-white/14 text-slate-100 hover:bg-[#161e31]'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span className="tabular-nums">Receipts ({kr.receipts.length})</span>
          </button>

          <button
            type="button"
            data-testid="btn-kr-exit-world"
            onClick={onExitParallelWorld}
            className="px-3.5 py-2.5 rounded-xl border bg-[#0a0d17]/90 hover:bg-[#161e31] border-white/14 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Harborblock</span>
          </button>
        </div>
      </div>

      {/* Right-Edge Collapsible Thermal Receipt Book */}
      {receiptBookOpen && (
        <aside
          data-testid="kr-receipt-book"
          aria-label="Pocket thermal receipts in your name"
          className="pointer-events-auto fixed top-20 right-4 sm:right-5 bottom-5 z-30 w-[340px] max-w-[calc(100vw-2rem)] overflow-y-auto bg-[#0a0d17]/95 backdrop-blur-md border border-white/14 rounded-2xl p-4 shadow-2xl space-y-3"
        >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-white">
                  Thermal Receipts in Your Name
                </h2>
                <p className="text-[11px] text-slate-400">
                  Mina’s spindle &amp; 14 First Street wall stay synced
                </p>
              </div>
              <button
                type="button"
                aria-label="Close receipt book"
                onClick={() => setReceiptBookOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {kr.awayDiscoveries.length > 0 && (
              <div className="bg-rose-950/50 border border-rose-400/25 rounded-xl p-2.5 space-y-1">
                <div className="text-[11px] font-semibold text-rose-200">
                  While You Were Away
                </div>
                {kr.awayDiscoveries.slice(0, 3).map((d, idx) => (
                  <p key={idx} className="text-[11px] text-rose-100/90 leading-snug">
                    {d}
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {kr.receipts.map((r) => {
                const forged = r.issuedBy === 'cartoon_you';
                return (
                  <div
                    key={r.id}
                    className={`rounded-lg p-3 font-mono-num text-[11px] shadow-md border-l-4 ${
                      forged
                        ? 'bg-[#fef6dc] text-slate-900 border-l-rose-600'
                        : 'bg-[#f8fafc] text-slate-900 border-l-teal-600'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-slate-950">
                      <span className="truncate">{r.shopName}</span>
                      <span className="tabular-nums">${r.amount}.00</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-600">
                      BILLED TO: {r.billedTo} · DAY {r.dayNumber} · {r.timeLabel}
                    </div>
                    <div className="mt-1 font-semibold text-slate-900">{r.item}</div>
                    <p className="mt-1 text-[10px] text-slate-700 leading-snug font-sans">
                      {r.note}
                    </p>
                    <div
                      className={`mt-1.5 text-[10px] font-bold tracking-wide ${
                        forged ? 'text-rose-700' : 'text-teal-700'
                      }`}
                    >
                      {forged ? 'FORGED BY CARTOON YOU' : 'SIGNED BY YOU'}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
      )}

      {/* Bottom Center: Atmospheric Story Dialogue Card */}
      <div className="flex justify-center">
        {sceneOpen ? (
          <BasementScene onStamp={onStampShopChoice} onClose={() => setSceneOpen(false)} cash={cash} />
        ) : kr.activeDialogue && (
          <div
            data-testid="kr-dialogue-card"
            className="pointer-events-auto w-full max-w-2xl bg-[#0a0d17]/94 backdrop-blur-md border border-white/18 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-mono-num font-bold tracking-wide text-amber-300">
                {kr.activeDialogue.speaker}
              </div>
              <button
                type="button"
                aria-label="Close dialogue"
                onClick={onDismissDialogue}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {kr.activeDialogue.lines.map((line, i) => (
                <p key={i} className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                  {line}
                </p>
              ))}
            </div>
            <div className="pt-1 flex items-center justify-end gap-2">
              <button
                type="button"
                data-testid="btn-kr-dialogue-ok"
                onClick={onDismissDialogue}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer transition-colors"
              >
                {kr.activeDialogue.actionLabel ?? 'Continue'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
