import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERSONA_BLUEPRINTS,
  PersonaLifeEngine,
  deriveEmotionLabel,
  formatMinuteOfDay,
  resolveScheduleBlock,
} from './personaLifeEngine.ts';
import {
  HOME_TV_CHANNELS,
  computeTvCameraPose,
  stepTvChannel,
} from './tvBroadcastChannels.ts';

describe('Turning-20 Persona Life, Schedules, Emotion & Mutual-Aid Socialism Engine', () => {
  it('initializes all 9 canon fraymus-personas at age 20 with complete 24-hour schedules', () => {
    assert.equal(PERSONA_BLUEPRINTS.length, 9);
    const engine = new PersonaLifeEngine(14 * 60);
    const snap = engine.getSnapshot();
    assert.equal(snap.personas.length, 9);

    for (const p of snap.personas) {
      assert.equal(p.age, 20);
      assert.ok(p.apartmentName.length > 0);
      assert.ok(p.friendCrew.length >= 2);
      // Verify 24h schedule covers every integer hour 0..23 cleanly
      for (let h = 0; h < 24; h++) {
        const { active } = resolveScheduleBlock(p.schedule, h);
        assert.ok(h >= active.startHour && h < active.endHour, `${p.slug} missing hour ${h}`);
      }
    }
  });

  it('tracks live schedule transitions across Chronos clock hours and updates 3D coordinates', () => {
    const engine = new PersonaLifeEngine(7 * 60 + 30); // 07:30 morning routine
    const morning = engine.getPersona('tamsin-wrey')!;
    assert.equal(morning.activeBlock.category, 'home_routine');
    assert.equal(morning.activeBlock.locationName, 'Lighthouse Point');

    // Advance to 13:30 flatpack move-in window
    engine.syncToClock(13 * 60 + 30, 5.0);
    const afternoon = engine.getPersona('tamsin-wrey')!;
    assert.equal(afternoon.activeBlock.category, 'flatpack_move_in');
    assert.equal(afternoon.activeBlock.locationName, 'Harbor Flatpack Depot');
    assert.ok(afternoon.worldX < 0, 'Tamsin should move toward Flatpack Depot on the west side');

    // Advance to 16:00 between-classes study group
    engine.syncToClock(16 * 60, 5.0);
    const study = engine.getPersona('tamsin-wrey')!;
    assert.equal(study.activeBlock.category, 'study_group');
    assert.equal(formatMinuteOfDay(16 * 60), '16:00');
  });

  it('supports helping a resident move in, joining study groups, and pooling mutual aid for the most stressed resident', () => {
    const engine = new PersonaLifeEngine(14 * 60);
    const beforeApt = engine.getPersona('tamsin-wrey')!.apartmentProgress;
    const beforeStress = engine.getPersona('tamsin-wrey')!.emotion.stress;

    const moveRes = engine.helpMoveIn('tamsin-wrey');
    assert.equal(moveRes.ok, true);
    assert.ok(moveRes.apartmentProgress > beforeApt);
    assert.ok(engine.getPersona('tamsin-wrey')!.emotion.stress < beforeStress);

    const studyBefore = engine.getPersona('kaveri-raghunathan')!.studyProgress;
    const studyRes = engine.joinStudyGroup('kaveri-raghunathan');
    assert.equal(studyRes.ok, true);
    assert.ok(studyRes.studyProgress > studyBefore);

    // June starts with the highest stress/lowest belonging (off-grid -> city adjustment)
    const juneStressBefore = engine.getPersona('june-mott')!.emotion.stress;
    const aidRes = engine.contributeMutualAid('ikenna-nwachukwu', 12);
    assert.equal(aidRes.ok, true);
    assert.equal(aidRes.recipientSlug, 'june-mott');
    assert.ok(engine.getPersona('june-mott')!.emotion.stress < juneStressBefore);
    assert.ok(engine.getSnapshot().commons.sharedFundCredits >= 197);
  });

  it('derives authentic emotional labels from mood, energy, belonging, stress, and activity', () => {
    assert.equal(deriveEmotionLabel(50, 50, 35, 72, 'home_routine'), 'Overwhelmed');
    assert.equal(deriveEmotionLabel(52, 65, 38, 40, 'home_routine'), 'Homesick');
    assert.equal(deriveEmotionLabel(74, 70, 78, 28, 'mutual_aid_coop'), 'Co-op Proud');
    assert.equal(deriveEmotionLabel(70, 65, 74, 30, 'flatpack_move_in'), 'Supported');
  });

  it('steps through all 9 Home TV channels (CH 00 Living Harbor to CH 08) and locks Channel 6 onto the tracked persona', () => {
    // CH 08 Nordic Fjord (already on main) and CH 00 Living Harbor (All-3 landing) make nine.
    assert.equal(HOME_TV_CHANNELS.length, 9);
    assert.equal(stepTvChannel(0, -1), 8);
    assert.equal(stepTvChannel(8, 1), 0);
    assert.equal(stepTvChannel(1, -1), 0);

    const engine = new PersonaLifeEngine(13 * 60 + 30);
    const snap = engine.getSnapshot();
    const ch1 = computeTvCameraPose(1, 2.0, snap, 'tamsin-wrey');
    assert.equal(ch1.districtLabel, 'East Strait Ferry Landing');

    const ch6 = computeTvCameraPose(6, 2.0, snap, 'june-mott');
    const june = engine.getPersona('june-mott')!;
    assert.ok(ch6.bannerHeadline.includes('June Mott'));
    assert.equal(ch6.lookX, june.worldX);
    assert.equal(ch6.lookZ, june.worldZ);
  });
});
