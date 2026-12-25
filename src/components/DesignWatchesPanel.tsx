// src/components/DesignWatchesPanel.tsx
// Author: Fraymus / Harborblock Design Watch System
// Provides a live dashboard inspecting imported GLB, Blender, and architectural assets, polygon budgets, SHA-256 digests, and slot promotions.

import { useRef, useState } from 'react';
import { Box, CheckCircle2, ShieldCheck, Trash2, Eye, X, Download } from 'lucide-react';
import type { DesignWatchItem, DesignWatchStatus } from '../shared/designWatches';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface DesignWatchesPanelProps {
  watches: DesignWatchItem[];
  onClose: () => void;
  onUpdateStatus: (id: string, status: DesignWatchStatus) => void;
  onPromote: (id: string, revision: number) => void;
  onRemove: (id: string) => void;
  currentRevision: number;
}

export function DesignWatchesPanel({
  watches,
  onClose,
  onUpdateStatus,
  onPromote,
  onRemove,
  currentRevision,
}: DesignWatchesPanelProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [filterSlot, setFilterSlot] = useState<string>('all');
  useModalFocusTrap(true, dialogRef, onClose);

  const filtered = watches.filter((w) => filterSlot === 'all' || w.slot === filterSlot);
  const totalTris = watches.reduce((sum, w) => sum + w.triangleCount, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080d16]/82 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="design-watches-title"
      data-testid="design-watches-modal"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-2xl bg-[#101929] border border-white/16 rounded-2xl p-6 shadow-2xl max-h-[88vh] overflow-y-auto outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="design-watches-title" className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Eye className="w-5 h-5 text-teal-400" />
              <span>Design Watches &amp; Architecture Registry</span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Monitoring {watches.length} staged/promoted GLB &amp; Blender models · Total Polygon Budget: {totalTris.toLocaleString()} tris (Manifest Rev #{currentRevision}).
            </p>
          </div>
          <button
            type="button"
            aria-label="Close design watches panel"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-b border-white/10 pb-3">
          {['all', 'lighthouse', 'boat', 'tree', 'prop', 'architecture'].map((slotKey) => (
            <button
              key={slotKey}
              type="button"
              onClick={() => setFilterSlot(slotKey)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer transition-colors ${
                filterSlot === slotKey
                  ? 'bg-teal-500 text-slate-950 font-bold'
                  : 'bg-[#162133] hover:bg-[#1f2d47] text-slate-300 border border-white/10'
              }`}
            >
              {slotKey}
            </button>
          ))}
        </div>

        {/* Watches List */}
        <div className="mt-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No architectural assets currently populated under this watch filter. Drop a GLB or Blender model into the studio to initialize a design watch.
            </div>
          ) : (
            filtered.map((w) => (
              <div
                key={w.id}
                className="bg-[#162133] border border-white/10 rounded-xl p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2.5">
                    <Box className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate flex items-center gap-2">
                        <span>{w.name}</span>
                        <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-slate-900 text-teal-300">
                          {w.status}
                        </span>
                        <span className="text-[10px] font-mono-num text-slate-400">
                          Rev #{w.revision}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-num mt-0.5">
                        Slot: <strong className="text-slate-200">{w.slot}</strong> · File: <strong className="text-slate-200 uppercase">{w.fileType}</strong> · {w.triangleCount.toLocaleString()} tris · Size: {w.dimensions.width}×{w.dimensions.height}×{w.dimensions.depth}m
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono-num truncate mt-0.5">
                        SHA-256: {w.sha256}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`Remove watch for ${w.name}`}
                    onClick={() => onRemove(w.id)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-rose-300 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/8">
                  {w.status === 'staged' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(w.id, 'verified')}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Verify Watch
                    </button>
                  )}
                  {w.status !== 'approved' && w.status !== 'promoted' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(w.id, 'approved')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldCheck className="w-3 h-3" />
                      Approve Design
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onPromote(w.id, currentRevision)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                  >
                    Promote to World Rev #{currentRevision}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
