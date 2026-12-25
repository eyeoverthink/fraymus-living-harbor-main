import test from 'node:test';
import assert from 'node:assert';
import { getHomeTvChannel, computeTvCameraPose, stepTvChannel } from './tvBroadcastChannels.ts';
import type { PersonaLifeSnapshot } from './personaLifeEngine';

test('tvBroadcastChannels includes Channel 8 Nordic Fjord screen-saver', () => {
  const ch8 = getHomeTvChannel(8);
  assert.strictEqual(ch8.name, 'Nordic Fjord');
  assert.strictEqual(ch8.district, 'Lofoten Fjord Sanctuary');

  const next = stepTvChannel(7, 1);
  assert.strictEqual(next, 8);

  const mockLife: PersonaLifeSnapshot = {
    clockMinuteOfDay: 540,
    formattedTime: '09:00 AM',
    personas: [],
    activeMoveIns: [],
    activeStudyGroups: [],
    timeline: [],
    commons: {
      solidarityIndex: 72,
      sharedFundCredits: 120,
      toolLibraryBorrows: 5,
      communityMealsServed: 24,
      moveInsCompleted: 2,
      activeMutualAidNote: 'Tool library borrowing active',
    },
  };

  const pose = computeTvCameraPose(8, 0, mockLife, 'tamsin-wrey');
  assert.strictEqual(pose.districtLabel, 'Lofoten Fjord Sanctuary');
  assert.ok(pose.bannerHeadline.includes('Screen-Saver Fjord'));
});
