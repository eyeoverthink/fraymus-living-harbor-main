// Isolated actual Diorama departure method fixture; no browser or live balances.
// Agent: 🧊 Chill-B | https://github.com/eyeoverthink/macbook-windows-union/tree/main/agents/chill-b
// Execute separately with node --import tsx --test src/game/duetDioramaReceipt.fixture.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DioramaEngine } from './DioramaEngine.ts';
import { DuetBoardwalkEngine, decodePassport } from './duetMerger.ts';

test('actual Diorama departure uses runtime transit fare and retains money locally', () => {
  const orig = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
  for (const [freeTransitActive, source, expectedBack] of [
    [true, 'http://127.0.0.1:5290/game?test=sample#fragment', 'http://127.0.0.1:5290/game'],
    [false, 'http://localhost:5290/', 'http://localhost:5290/'],
    [false, 'https://hosted.example/game?test=sample#fragment', undefined],
    [false, 'not-a-url', undefined],
    [false, 'http://test:sample@localhost:5290/', undefined],
  ] as const) {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: {
      location: { href: source }, localStorage: { setItem() {} },
    } });
    const duetBoardwalk = new DuetBoardwalkEngine();
    duetBoardwalk.registerApprovedDestination('fraymus_city', 'http://127.0.0.1:5291/');
    const world = { cash: 650, coins: 7, atmosphere: { timeOfDay: 'dawn', weather: 'clear' } };
    const sms: Array<Record<string, unknown>> = [];
    const engine = Object.assign(Object.create(DioramaEngine.prototype), {
      world, duetBoardwalk,
      campaign: { getSnapshot: () => ({ act: 1, skyEntropyLevel: 4 }) },
      screenwriter: { getSnapshot: () => ({ cast: [], frayApps: [] }) },
      transit: { getSnapshot: () => ({ minuteOfDay: 480, formattedTime: '08:00', freeTransitActive }) },
      personalPhone: { recordFerryPassportSms: (receipt: Record<string, unknown>) => sms.push(receipt) },
      playerPos: { x: 0, y: 0, z: 0 }, persistPersonalPhone() {}, spawnBurst() {}, emitHudSnapshot() {},
    }) as DioramaEngine;
    const departure = engine.departCrossWorldFerry('fraymus_city', 'Test Resident', 'trv.fixture-01');
    assert.equal(departure.ok, true);
    const fare = freeTransitActive ? 0 : 4;
    assert.equal(world.cash, 650 - fare);
    assert.equal(world.coins, 7);
    assert.equal(departure.receipt?.fareCharged, fare);
    assert.equal(departure.receipt?.walletAfterFare, 650 - fare);
    const packet = decodePassport(departure.navigationUrl!);
    assert.equal(packet?.credits, 0);
    assert.equal(packet?.walletCredits, 0);
    assert.equal(packet?.glowingShells, 0);
    assert.equal(packet?.trip, 'trv.fixture-01');
    assert.equal(packet?.back, expectedBack);
    assert.equal(sms[0].walletCredits, 650 - fare);
    const retry = engine.departCrossWorldFerry('fraymus_city', 'Test Resident', 'trv.fixture-01');
    assert.equal(retry.idempotentReplay, true);
    assert.equal(retry.navigationUrl, departure.navigationUrl);
    assert.equal(world.cash, 650 - fare);
    assert.equal(sms.length, 1);
    assert.equal(duetBoardwalk.getSnapshot().civicFerryTreasury, fare);
  }
  } finally {
    if (orig) Object.defineProperty(globalThis, 'window', orig);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
