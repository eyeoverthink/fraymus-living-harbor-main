import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Stopwatch } from './stopwatch.ts';

function clock(start = 0) {
  let current = start;
  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
  };
}

function expect<T>(actual: T) {
  return {
    toBe(expected: T) {
      assert.equal(actual, expected);
    },
  };
}

describe('Stopwatch', () => {
  it('reads zero before it starts', () => {
    expect(new Stopwatch(() => 5).elapsedMs()).toBe(0);
  });

  it('counts time while running', () => {
    const c = clock();
    const watch = new Stopwatch(c.now);
    watch.start();
    c.advance(2500);
    expect(watch.elapsedMs()).toBe(2500);
    expect(watch.running).toBe(true);
  });

  it('leaves paused time out', () => {
    const c = clock();
    const watch = new Stopwatch(c.now);
    watch.start();
    c.advance(1000);
    watch.pause();
    c.advance(60_000);
    expect(watch.elapsedMs()).toBe(1000);
    watch.start();
    c.advance(500);
    expect(watch.elapsedMs()).toBe(1500);
  });

  it('ignores repeated start and pause calls', () => {
    const c = clock();
    const watch = new Stopwatch(c.now);
    watch.start();
    c.advance(100);
    watch.start();
    c.advance(100);
    watch.pause();
    watch.pause();
    expect(watch.elapsedMs()).toBe(200);
  });

  it('resets to zero', () => {
    const c = clock();
    const watch = new Stopwatch(c.now);
    watch.start();
    c.advance(100);
    watch.reset();
    expect(watch.elapsedMs()).toBe(0);
    expect(watch.running).toBe(false);
  });
});
