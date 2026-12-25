import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWorldPrompt } from './worldPromptParser.ts';

test('parses weather, time of day, and multiple counted entities', () => {
  const result = parseWorldPrompt('stormy sunset with 2 lighthouses, 3 boats, and 4 pine trees');
  assert.equal(result.matched, true);
  assert.equal(result.weather, 'storm');
  assert.equal(result.timeOfDay, 'sunset');
  assert.equal(result.spawns.lighthouses, 2);
  assert.equal(result.spawns.boats[0]?.kind, 'sailboat');
  assert.equal(result.spawns.boats[0]?.count, 3);
  assert.equal(result.spawns.trees[0]?.kind, 'pine');
  assert.equal(result.spawns.trees[0]?.count, 4);
});

test('parses cherry blossom season, shops, citizens, and mario mechanics', () => {
  const result = parseWorldPrompt('sakura dawn with a cafe, 5 people, and mario warp pipes');
  assert.equal(result.matched, true);
  assert.equal(result.season, 'sakura');
  assert.equal(result.timeOfDay, 'dawn');
  assert.equal(result.spawns.shops[0]?.kind, 'cafe');
  assert.equal(result.spawns.citizens, 5);
  assert.ok(result.spawns.warpPipes >= 2);
  assert.ok(result.spawns.coins >= 6);
});

test('parses harbor tunnels, mystery crates, and glowing shells', () => {
  const result = parseWorldPrompt('2 harbor tunnels, 3 mystery crates, and 8 glowing shells');
  assert.equal(result.matched, true);
  assert.equal(result.spawns.warpPipes, 2);
  assert.equal(result.spawns.questionBlocks, 3);
  assert.equal(result.spawns.coins, 8);
});

test('parses snowy winter night and fleet of boats', () => {
  const result = parseWorldPrompt('snowy night with a fleet of boats and a pizzeria');
  assert.equal(result.matched, true);
  assert.equal(result.weather, 'snow');
  assert.equal(result.season, 'winter');
  assert.equal(result.timeOfDay, 'night');
  assert.equal(result.spawns.boats[0]?.count, 5);
  assert.equal(result.spawns.shops[0]?.kind, 'pizzeria');
});

test('handles empty or unrecognized prompts gracefully', () => {
  const empty = parseWorldPrompt('   ');
  assert.equal(empty.matched, false);

  const gibberish = parseWorldPrompt('xyzzy plugh');
  assert.equal(gibberish.matched, false);
});
