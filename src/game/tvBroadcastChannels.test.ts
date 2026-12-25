import test from 'node:test';
import assert from 'node:assert';
import { getHomeTvChannel, computeTvCameraPose, stepTvChannel } from './tvBroadcastChannels';
import type { PersonaLifeSnapshot } from './personaLifeEngine';

test('tvBroadcastChannels includes Channel 8 Nordic Fjord screen-saver', () => {
  const ch8 = getHomeTvChannel(8);
  assert.strictEqual(ch8.name, 'Nordic Fjord');
  assert.strictEqual(ch8.district, 'Lofoten Fjord Sanctuary');

  const next = stepTvChannel(7, 1);
  assert.strictEqual(next, 8);

  const mockLife: PersonaLifeSnapshot = {
    dayNumber: 1,
    minuteOfDay: 540,
    formattedTime: '09:00 AM',
    weather: 'clear',
    temperatureC: 18,
    personas: [],
    activeMoveIns: [],
    activeStudyGroups: [],
    commons: { toolLibraryBorrows: 5, solidarityIndex: 72 },
  };

  const pose = computeTvCameraPose(8, 0, mockLife, 'tamsin-wrey');
  assert.strictEqual(pose.districtLabel, 'Lofoten Fjord Sanctuary');
  assert.ok(pose.bannerHeadline.includes('Screen-Saver Fjord'));
});
