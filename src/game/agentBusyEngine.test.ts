import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCast } from './characterBible.ts';
import { AgentBusyEngine, stageForClockHour } from './agentBusyEngine.ts';

describe('AgentBusyEngine — 24-Hour Autonomous Cast Pipelines & Channel 2 Reality TV', () => {
  it('maps 24-hour clock blocks cleanly to research, field execution, and monetization stages', () => {
    assert.equal(stageForClockHour(9.0), 'research');
    assert.equal(stageForClockHour(15.0), 'field_exec');
    assert.equal(stageForClockHour(21.0), 'monetize');
  });

  it('advances all 10 cast members continuously, awards credits, completes civic duties, and emits FrameFeed posts', () => {
    const cast = createInitialCast();
    const engine = new AgentBusyEngine(cast);

    let totalCreditsAwarded = 0;
    let socialPostsCount = 0;

    for (let i = 0; i < 45; i++) {
      const res = engine.step(2.0, 14.5 + i * 0.2, cast);
      for (const a of res.creditAwards) totalCreditsAwarded += a.amount;
      if (res.socialPost) socialPostsCount += 1;
    }

    const snap = engine.getSnapshot();
    assert.equal(snap.agents.length, 10);
    assert.ok(totalCreditsAwarded > 300, 'Expected agents to earn real credits through pipelines & civic duties');
    assert.ok(snap.civicDutiesCompleted >= 5, 'Expected multiple Socialist Co-op civic duties completed');
    assert.ok(socialPostsCount >= 1, 'Expected autonomous FrameFeed social chatter');
    assert.ok(snap.agents.every((a) => a.activeTaskLabel.length > 0 && a.speechBubble.length > 0));
  });

  it('processes Channel 2 The Commons House immunity votes and rotates episodes cleanly', () => {
    const cast = createInitialCast();
    const engine = new AgentBusyEngine(cast);
    const before = engine.getSnapshot().realityTv;
    const nominee = before.nomineeIds[0];

    const voted = engine.voteRealityImmunity(nominee);
    assert.equal(voted.playerVotedFor, nominee);
    assert.ok((voted.votes[nominee] ?? 0) > (before.votes[nominee] ?? 0));

    const resolved = engine.resolveRealityEpisode();
    assert.ok(resolved.summary.includes('Immunity'));
    assert.equal(engine.getSnapshot().realityTv.episodeNumber, 2);
  });
});
