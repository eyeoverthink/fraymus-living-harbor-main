import test from 'node:test';
import assert from 'node:assert/strict';
import { MinecraftAiArenaEngine } from './minecraftAiArena.ts';

const livePayload = {
  live: true,
  players: [{ name: 'Nova', x: 8.5, y: 61, z: -29.3, dimension: 'minecraft:overworld' }],
  playerCount: 1,
  maxPlayers: 20,
  time: 18774,
  fetchedAt: '2026-12-26T00:00:00Z',
};

test('no bridge contact means replay mode and rcon disconnected', () => {
  const engine = new MinecraftAiArenaEngine();
  assert.equal(engine.presentationMode(), 'replay');
  assert.equal(engine.getSnapshot().rconConnected, false);
});

test('live payload flips presentation to live and syncs world time', () => {
  const engine = new MinecraftAiArenaEngine();
  engine.applyBridgePayload(livePayload);
  assert.equal(engine.presentationMode(), 'live');
  assert.equal(engine.getSnapshot().rconConnected, true);
  assert.equal(engine.getSnapshot().tickCount, 18774);
  assert.equal(engine.getLiveState()?.players[0]?.name, 'Nova');
});

test('dead bridge is offline state, not an exception', async () => {
  const engine = new MinecraftAiArenaEngine();
  const deadFetcher = (() => Promise.reject(new Error('connection refused'))) as unknown as typeof fetch;
  const result = await engine.pollBridgeOnce(deadFetcher, 'http://127.0.0.1:1');
  assert.equal(result.live, false);
  assert.equal(engine.presentationMode(), 'offline');
  assert.match(result.error ?? '', /connection refused/);
});

test('bridge refusal propagates as a thrown error — never invented success', async () => {
  const engine = new MinecraftAiArenaEngine();
  const refusingFetcher = (() =>
    Promise.resolve(new Response(JSON.stringify({ ok: false, error: 'rcon auth refused' }), { status: 503 }))) as unknown as typeof fetch;
  await assert.rejects(
    () => engine.sendLiveCommand(refusingFetcher, 'say hi', 'http://127.0.0.1:1'),
    /rcon auth refused/,
  );
});

test('successful live command returns the real server response text', async () => {
  const engine = new MinecraftAiArenaEngine();
  const okFetcher = (() =>
    Promise.resolve(new Response(JSON.stringify({ ok: true, response: 'Unknown command' }), { status: 200 }))) as unknown as typeof fetch;
  const out = await engine.sendLiveCommand(okFetcher, 'bw list', 'http://127.0.0.1:1');
  assert.equal(out, 'Unknown command');
});
