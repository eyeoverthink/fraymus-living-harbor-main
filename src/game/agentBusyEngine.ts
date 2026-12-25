// 24-Hour Autonomous Agent Busy-Work & Friction Engine
// Drives all 10 named cast members through continuous 3-stage hustle pipelines toward 10,000 CR,
// rotating Socialist Co-op Civic Duties, 6-Track Mastery XP gains, Channel 2 Reality-TV drama,
// and autonomous FrameFeed social media posts + rival replies.
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node 22 `node --test`.

import type { CastId, CharacterSheet, SkillId } from './characterBible.ts';

export type HustleStage = 'research' | 'field_exec' | 'monetize';

export type CivicDutyKind =
  | 'battery_swap'
  | 'lamp_repair'
  | 'morale_audit'
  | 'geothermal_check'
  | 'union_picket';

export interface AgentBusyState {
  castId: CastId;
  fullName: string;
  stage: HustleStage;
  stageProgress: number; // 0..100
  activeTaskLabel: string;
  speechBubble: string;
  propHeld: 'phone' | 'laptop' | 'mic' | 'wrench' | 'clipboard';
  targetX: number;
  targetZ: number;
  targetLocationName: string;
  civicDuty: CivicDutyKind | null;
  primarySkill: SkillId;
  skillXp: number;
  completedPipelines: number;
  creditsEarnedTotal: number;
  realityHouseMember: boolean;
  realityVotes: number;
  realityStatus: 'safe' | 'nominated' | 'immune';
}

export interface RealityTvState {
  episodeNumber: number;
  title: string;
  activeCameraLabel: string;
  confessionalSpeaker: string;
  confessionalQuote: string;
  nomineeIds: [CastId, CastId];
  votes: Record<string, number>;
  playerVotedFor: CastId | null;
  secondsRemaining: number;
  lastEliminationSummary: string | null;
}

export interface AutoSocialEvent {
  authorId: CastId;
  authorName: string;
  accentHex: string;
  district: string;
  caption: string;
  rivalReply?: { authorName: string; text: string };
}

export interface AgentBusySnapshot {
  agents: AgentBusyState[];
  civicDutiesCompleted: number;
  activeCivicDutySummary: string;
  realityTv: RealityTvState;
  latestSpeech: { castId: CastId; speaker: string; line: string } | null;
}

interface CastPipelineBlueprint {
  castId: CastId;
  primarySkill: SkillId;
  research: { label: string; speech: string; x: number; z: number; loc: string; prop: AgentBusyState['propHeld'] };
  field: { label: string; speech: string; x: number; z: number; loc: string; prop: AgentBusyState['propHeld'] };
  monetize: { label: string; speech: string; x: number; z: number; loc: string; prop: AgentBusyState['propHeld'] };
  duty: CivicDutyKind;
  realityHouseMember: boolean;
}

export const CAST_PIPELINES: readonly CastPipelineBlueprint[] = [
  {
    castId: 'mateo',
    primarySkill: 'civic',
    research: { label: 'Auditing dawn ledger at Radio Tower', speech: 'Morning ledger balanced—ad queue opens at 09:00!', x: -16.8, z: -4.2, loc: '94.1 Harbor FM', prop: 'mic' },
    field: { label: 'Pitching shop co-op ad slots on First St', speech: 'Need a 15-sec spot before Marcus buys the hour?', x: -4.0, z: 14.2, loc: 'First Street Row', prop: 'clipboard' },
    monetize: { label: 'Moderating Town Hall broadcast debate', speech: 'Live from Central Fountain—who gets the surplus?', x: 1.8, z: 3.4, loc: 'Central Plaza', prop: 'mic' },
    duty: 'morale_audit',
    realityHouseMember: false,
  },
  {
    castId: 'nyx',
    primarySkill: 'coding',
    research: { label: 'Auditing Sky Prompt entropy in Under-Grid', speech: '0xDEADBEEF spiked 7.1 bits at dawn...', x: 10.6, z: -4.2, loc: 'Harbor Tunnel Access', prop: 'laptop' },
    field: { label: 'Compiling fray:// widget at Polytechnic Lab', speech: 'Pushing a patch that catches reality edits live.', x: 5.2, z: -15.6, loc: 'Civic Lab Terminal', prop: 'laptop' },
    monetize: { label: 'Planting 101.7 Neon Midnight puzzle bounty', speech: 'First runner to crack Node-02 takes 300 CR.', x: -10.5, z: -8.4, loc: 'North Promenade', prop: 'phone' },
    duty: 'geothermal_check',
    realityHouseMember: true,
  },
  {
    castId: 'ikenna',
    primarySkill: 'audio',
    research: { label: 'Syncing FrayBand percussion at Pi Studio', speech: '118 BPM locked—zero drift on the snare bus.', x: -15.8, z: 4.2, loc: 'Jingle Studio', prop: 'laptop' },
    field: { label: 'Bridge time-trial & VoltGlide battery swap', speech: 'Fresh packs on the East Pier—watch my split!', x: 26.5, z: -1.6, loc: 'Grand Strait Bridge', prop: 'wrench' },
    monetize: { label: 'Staking percussion royalties on Boardwalk', speech: 'Two losses? Run it back for 800 CR right now!', x: 2.0, z: 24.5, loc: 'South Boardwalk Pier', prop: 'phone' },
    duty: 'battery_swap',
    realityHouseMember: true,
  },
  {
    castId: 'pi',
    primarySkill: 'audio',
    research: { label: 'Composing seeded jingle stems at PiPet Shop', speech: 'Mulberry32 pentatonic hook is pure gold today.', x: 5.4, z: 16.8, loc: 'PiPet Shop & Synth', prop: 'laptop' },
    field: { label: 'Auditing shop co-op escrow fairness', speech: 'No shop drops below 40% morale on my watch!', x: -7.5, z: 6.5, loc: 'Harbor Bakery Co-op', prop: 'clipboard' },
    monetize: { label: 'Leading live FrayBand plaza jam session', speech: 'Stereo phase +0.92—drop in on the chorus!', x: 0.0, z: -5.4, loc: 'Fountain Amphitheater', prop: 'mic' },
    duty: 'union_picket',
    realityHouseMember: true,
  },
  {
    castId: 'sora',
    primarySkill: 'hustle',
    research: { label: 'Cutting OTIO multi-cam reel for CH 2', speech: 'Three angles locked—FrameFeed is gonna blow up!', x: 10.2, z: -16.4, loc: 'First Street TV', prop: 'phone' },
    field: { label: 'Filming Commons House Reality-TV challenge', speech: 'Confessional cam hot—who flipped the alliance?', x: 38.0, z: -1.6, loc: 'Bridge Midspan Set', prop: 'mic' },
    monetize: { label: 'Hosting VIP watch-party on Riverboat deck', speech: 'Vote immunity on FrayPhone before commercial!', x: -2.0, z: 25.0, loc: 'Boardwalk Landing', prop: 'phone' },
    duty: 'morale_audit',
    realityHouseMember: true,
  },
  {
    castId: 'dez',
    primarySkill: 'driving',
    research: { label: 'Tuning taxi suspension at Bridge approach', speech: 'New tires, clean torque—95% fare split rules!', x: 13.5, z: 2.2, loc: 'East Bridge Approach', prop: 'wrench' },
    field: { label: 'Running cross-strait CommonsRide dispatches', speech: 'Frostspire fare booked—hope the snow holds.', x: 52.0, z: 1.6, loc: 'Grand Strait Bridge', prop: 'phone' },
    monetize: { label: 'Repairing uprooted boulevard streetlamps', speech: 'City crew patched lamp #3—earned 65 CR!', x: 8.4, z: 9.5, loc: 'Harbor Boulevard', prop: 'wrench' },
    duty: 'lamp_repair',
    realityHouseMember: true,
  },
  {
    castId: 'astrid',
    primarySkill: 'coding',
    research: { label: 'Calibrating Frostspire Aurora Observatory', speech: 'Thermal gradient holds -2°C across the strait.', x: 85.0, z: -12.0, loc: 'Aurora Observatory', prop: 'laptop' },
    field: { label: 'Inspecting sub-strait geothermal conduits', speech: 'Pipeline pressure steady—zero variance.', x: 70.0, z: 2.0, loc: 'Frostspire Square', prop: 'clipboard' },
    monetize: { label: 'Publishing mathematical referendum guide', speech: 'Public transit grant yields +18% civic ROI.', x: 74.0, z: -6.0, loc: 'Frostspire Hall', prop: 'laptop' },
    duty: 'geothermal_check',
    realityHouseMember: false,
  },
  {
    castId: 'marcus',
    primarySkill: 'hustle',
    research: { label: 'Auditing Riverboat Casino float ledger', speech: 'House variance looks... pleasantly negotiable.', x: 64.0, z: 8.0, loc: 'Frostspire South Pier', prop: 'clipboard' },
    field: { label: 'Bidding on distressed shop CH 3 ad slots', speech: 'Cash advances at 12%—sign before Friday!', x: 72.0, z: 14.0, loc: 'Nordic Grand Hall', prop: 'phone' },
    monetize: { label: 'Hosting high-roller Lucky Wheel shift', speech: 'Step aboard the Riverboat—fortune favors bold!', x: 6.5, z: 25.5, loc: 'Riverboat Gangway', prop: 'clipboard' },
    duty: 'morale_audit',
    realityHouseMember: true,
  },
  {
    castId: 'juno',
    primarySkill: 'coding',
    research: { label: 'Modding VoltGlide firmware on boardwalk', speech: 'Testing +22% corner drift torque on Pier 2!', x: -7.5, z: 22.0, loc: 'Boardwalk Ramp', prop: 'laptop' },
    field: { label: 'Grinding UI/UX mastery at Polytechnic Lab', speech: 'Two more commits and fray://showcase ships!', x: 4.5, z: -16.2, loc: 'Polytechnic Terminal', prop: 'laptop' },
    monetize: { label: 'Shipping FrayPhone widget drop for Creator Pool', speech: 'New FrameFeed filter live—tips rolling in!', x: -4.2, z: 9.8, loc: 'South Cafe Co-op', prop: 'phone' },
    duty: 'battery_swap',
    realityHouseMember: false,
  },
  {
    castId: 'coach_bell',
    primarySkill: 'hospitality',
    research: { label: 'Leading Civic Rhetoric workshop at Conservatory', speech: 'Organize the block—no citizen falls behind!', x: 64.0, z: -4.0, loc: 'Frostspire Commons', prop: 'clipboard' },
    field: { label: 'Checking in on tilted citizens with pep talk', speech: 'Shake off the bad beat—back in the race!', x: 61.5, z: 6.2, loc: 'Frostspire Pier', prop: 'mic' },
    monetize: { label: 'Rallying Town Surplus voter turnout', speech: 'Keep the surplus above 200 CR for dawn UBD!', x: 68.5, z: 2.5, loc: 'Clocktower Square', prop: 'clipboard' },
    duty: 'union_picket',
    realityHouseMember: false,
  },
];

const REALITY_QUOTES: ReadonlyArray<{ speaker: string; quote: string }> = [
  { speaker: 'Sora Vance', quote: '"I carried the bridge challenge solo while Marcus was counting chips—viewers, check the replay!"' },
  { speaker: 'Nyx Kovacs', quote: '"Half the house thinks this penthouse is normal. Meanwhile the studio cameras track our credit balance."' },
  { speaker: 'Ikenna Okafor', quote: '"Vote me safe tonight and I’m dropping a free FrayBand set at Harbor Plaza tomorrow!"' },
  { speaker: 'Marcus Vane', quote: '"Charity makes cute speeches, Sora. Escrow makes payroll. Keep me in the house for real stakes."' },
  { speaker: 'Pi Lin', quote: '"If we split the prize pot with the school fund, everybody wins—even Dez’s taxi union!"' },
  { speaker: 'Dez Morales', quote: '"You hear everything in the front seat of a cab. Ask Sora who actually locked the studio mic."' },
];

const REALITY_CAMERAS = [
  'CAM-A · Glass Lounge Wide',
  'CAM-B · Confessional Close-Up',
  'CAM-C · Balcony Bay Overlook',
];

export function stageForClockHour(hour: number): HustleStage {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 7 && h < 12.5) return 'research';
  if (h >= 12.5 && h < 18.5) return 'field_exec';
  return 'monetize';
}

export class AgentBusyEngine {
  private states = new Map<CastId, AgentBusyState>();
  private civicDutiesCompleted = 0;
  private activeCivicDutySummary = 'VoltGlide battery swaps & lamp repairs active across both cities.';
  private realityTv: RealityTvState;
  private latestSpeech: { castId: CastId; speaker: string; line: string } | null = null;
  private tickCounter = 0;
  private cameraIdx = 0;
  private quoteIdx = 0;

  constructor(cast: readonly CharacterSheet[]) {
    for (const c of cast) {
      const bp = CAST_PIPELINES.find((p) => p.castId === c.id) ?? CAST_PIPELINES[0];
      this.states.set(c.id, {
        castId: c.id,
        fullName: c.fullName,
        stage: 'field_exec',
        stageProgress: 25 + ((c.id.length * 17) % 55),
        activeTaskLabel: bp.field.label,
        speechBubble: bp.field.speech,
        propHeld: bp.field.prop,
        targetX: bp.field.x,
        targetZ: bp.field.z,
        targetLocationName: bp.field.loc,
        civicDuty: null,
        primarySkill: bp.primarySkill,
        skillXp: 20,
        completedPipelines: 0,
        creditsEarnedTotal: 0,
        realityHouseMember: bp.realityHouseMember,
        realityVotes: bp.realityHouseMember ? 42 + ((c.fullName.length * 9) % 45) : 0,
        realityStatus: c.id === 'marcus' || c.id === 'ikenna' ? 'nominated' : bp.realityHouseMember ? 'safe' : 'safe',
      });
    }

    this.realityTv = {
      episodeNumber: 1,
      title: 'The Commons House · Ep. 01: Bridge Alliance Fracture',
      activeCameraLabel: REALITY_CAMERAS[0],
      confessionalSpeaker: REALITY_QUOTES[0].speaker,
      confessionalQuote: REALITY_QUOTES[0].quote,
      nomineeIds: ['marcus', 'ikenna'],
      votes: { marcus: 64, ikenna: 71 },
      playerVotedFor: null,
      secondsRemaining: 60,
      lastEliminationSummary: null,
    };
  }

  /**
   * Advances all 10 cast members through their 3-stage hustle pipelines & civic duties.
   * Returns credit payouts to feed directly into ScreenwriterDirector/StreetLedger and
   * any newly triggered autonomous FrameFeed social post!
   */
  public step(
    dt: number,
    clockHours: number,
    cast: readonly CharacterSheet[],
  ): {
    creditAwards: Array<{ castId: CastId; amount: number; reason: string }>;
    socialPost: AutoSocialEvent | null;
  } {
    this.tickCounter += 1;
    const creditAwards: Array<{ castId: CastId; amount: number; reason: string }> = [];
    let socialPost: AutoSocialEvent | null = null;

    // Advance Channel 2 Reality TV timer & auto-cut camera angles
    this.realityTv.secondsRemaining = Math.max(0, this.realityTv.secondsRemaining - dt);
    if (this.tickCounter % 8 === 0) {
      this.cameraIdx = (this.cameraIdx + 1) % REALITY_CAMERAS.length;
      this.realityTv.activeCameraLabel = REALITY_CAMERAS[this.cameraIdx];
      this.quoteIdx = (this.quoteIdx + 1) % REALITY_QUOTES.length;
      this.realityTv.confessionalSpeaker = REALITY_QUOTES[this.quoteIdx].speaker;
      this.realityTv.confessionalQuote = REALITY_QUOTES[this.quoteIdx].quote;
    }
    if (this.realityTv.secondsRemaining <= 0) {
      this.resolveRealityEpisode();
    }

    const preferredStage = stageForClockHour(clockHours);

    for (let i = 0; i < CAST_PIPELINES.length; i++) {
      const bp = CAST_PIPELINES[i];
      const st = this.states.get(bp.castId);
      if (!st) continue;

      // Deterministic staggered progression speed so cast members finish pipelines at lively intervals
      const speed = 7.5 + (i % 4) * 2.2;
      st.stageProgress += speed * dt;

      if (st.stageProgress >= 100) {
        st.stageProgress = 0;
        st.skillXp += 15;

        if (st.stage === 'research') {
          st.stage = 'field_exec';
          st.activeTaskLabel = bp.field.label;
          st.speechBubble = bp.field.speech;
          st.propHeld = bp.field.prop;
          st.targetX = bp.field.x;
          st.targetZ = bp.field.z;
          st.targetLocationName = bp.field.loc;
          st.civicDuty = bp.duty;
        } else if (st.stage === 'field_exec') {
          st.stage = 'monetize';
          st.activeTaskLabel = bp.monetize.label;
          st.speechBubble = bp.monetize.speech;
          st.propHeld = bp.monetize.prop;
          st.targetX = bp.monetize.x;
          st.targetZ = bp.monetize.z;
          st.targetLocationName = bp.monetize.loc;
          this.civicDutiesCompleted += 1;
          this.activeCivicDutySummary = `${st.fullName} completed ${bp.duty.replace(/_/g, ' ')} at ${bp.field.loc}.`;
          st.civicDuty = null;
          creditAwards.push({ castId: bp.castId, amount: 35, reason: `Civic co-op duty (${bp.duty})` });
        } else {
          // Completed full 3-stage pipeline! Award credits & cycle into clock-appropriate next stage
          st.completedPipelines += 1;
          const payout = 95 + (st.completedPipelines % 3) * 25;
          st.creditsEarnedTotal += payout;
          creditAwards.push({
            castId: bp.castId,
            amount: payout,
            reason: `Completed 3-stage hustle at ${bp.monetize.loc}`,
          });
          this.latestSpeech = { castId: bp.castId, speaker: st.fullName, line: bp.monetize.speech };

          // Emit an autonomous FrameFeed post for lively social chatter
          if (!socialPost) {
            const sheet = cast.find((c) => c.id === bp.castId);
            const rival = cast[(i + 3) % cast.length];
            socialPost = {
              authorId: bp.castId,
              authorName: st.fullName,
              accentHex: sheet?.accentHex ?? '#2dd4bf',
              district: bp.monetize.loc,
              caption: `${bp.monetize.label} — banked +${payout} CR toward 10k! ${bp.monetize.speech}`,
              rivalReply: rival
                ? {
                    authorName: rival.fullName,
                    text:
                      rival.id === 'marcus'
                        ? 'Cute margin. Wait until tonight’s Riverboat ledger settles.'
                        : 'Respect the hustle—see you on the Grand Strait Bridge!',
                  }
                : undefined,
            };
          }

          st.stage = preferredStage === 'monetize' ? 'research' : preferredStage;
          const nextSpec = st.stage === 'research' ? bp.research : bp.field;
          st.activeTaskLabel = nextSpec.label;
          st.speechBubble = nextSpec.speech;
          st.propHeld = nextSpec.prop;
          st.targetX = nextSpec.x;
          st.targetZ = nextSpec.z;
          st.targetLocationName = nextSpec.loc;
        }
      }
    }

    return { creditAwards, socialPost };
  }

  public voteRealityImmunity(castId: CastId): RealityTvState {
    if (!this.realityTv.nomineeIds.includes(castId)) {
      return { ...this.realityTv, votes: { ...this.realityTv.votes } };
    }
    this.realityTv.playerVotedFor = castId;
    this.realityTv.votes[castId] = (this.realityTv.votes[castId] ?? 0) + 15;
    const st = this.states.get(castId);
    if (st) {
      st.realityVotes += 15;
      st.realityStatus = 'immune';
    }
    return { ...this.realityTv, votes: { ...this.realityTv.votes } };
  }

  public resolveRealityEpisode(): { winnerId: CastId; summary: string } {
    const [a, b] = this.realityTv.nomineeIds;
    const votesA = this.realityTv.votes[a] ?? 0;
    const votesB = this.realityTv.votes[b] ?? 0;
    const winnerId: CastId = votesA >= votesB ? a : b;
    const runnerId: CastId = winnerId === a ? b : a;
    const winState = this.states.get(winnerId);
    const runState = this.states.get(runnerId);

    const summary = `CH 2 Vote Closed! ${winState?.fullName ?? winnerId} won Immunity (+180 CR); ${runState?.fullName ?? runnerId} faces tomorrow's rematch!`;
    this.realityTv.lastEliminationSummary = summary;
    this.realityTv.episodeNumber += 1;

    const houseIds: CastId[] = ['nyx', 'ikenna', 'pi', 'sora', 'dez', 'marcus'];
    const n1 = houseIds[(this.realityTv.episodeNumber * 2) % houseIds.length];
    const n2 = houseIds[(this.realityTv.episodeNumber * 2 + 3) % houseIds.length];
    this.realityTv.nomineeIds = [n1, n2];
    this.realityTv.votes = { [n1]: 48, [n2]: 52 };
    this.realityTv.playerVotedFor = null;
    this.realityTv.secondsRemaining = 60;
    this.realityTv.title = `The Commons House · Ep. 0${this.realityTv.episodeNumber}: Harbor Immunity Showdown`;

    return { winnerId, summary };
  }

  public getAgentState(castId: CastId): AgentBusyState | undefined {
    const st = this.states.get(castId);
    return st ? { ...st } : undefined;
  }

  public getSnapshot(): AgentBusySnapshot {
    return {
      agents: Array.from(this.states.values()).map((a) => ({ ...a })),
      civicDutiesCompleted: this.civicDutiesCompleted,
      activeCivicDutySummary: this.activeCivicDutySummary,
      realityTv: {
        ...this.realityTv,
        nomineeIds: [...this.realityTv.nomineeIds] as [CastId, CastId],
        votes: { ...this.realityTv.votes },
      },
      latestSpeech: this.latestSpeech ? { ...this.latestSpeech } : null,
    };
  }
}
