import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  onExportSaveJson: () => void;
  onImportSaveJson: (raw: string) => boolean;
  onReset: () => void;
  onTitle: () => void;
}

export function PauseModal({
  hud,
  onResume,
  onSave,
  onLoad,
  onExportSaveJson,
  onImportSaveJson,
  onReset,
  onTitle,
}: PauseModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [transferStatus, setTransferStatus] = useState<string | null>(null);

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const ok = onImportSaveJson(text);
      setTransferStatus(
        ok
          ? `Imported ${file.name} cleanly — city & SceneOps restored!`
          : 'Rejected save file — expected a valid Harborblock .json save.',
      );
    } catch {
      setTransferStatus('Could not read save file.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 bg-[#080d16]/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-md bg-[#101929] border border-white/14 rounded-2xl p-6 shadow-2xl">
        <h2 id="pause-title" className="font-display text-2xl font-bold text-white">
          City Paused
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Save locally or export a portable UTF-8 JSON snapshot for Mac ↔ Windows handoff.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="bg-[#162133] rounded-xl p-3 text-center">
            <div className="text-[11px] text-slate-400">Cash</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-emerald-300 tabular-nums">
              ${hud.cash}
            </div>
          </div>
          <div className="bg-[#162133] rounded-xl p-3 text-center">
            <div className="text-[11px] text-slate-400">Citizens</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-slate-100 tabular-nums">
              {hud.population}
            </div>
          </div>
          <div className="bg-[#162133] rounded-xl p-3 text-center">
            <div className="text-[11px] text-slate-400">Shops</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-amber-300 tabular-nums">
              {hud.shopCount}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
          >
            Resume City
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSave}
              className="py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm cursor-pointer"
            >
              Save City
            </button>
            <button
              type="button"
              onClick={onLoad}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-white/10 cursor-pointer"
            >
              Load Saved
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="btn-export-save-json"
              onClick={() => {
                onExportSaveJson();
                setTransferStatus('Downloaded portable Harborblock .json save file.');
              }}
              className="py-2 rounded-xl bg-[#16253c] hover:bg-[#1e3352] text-sky-200 font-semibold text-xs border border-sky-400/30 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Save (.json)
            </button>
            <button
              type="button"
              data-testid="btn-import-save-json"
              onClick={() => fileInputRef.current?.click()}
              className="py-2 rounded-xl bg-[#16253c] hover:bg-[#1e3352] text-emerald-200 font-semibold text-xs border border-emerald-400/30 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Save (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                void handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {transferStatus && (
            <p className="text-xs text-sky-200 text-center" data-testid="save-transfer-status">
              {transferStatus}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2 mt-1">
            <button
              type="button"
              onClick={onReset}
              className="py-2 rounded-xl bg-slate-900 hover:bg-rose-950/80 text-rose-300 text-xs font-medium border border-rose-500/25 cursor-pointer"
            >
              Reset Starter City
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-medium border border-white/10 cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
