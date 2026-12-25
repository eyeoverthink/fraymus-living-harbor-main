import { useState } from 'react';
import {
  Box,
  CheckCircle2,
  Download,
  FileJson,
  FolderOpen,
  History,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import type { AssetStatus, SlotRole } from '../game/assetContract';
import type { ExportedGlbPropArtifact } from '../game/glbLoader';
import {
  createOfflineWorkOrderBundle,
  exportVersionedWorkOrderToFolder,
  pickExchangeFolderReadOnly,
  validateWorkOrderBundle,
  type DirectoryHandleLike,
  type ExchangeFolderEntry,
  type OfflineWorkOrderBundle,
  type WorkOrderValidationResult,
} from '../game/workOrderExchange';
import type { SceneOpsPlan } from '../game/sceneOps';

interface ProductionDeskPanelProps {
  hud: HudSnapshot;
  onMarkGlbStatus: (
    assetId: string,
    status: Extract<AssetStatus, 'verified' | 'approved' | 'retired'>,
  ) => { ok: boolean; error?: string };
  onPromoteGlbSlot: (
    assetId: string,
    expectedRevision: number,
  ) => { ok: boolean; revision?: number; error?: string };
  onRollbackManifest: () => { ok: boolean; revision?: number; error?: string };
  onClearManifestSlot: (role: SlotRole) => void;
  onExportPropGlb: (kind: 'lighthouse' | 'boat' | 'tree') => Promise<ExportedGlbPropArtifact | undefined>;
  onOpenGlbModal: () => void;
  onPreviewPromptOps: (prompt: string) => SceneOpsPlan | undefined;
  onApplyPromptOps: (
    plan: SceneOpsPlan,
    replayed?: boolean,
  ) => { ok: boolean; revision?: number; error?: string };
}

const SAMPLE_WORK_ORDER = JSON.stringify(
  {
    schemaVersion: '1.0',
    bundleId: 'wo-harborblock-lighthouse-pilot',
    hubAuthority: 'private-team-hub',
    createdAtIso: '2026-12-24T12:00:00.000Z',
    tasks: [
      {
        id: 'task-lh-mesh',
        title: 'Export & polish Harborblock Lighthouse GLB2 mesh (10.5m height fit)',
        ownerAgent: 'harborwright',
        status: 'staged',
        dependsOn: [],
        inputs: ['assets/reference/lighthouse-base.glb'],
        outputs: [{ path: 'assets/staged/lighthouse-v2.glb', role: 'lighthouse' }],
        notes: 'Keep beaconPivot & beamMat external to meshSlot.',
      },
      {
        id: 'task-lh-review',
        title: 'Independent visual & SHA-256 verification before owner promotion',
        ownerAgent: 'meridian',
        status: 'queued',
        dependsOn: ['task-lh-mesh'],
        inputs: ['assets/staged/lighthouse-v2.glb'],
        outputs: [{ path: 'reports/lighthouse-review-v2.json', role: 'report' }],
      },
    ],
    ownerApproval: {
      approved: false,
    },
  },
  null,
  2,
);

function triggerBrowserDownload(fileName: string, data: BlobPart, mimeType: string) {
  if (typeof window === 'undefined') return;
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ProductionDeskPanel({
  hud,
  onMarkGlbStatus,
  onPromoteGlbSlot,
  onRollbackManifest,
  onClearManifestSlot,
  onExportPropGlb,
  onOpenGlbModal,
  onPreviewPromptOps,
  onApplyPromptOps,
}: ProductionDeskPanelProps) {
  const [workOrderDraft, setWorkOrderDraft] = useState(SAMPLE_WORK_ORDER);
  const [validation, setValidation] = useState<WorkOrderValidationResult | null>(null);
  const [exportedBundle, setExportedBundle] = useState<{
    bundle: OfflineWorkOrderBundle;
    json: string;
    sha256: string;
  } | null>(null);
  const [folderHandle, setFolderHandle] = useState<DirectoryHandleLike | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [folderEntries, setFolderEntries] = useState<ExchangeFolderEntry[]>([]);
  const [folderMessage, setFolderMessage] = useState<string | null>(null);
  const [exportingKind, setExportingKind] = useState<'lighthouse' | 'boat' | 'tree' | null>(null);
  const [manifestMessage, setManifestMessage] = useState<string | null>(null);

  const handleValidateWorkOrder = async () => {
    const res = await validateWorkOrderBundle(workOrderDraft);
    setValidation(res);
  };

  const handleGenerateExportBundle = async () => {
    const tasks =
      validation?.ok && validation.bundle
        ? validation.bundle.tasks
        : [
            {
              id: 'task-scene-manifest',
              title: `Review Harborblock SceneManifest Rev #${hud.sceneManifest.current.revision}`,
              ownerAgent: 'harborwright',
              status: 'staged' as const,
              dependsOn: [],
              outputs: [{ path: `manifests/scene-manifest-rev-${hud.sceneManifest.current.revision}.json`, role: 'manifest' as const }],
            },
          ];
    const built = await createOfflineWorkOrderBundle({
      bundleId: `wo-harborblock-rev-${hud.sceneManifest.current.revision}`,
      tasks,
    });
    setExportedBundle(built);
    setFolderMessage(
      `Generated offline work-order JSON (SHA-256 receipt ${built.sha256.slice(0, 12)}… — integrity only, ownerApproval: false).`,
    );
  };

  const handlePickExchangeFolder = async () => {
    const res = await pickExchangeFolderReadOnly();
    if (!res.ok) {
      setFolderMessage(res.error ?? 'Folder selection unavailable.');
      return;
    }
    setFolderHandle(res.handle ?? null);
    setFolderName(res.folderName ?? 'Selected Folder');
    setFolderEntries(res.entries);
    setFolderMessage(
      `Read-only preview of "${res.folderName}" (${res.entries.length} items). Nothing auto-loaded or auto-executed.`,
    );
  };

  const handleWriteVersionedExport = async () => {
    const content = exportedBundle?.json ?? workOrderDraft;
    const res = await exportVersionedWorkOrderToFolder(
      folderHandle,
      'harborblock-work-order',
      content,
    );
    if (!res.ok) {
      setFolderMessage(res.error ?? 'Could not write to exchange folder.');
      return;
    }
    setFolderMessage(
      `Exported new versioned file "${res.fileName}" (sha256 ${res.sha256?.slice(0, 12)}…).`,
    );
  };

  const handleExportGlb = async (kind: 'lighthouse' | 'boat' | 'tree') => {
    setExportingKind(kind);
    try {
      const artifact = await onExportPropGlb(kind);
      if (artifact) {
        triggerBrowserDownload(artifact.fileName, artifact.bytes as unknown as BlobPart, 'model/gltf-binary');
        setManifestMessage(
          `Downloaded ${artifact.fileName} (sha256 ${artifact.sha256.slice(0, 12)}…, approved: false — export is not approval).`,
        );
      }
    } catch (err) {
      setManifestMessage(err instanceof Error ? err.message : 'GLB export failed.');
    } finally {
      setExportingKind(null);
    }
  };

  return (
    <div className="space-y-4" data-testid="production-desk-panel">
      {/* Explicit Authority Boundary Banner */}
      <div className="bg-[#111c2e] border border-amber-400/35 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="space-y-0.5">
          <div className="font-display font-bold text-amber-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Production Desk — Offline Exchange &amp; Tandem Asset Authority
          </div>
          <p className="text-[11px] text-slate-300">
            <strong className="text-white">Private Team Hub</strong> remains the sole coordination authority.
            Simulated Harborblock citizens (CH 2 / Plaza Cast) are purely fictional and separate from authenticated work-orders.
            Zero tokens, zero tailnet URLs, and zero automatic execution run inside the browser.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenGlbModal}
          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          Stage GLB2 Asset
        </button>
      </div>

      {/* SECTION 1: Tandem SceneManifest, Pilot Lighthouse Swap & GLTFExporter */}
      <div className="bg-[#111c2e] border border-cyan-400/30 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono-num uppercase tracking-widest text-cyan-300">
              ACCEPTED SCENE MANIFEST · PERSISTED SEPARATELY FROM WORLD SAVE
            </div>
            <h3 className="font-display font-bold text-sm text-white mt-0.5" data-testid="manifest-revision-heading">
              Manifest Rev #{hud.sceneManifest.current.revision} · History: {hud.sceneManifest.history.length} · GPU Pool:{' '}
              {hud.gpuPoolStats.activeKeys} active / {hud.gpuPoolStats.totalDisposals} disposed
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="btn-rollback-manifest"
              disabled={hud.sceneManifest.history.length === 0}
              onClick={() => {
                const res = onRollbackManifest();
                setManifestMessage(
                  res.ok
                    ? `Rolled back accepted SceneManifest to Rev #${res.revision}.`
                    : res.error ?? 'Rollback unavailable.',
                );
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#18263d] hover:bg-[#223656] disabled:opacity-45 border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Rollback Rev
            </button>
          </div>
        </div>

        {/* Active Slot Bindings (Procedural Fallback vs Verified GLB Digest) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {(['lighthouse', 'boat', 'tree'] as const).map((role) => {
            const digest = hud.sceneManifest.current.slots[role];
            const loaded = digest ? hud.customGlbAssets.find((a) => a.sha256 === digest) : undefined;
            return (
              <div
                key={role}
                className="p-2.5 rounded-xl bg-[#0b1320] border border-white/10 space-y-1.5"
                data-testid={`manifest-slot-${role}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-white capitalize">{role} Slot</span>
                  <span
                    className={`text-[10px] font-mono-num uppercase font-bold ${
                      digest
                        ? loaded
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {digest ? (loaded ? 'GLB ACTIVE' : 'FALLBACK (BYTES ABSENT)') : 'PROCEDURAL'}
                  </span>
                </div>
                <div className="text-[10px] font-mono-num text-slate-400 truncate">
                  {digest
                    ? `sha256: ${digest.slice(0, 16)}…`
                    : role === 'lighthouse'
                      ? 'Procedural default mesh + external beacon rig'
                      : role === 'boat'
                        ? 'Procedural default hull mesh'
                        : 'Procedural default foliage mesh'}
                </div>
                <div className="text-[10px] text-teal-300">
                  {role === 'lighthouse'
                    ? 'Fit: height=10.5m · beaconPivot external to meshSlot'
                    : role === 'boat'
                      ? 'Fit: length=3.8m · y-up meters'
                      : 'Fit: height=3.6m · y-up meters'}
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={exportingKind === role}
                    data-testid={`btn-export-glb-${role}`}
                    onClick={() => void handleExportGlb(role)}
                    className="px-2 py-1 rounded bg-[#16253c] hover:bg-[#1f3454] border border-sky-400/30 text-sky-200 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    {exportingKind === role ? 'Exporting…' : 'Export .glb'}
                  </button>
                  {digest && (
                    <button
                      type="button"
                      onClick={() => onClearManifestSlot(role)}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] cursor-pointer"
                    >
                      Procedural
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Staged / Verified / Approved GLB Assets Queue */}
        {hud.customGlbAssets.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-300">
              Staged Session Assets (Review → Approve → Promote with Revision Check):
            </div>
            {hud.customGlbAssets.map((asset) => (
              <div
                key={asset.id}
                className="p-2.5 rounded-xl bg-[#0b1320] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Box className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                    <span className="truncate">{asset.name}</span>
                    <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                      {asset.status}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono-num text-slate-400">
                    role={asset.slot} · fit={asset.fit.mode}:{asset.fit.target}m ·{' '}
                    {asset.triangleCount.toLocaleString()} tris · sha256 {asset.sha256.slice(0, 12)}…
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {asset.status === 'staged' && (
                    <button
                      type="button"
                      onClick={() => onMarkGlbStatus(asset.id, 'verified')}
                      className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Mark Verified
                    </button>
                  )}
                  {asset.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => onMarkGlbStatus(asset.id, 'approved')}
                      className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  {asset.slot !== 'prop' && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onPromoteGlbSlot(asset.id, hud.sceneManifest.current.revision);
                        setManifestMessage(
                          res.ok
                            ? `Promoted "${asset.name}" to SceneManifest Rev #${res.revision}.`
                            : `Promotion blocked: ${res.error}`,
                        );
                      }}
                      className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                    >
                      Promote (Rev #{hud.sceneManifest.current.revision})
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {hud.lastExportedGlb && (
          <div className="p-2.5 rounded-lg bg-[#09101c] border border-sky-400/25 text-[11px] font-mono-num text-sky-200">
            Last Export: <strong>{hud.lastExportedGlb.fileName}</strong> · sha256{' '}
            {hud.lastExportedGlb.sha256.slice(0, 14)}… ·{' '}
            <span className="text-amber-300">approved: false (review required)</span>
          </div>
        )}

        {manifestMessage && (
          <p className="text-xs text-emerald-300" data-testid="manifest-status-message">
            {manifestMessage}
          </p>
        )}
      </div>

      {/* SECTION 2: Offline Work-Order JSON Exchange + Optional Folder Picker */}
      <div className="bg-[#111c2e] border border-white/12 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono-num uppercase tracking-widest text-teal-300 flex items-center gap-1.5">
              <FileJson className="w-3.5 h-3.5" />
              OFFLINE TEAM HUB WORK-ORDER EXCHANGE (VALIDATED JSON)
            </div>
            <h3 className="font-display font-bold text-sm text-white mt-0.5">
              Import / Validate / Export Work-Orders &amp; Explicit Exchange Folder
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="btn-pick-exchange-folder"
              onClick={() => void handlePickExchangeFolder()}
              className="px-2.5 py-1.5 rounded-lg bg-[#16253c] hover:bg-[#1f3454] border border-white/15 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-300" />
              Pick Folder (Read-Only)
            </button>
            {folderHandle && (
              <button
                type="button"
                onClick={() => void handleWriteVersionedExport()}
                className="px-2.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Export New Versioned File
              </button>
            )}
          </div>
        </div>

        <textarea
          value={workOrderDraft}
          onChange={(e) => setWorkOrderDraft(e.target.value)}
          rows={6}
          aria-label="Offline work-order JSON"
          data-testid="textarea-work-order-json"
          className="w-full p-2.5 rounded-xl bg-[#09101c] border border-white/12 font-mono-num text-[11px] text-slate-200 focus:outline-none focus:border-cyan-400"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="btn-validate-work-order"
            onClick={() => void handleValidateWorkOrder()}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Validate Work-Order JSON
          </button>
          <button
            type="button"
            data-testid="btn-generate-work-order"
            onClick={() => void handleGenerateExportBundle()}
            className="px-3 py-1.5 rounded-lg bg-[#16253c] hover:bg-[#1f3454] border border-cyan-400/35 text-cyan-200 text-xs font-semibold cursor-pointer"
          >
            Build Integrity-Receipt Export
          </button>
          {exportedBundle && (
            <button
              type="button"
              onClick={() =>
                triggerBrowserDownload(
                  `${exportedBundle.bundle.bundleId}.json`,
                  exportedBundle.json,
                  'application/json',
                )
              }
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download JSON
            </button>
          )}
        </div>

        {folderMessage && (
          <p className="text-xs text-sky-200" data-testid="exchange-folder-status">
            {folderMessage}
          </p>
        )}

        {folderName && folderEntries.length > 0 && (
          <div className="p-2.5 rounded-lg bg-[#09101c] border border-white/10 text-[11px] font-mono-num text-slate-300 max-h-24 overflow-y-auto">
            <div className="text-slate-400 mb-1">Read-Only Folder Preview ({folderName}):</div>
            {folderEntries.map((ent) => (
              <div key={ent.name}>
                {ent.kind === 'directory' ? '[DIR] ' : ''}
                {ent.name}
                {ent.size !== undefined ? ` (${ent.size} B)` : ''}
              </div>
            ))}
          </div>
        )}

        {validation && (
          <div
            className={`p-3 rounded-xl border text-xs space-y-2 ${
              validation.ok
                ? 'bg-[#0b1724] border-emerald-400/40 text-emerald-200'
                : 'bg-rose-950/55 border-rose-400/50 text-rose-200'
            }`}
            data-testid="work-order-validation-result"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-display font-bold">
              <span>
                {validation.ok
                  ? `Valid Offline Work-Order (${validation.bundle?.tasks.length ?? 0} tasks)`
                  : `Rejected Work-Order (${validation.errors.length} issue${validation.errors.length === 1 ? '' : 's'})`}
              </span>
              {validation.computedReceiptSha256 && (
                <span className="font-mono-num text-[10px] text-sky-300">
                  Receipt SHA-256 (integrity only): {validation.computedReceiptSha256.slice(0, 14)}…
                </span>
              )}
            </div>

            {validation.errors.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {validation.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            )}

            {validation.ok && validation.bundle && (
              <div className="space-y-1.5 text-[11px]">
                <div className="font-mono-num text-amber-200">
                  Owner Approval:{' '}
                  {validation.bundle.ownerApproval.approved
                    ? `APPROVED by ${validation.bundle.ownerApproval.approvedBy ?? 'owner'}`
                    : 'PENDING OWNER APPROVAL (Receipt digest is integrity-only, not authorization)'}
                </div>
                {validation.bundle.tasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-2 rounded-lg bg-[#09101c] border border-white/8 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-bold text-white">{t.id}</span> · {t.title}
                      {t.dependsOn.length > 0 && (
                        <span className="text-slate-400"> (deps: {t.dependsOn.join(', ')})</span>
                      )}
                    </div>
                    <span className="font-mono-num text-[10px] uppercase text-cyan-300">{t.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 3: Sky Prompt Deterministic SceneOps Revision & Replay Audit */}
      <div className="bg-[#111c2e] border border-white/12 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-display font-bold text-white flex items-center gap-1.5">
            <History className="w-4 h-4 text-amber-300" />
            Sky Prompt Deterministic SceneOps Audit (Rev #{hud.sceneOps.revision})
          </div>
          <span className="text-[10px] font-mono-num text-slate-400">
            Validated preview/apply · Zero eval/code-gen
          </span>
        </div>
        {hud.sceneOps.history.length === 0 ? (
          <p className="text-xs text-slate-400">
            Use &ldquo;Preview Ops&rdquo; on the Sky Prompt bar to inspect and apply deterministic scene operations with revision tracking.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {hud.sceneOps.history.map((entry) => (
              <div
                key={`${entry.revision}-${entry.planId}`}
                className="p-2 rounded-lg bg-[#0b1320] border border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="font-mono-num text-amber-300">
                    Rev #{entry.revision} · {entry.opCount} ops · #{entry.digest.slice(0, 8)}
                    {entry.replayed ? ' · REPLAY' : ''}
                  </div>
                  <div className="text-slate-200 truncate">&ldquo;{entry.prompt}&rdquo;</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const plan = onPreviewPromptOps(entry.prompt);
                    if (plan) onApplyPromptOps(plan, true);
                  }}
                  className="px-2 py-1 rounded bg-[#16253c] hover:bg-[#1f3454] text-sky-200 text-[10px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3 h-3" />
                  Replay
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
