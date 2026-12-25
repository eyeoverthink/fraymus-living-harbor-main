import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCast } from './characterBible.ts';
import {
  StoryCampaignEngine,
  computeCommonwealthLeaderboard,
} from './storyCampaign.ts';

describe('StoryCampaignEngine — Signal Under the Bay & Sky Prompt Anomaly', () => {
  it('launches Act I Cold Open call from Mateo and advances mission rewards cleanly', () => {
    const campaign = new StoryCampaignEngine();
    const cast = createInitialCast();

    assert.equal(campaign.hasColdOpenFired(), false);
    const call = campaign.triggerColdOpenCall();
    assert.equal(call.callerName, 'Mateo Valdez');
    assert.equal(campaign.hasColdOpenFired(), true);

    const ans = campaign.answerIncomingCall();
    assert.equal(ans.answered, true);
    assert.equal(ans.rewardCash, 95);
    assert.equal(ans.rewardShells, 2);

    const snap = campaign.getSnapshot(cast, 135, 2);
    assert.equal(snap.completedCount, 1);
    assert.equal(snap.activeStep?.id, 'ride_scooter_or_bridge');
    assert.equal(snap.incomingCall, null);
  });

  it('tracks Under-Grid subterranean descent and decrypts all 3 genesis terminals', () => {
    const campaign = new StoryCampaignEngine();
    const cast = createInitialCast();

    const descend = campaign.setInUnderGrid(true);
    assert.equal(descend.newlyDiscovered, true);
    assert.equal(campaign.isInUnderGrid(), true);

    const t1 = campaign.decryptTerminal('term_genesis');
    assert.equal(t1.ok, true);
    assert.equal(t1.alreadyDecrypted, false);
    assert.ok(t1.rewardCash >= 180);

    const t2 = campaign.decryptTerminal('term_nyx_lab');
    assert.equal(t2.ok, true);
    assert.equal(t2.allDecrypted, false);

    const t3 = campaign.decryptTerminal('term_geothermal');
    assert.equal(t3.ok, true);
    assert.equal(t3.allDecrypted, true);

    const snap = campaign.getSnapshot(cast, 900, 12);
    assert.equal(snap.decryptedCount, 3);
    assert.ok(snap.lastLoreReveal?.code.includes('NODE-03'));
  });

  it('records Sky Prompt Anomalies with rising Shannon entropy and live Harbor FM interrupts', () => {
    const campaign = new StoryCampaignEngine();
    const cast = createInitialCast();

    const res = campaign.recordSkyPromptAnomaly('stormy night with 2 boats', 'storm', 18, 45);
    assert.ok(res.event.entropyBits > 6.5);
    assert.ok(res.event.radioInterrupt.includes('HARBOR FM'));
    assert.ok(res.event.genesisTrace.startsWith('0xDEADBEEF'));

    const snap = campaign.getSnapshot(cast, 650, 0);
    assert.equal(snap.skyAnomalyCount, 1);
    assert.ok(snap.skyEntropyLevel >= 40);
    assert.equal(snap.anomalyLog.length, 1);
  });

  it('ranks player alongside all 10 autonomous AI cast members on the Inverse-Truman leaderboard', () => {
    const cast = createInitialCast();
    const boardLow = computeCommonwealthLeaderboard(cast, 40, 0);
    assert.equal(boardLow.length, 11);
    assert.equal(boardLow[boardLow.length - 1].isPlayer, true);
    assert.equal(boardLow[boardLow.length - 1].rank, 11);

    const boardTop = computeCommonwealthLeaderboard(cast, 9500, 20);
    assert.equal(boardTop[0].isPlayer, true);
    assert.equal(boardTop[0].rank, 1);
  });
});
