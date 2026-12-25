// Commonwealth of Signals — 3-Act Episodic Campaign ("The Signal Under the Bay"),
// Sky Prompt Anomaly Fourth-Wall Engine, Under-Grid Subterranean Vault Terminals,
// and Inverse-Truman Live Leaderboard (Player vs. all 10 autonomous AI cast agents).
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node 22 `node --test`.

import type { CharacterSheet } from './characterBible.ts';

export type CampaignAct = 1 | 2 | 3;

export type MissionStepId =
  | 'answer_mateo_call'
  | 'ride_scooter_or_bridge'
  | 'air_fray_commercial'
  | 'descend_under_grid'
  | 'inspect_genesis_terminal'
  | 'vote_town_referendum'
  | 'resolve_screenwriter_beat'
  | 'trigger_sky_anomaly'
  | 'decode_undergrid_core';

export interface MissionStep {
  id: MissionStepId;
  act: CampaignAct;
  episodeTitle: string;
  title: string;
  objective: string;
  actionLabel: string;
  rewardCash: number;
  rewardShells: number;
  completed: boolean;
}

export interface SkyAnomalyEvent {
  id: string;
  promptText: string;
  entropyBits: number;
  radioInterrupt: string;
  witnessName: string;
  genesisTrace: string;
  timestampSec: number;
}

export interface UnderGridTerminal {
  id: 'term_genesis' | 'term_nyx_lab' | 'term_geothermal';
  code: string;
  title: string;
  x: number;
  z: number;
  accentHex: string;
  loreTitle: string;
  loreText: string;
  rewardCash: number;
  rewardShells: number;
  decrypted: boolean;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  role: string;
  credits: number;
  targetCredits: number;
  isPlayer: boolean;
  accentHex: string;
  rank: number;
}

export interface IncomingCallState {
  active: boolean;
  callerName: string;
  callerRole: string;
  accentHex: string;
  message: string;
  episodeCode: string;
}

export interface CampaignSnapshot {
  act: CampaignAct;
  dayNumber: number;
  actTitle: string;
  episodeTitle: string;
  activeStep: MissionStep | null;
  completedCount: number;
  totalSteps: number;
  steps: MissionStep[];
  incomingCall: IncomingCallState | null;
  inUnderGrid: boolean;
  underGridTerminals: UnderGridTerminal[];
  decryptedCount: number;
  lastLoreReveal: { title: string; text: string; code: string } | null;
  skyAnomalyCount: number;
  skyEntropyLevel: number; // 0..100
  lastAnomaly: SkyAnomalyEvent | null;
  anomalyLog: SkyAnomalyEvent[];
  leaderboard: LeaderboardEntry[];
  playerRank: number;
}

export const UNDER_GRID_Y = -28;

export const UNDER_GRID_BOUNDS = {
  halfW: 12.5,
  halfD: 10.5,
  exitX: 0,
  exitZ: 8.6,
} as const;

export function createInitialMissionSteps(): MissionStep[] {
  return [
    {
      id: 'answer_mateo_call',
      act: 1,
      episodeTitle: 'Ep. 01 · The 40-Credit Spark',
      title: 'Answer Mateo on First Street',
      objective: 'Pick up Mateo Valdez’s urgent call off the ferry — someone locked the Jingle Studio escrow.',
      actionLabel: 'Answer Mateo',
      rewardCash: 95,
      rewardShells: 2,
      completed: false,
    },
    {
      id: 'ride_scooter_or_bridge',
      act: 1,
      episodeTitle: 'Ep. 01 · The 40-Credit Spark',
      title: 'Sprint the Waterfront & Bridge',
      objective: 'Mount a VoltGlide e-scooter or cross onto the Grand Strait Suspension Bridge to spot Sora & Ikenna.',
      actionLabel: 'Mount VoltGlide',
      rewardCash: 130,
      rewardShells: 3,
      completed: false,
    },
    {
      id: 'air_fray_commercial',
      act: 1,
      episodeTitle: 'Ep. 01 · The 40-Credit Spark',
      title: 'Hijack CH 3 Airwaves',
      objective: 'Air a citizen-built fray:// commercial on First Street TV before Marcus Vane’s Friday audit.',
      actionLabel: 'Air CH 3 Spot',
      rewardCash: 165,
      rewardShells: 4,
      completed: false,
    },
    {
      id: 'descend_under_grid',
      act: 1,
      episodeTitle: 'Ep. 01 · The 40-Credit Spark',
      title: 'Drop Down a Harbor Tunnel',
      objective: 'Enter a stone Harbor Tunnel to discover The Under-Grid server vault beneath the bay.',
      actionLabel: 'Enter Under-Grid',
      rewardCash: 180,
      rewardShells: 4,
      completed: false,
    },
    {
      id: 'inspect_genesis_terminal',
      act: 2,
      episodeTitle: 'Ep. 02 · Signal Under the Bay',
      title: 'Decrypt Genesis Key 0xDEADBEEF',
      objective: 'Interact with a glowing Signal Terminal inside the Under-Grid vault to trace StreetLedger’s hidden root.',
      actionLabel: 'Decrypt Terminal',
      rewardCash: 220,
      rewardShells: 5,
      completed: false,
    },
    {
      id: 'vote_town_referendum',
      act: 2,
      episodeTitle: 'Ep. 02 · Battle for the Airwaves',
      title: 'Swing the Direct Democracy Ballot',
      objective: 'Cast your deciding vote in FrayPhone’s Town Surplus Poll against Marcus’s austerity block.',
      actionLabel: 'Open Ballot',
      rewardCash: 240,
      rewardShells: 5,
      completed: false,
    },
    {
      id: 'resolve_screenwriter_beat',
      act: 2,
      episodeTitle: 'Ep. 02 · Battle for the Airwaves',
      title: 'Back a Citizen in a Live Beat',
      objective: 'Accept an Underdog Rematch or Fourth-Wall Heist from the Screenwriter AI in FrayPhone.',
      actionLabel: 'Open Screenwriter',
      rewardCash: 280,
      rewardShells: 6,
      completed: false,
    },
    {
      id: 'trigger_sky_anomaly',
      act: 3,
      episodeTitle: 'Ep. 03 · Breaking the Sky Dome',
      title: 'Trigger the Sky Prompt Anomaly',
      objective: 'Type a weather/sky command in the / prompt bar and watch Harbor FM & Nyx catch the reality shift live.',
      actionLabel: 'Bend the Sky',
      rewardCash: 320,
      rewardShells: 7,
      completed: false,
    },
    {
      id: 'decode_undergrid_core',
      act: 3,
      episodeTitle: 'Ep. 03 · Breaking the Sky Dome',
      title: 'Unlock All 3 Under-Grid Relays',
      objective: 'Decrypt all three subterranean terminals linking Harborblock Bay and Frostspire’s Geothermal Core.',
      actionLabel: 'Explore Under-Grid',
      rewardCash: 500,
      rewardShells: 12,
      completed: false,
    },
  ];
}

export function createUnderGridTerminals(): UnderGridTerminal[] {
  return [
    {
      id: 'term_genesis',
      code: 'NODE-01 · 0xDEADBEEF',
      title: 'Genesis Ledger Root Terminal',
      x: -7.5,
      z: -3.5,
      accentHex: '#2dd4bf',
      loreTitle: 'Genesis Hash Trace: 0xDEADBEEF',
      loreText:
        'Every credit ever minted in StreetLedger traces back to a sealed harbor relay signed 0xDEADBEEF. Someone built this town as a cooperative experiment — and left the override console unlocked.',
      rewardCash: 180,
      rewardShells: 4,
      decrypted: false,
    },
    {
      id: 'term_nyx_lab',
      code: 'NODE-02 · NYX-BENCH',
      title: 'Nyx’s Fourth-Wall Signal Lab',
      x: 0.0,
      z: -7.2,
      accentHex: '#c084fc',
      loreTitle: 'Nyx’s Shannon Entropy Log',
      loreText:
        'Nyx taped three oscilloscopes to the lighthouse trunk line: "Whenever the newcomer types into the horizon bar, cloud entropy spikes past 7.4 bits in 120ms. We are not on an ordinary coastline."',
      rewardCash: 220,
      rewardShells: 5,
      decrypted: false,
    },
    {
      id: 'term_geothermal',
      code: 'NODE-03 · FROST-CORE',
      title: 'Sub-Strait Geothermal Conduit',
      x: 7.5,
      z: -3.5,
      accentHex: '#38bdf8',
      loreTitle: 'Frostspire Climate Splitter',
      loreText:
        'Dr. Astrid’s thermal pipeline runs straight under the East Strait — holding Frostspire at -2°C snow while Harborblock stays 22°C warm just 76 meters away. Both cities share one heartbeat.',
      rewardCash: 240,
      rewardShells: 6,
      decrypted: false,
    },
  ];
}

export function computeActMeta(act: CampaignAct): { dayNumber: number; actTitle: string } {
  if (act === 1) return { dayNumber: 1, actTitle: 'Act I · Fresh Off the Ferry' };
  if (act === 2) return { dayNumber: 4, actTitle: 'Act II · Battle for the Airwaves' };
  return { dayNumber: 6, actTitle: 'Act III · Breaking the Sky Dome' };
}

export function computeCommonwealthLeaderboard(
  cast: readonly CharacterSheet[],
  playerCredits: number,
  playerShells: number,
): LeaderboardEntry[] {
  // Player's Commonwealth score blends cash + shells civic impact on the exact 10,000 CR track
  const playerTotal = Math.round(playerCredits + playerShells * 45);
  const rows: Omit<LeaderboardEntry, 'rank'>[] = [
    {
      id: 'player',
      name: 'You (Newcomer)',
      role: 'Harborblock Signal Runner',
      credits: playerTotal,
      targetCredits: 10000,
      isPlayer: true,
      accentHex: '#2dd4bf',
    },
    ...cast.map((c) => ({
      id: c.id,
      name: c.fullName,
      role: c.role,
      credits: Math.round(c.goal.currentCredits),
      targetCredits: c.goal.targetCredits,
      isPlayer: false,
      accentHex: c.accentHex,
    })),
  ];

  rows.sort((a, b) => b.credits - a.credits);
  return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export class StoryCampaignEngine {
  private steps: MissionStep[];
  private terminals: UnderGridTerminal[];
  private incomingCall: IncomingCallState | null;
  private inUnderGrid: boolean;
  private lastLoreReveal: { title: string; text: string; code: string } | null;
  private skyAnomalyCount: number;
  private skyEntropyLevel: number;
  private anomalyLog: SkyAnomalyEvent[];
  private coldOpenFired: boolean;

  constructor() {
    this.steps = createInitialMissionSteps();
    this.terminals = createUnderGridTerminals();
    this.incomingCall = null;
    this.inUnderGrid = false;
    this.lastLoreReveal = null;
    this.skyAnomalyCount = 0;
    this.skyEntropyLevel = 14;
    this.anomalyLog = [];
    this.coldOpenFired = false;
  }

  public triggerColdOpenCall(): IncomingCallState {
    this.coldOpenFired = true;
    const call: IncomingCallState = {
      active: true,
      callerName: 'Mateo Valdez',
      callerRole: '94.1 Harbor FM · Street Radio Tower',
      accentHex: '#f59e0b',
      episodeCode: 'EP. 01 · THE 40-CREDIT SPARK',
      message:
        'You made the last boat. Don’t unpack yet—someone locked the Jingle Studio escrow, Ikenna just lost his scooter title on the bridge, and Nyx found a live signal under the plaza Harbor Tunnel.',
    };
    this.incomingCall = call;
    return call;
  }

  public hasColdOpenFired(): boolean {
    return this.coldOpenFired;
  }

  public answerIncomingCall(): {
    answered: boolean;
    rewardCash: number;
    rewardShells: number;
    summary: string;
  } {
    this.incomingCall = null;
    const res = this.completeStep('answer_mateo_call');
    return {
      answered: true,
      rewardCash: res.rewardCash,
      rewardShells: res.rewardShells,
      summary: res.newlyCompleted
        ? `Mateo's call answered! Episode 01 live (+$${res.rewardCash} & +${res.rewardShells} Shells).`
        : 'Call acknowledged.',
    };
  }

  public dismissIncomingCall(): void {
    this.incomingCall = null;
  }

  public completeStep(stepId: MissionStepId): {
    newlyCompleted: boolean;
    rewardCash: number;
    rewardShells: number;
    step?: MissionStep;
  } {
    const step = this.steps.find((s) => s.id === stepId);
    if (!step || step.completed) {
      return { newlyCompleted: false, rewardCash: 0, rewardShells: 0, step };
    }
    step.completed = true;
    if (stepId === 'answer_mateo_call') {
      this.incomingCall = null;
    }
    return {
      newlyCompleted: true,
      rewardCash: step.rewardCash,
      rewardShells: step.rewardShells,
      step,
    };
  }

  public setInUnderGrid(inside: boolean): {
    stepRewardCash: number;
    stepRewardShells: number;
    newlyDiscovered: boolean;
  } {
    this.inUnderGrid = inside;
    if (inside) {
      const res = this.completeStep('descend_under_grid');
      return {
        stepRewardCash: res.rewardCash,
        stepRewardShells: res.rewardShells,
        newlyDiscovered: res.newlyCompleted,
      };
    }
    return { stepRewardCash: 0, stepRewardShells: 0, newlyDiscovered: false };
  }

  public isInUnderGrid(): boolean {
    return this.inUnderGrid;
  }

  public decryptTerminal(terminalId: UnderGridTerminal['id']): {
    ok: boolean;
    alreadyDecrypted: boolean;
    terminal?: UnderGridTerminal;
    rewardCash: number;
    rewardShells: number;
    allDecrypted: boolean;
  } {
    const term = this.terminals.find((t) => t.id === terminalId);
    if (!term) {
      return { ok: false, alreadyDecrypted: false, rewardCash: 0, rewardShells: 0, allDecrypted: false };
    }
    this.lastLoreReveal = { title: term.loreTitle, text: term.loreText, code: term.code };
    if (term.decrypted) {
      return {
        ok: true,
        alreadyDecrypted: true,
        terminal: term,
        rewardCash: 0,
        rewardShells: 0,
        allDecrypted: this.terminals.every((t) => t.decrypted),
      };
    }

    term.decrypted = true;
    let rewardCash = term.rewardCash;
    let rewardShells = term.rewardShells;

    const firstStep = this.completeStep('inspect_genesis_terminal');
    rewardCash += firstStep.rewardCash;
    rewardShells += firstStep.rewardShells;

    const allDecrypted = this.terminals.every((t) => t.decrypted);
    if (allDecrypted) {
      const coreStep = this.completeStep('decode_undergrid_core');
      rewardCash += coreStep.rewardCash;
      rewardShells += coreStep.rewardShells;
    }

    return {
      ok: true,
      alreadyDecrypted: false,
      terminal: term,
      rewardCash,
      rewardShells,
      allDecrypted,
    };
  }

  /**
   * Called whenever the player uses the `/` God-tool weather/landscape prompt bar.
   * Turns a "weather gimmick" into a fourth-wall mystery: Harbor FM interrupts live,
   * Nyx measures Shannon entropy off the lighthouse, and Sky Entropy climbs toward 100%!
   */
  public recordSkyPromptAnomaly(
    promptText: string,
    weatherAfter: string,
    tempC: number,
    nowSec: number,
  ): {
    event: SkyAnomalyEvent;
    stepRewardCash: number;
    stepRewardShells: number;
  } {
    this.skyAnomalyCount += 1;
    this.skyEntropyLevel = Math.min(100, this.skyEntropyLevel + 28);
    const entropyBits = Number((6.45 + Math.min(1.5, this.skyAnomalyCount * 0.34)).toFixed(2));
    const witnesses = ['Nyx Kovacs', 'Mateo Valdez', 'Marcus Vane', 'Dr. Astrid Lindqvist'];
    const witnessName = witnesses[(this.skyAnomalyCount - 1) % witnesses.length];

    const radioTemplates = [
      `94.1 HARBOR FM BREAKING: "Uh, Harborblock? Did the sky just snap to ${weatherAfter} (${tempC}°C) in half a second? Nyx is measuring ${entropyBits} bits of Shannon entropy off the lighthouse!"`,
      `106.9 PIRATE BASS INTERCEPT: "Nyx here—someone just hit the horizon prompt again ('${promptText.slice(0, 32)}'). StreetLedger genesis hash 0xDEADBEEF just pulsed underneath the plaza!"`,
      `88.5 COMMONS WIRE: "Dr. Astrid confirms zero barometric front over the East Strait—the ${weatherAfter} shift was artificial. Check the Under-Grid terminal beneath Harbor Tunnel!"`,
    ];
    const radioInterrupt = radioTemplates[(this.skyAnomalyCount - 1) % radioTemplates.length];

    const event: SkyAnomalyEvent = {
      id: `anom-${this.skyAnomalyCount}`,
      promptText: promptText.trim(),
      entropyBits,
      radioInterrupt,
      witnessName,
      genesisTrace: `0xDEADBEEF::ENTROPY_${Math.round(entropyBits * 100)}`,
      timestampSec: nowSec,
    };
    this.anomalyLog = [event, ...this.anomalyLog].slice(0, 8);

    const stepRes = this.completeStep('trigger_sky_anomaly');
    return {
      event,
      stepRewardCash: stepRes.rewardCash,
      stepRewardShells: stepRes.rewardShells,
    };
  }

  public clearLoreReveal(): void {
    this.lastLoreReveal = null;
  }

  public getSnapshot(
    cast: readonly CharacterSheet[],
    playerCash: number,
    playerShells: number,
  ): CampaignSnapshot {
    const activeStep = this.steps.find((s) => !s.completed) ?? null;
    const act: CampaignAct = activeStep ? activeStep.act : 3;
    const meta = computeActMeta(act);
    const completedCount = this.steps.filter((s) => s.completed).length;
    const leaderboard = computeCommonwealthLeaderboard(cast, playerCash, playerShells);
    const playerEntry = leaderboard.find((r) => r.isPlayer);

    return {
      act,
      dayNumber: Math.min(7, meta.dayNumber + Math.floor(completedCount / 2)),
      actTitle: meta.actTitle,
      episodeTitle: activeStep ? activeStep.episodeTitle : 'Season Finale Complete · Signal Decoded',
      activeStep: activeStep ? { ...activeStep } : null,
      completedCount,
      totalSteps: this.steps.length,
      steps: this.steps.map((s) => ({ ...s })),
      incomingCall: this.incomingCall ? { ...this.incomingCall } : null,
      inUnderGrid: this.inUnderGrid,
      underGridTerminals: this.terminals.map((t) => ({ ...t })),
      decryptedCount: this.terminals.filter((t) => t.decrypted).length,
      lastLoreReveal: this.lastLoreReveal ? { ...this.lastLoreReveal } : null,
      skyAnomalyCount: this.skyAnomalyCount,
      skyEntropyLevel: this.skyEntropyLevel,
      lastAnomaly: this.anomalyLog[0] ? { ...this.anomalyLog[0] } : null,
      anomalyLog: this.anomalyLog.map((a) => ({ ...a })),
      leaderboard,
      playerRank: playerEntry?.rank ?? leaderboard.length,
    };
  }
}
