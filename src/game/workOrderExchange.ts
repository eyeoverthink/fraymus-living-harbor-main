// Offline Team Hub Work-Order Exchange Validator & Explicit Folder Bridge.
// Private Team Hub remains the sole coordination authority.
// Zero network fetches, zero bearer tokens, zero tailnet URLs, zero automatic execution.
// Pure deterministic TypeScript compatible with Node 22 `node --test`.

import { sha256Hex } from './assetContract.ts';

export interface WorkOrderOutputMapping {
  path: string;
  role?: 'lighthouse' | 'boat' | 'tree' | 'prop' | 'manifest' | 'report';
  expectedSha256?: string;
}

export interface WorkOrderTask {
  id: string;
  title: string;
  ownerAgent?: string;
  status: 'queued' | 'in_progress' | 'staged' | 'blocked' | 'done';
  dependsOn: string[];
  inputs?: string[];
  outputs: WorkOrderOutputMapping[];
  notes?: string;
}

export interface WorkOrderIntegrityReceipt {
  sha256: string;
  integrityOnly: true;
  note: string;
}

export interface WorkOrderOwnerApproval {
  approved: boolean;
  approvedBy?: string;
  approvedAtIso?: string;
}

export interface OfflineWorkOrderBundle {
  schemaVersion: '1.0';
  bundleId: string;
  hubAuthority: 'private-team-hub';
  createdAtIso: string;
  tasks: WorkOrderTask[];
  receipt?: WorkOrderIntegrityReceipt;
  ownerApproval: WorkOrderOwnerApproval;
}

export interface WorkOrderValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  bundle?: OfflineWorkOrderBundle;
  computedReceiptSha256?: string;
  receiptMatches?: boolean;
}

export interface ExchangeFolderEntry {
  name: string;
  kind: 'file' | 'directory';
  size?: number;
}

export interface DirectoryHandleLike {
  name: string;
  values?: () => AsyncIterable<{ name: string; kind: 'file' | 'directory'; getFile?: () => Promise<{ size: number; text: () => Promise<string> }> }>;
  getFileHandle?: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<{
    createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
  }>;
  requestPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

export interface FolderPickResult {
  ok: boolean;
  cancelled: boolean;
  denied: boolean;
  unsupported: boolean;
  folderName?: string;
  handle?: DirectoryHandleLike;
  entries: ExchangeFolderEntry[];
  error?: string;
}

export interface FolderExportResult {
  ok: boolean;
  cancelled: boolean;
  denied: boolean;
  fileName?: string;
  sha256?: string;
  error?: string;
}

const MAX_WORK_ORDER_BYTES = 512 * 1024;

// Windows reserved device names (case-insensitive, with or without extension)
const WINDOWS_RESERVED_NAMES = new Set([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
]);

const SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Bearer authorization token', regex: /\bBearer\s+[A-Za-z0-9._~+/-]{8,}/i },
  { label: 'GitHub classic PAT (ghp_)', regex: /\bghp_[A-Za-z0-9]{12,}/ },
  { label: 'GitHub fine-grained PAT (github_pat_)', regex: /\bgithub_pat_[A-Za-z0-9_]{12,}/ },
  { label: 'API secret key (sk-)', regex: /\bsk-[A-Za-z0-9_-]{12,}/ },
  { label: 'PEM private key block', regex: /-----BEGIN\s+[A-Z0-9\s]*PRIVATE KEY-----/i },
  { label: 'Tailscale CGNAT IP URL', regex: /\bhttps?:\/\/100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}/i },
  { label: 'Tailscale MagicDNS (.ts.net) URL', regex: /\bhttps?:\/\/[a-z0-9.-]+\.ts\.net\b/i },
  { label: 'Direct private Team Hub loopback URL', regex: /\bhttps?:\/\/(?:127\.0\.0\.1|localhost):4782\b/i },
  { label: 'Hub credential header', regex: /\b(?:x-hub-token|hub_token|HUB_BEARER_TOKEN)\s*[:=]\s*["']?[A-Za-z0-9._-]{8,}/i },
];

/**
 * Validates a relative cross-platform exchange file path.
 * Rejects:
 * - empty paths, absolute paths (`/` or `\`), Windows drive letters (`C:`)
 * - path traversal (`..` or `.` segments)
 * - Windows Alternate Data Streams (`:` anywhere)
 * - Windows reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`9`, `LPT1`–`9`, even with extensions)
 * - control characters, forbidden filename chars (`<>|?*"`), trailing dots or spaces in segments
 */
export function validateExchangePath(rawPath: string): { ok: true; normalized: string } | { ok: false; error: string } {
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0) {
    return { ok: false, error: 'Path cannot be empty.' };
  }
  if (rawPath.length > 240) {
    return { ok: false, error: 'Path exceeds 240-character limit.' };
  }
  if (/[\x00-\x1f\x7f]/.test(rawPath)) {
    return { ok: false, error: 'Path contains control characters.' };
  }
  if (rawPath.startsWith('/') || rawPath.startsWith('\\')) {
    return { ok: false, error: `Absolute path rejected: "${rawPath}". Use relative exchange paths only.` };
  }
  if (rawPath.includes(':')) {
    return { ok: false, error: `Colon / Windows ADS or drive letter rejected in path: "${rawPath}".` };
  }
  if (/[<>|?*"]/.test(rawPath)) {
    return { ok: false, error: `Invalid cross-platform path character in "${rawPath}".` };
  }

  const normalized = rawPath.replace(/\\/g, '/');
  if (normalized.includes('//')) {
    return { ok: false, error: `Empty path segment ("//") rejected in "${rawPath}".` };
  }

  const segments = normalized.split('/');
  for (const seg of segments) {
    if (seg.length === 0) {
      return { ok: false, error: `Empty segment in path "${rawPath}".` };
    }
    if (seg === '.' || seg === '..') {
      return { ok: false, error: `Path traversal segment ("${seg}") rejected in "${rawPath}".` };
    }
    if (seg.endsWith('.') || seg.endsWith(' ')) {
      return { ok: false, error: `Trailing dot or space rejected on Windows in segment "${seg}".` };
    }
    const baseName = seg.split('.')[0].toUpperCase();
    if (WINDOWS_RESERVED_NAMES.has(baseName)) {
      return { ok: false, error: `Windows reserved device name "${seg}" rejected in path "${rawPath}".` };
    }
  }

  return { ok: true, normalized };
}

/**
 * Scans arbitrary text for embedded credentials, bearer tokens, private keys, or tailnet/private-Hub URLs.
 */
export function detectEmbeddedSecrets(rawText: string): string[] {
  const findings: string[] = [];
  for (const pat of SECRET_PATTERNS) {
    if (pat.regex.test(rawText)) {
      findings.push(pat.label);
    }
  }
  return findings;
}

/**
 * Canonicalizes the payload portion of a work-order bundle (excluding `receipt` and `ownerApproval`)
 * for deterministic SHA-256 integrity receipt calculation.
 * NOTE: A SHA-256 receipt verifies file integrity ONLY — it is NOT authentication or owner approval.
 */
export function canonicalizeWorkOrderForReceipt(bundle: Omit<OfflineWorkOrderBundle, 'receipt'>): string {
  const payload = {
    schemaVersion: bundle.schemaVersion,
    bundleId: bundle.bundleId,
    hubAuthority: bundle.hubAuthority,
    createdAtIso: bundle.createdAtIso,
    tasks: bundle.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      ownerAgent: t.ownerAgent ?? null,
      status: t.status,
      dependsOn: [...t.dependsOn],
      inputs: t.inputs ? [...t.inputs] : [],
      outputs: t.outputs.map((o) => ({
        path: o.path,
        role: o.role ?? null,
        expectedSha256: o.expectedSha256 ?? null,
      })),
      notes: t.notes ?? null,
    })),
  };
  return JSON.stringify(payload);
}

/**
 * Validates an imported offline work-order JSON document with strict security & cross-platform hygiene.
 */
export async function validateWorkOrderBundle(rawJson: string): Promise<WorkOrderValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, errors: ['Work-order JSON input is empty.'], warnings };
  }
  if (rawJson.length > MAX_WORK_ORDER_BYTES) {
    return { ok: false, errors: [`Work-order JSON exceeds ${MAX_WORK_ORDER_BYTES}-byte limit.`], warnings };
  }

  // Secret scan BEFORE trusting/storing anything
  const secretFindings = detectEmbeddedSecrets(rawJson);
  if (secretFindings.length > 0) {
    return {
      ok: false,
      errors: secretFindings.map((f) => `Rejected embedded secret or private endpoint: ${f}.`),
      warnings,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, errors: ['Malformed JSON syntax in work-order bundle.'], warnings };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, errors: ['Work-order root must be a JSON object.'], warnings };
  }
  const obj = parsed as Record<string, unknown>;

  if (obj.schemaVersion !== '1.0') {
    errors.push('Unsupported or missing schemaVersion (expected "1.0").');
  }
  if (typeof obj.bundleId !== 'string' || obj.bundleId.trim().length < 2) {
    errors.push('Missing or invalid bundleId.');
  }
  if (obj.hubAuthority !== 'private-team-hub') {
    warnings.push('hubAuthority omitted or non-canonical; Private Team Hub remains sole coordination authority.');
  }

  if (!Array.isArray(obj.tasks) || obj.tasks.length === 0) {
    errors.push('Work-order bundle must include at least one task in tasks[].');
    return { ok: false, errors, warnings };
  }

  const seenTaskIds = new Set<string>();
  const seenCaseInsensitivePaths = new Map<string, string>(); // lower -> first original path
  const seenOutputMappings = new Map<string, string>(); // lower path -> owning taskId
  const normalizedTasks: WorkOrderTask[] = [];
  const validStatuses = new Set(['queued', 'in_progress', 'staged', 'blocked', 'done']);

  for (let i = 0; i < obj.tasks.length; i += 1) {
    const rawTask = obj.tasks[i];
    if (!rawTask || typeof rawTask !== 'object' || Array.isArray(rawTask)) {
      errors.push(`tasks[${i}] must be an object.`);
      continue;
    }
    const t = rawTask as Record<string, unknown>;
    const id = typeof t.id === 'string' ? t.id.trim() : '';
    const title = typeof t.title === 'string' ? t.title.trim() : '';
    const status = typeof t.status === 'string' && validStatuses.has(t.status)
      ? (t.status as WorkOrderTask['status'])
      : null;

    if (!id) {
      errors.push(`tasks[${i}] is missing a non-empty id.`);
      continue;
    }
    if (seenTaskIds.has(id)) {
      errors.push(`Duplicate task ID detected: "${id}".`);
    }
    seenTaskIds.add(id);

    if (!title) {
      errors.push(`Task "${id}" is missing a title.`);
    }
    if (!status) {
      errors.push(`Task "${id}" has invalid status "${String(t.status)}".`);
    }

    // Validate dependsOn (no duplicates, no self-dependency)
    const rawDeps = Array.isArray(t.dependsOn) ? t.dependsOn : [];
    const seenDeps = new Set<string>();
    const deps: string[] = [];
    for (const dep of rawDeps) {
      if (typeof dep !== 'string' || !dep.trim()) {
        errors.push(`Task "${id}" has an invalid dependency entry.`);
        continue;
      }
      const cleanDep = dep.trim();
      if (cleanDep === id) {
        errors.push(`Task "${id}" cannot depend on itself.`);
        continue;
      }
      if (seenDeps.has(cleanDep)) {
        errors.push(`Task "${id}" contains duplicate dependency "${cleanDep}".`);
        continue;
      }
      seenDeps.add(cleanDep);
      deps.push(cleanDep);
    }

    // Validate inputs paths (if any) & check case-insensitive path collisions
    const rawInputs = Array.isArray(t.inputs) ? t.inputs : [];
    const inputs: string[] = [];
    for (const inp of rawInputs) {
      if (typeof inp !== 'string') {
        errors.push(`Task "${id}" has non-string input path.`);
        continue;
      }
      const check = validateExchangePath(inp);
      if (!check.ok) {
        errors.push(`Task "${id}" input invalid: ${check.error}`);
        continue;
      }
      const lower = check.normalized.toLowerCase();
      const prev = seenCaseInsensitivePaths.get(lower);
      if (prev && prev !== check.normalized) {
        errors.push(`Case-insensitive path collision: "${prev}" collides with "${check.normalized}" on macOS/Windows.`);
      } else {
        seenCaseInsensitivePaths.set(lower, check.normalized);
      }
      inputs.push(check.normalized);
    }

    // Validate output mappings (no path traversal, no case collisions, no duplicate output ownership)
    const rawOutputs = Array.isArray(t.outputs) ? t.outputs : [];
    const outputs: WorkOrderOutputMapping[] = [];
    for (const rawOut of rawOutputs) {
      if (!rawOut || typeof rawOut !== 'object' || Array.isArray(rawOut)) {
        errors.push(`Task "${id}" contains malformed output mapping.`);
        continue;
      }
      const o = rawOut as Record<string, unknown>;
      const check = validateExchangePath(typeof o.path === 'string' ? o.path : '');
      if (!check.ok) {
        errors.push(`Task "${id}" output invalid: ${check.error}`);
        continue;
      }
      const lower = check.normalized.toLowerCase();
      const prev = seenCaseInsensitivePaths.get(lower);
      if (prev && prev !== check.normalized) {
        errors.push(`Case-insensitive path collision: "${prev}" collides with "${check.normalized}" on macOS/Windows.`);
      } else {
        seenCaseInsensitivePaths.set(lower, check.normalized);
      }

      const prevOwner = seenOutputMappings.get(lower);
      if (prevOwner) {
        errors.push(
          `Duplicate output file mapping: "${check.normalized}" is mapped by both "${prevOwner}" and "${id}".`,
        );
      } else {
        seenOutputMappings.set(lower, id);
      }

      if (o.expectedSha256 !== undefined) {
        if (typeof o.expectedSha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(o.expectedSha256)) {
          errors.push(`Task "${id}" output "${check.normalized}" has malformed expectedSha256.`);
        }
      }

      outputs.push({
        path: check.normalized,
        role:
          o.role === 'lighthouse' ||
          o.role === 'boat' ||
          o.role === 'tree' ||
          o.role === 'prop' ||
          o.role === 'manifest' ||
          o.role === 'report'
            ? o.role
            : undefined,
        expectedSha256: typeof o.expectedSha256 === 'string' ? o.expectedSha256.toLowerCase() : undefined,
      });
    }

    normalizedTasks.push({
      id,
      title,
      ownerAgent: typeof t.ownerAgent === 'string' ? t.ownerAgent.trim().slice(0, 64) : undefined,
      status: status ?? 'queued',
      dependsOn: deps,
      inputs,
      outputs,
      notes: typeof t.notes === 'string' ? t.notes.slice(0, 300) : undefined,
    });
  }

  // Receipt vs Owner Approval separation
  const rawApproval =
    obj.ownerApproval && typeof obj.ownerApproval === 'object'
      ? (obj.ownerApproval as Record<string, unknown>)
      : {};
  const ownerApproval: WorkOrderOwnerApproval = {
    approved: rawApproval.approved === true,
    approvedBy: typeof rawApproval.approvedBy === 'string' ? rawApproval.approvedBy.slice(0, 64) : undefined,
    approvedAtIso: typeof rawApproval.approvedAtIso === 'string' ? rawApproval.approvedAtIso : undefined,
  };

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const baseBundle: Omit<OfflineWorkOrderBundle, 'receipt'> = {
    schemaVersion: '1.0',
    bundleId: String(obj.bundleId).trim(),
    hubAuthority: 'private-team-hub',
    createdAtIso: typeof obj.createdAtIso === 'string' ? obj.createdAtIso : new Date().toISOString(),
    tasks: normalizedTasks,
    ownerApproval,
  };

  const canonicalBytes = new TextEncoder().encode(canonicalizeWorkOrderForReceipt(baseBundle));
  const computedReceiptSha256 = await sha256Hex(canonicalBytes);

  let receiptMatches: boolean | undefined;
  let receipt: WorkOrderIntegrityReceipt | undefined;
  if (obj.receipt && typeof obj.receipt === 'object') {
    const r = obj.receipt as Record<string, unknown>;
    if (typeof r.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(r.sha256)) {
      receiptMatches = r.sha256.toLowerCase() === computedReceiptSha256;
      if (!receiptMatches) {
        errors.push(
          `Integrity receipt SHA-256 mismatch: declared ${r.sha256.slice(0, 12)}…, computed ${computedReceiptSha256.slice(0, 12)}….`,
        );
        return { ok: false, errors, warnings, computedReceiptSha256, receiptMatches: false };
      }
      receipt = {
        sha256: computedReceiptSha256,
        integrityOnly: true,
        note: 'SHA-256 integrity digest only — does NOT constitute authentication or owner approval.',
      };
    }
  } else {
    warnings.push('No integrity receipt attached; computed local SHA-256 digest for reference only (not owner approval).');
  }

  return {
    ok: true,
    errors: [],
    warnings,
    computedReceiptSha256,
    receiptMatches,
    bundle: {
      ...baseBundle,
      receipt: receipt ?? {
        sha256: computedReceiptSha256,
        integrityOnly: true,
        note: 'SHA-256 integrity digest only — does NOT constitute authentication or owner approval.',
      },
    },
  };
}

/**
 * Generates an offline work-order export bundle with a deterministic SHA-256 integrity receipt.
 * Always marks `ownerApproval.approved = false` — export is never owner approval.
 */
export async function createOfflineWorkOrderBundle(input: {
  bundleId: string;
  tasks: WorkOrderTask[];
}): Promise<{ bundle: OfflineWorkOrderBundle; json: string; sha256: string }> {
  const base: Omit<OfflineWorkOrderBundle, 'receipt'> = {
    schemaVersion: '1.0',
    bundleId: input.bundleId,
    hubAuthority: 'private-team-hub',
    createdAtIso: new Date().toISOString(),
    tasks: input.tasks,
    ownerApproval: {
      approved: false,
    },
  };
  const sha256 = await sha256Hex(new TextEncoder().encode(canonicalizeWorkOrderForReceipt(base)));
  const bundle: OfflineWorkOrderBundle = {
    ...base,
    receipt: {
      sha256,
      integrityOnly: true,
      note: 'SHA-256 integrity digest only — does NOT constitute authentication or owner approval.',
    },
  };
  return {
    bundle,
    json: JSON.stringify(bundle, null, 2),
    sha256,
  };
}

/**
 * Optional explicit File System Access dedicated exchange folder picker (read-only preview by default).
 * Never auto-loads or auto-executes files; handles cancelled/denied/unsupported gracefully without throwing.
 */
export async function pickExchangeFolderReadOnly(
  pickerOverride?: (opts: { mode: 'read' }) => Promise<DirectoryHandleLike>,
): Promise<FolderPickResult> {
  const picker =
    pickerOverride ??
    (typeof globalThis !== 'undefined' &&
    typeof (globalThis as unknown as { showDirectoryPicker?: (opts: { mode: 'read' }) => Promise<DirectoryHandleLike> })
      .showDirectoryPicker === 'function'
      ? (globalThis as unknown as { showDirectoryPicker: (opts: { mode: 'read' }) => Promise<DirectoryHandleLike> })
          .showDirectoryPicker
      : null);

  if (!picker) {
    return {
      ok: false,
      cancelled: false,
      denied: false,
      unsupported: true,
      entries: [],
      error: 'Browser does not support File System Access directory picker — use manual JSON import/export instead.',
    };
  }

  try {
    const handle = await picker({ mode: 'read' });
    const entries: ExchangeFolderEntry[] = [];
    if (handle.values) {
      for await (const entry of handle.values()) {
        if (entries.length >= 100) break;
        if (entry.kind === 'file') {
          let size: number | undefined;
          try {
            if (entry.getFile) {
              const f = await entry.getFile();
              size = f.size;
            }
          } catch {
            // ignore unreadable metadata
          }
          entries.push({ name: entry.name, kind: 'file', size });
        } else {
          entries.push({ name: entry.name, kind: 'directory' });
        }
      }
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    return {
      ok: true,
      cancelled: false,
      denied: false,
      unsupported: false,
      folderName: handle.name,
      handle,
      entries,
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      return {
        ok: false,
        cancelled: true,
        denied: false,
        unsupported: false,
        entries: [],
        error: 'Exchange folder selection was cancelled.',
      };
    }
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return {
        ok: false,
        cancelled: false,
        denied: true,
        unsupported: false,
        entries: [],
        error: 'Permission to access the exchange folder was denied.',
      };
    }
    return {
      ok: false,
      cancelled: false,
      denied: false,
      unsupported: false,
      entries: [],
      error: err instanceof Error ? err.message : 'Unable to open exchange folder.',
    };
  }
}

/**
 * Explicit user-triggered export to a NEW versioned JSON file in a user-selected exchange folder.
 * Refuses to write if secret scan fails or permission is denied/cancelled.
 */
export async function exportVersionedWorkOrderToFolder(
  dirHandle: DirectoryHandleLike | null | undefined,
  baseSlug: string,
  jsonContent: string,
): Promise<FolderExportResult> {
  if (!dirHandle || !dirHandle.getFileHandle) {
    return {
      ok: false,
      cancelled: false,
      denied: false,
      error: 'No exchange folder selected — pick a folder first or download JSON directly.',
    };
  }
  const secretFindings = detectEmbeddedSecrets(jsonContent);
  if (secretFindings.length > 0) {
    return {
      ok: false,
      cancelled: false,
      denied: false,
      error: `Export blocked: detected ${secretFindings.join(', ')}.`,
    };
  }

  try {
    if (dirHandle.requestPermission) {
      const perm = await dirHandle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        return {
          ok: false,
          cancelled: false,
          denied: true,
          error: 'Write permission to the exchange folder was denied.',
        };
      }
    }

    const cleanSlug =
      baseSlug
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'work-order';
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sha256 = await sha256Hex(new TextEncoder().encode(jsonContent));
    const fileName = `${cleanSlug}-${stamp}-${sha256.slice(0, 6)}.json`;

    const check = validateExchangePath(fileName);
    if (!check.ok) {
      return { ok: false, cancelled: false, denied: false, error: check.error };
    }

    const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(jsonContent);
    await writable.close();

    return {
      ok: true,
      cancelled: false,
      denied: false,
      fileName,
      sha256,
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      return { ok: false, cancelled: true, denied: false, error: 'Export cancelled by user.' };
    }
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return { ok: false, cancelled: false, denied: true, error: 'Write permission denied by browser.' };
    }
    return {
      ok: false,
      cancelled: false,
      denied: false,
      error: err instanceof Error ? err.message : 'Failed to write versioned work-order file.',
    };
  }
}
