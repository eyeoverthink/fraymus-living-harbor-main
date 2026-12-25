import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialCast,
  evaluateScreenwriterBeat,
  ScreenwriterDirector,
  TURNAROUND_PROMPT_PREFIX,
  RADIO_STATIONS,
  TV_CHANNELS,
  APARTMENT_CATALOG,
  FRAY_APP_CATALOG,
} from './characterBible.ts';

describe('Commonwealth Cast Bible & Turnaround Sheets', () => {
  it('defines all 10 named cast members with 5-angle TripoSR specs and 10,000 CR goals', () => {
    const cast = createInitialCast();
    assert.equal(cast.length, 10);

    const ids = new Set(cast.map((c) => c.id));
    for (const required of [
      'mateo',
      'nyx',
      'ikenna',
      'pi',
      'sora',
      'dez',
      'astrid',
      'marcus',
      'juno',
      'coach_bell',
    ]) {
      assert.ok(ids.has(required as typeof cast[number]['id']), `Missing cast member ${required}`);
    }

    for (const member of cast) {
      assert.equal(member.turnaroundSpec.angles.length, 5);
      assert.ok(member.turnaroundSpec.tripoPrompt.startsWith(TURNAROUND_PROMPT_PREFIX));
      assert.ok(member.turnaroundImageUrl.startsWith('/characters/'));
      assert.equal(member.goal.targetCredits, 10000);
      assert.ok(member.goal.currentCredits > 0 && member.goal.currentCredits < 10000);
    }
  });
});

describe('Screenwriter AI Psychology & Director Engine', () => {
  it('fires UNDERDOG_REMATCH_OFFER when an agent hits >=2 losses and high tilt', () => {
    const director = new ScreenwriterDirector();
    // Ikenna starts with 1 loss; one simulated loss triggers consecutiveLosses=2 & tilt>=0.65
    const beat = director.simulateAgentLoss('ikenna');
    assert.ok(beat !== null);
    assert.equal(beat.kind, 'UNDERDOG_REMATCH_OFFER');
    assert.equal(beat.subjectId, 'ikenna');
    assert.equal(beat.partnerId, 'coach_bell');

    const result = director.acceptActiveBeat();
    assert.equal(result.ok, true);
    assert.ok(result.rewardCash >= 360);
    const updatedIkenna = director.getCastMember('ikenna')!;
    assert.equal(updatedIkenna.consecutiveLosses, 0);
    assert.ok(updatedIkenna.tiltLevel < 0.35);
  });

  it('fires FOURTH_WALL_HEIST_HOOK anti-sandbagging protocol for high-meta bored agent', () => {
    const cast = createInitialCast();
    const nyx = cast.find((c) => c.id === 'nyx')!;
    nyx.metaAwareness = 0.94;
    nyx.boredomLevel = 0.82;

    const beat = evaluateScreenwriterBeat(cast, 120, 7);
    assert.equal(beat.kind, 'FOURTH_WALL_HEIST_HOOK');
    assert.equal(beat.subjectId, 'nyx');
    assert.equal(beat.rewardCash, 420);
  });

  it('runs autonomous Direct Democracy AI votes, UBD dividend, apartments, skills, and mock commercials', () => {
    const director = new ScreenwriterDirector();
    const initial = director.getSnapshot();

    assert.equal(RADIO_STATIONS.length, 4);
    assert.equal(TV_CHANNELS.length, 3);
    assert.equal(APARTMENT_CATALOG.length, 3);
    assert.equal(FRAY_APP_CATALOG.length, 3);

    const totalAiVotes = initial.poll.proposals.reduce((sum, p) => sum + p.aiVotes, 0);
    assert.equal(totalAiVotes, 10, 'All 10 cast agents must cast autonomous poll votes');

    const pollAfterVote = director.votePoll('prop_arts');
    assert.equal(pollAfterVote.playerChoiceId, 'prop_arts');
    assert.ok(pollAfterVote.enactedTitle !== null);

    const ubd = director.claimUniversalDividend();
    assert.ok(ubd >= 180);

    const leaseFail = director.leaseApartment('frostspire_chalet', 100);
    assert.equal(leaseFail.ok, false);
    const leaseOk = director.leaseApartment('starter_studio', 500);
    assert.equal(leaseOk.ok, true);
    assert.equal(director.getSnapshot().leasedApartmentId, 'starter_studio');

    const spot = director.launchCommercial('tideshare');
    assert.ok(spot !== null);
    assert.equal(director.getSnapshot().activeTvChannel, 3);
    assert.equal(director.getSnapshot().activeCommercialAppId, 'tideshare');

    const skillRes = director.trainSkill('coding', 200);
    assert.equal(skillRes.ok, true);
    assert.ok((skillRes.skill?.xp ?? 0) > 30);

    const rel = director.interactRelationship('juno', 'coffee_date');
    assert.equal(rel.ok, true);
    assert.ok(rel.affinity > 44);
  });
});
