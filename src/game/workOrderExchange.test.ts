import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createOfflineWorkOrderBundle,
  detectEmbeddedSecrets,
  exportVersionedWorkOrderToFolder,
  pickExchangeFolderReadOnly,
  validateExchangePath,
  validateWorkOrderBundle,
  type DirectoryHandleLike,
} from './workOrderExchange.ts';

describe('Offline Work-Order Exchange — Path Hygiene, Secret Rejection, Receipt vs Approval & Folder Picker', () => {
  it('rejects path traversal, Windows ADS, drive letters, and reserved device names', () => {
    assert.equal(validateExchangePath('assets/staged/lighthouse-v2.glb').ok, true);
    assert.equal(validateExchangePath('../secrets/token.txt').ok, false);
    assert.equal(validateExchangePath('assets/../../etc/passwd').ok, false);
    assert.equal(validateExchangePath('/etc/passwd').ok, false);
    assert.equal(validateExchangePath('C:\\Users\\vaughn\\file.glb').ok, false);
    assert.equal(validateExchangePath('assets/model.glb:Zone.Identifier').ok, false);
    assert.equal(validateExchangePath('CON').ok, false);
    assert.equal(validateExchangePath('assets/con.txt').ok, false);
    assert.equal(validateExchangePath('assets/NUL.glb').ok, false);
    assert.equal(validateExchangePath('assets/COM1.json').ok, false);
    assert.equal(validateExchangePath('assets/LPT9').ok, false);
    assert.equal(validateExchangePath('assets/trailing-dot.').ok, false);
  });

  it('rejects embedded credentials, bearer tokens, private keys, and tailnet/direct-Hub URLs', async () => {
    assert.ok(detectEmbeddedSecrets('Authorization: Bearer super_secret_token_12345').length > 0);
    assert.ok(detectEmbeddedSecrets('token = ghp_1234567890abcdef123456').length > 0);
    assert.ok(detectEmbeddedSecrets('github_pat_11AAABBBCCCDDDEEE').length > 0);
    assert.ok(detectEmbeddedSecrets('sk-live-secret123456789').length > 0);
    assert.ok(detectEmbeddedSecrets('-----BEGIN PRIVATE KEY-----').length > 0);
    assert.ok(detectEmbeddedSecrets('http://100.88.12.34:4782/api').length > 0);
    assert.ok(detectEmbeddedSecrets('https://hub.tailnet-abc.ts.net/events').length > 0);
    assert.ok(detectEmbeddedSecrets('http://127.0.0.1:4782/tasks').length > 0);

    const poisonedBundle = JSON.stringify({
      schemaVersion: '1.0',
      bundleId: 'wo-poison',
      hubAuthority: 'private-team-hub',
      tasks: [
        {
          id: 't1',
          title: 'Leak attempt',
          status: 'queued',
          dependsOn: [],
          outputs: [{ path: 'out/a.json' }],
          notes: 'Use Bearer abcdef1234567890 against http://100.77.1.2:4782',
        },
      ],
      ownerApproval: { approved: false },
    });
    const res = await validateWorkOrderBundle(poisonedBundle);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => /secret|Bearer|Tailscale/i.test(e)));
  });

  it('rejects case-insensitive path collisions, duplicate dependencies, and duplicate output mappings', async () => {
    const colliding = JSON.stringify({
      schemaVersion: '1.0',
      bundleId: 'wo-collisions',
      hubAuthority: 'private-team-hub',
      tasks: [
        {
          id: 't1',
          title: 'Task One',
          status: 'staged',
          dependsOn: ['t0', 't0'],
          inputs: ['Assets/Lighthouse.glb'],
          outputs: [{ path: 'out/Model.glb' }],
        },
        {
          id: 't2',
          title: 'Task Two',
          status: 'queued',
          dependsOn: ['t1'],
          inputs: ['assets/lighthouse.glb'],
          outputs: [{ path: 'out/model.glb' }],
        },
      ],
      ownerApproval: { approved: false },
    });

    const res = await validateWorkOrderBundle(colliding);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => /duplicate dependency/i.test(e)));
    assert.ok(res.errors.some((e) => /case-insensitive path collision/i.test(e)));
    assert.ok(res.errors.some((e) => /duplicate output file mapping/i.test(e)));
  });

  it('separates SHA-256 integrity receipt from owner approval and detects tampered receipts', async () => {
    const created = await createOfflineWorkOrderBundle({
      bundleId: 'wo-clean-01',
      tasks: [
        {
          id: 'task-1',
          title: 'Stage Lighthouse GLB2',
          status: 'staged',
          dependsOn: [],
          outputs: [{ path: 'assets/staged/lighthouse.glb', role: 'lighthouse' }],
        },
      ],
    });

    assert.equal(created.bundle.ownerApproval.approved, false);
    assert.equal(created.bundle.receipt?.integrityOnly, true);

    const validated = await validateWorkOrderBundle(created.json);
    assert.equal(validated.ok, true);
    assert.equal(validated.receiptMatches, true);
    assert.equal(validated.bundle?.ownerApproval.approved, false);

    // Tampering task title after receipt generation MUST fail receipt integrity check
    const tampered = JSON.parse(created.json);
    tampered.tasks[0].title = 'Tampered title';
    const tamperedRes = await validateWorkOrderBundle(JSON.stringify(tampered));
    assert.equal(tamperedRes.ok, false);
    assert.equal(tamperedRes.receiptMatches, false);
  });

  it('handles explicit File System Access folder picker cancelled, denied, unsupported, and versioned write cleanly', async () => {
    // Cancelled (AbortError)
    const cancelled = await pickExchangeFolderReadOnly(async () => {
      const err = new Error('User cancelled');
      err.name = 'AbortError';
      throw err;
    });
    assert.equal(cancelled.ok, false);
    assert.equal(cancelled.cancelled, true);

    // Denied (NotAllowedError)
    const denied = await pickExchangeFolderReadOnly(async () => {
      const err = new Error('Permission denied');
      err.name = 'NotAllowedError';
      throw err;
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.denied, true);

    // Successful read-only preview + explicit versioned file export
    const writtenFiles: Record<string, string> = {};
    const mockHandle: DirectoryHandleLike = {
      name: 'harborblock-exchange',
      async *values() {
        yield { name: 'work-order-v1.json', kind: 'file' as const };
      },
      async requestPermission() {
        return 'granted' as const;
      },
      async getFileHandle(name) {
        return {
          async createWritable() {
            return {
              async write(data) {
                writtenFiles[name] = data;
              },
              async close() {
                // noop
              },
            };
          },
        };
      },
    };

    const picked = await pickExchangeFolderReadOnly(async () => mockHandle);
    assert.equal(picked.ok, true);
    assert.equal(picked.folderName, 'harborblock-exchange');
    assert.equal(picked.entries.length, 1);

    const exported = await exportVersionedWorkOrderToFolder(
      picked.handle,
      'lighthouse-review',
      '{"ok":true}',
    );
    assert.equal(exported.ok, true);
    assert.ok(exported.fileName?.startsWith('lighthouse-review-'));
    assert.ok(exported.fileName?.endsWith('.json'));
    assert.equal(writtenFiles[exported.fileName!], '{"ok":true}');

    // Write permission denied returns clean denied result
    const writeDenied = await exportVersionedWorkOrderToFolder(
      { ...mockHandle, requestPermission: async () => 'denied' },
      'lighthouse-review',
      '{"ok":true}',
    );
    assert.equal(writeDenied.ok, false);
    assert.equal(writeDenied.denied, true);
  });
});
