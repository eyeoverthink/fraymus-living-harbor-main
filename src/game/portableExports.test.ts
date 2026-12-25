import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createStarterWorld } from './worldLogic.ts';
import {
  PORTABLE_SAVE_SCHEMA,
  buildDownloadableOtioTimeline,
  buildPortableCitySaveEnvelope,
  encodeUtf8JsonBytes,
  parsePortableCitySaveEnvelope,
} from './portableExports.ts';
import {
  decodeTravelPacketHash,
  encodeCrossWorldPassportHash,
} from './duetMerger.ts';

describe('Portable Saves, Real OTIO 0.16 Export & Cross-World Receipt Passports', () => {
  it('round-trips a portable Mac <-> Windows save envelope with SceneOps, Keep Your Receipt state, and UTF-8 emojis intact', () => {
    const world = createStarterWorld();
    world.cash = 1480;
    const krJson = JSON.stringify({ version: 1, newcomerName: 'Vaughn ⚓', dayNumber: 2 });
    const env = buildPortableCitySaveEnvelope(world, [], krJson);
    assert.equal(env.schema, PORTABLE_SAVE_SCHEMA);

    const bytes = encodeUtf8JsonBytes(env);
    const decodedStr = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    assert.ok(decodedStr.includes('Vaughn ⚓'), 'UTF-8 emoji must survive without mangling to ??');

    const parsed = parsePortableCitySaveEnvelope(decodedStr);
    assert.ok(parsed);
    assert.equal(parsed.cityState.cash, 1480);
    assert.equal(parsed.keepReceiptState, krJson);
  });

  it('builds a valid OTIO Timeline.1 document with RationalTime.1 and ExternalReference.1 clips', () => {
    const otio = buildDownloadableOtioTimeline('First_Street_TV_Reel', 24, [
      { name: 'Dawn Patrol', targetUrl: 'fray://reels/dawn-patrol', frames: 240, sha256: 'abc123' },
    ]);
    assert.equal(otio.OTIO_SCHEMA, 'Timeline.1');
    assert.equal(otio.global_start_time.rate, 24);
    assert.equal(otio.tracks.children[0].children[0].media_reference.OTIO_SCHEMA, 'ExternalReference.1');
    assert.equal(otio.tracks.children[0].children[0].source_range.duration.value, 240);
  });

  it('embeds fraymus-passport-v1 schema, fxKeyId, and toonReceipts while stripping raw bearer/secret fields', () => {
    const hash = encodeCrossWorldPassportHash({
      version: 1,
      originWorld: 'harborblock_bay',
      destinationWorld: 'fraymus_city',
      holderName: 'Newcomer',
      walletCredits: 446,
      glowingShells: 4,
      timeOfDay: 'sunset',
      weather: 'fog',
      actNumber: 1,
      skyEntropyLevel: 18,
      installedApps: [],
      extraFields: {
        toonReceipts: [{ id: 'rcpt-1', item: 'Harbor Clam Soup', amount: 6 }],
        cartoonTrace: { dayNumber: 2, sightingsLogged: 1 },
        bearerToken: 'SHOULD_BE_STRIPPED',
        apiKey: 'SHOULD_BE_STRIPPED',
      },
      timestampIso: new Date().toISOString(),
    });

    assert.ok(hash.startsWith('#passport='));
    const decoded = decodeTravelPacketHash(hash);
    assert.ok(decoded);
    assert.equal(decoded.extraFields?.schema, 'fraymus-passport-v1');
    assert.equal(decoded.extraFields?.fxKeyId, 'fx-6cdb');
    assert.ok(Array.isArray(decoded.extraFields?.toonReceipts));
    assert.equal(decoded.extraFields?.bearerToken, undefined);
    assert.equal(decoded.extraFields?.apiKey, undefined);
  });
});
