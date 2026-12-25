// src/components/GlbImportModal.tsx
import { useRef, useState } from 'react';
import { Box, CheckCircle2, Download, RotateCcw, ShieldCheck, Trash2, Upload, X, Eye } from 'lucide-react';
import type { CustomGlbAssetSummary, ExportedGlbSummary } from '../game/types';
import type { ExportedGlbPropArtifact, GlbOverrideSlot, LoadedGlbAsset } from '../game/glbLoader';
import type { AssetStatus, SceneManifestStoreState } from '../game/assetContract';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { globalDesignWatchRegistry } from '../shared/designWatches';
import { DesignWatchesPanel } from './DesignWatchesPanel';

interface GlbImportModalProps {
  assets: CustomGlbAssetSummary[];
  activeGlbPropId: string | null;
  sceneManifest: SceneManifestStoreState;
  lastExportedGlb: ExportedGlbSummary | null;
  onImport: (
    file: File,
    slot: GlbOverrideSlot,
    tripoFix: boolean,
    expectedSha256?: string,
  ) => Promise<LoadedGlbAsset | undefined>;
  onMarkStatus: (
    assetId: string,
    status: Extract<AssetStatus, 'verified' | 'approved' | 'retired'>,
  ) => { ok: boolean; error?: string };
  onPromoteSlot: (
    assetId: string,
    expectedRevision: number,
  ) => { ok: boolean; revision?: number; error?: string };
  onRollbackManifest: () => { ok: boolean; revision?: number; error?: string };
  onExportPropGlb: (kind: 'lighthouse' | 'boat' | 'tree') => Promise<ExportedGlbPropArtifact | undefined>;
  onSelectProp: (assetId: string) => void;
  onRemoveAsset: (assetId: string) => void;
  onClose: () => void;
  onSaveShops: () => void;
}

const SLOTS: Array<{ id: GlbOverrideSlot; label: string; desc: string }> = [
  { id: 'lighthouse', label: 'Lighthouse Mesh (10.5m Height)', desc: 'Swaps meshSlot only; beacon rig preserved' },
  { id: 'boat', label: 'Boat Mesh (3.4m Max)', desc: 'Replaces harbor boats after approval' },
  { id: 'tree', label: 'Tree Mesh (4.2m Height)', desc: 'Replaces island trees after approval' },
  { id: 'prop', label: 'Custom Prop (4.0m Max)', desc: 'Place anywhere on the diorama' },
];

export function GlbImportModal({
  assets,
  activeGlbPropId,
  sceneManifest,
  lastExportedGlb,
  onImport,
  onMarkStatus,
  onPromoteSlot,
  onRollbackManifest,
  onExportPropGlb,
  onSelectProp,
  onRemoveAsset,
  onClose,
  onSaveShops,
}: GlbImportModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [slot, setSlot] = useState<GlbOverrideSlot>('lighthouse');
  const [tripoFix, setTripoFix] = useState(true);
  const [expectedSha, setExpectedSha] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [designWatchesOpen, setDesignWatchesOpen] = useState(false);
  const [, setWatchRefresh] = useState(0);

  useModalFocusTrap(true, dialogRef, onClose);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (!/\.(glb|gltf|blend|json)$/i.test(file.name)) {
      setError('Choose a self-contained .glb or .gltf model, or a .json thing from the makers or island.');
      return;
    }
    if (/\.blend$/i.test(file.name)) {
      setError('A browser cannot open a .blend file. In Blender choose File, Export, glTF 2.0 (.glb), then drop that file here.');
      return;
    }
    setError(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const asset = await onImport(file, slot, tripoFix, expectedSha.trim() || undefined);

      // The watch shows what the loader measured in this very file.
      if (asset) {
        globalDesignWatchRegistry.registerWatch({
          assetId: asset.id,
          name: file.name,
          fileType: /\.json$/i.test(file.name) ? 'json' : /\.gltf$/i.test(file.name) ? 'gltf' : 'glb',
          slot: asset.slot,
          triangleCount: asset.triangleCount,
          sha256: asset.sha256,
          status: 'staged',
          revision: sceneManifest.current.revision,
          dimensions: {
            width: Math.round(asset.finalDimensions.x * 100) / 100,
            height: Math.round(asset.finalDimensions.y * 100) / 100,
            depth: Math.round(asset.finalDimensions.z * 100) / 100,
          },
          sourceUri: file.name,
        });
      }
      setWatchRefresh((v) => v + 1);

      setStatusMsg(
        /\.json$/i.test(file.name)
          ? `"${file.name}" is in the city. Close this window and click the island to place more.`
          : `Staged "${file.name}" after its checks. It is on the watch list.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This file did not pass the model checks.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportLighthouse = async () => {
    setExporting(true);
    setError(null);
    try {
      const artifact = await onExportPropGlb('lighthouse');
      if (artifact && typeof window !== 'undefined') {
        const blob = new Blob([artifact.bytes as unknown as BlobPart], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = artifact.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatusMsg(
          `Exported ${artifact.fileName} (sha256 ${artifact.sha256.slice(0, 12)}…, approved: false — export is not approval).`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export procedural GLB.');
    } finally {
      setExporting(false);
    }
  };

  const allWatches = globalDesignWatchRegistry.getAllWatches();

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-[#080d16]/78 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="glb-modal-title"
        data-testid="glb-import-modal"
      >
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="w-full max-w-xl bg-[#101929] border border-white/14 rounded-2xl p-6 shadow-2xl max-h-[88vh] overflow-y-auto outline-none"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="glb-modal-title" className="font-display text-xl font-bold text-white flex items-center gap-2">
                <span>3D Models &amp; Design Watches</span>
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Bring in a .glb or .gltf model, exported from Blender or any other tool. Each file is checked and measured before it can stand in the city.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDesignWatchesOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/40 text-teal-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Watches ({allWatches.length})</span>
              </button>
              <button
                type="button"
                aria-label="Close 3D asset studio"
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Target Slot Selection */}
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-300 mb-2">Assign Tandem Contract Role</div>
            <div className="grid grid-cols-2 gap-2">
              {SLOTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSlot(item.id)}
                  className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    slot === item.id
                      ? 'bg-teal-500/20 border-teal-400 text-white'
                      : 'bg-[#162133] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold">{item.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Optional Expected SHA-256 Digest + TripoSR Orientation Fix */}
          <div className="mt-4 space-y-2.5">
            <div>
              <label
                htmlFor="glb-expected-sha"
                className="block text-[11px] font-semibold text-slate-300 mb-1"
              >
                Expected SHA-256 Digest (optional pin — mismatches are rejected)
              </label>
              <input
                id="glb-expected-sha"
                type="text"
                value={expectedSha}
                onChange={(e) => setExpectedSha(e.target.value)}
                placeholder="Optional 64-char hex SHA-256 digest..."
                className="w-full px-3 py-1.5 rounded-lg bg-[#0b1320] border border-white/12 font-mono-num text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={tripoFix}
                onChange={(e) => setTripoFix(e.target.checked)}
                className="w-4 h-4 accent-amber-500 rounded"
              />
              <span>
                Apply TripoSR orientation fix (<code className="font-mono-num text-amber-300">rotation.x = -90°</code>)
              </span>
            </label>
          </div>

          {/* File Dropzone / Picker + Procedural GLTFExporter */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFile(e.dataTransfer.files[0]);
            }}
            className="mt-4 border border-dashed border-amber-400/45 bg-[#162133]/80 rounded-xl p-4 text-center"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".glb,.gltf,.blend,.json"
              aria-label="Choose a .glb or .gltf model, or a .json thing"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Upload className="w-5 h-5 text-amber-400 mx-auto" />
            <p className="mt-1.5 text-xs text-slate-200">
              Drop a <strong className="text-white">.glb</strong> or <strong className="text-white">.gltf</strong> file here. From Blender: File, Export, glTF 2.0.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 text-slate-950 font-display font-bold text-xs cursor-pointer"
              >
                {loading ? 'Opening…' : 'Choose a 3D model'}
              </button>
              <button
                type="button"
                onClick={onSaveShops}
                data-testid="btn-save-shops"
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer"
              >
                Save my shops for the other worlds
              </button>
              <button
                type="button"
                disabled={exporting}
                data-testid="btn-modal-export-lighthouse"
                onClick={() => void handleExportLighthouse()}
                className="px-3.5 py-2 rounded-xl bg-[#0e1a2c] hover:bg-[#172844] border border-sky-400/35 text-sky-200 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {exporting ? 'Exporting…' : 'Export Lighthouse (.glb)'}
              </button>
              {sceneManifest.history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const res = onRollbackManifest();
                    setStatusMsg(res.ok ? `Rolled back to Rev #${res.revision}.` : res.error ?? null);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Rollback
                </button>
              )}
            </div>
          </div>

          {error && (
            <p className="mt-2.5 text-xs text-rose-400" role="alert">
              {error}
            </p>
          )}
          {statusMsg && (
            <p className="mt-2.5 text-xs text-emerald-300" role="status">
              {statusMsg}
            </p>
          )}
          {lastExportedGlb && (
            <div className="mt-2 p-2 rounded-lg bg-[#0b1320] border border-sky-400/25 text-[11px] font-mono-num text-sky-200">
              Last export: {lastExportedGlb.fileName} · sha256 {lastExportedGlb.sha256.slice(0, 12)}… · approved: false
            </div>
          )}

          {/* Staged & Approved Assets List */}
          <div className="mt-5">
            <div className="text-xs font-semibold text-slate-300 mb-2">
              Staged Session Models ({assets.length})
            </div>
            {assets.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No custom GLB2 models staged yet. Procedural meshes remain active for all landmarks.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {assets.map((asset) => (
                  <div
                    key={asset.id}
                    className="bg-[#162133] border border-white/10 rounded-xl px-3 py-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-2">
                        <Box className="w-4 h-4 text-teal-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                            <span>{asset.name}</span>
                            <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-slate-900 text-amber-300">
                              {asset.status}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {asset.slot} · {asset.fit.mode}={asset.fit.target}m ·{' '}
                            {asset.triangleCount.toLocaleString()} tris · sha256 {asset.sha256.slice(0, 10)}…
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${asset.name}`}
                        onClick={() => onRemoveAsset(asset.id)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-rose-300 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {asset.status === 'staged' && (
                        <button
                          type="button"
                          onClick={() => onMarkStatus(asset.id, 'verified')}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Verify
                        </button>
                      )}
                      {asset.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => onMarkStatus(asset.id, 'approved')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          Approve
                        </button>
                      )}
                      {asset.slot !== 'prop' ? (
                        <button
                          type="button"
                          onClick={() => {
                            const res = onPromoteSlot(asset.id, sceneManifest.current.revision);
                            if (res.ok) {
                              setError(null);
                              setStatusMsg(`Promoted "${asset.name}" to SceneManifest Rev #${res.revision}.`);
                            } else {
                              setError(`Promotion blocked: ${res.error}`);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                        >
                          Promote to Rev #{sceneManifest.current.revision}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProp(asset.id);
                            onClose();
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                            activeGlbPropId === asset.id
                              ? 'bg-teal-500 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                          }`}
                        >
                          Place Prop
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {designWatchesOpen && (
        <DesignWatchesPanel
          watches={allWatches}
          onClose={() => setDesignWatchesOpen(false)}
          onUpdateStatus={(id, st) => {
            const assetId = globalDesignWatchRegistry.getWatch(id)?.assetId;
            if (assetId && (st === 'verified' || st === 'approved')) {
              const res = onMarkStatus(assetId, st);
              if (!res.ok) return setError(res.error ?? 'That model is not in this city any more.');
            }
            globalDesignWatchRegistry.updateStatus(id, st);
            setWatchRefresh((v) => v + 1);
          }}
          onPromote={(id, rev) => {
            const assetId = globalDesignWatchRegistry.getWatch(id)?.assetId;
            const res = assetId ? onPromoteSlot(assetId, rev) : { ok: false, error: 'That model is not in this city any more.' };
            if (!res.ok) return setError(`Promotion blocked: ${res.error}`);
            globalDesignWatchRegistry.promoteWatch(id, res.revision ?? rev);
            setWatchRefresh((v) => v + 1);
          }}
          onRemove={(id) => {
            globalDesignWatchRegistry.removeWatch(id);
            setWatchRefresh((v) => v + 1);
          }}
          currentRevision={sceneManifest.current.revision}
        />
      )}
    </>
  );
}
