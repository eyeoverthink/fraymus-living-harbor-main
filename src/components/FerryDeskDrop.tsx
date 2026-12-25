import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Stamp, X } from 'lucide-react';
import { FERRY_DESK_DROP } from '../shared/keepYourReceiptCopy.ts';
import type { PhotoBlueprint } from '../shared/photoBlueprint.ts';

// Ferry Desk photo drop: the photo is read into a blueprint in the browser and then let go.
// Only the blueprint (and its kiosk thing) is kept; the file itself is never stored or sent.

interface FerryDeskDropProps {
  readPhoto: (file: File) => Promise<{ ok: true; blueprint: PhotoBlueprint } | { ok: false; error: string }>;
  stampBlueprint: (bp: PhotoBlueprint) => Promise<boolean>;
  onClose: () => void;
  /** After the stamp: go and look at it on the shore. */
  onSee?: () => void;
  /** A photo dropped on the city itself, read as soon as the desk opens. */
  initialFile?: File | null;
}

export function FerryDeskDrop({ readPhoto, stampBlueprint, onClose, onSee, initialFile }: FerryDeskDropProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [blueprint, setBlueprint] = useState<PhotoBlueprint | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stamped, setStamped] = useState(false);

  const take = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setStamped(false);
    const result = await readPhoto(file);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = '';
    if (result.ok) setBlueprint(result.blueprint);
    else {
      setBlueprint(null);
      setError(result.error);
    }
  };

  useEffect(() => {
    if (initialFile) void take(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const stamp = async () => {
    if (!blueprint) return;
    setBusy(true);
    try {
      setStamped(await stampBlueprint(blueprint));
    } catch {
      setError(FERRY_DESK_DROP.errors.unreadable);
    }
    setBusy(false);
  };

  const parts = blueprint
    ? Object.entries(
        blueprint.parts.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.kind]: (acc[p.kind] ?? 0) + 1 }), {}),
      )
    : [];

  return (
    <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4" data-testid="ferry-desk-drop">
      <section
        role="dialog"
        aria-label={FERRY_DESK_DROP.title}
        className="w-full max-w-md bg-[#0b1220] border border-white/15 rounded-2xl p-5 shadow-2xl space-y-3 text-slate-100"
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void take(e.dataTransfer.files?.[0]);
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono-num text-teal-300">FERRY DESK · CH 08</div>
            <h2 className="font-display text-lg font-bold text-white">{FERRY_DESK_DROP.title}</h2>
          </div>
          <button type="button" aria-label="Close the Ferry Desk" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-300">{FERRY_DESK_DROP.body}</p>

        <button
          type="button"
          data-testid="ferry-desk-dropzone"
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-xl border-2 border-dashed border-teal-400/40 hover:border-teal-300 bg-[#0f1a2c] py-6 flex flex-col items-center gap-2 text-sm text-teal-100 cursor-pointer"
        >
          <ImagePlus className="w-6 h-6" />
          {busy ? 'Reading...' : FERRY_DESK_DROP.dropLabel}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void take(e.target.files?.[0])}
        />
        <p className="text-[11px] text-slate-400">{FERRY_DESK_DROP.privacy}</p>

        {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}

        {blueprint && (
          <div className="rounded-xl border border-white/12 bg-[#0f1a2c] p-3 space-y-2" data-testid="ferry-desk-preview">
            <div className="text-xs font-semibold text-slate-200">{FERRY_DESK_DROP.previewTitle}</div>
            <div className="text-sm font-bold text-white">{blueprint.name}</div>
            <div className="flex gap-1.5">
              {Object.entries(blueprint.palette).map(([k, color]) => (
                <div key={k} className="flex flex-col items-center gap-0.5">
                  <span className="w-8 h-8 rounded-md border border-white/20" style={{ background: color }} />
                  <span className="text-[10px] text-slate-400">{k}</span>
                </div>
              ))}
            </div>
            <ul className="text-[11px] text-slate-300 flex flex-wrap gap-x-3">
              {parts.map(([kind, n]) => (
                <li key={kind}>{n} {kind}{n > 1 ? 's' : ''}</li>
              ))}
              <li>mountain {blueprint.terrain.mountainHeightM} m</li>
            </ul>
            {stamped ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-teal-200" data-testid="ferry-desk-stamped">{FERRY_DESK_DROP.stamped}</p>
                {onSee && (
                  <button
                    type="button"
                    data-testid="btn-ferry-desk-see"
                    onClick={onSee}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {FERRY_DESK_DROP.see}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => inputRef.current?.click()} className="px-3 py-1.5 rounded-lg bg-[#131f33] border border-white/12 text-xs cursor-pointer">
                  {FERRY_DESK_DROP.retry}
                </button>
                <button
                  type="button"
                  data-testid="btn-ferry-desk-stamp"
                  disabled={busy}
                  onClick={() => void stamp()}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Stamp className="w-3.5 h-3.5" />
                  {FERRY_DESK_DROP.stamp}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
