// "Keep Your Receipt" — Parallel Dusk Universe Story, Shop Receipt Memory,
// Autonomous AI Cartoon You ("The Other You"), The Two Pis, and 14 First Street Vault.
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node 22 `node:test`.

import { FIRST_STREET_STAGE, MINA_BOOTH } from '../shared/harborPlaces.ts';

export const KEEP_RECEIPT_STORAGE_KEY = 'harborblock_keep_your_receipt_v1';

export type ReceiptBeatId =
  | 'ferry_dusk_arrival'
  | 'mina_soup_and_key'
  | 'street_two_pis'
  | 'unlock_14_first_street'
  | 'basement_wall_revealed'
  | 'ongoing_cat_and_mouse';

export type CartoonAiMode =
  | 'stalking_player'
  | 'forging_receipt'
  | 'evading_sightline'
  | 'planting_clue'
  | 'watching_14_first';

export interface ThermalReceiptEntry {
  id: string;
  shopName: string;
  item: string;
  amount: number;
  billedTo: string;
  issuedBy: 'player' | 'cartoon_you';
  dayNumber: number;
  timeLabel: string;
  note: string;
  isAnomaly: boolean;
}

export interface DialogueCard {
  id: string;
  speaker: string;
  speakerKind: 'shopkeeper' | 'cartoon_pi' | 'real_pi' | 'cartoon_you' | 'vault_note';
  lines: string[];
  actionLabel?: string;
}

export interface KeepYourReceiptSaveData {
  version: 1;
  newcomerName: string;
  dayNumber: number;
  lastPlayedAtMs: number;
  beat: ReceiptBeatId;
  hasKey14: boolean;
  unlocked14FirstStreet: boolean;
  visitedBasement: boolean;
  metMina: boolean;
  boughtSoupCount: number;
  metCartoonPi: boolean;
  realPiArrived: boolean;
  sightingsLogged: number;
  confrontations: number;
  receipts: ThermalReceiptEntry[];
  awayDiscoveries: string[];
}

export interface KeepYourReceiptSnapshot {
  active: boolean;
  newcomerName: string;
  dayNumber: number;
  beat: ReceiptBeatId;
  objectiveTitle: string;
  objectiveDetail: string;
  hasKey14: boolean;
  unlocked14FirstStreet: boolean;
  visitedBasement: boolean;
  inBasement: boolean;
  metMina: boolean;
  boughtSoupCount: number;
  metCartoonPi: boolean;
  realPiArrived: boolean;
  sightingsLogged: number;
  confrontations: number;
  receipts: ThermalReceiptEntry[];
  awayDiscoveries: string[];
  cartoonYou: {
    x: number;
    z: number;
    yaw: number;
    mode: CartoonAiMode;
    lastSpottedDist: number;
    tauntLine: string;
  };
  cartoonPiPos: { x: number; z: number };
  realPiPos: { x: number; z: number; visible: boolean };
  minaShopPos: { x: number; z: number };
  shop14Pos: { x: number; z: number };
  activeDialogue: DialogueCard | null;
}

export const DUSK_LANDMARKS = {
  ferrySpawn: { x: 0.2, z: 14.8 },
  minaSoupShop: MINA_BOOTH,
  cartoonPiSpot: { x: -6.2, z: 11.3 },
  realPiStart: { x: -10.4, z: 12.2 },
  realPiConfrontSpot: { x: -7.8, z: 11.4 },
  shop14FirstStreet: FIRST_STREET_STAGE,
} as const;

const CARTOON_YOU_WAYPOINTS: ReadonlyArray<{ x: number; z: number; mode: CartoonAiMode; spotName: string; item: string; amount: number }> = [
  { x: -3.9, z: 11.3, mode: 'forging_receipt', spotName: "Mina's Dusk Soup", item: 'Two Bowls of Clam Broth (No Spoon)', amount: 12 },
  { x: 6.6, z: 11.3, mode: 'watching_14_first', spotName: '14 First Street', item: 'Hardware Brass Duplicate Key #14-B', amount: 14 },
  { x: 9.7, z: 4.4, mode: 'planting_clue', spotName: 'First Street Payphone', item: 'Prepaid Coin Call to Your Own Number', amount: 3 },
  { x: -3.6, z: 15.6, mode: 'stalking_player', spotName: 'East Ferry Slip', item: 'Return Ferry Ticket (Stamped Yesterday)', amount: 4 },
  { x: 9.4, z: 10.9, mode: 'forging_receipt', spotName: 'Harbor Stationery', item: 'Red String & 40 Thermal Paper Rolls', amount: 18 },
];

const AWAY_ANOMALIES: ReadonlyArray<{ shopName: string; item: string; amount: number; note: string; clue: string }> = [
  {
    shopName: "Mina's Dusk Soup",
    item: 'Hot Clam Soup + Extra Napkin Sketch',
    amount: 7,
    note: 'Mina says you left a cartoon doodle of her ladle on the back.',
    clue: 'While you were away, Cartoon You ate at Mina’s and signed your name in thick black marker.',
  },
  {
    shopName: 'First Street Lock & Key',
    item: 'Third Copy of Key #14 (Stamped "DO NOT LOSE")',
    amount: 14,
    note: 'Ordered at 03:12 while the ferry was docked.',
    clue: 'A fresh lockshop receipt appeared under the door at 14 First Street.',
  },
  {
    shopName: 'Pi Street Jingle Booth',
    item: 'Cassette Loop: "Your Footsteps in 4/4"',
    amount: 9,
    note: 'Cartoon Pi traded it for three bent paperclips.',
    clue: 'Cartoon You bought a cassette recording of your own footsteps while you were gone.',
  },
  {
    shopName: 'Harbor Photo Mat',
    item: 'Passport Strip (All 4 Frames Are Ink Drawings)',
    amount: 11,
    note: 'Clerk swears you smiled too wide for the flash.',
    clue: 'A new ink-drawn photo strip of your face was pinned to the basement wall at 14 First Street.',
  },
];

export function getObjectiveForBeat(beat: ReceiptBeatId, newcomerName: string): { title: string; detail: string } {
  switch (beat) {
    case 'ferry_dusk_arrival':
      return {
        title: 'Step into Mina’s Dusk Soup Shop',
        detail: `Dusk at the ferry. A shopkeeper who has never seen ${newcomerName} waves from First Street: "Same as yesterday?"`,
      };
    case 'mina_soup_and_key':
      return {
        title: 'Buy Soup & Check Your Receipt',
        detail: 'Order a bowl of soup at Mina’s counter and inspect why your bill includes a key you never ordered.',
      };
    case 'street_two_pis':
      return {
        title: 'Talk to Cartoon Pi on First Street',
        detail: 'People whisper he’s crazy. Hear his strange question—and watch who walks up behind him.',
      };
    case 'unlock_14_first_street':
      return {
        title: 'Use Key #14 at 14 First Street',
        detail: 'Follow the receipt address to the empty shop at 14 First Street and unlock the door downstairs.',
      };
    case 'basement_wall_revealed':
      return {
        title: 'Inspect the Wall of Receipts Below 14 First St',
        detail: 'Look closely at the receipts pinned in your name and the cartoon drawing of your face.',
      };
    case 'ongoing_cat_and_mouse':
      return {
        title: 'Hunt Cartoon You Across Dusk Harbor',
        detail: 'Spot and confront your cartoon double—or sleep until tomorrow to see what new receipt they forge while you’re away.',
      };
  }
}

export class KeepYourReceiptEngine {
  private active = false;
  private inBasement = false;
  private newcomerName = 'Newcomer';
  private dayNumber = 1;
  private lastPlayedAtMs = Date.now();
  private beat: ReceiptBeatId = 'ferry_dusk_arrival';
  private hasKey14 = false;
  private unlocked14FirstStreet = false;
  private visitedBasement = false;
  private metMina = false;
  private boughtSoupCount = 0;
  private metCartoonPi = false;
  private realPiArrived = false;
  private sightingsLogged = 0;
  private confrontations = 0;
  private receipts: ThermalReceiptEntry[] = [];
  private awayDiscoveries: string[] = [];
  private activeDialogue: DialogueCard | null = null;

  // Autonomous AI Cartoon You state
  private cartoonPos = { x: 6.6, z: 11.3 };
  private cartoonYaw = 0;
  private cartoonMode: CartoonAiMode = 'watching_14_first';
  private cartoonWaypointIdx = 0;
  private cartoonWaitTimer = 2.0;
  private cartoonLastSpottedDist = 99;
  private cartoonTauntLine = 'Somebody with your face was already here yesterday.';
  private realPiPos: { x: number; z: number } = {
    x: DUSK_LANDMARKS.realPiStart.x,
    z: DUSK_LANDMARKS.realPiStart.z,
  };
  private seq = 1;

  constructor(serialized?: string | null, nowMs = Date.now()) {
    this.lastPlayedAtMs = nowMs;
    if (serialized) {
      this.hydrate(serialized, nowMs);
    } else {
      // Seed the mysterious "yesterday" receipt already sitting on Mina's spindle before you arrive!
      this.receipts = [
        {
          id: 'rcpt-yesterday-0',
          shopName: "Mina's Dusk Soup",
          item: 'Harbor Clam Soup (Corner Stool)',
          amount: 6,
          billedTo: this.newcomerName,
          issuedBy: 'cartoon_you',
          dayNumber: 0,
          timeLabel: '18:42',
          note: 'Paid in exact change by someone who looked drawn in black ink.',
          isAnomaly: true,
        },
      ];
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  public isInBasement(): boolean {
    return this.inBasement;
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.inBasement = false;
      this.activeDialogue = null;
    } else if (this.beat === 'ferry_dusk_arrival' && !this.metMina) {
      this.activeDialogue = {
        id: 'dlg-ferry-dusk',
        speaker: 'Mina (Dusk Soup Shop)',
        speakerKind: 'shopkeeper',
        lines: [
          'The ferry ramp clanks down into indigo fog. Across First Street, a lantern-lit soup counter opens its hatch.',
          '"Hey! Back already?" Mina calls out with a ladle in hand. "Same as yesterday?"',
        ],
        actionLabel: 'Walk to Mina’s Counter',
      };
    }
  }

  public setNewcomerName(name: string): void {
    const clean = name.trim().slice(0, 28);
    if (!clean) return;
    this.newcomerName = clean;
    for (const r of this.receipts) {
      if (r.billedTo === 'Newcomer') r.billedTo = clean;
    }
  }

  public dismissDialogue(): void {
    this.activeDialogue = null;
  }

  /**
   * Milestone 1: Mina's Dusk Soup Shop remembers every purchase and surprises you
   * on visit #1 with a bill for Key #14 (14 First Street) you never ordered.
   */
  public buySoupAtMina(timeLabel = '18:50'): {
    ok: boolean;
    cost: number;
    receiptsAdded: ThermalReceiptEntry[];
    grantedKey14: boolean;
  } {
    this.metMina = true;
    this.boughtSoupCount += 1;
    const added: ThermalReceiptEntry[] = [];

    const soupReceipt: ThermalReceiptEntry = {
      id: `rcpt-soup-${this.seq++}`,
      shopName: "Mina's Dusk Soup",
      item: this.boughtSoupCount === 1 ? 'Harbor Clam Soup' : `Harbor Clam Soup (#${this.boughtSoupCount} — Mina remembered!)`,
      amount: 6,
      billedTo: this.newcomerName,
      issuedBy: 'player',
      dayNumber: this.dayNumber,
      timeLabel,
      note:
        this.boughtSoupCount === 1
          ? 'Mina slid the bowl over before you even finished ordering.'
          : `Mina smiled: "Bowl #${this.boughtSoupCount}. You always ask for extra pepper—wait, that was the other you."`,
      isAnomaly: false,
    };
    this.receipts.unshift(soupReceipt);
    added.push(soupReceipt);

    let grantedKey14 = false;
    if (!this.hasKey14) {
      this.hasKey14 = true;
      grantedKey14 = true;
      const keyReceipt: ThermalReceiptEntry = {
        id: `rcpt-key14-${this.seq++}`,
        shopName: "Mina's Dusk Soup · Tab Carryover",
        item: 'Brass Key — 14 First Street (Back Stair)',
        amount: 14,
        billedTo: this.newcomerName,
        issuedBy: 'cartoon_you',
        dayNumber: this.dayNumber,
        timeLabel,
        note: 'YOU NEVER ORDERED THIS KEY. Stamped: "Hold behind register for your face."',
        isAnomaly: true,
      };
      this.receipts.unshift(keyReceipt);
      added.push(keyReceipt);

      if (this.beat === 'ferry_dusk_arrival' || this.beat === 'mina_soup_and_key') {
        this.beat = 'street_two_pis';
      }

      this.activeDialogue = {
        id: 'dlg-mina-key-bill',
        speaker: 'Mina (Dusk Soup Shop)',
        speakerKind: 'shopkeeper',
        lines: [
          '"Here’s your clam soup—and your key from last night’s tab. Fourteen credits for the copy, plus six for the broth."',
          'You stare at the warm brass key stamped 14 FIRST ST. You just stepped off the ferry ten minutes ago.',
          'Outside on First Street, a flat cel-shaded cartoon version of Pi is hawking jingles while pedestrians whisper.',
        ],
        actionLabel: 'Keep Receipt & Step Outside',
      };
    } else {
      const priorCount = this.receipts.filter((r) => r.shopName.startsWith("Mina's")).length;
      const forgedCount = this.receipts.filter((r) => r.issuedBy === 'cartoon_you').length;
      this.activeDialogue = {
        id: `dlg-mina-return-${this.boughtSoupCount}`,
        speaker: 'Mina (Dusk Soup Shop)',
        speakerKind: 'shopkeeper',
        lines: [
          `"Same as yesterday, ${this.newcomerName}? That makes ${this.boughtSoupCount} bowls I’ve poured for you—and ${forgedCount} weird tabs left on the hook."`,
          `Mina taps the receipt spindle (${priorCount} receipts remembered in your name). "Keep your receipt. The other you never forgets theirs."`,
        ],
        actionLabel: 'Pocket Receipt',
      };
    }

    return { ok: true, cost: 6, receiptsAdded: added, grantedKey14 };
  }

  /**
   * Milestone 2: Talk to Cartoon Pi on First Street ("why does everyone have holes in their skin?")
   * and trigger Real Pi walking up right behind him!
   */
  public triggerTwoPisEncounter(): DialogueCard {
    this.metCartoonPi = true;
    this.realPiArrived = true;
    this.realPiPos = {
      x: DUSK_LANDMARKS.realPiConfrontSpot.x,
      z: DUSK_LANDMARKS.realPiConfrontSpot.z,
    };

    if (this.beat === 'ferry_dusk_arrival' || this.beat === 'mina_soup_and_key' || this.beat === 'street_two_pis') {
      this.beat = this.hasKey14 ? 'unlock_14_first_street' : 'mina_soup_and_key';
    }

    const card: DialogueCard = {
      id: 'dlg-two-pis',
      speaker: 'Cartoon Pi → Real Pi',
      speakerKind: 'cartoon_pi',
      lines: [
        'People on the curb whisper that the street jingle seller has lost his mind. Up close, his outline is thick black ink.',
        'Cartoon Pi leans in with saucer eyes: "Buy a jingle! Hey—can I ask you something? Why does everyone on this street have tiny holes in their skin?"',
        'Heavy footsteps stop beside you. The REAL Pi stares dead at his cartoon double, then looks at you: "Who gave him my tape deck—and why did a cartoon wearing YOUR face just slip behind 14 First Street?"',
      ],
      actionLabel: this.hasKey14 ? 'Head to 14 First Street' : 'Get Key #14 at Mina’s First',
    };
    this.activeDialogue = card;
    return card;
  }

  /**
   * Milestone 3: Unlock 14 First Street with Key #14 and descend into the subterranean receipt wall!
   */
  public unlockAndEnter14FirstStreet(): { ok: boolean; error?: string; dialogue: DialogueCard } {
    if (!this.hasKey14) {
      const lockedCard: DialogueCard = {
        id: 'dlg-14-locked',
        speaker: '14 First Street (Empty Shop)',
        speakerKind: 'vault_note',
        lines: [
          'Papered windows. Dust on the brass transom: 14 FIRST STREET.',
          'The deadbolt is locked tight. Mina at the Dusk Soup Shop has a receipt—and a key—already billed to your name.',
        ],
        actionLabel: 'Back to Mina’s Shop',
      };
      this.activeDialogue = lockedCard;
      return { ok: false, error: 'Locked — get Brass Key #14 from Mina’s Dusk Soup receipt first.', dialogue: lockedCard };
    }

    this.unlocked14FirstStreet = true;
    this.visitedBasement = true;
    this.inBasement = true;
    if (this.beat !== 'ongoing_cat_and_mouse') {
      this.beat = 'basement_wall_revealed';
    }

    const card: DialogueCard = {
      id: 'dlg-14-basement',
      speaker: '14 First Street · Room Below',
      speakerKind: 'vault_note',
      lines: [
        'The empty shop smells like wet cedar and thermal paper. A narrow stair drops straight below the floorboards.',
        `Downstairs, a single tungsten bulb sways over a floor-to-ceiling WALL OF RECEIPTS—every single one billed to ${this.newcomerName}.`,
        'Pinned dead center in red string: a bold, hand-drawn CARTOON PORTRAIT OF YOUR FACE. The ink is still wet.',
      ],
      actionLabel: 'Inspect the Receipt Wall',
    };
    this.activeDialogue = card;
    return { ok: true, dialogue: card };
  }

  public inspectReceiptWall(): DialogueCard {
    this.beat = 'ongoing_cat_and_mouse';
    const forged = this.receipts.filter((r) => r.issuedBy === 'cartoon_you').length;
    const card: DialogueCard = {
      id: 'dlg-wall-inspected',
      speaker: '14 First Street · Wall of Receipts',
      speakerKind: 'vault_note',
      lines: [
        `${this.receipts.length} thermal receipts pinned in chronological order (${forged} forged by Cartoon You while you weren’t looking).`,
        'Scrawled below the cartoon drawing of your face: "YOU WERE AWAY. I KEPT YOUR PLACE WARM. CATCH ME BEFORE CLOSING."',
        'The hunt is live—track Cartoon You across Dusk Harbor, or sleep until tomorrow to see what new receipt they leave while you’re away.',
      ],
      actionLabel: 'Start the Hunt',
    };
    this.activeDialogue = card;
    return card;
  }

  public exitBasement(): void {
    this.inBasement = false;
  }

  /**
   * Real-time AI loop for "Cartoon You":
   * Hunts the player's territory, forges receipts, watches 14 First Street, and darts away
   * when the player spots them within close sightline!
   */
  public stepCartoonAi(
    dt: number,
    playerX: number,
    playerZ: number,
    timeLabel = '19:10',
  ): { spottedNow: boolean; forgedReceipt: ThermalReceiptEntry | null } {
    if (!this.active) return { spottedNow: false, forgedReceipt: null };

    // Smoothly walk Real Pi onto First Street after Cartoon Pi encounter
    if (this.realPiArrived) {
      const rdx = DUSK_LANDMARKS.realPiConfrontSpot.x - this.realPiPos.x;
      const rdz = DUSK_LANDMARKS.realPiConfrontSpot.z - this.realPiPos.z;
      const rdist = Math.hypot(rdx, rdz);
      if (rdist > 0.15) {
        const step = Math.min(rdist, dt * 3.2);
        this.realPiPos.x += (rdx / rdist) * step;
        this.realPiPos.z += (rdz / rdist) * step;
      }
    }

    const distToPlayer = Math.hypot(playerX - this.cartoonPos.x, playerZ - this.cartoonPos.z);
    const prevDist = this.cartoonLastSpottedDist;
    this.cartoonLastSpottedDist = Math.round(distToPlayer * 10) / 10;

    let spottedNow = false;
    let forgedReceipt: ThermalReceiptEntry | null = null;

    // If player gets close (< 5.5m), Cartoon You notices, grins, and darts to the next waypoint!
    if (!this.inBasement && distToPlayer < 5.5 && prevDist >= 5.5) {
      spottedNow = true;
      this.sightingsLogged += 1;
      this.cartoonMode = 'evading_sightline';
      this.cartoonWaypointIdx = (this.cartoonWaypointIdx + 1) % CARTOON_YOU_WAYPOINTS.length;
      this.cartoonWaitTimer = 0;
      this.cartoonTauntLine = 'Too slow! I already signed your name at the next corner.';
    }

    const wp = CARTOON_YOU_WAYPOINTS[this.cartoonWaypointIdx];
    const dx = wp.x - this.cartoonPos.x;
    const dz = wp.z - this.cartoonPos.z;
    const distToWp = Math.hypot(dx, dz);

    if (distToWp > 0.35) {
      const speed = this.cartoonMode === 'evading_sightline' ? 4.4 : 2.1;
      const step = Math.min(distToWp, dt * speed);
      this.cartoonPos.x += (dx / distToWp) * step;
      this.cartoonPos.z += (dz / distToWp) * step;
      this.cartoonYaw = Math.atan2(dx, dz);
    } else {
      this.cartoonMode = wp.mode;
      this.cartoonWaitTimer += dt;
      if (this.cartoonWaitTimer >= 11.0) {
        this.cartoonWaitTimer = 0;
        // Periodically forge a live receipt if the player hasn't caught them!
        if (this.receipts.length < 24 && wp.mode === 'forging_receipt') {
          forgedReceipt = {
            id: `rcpt-live-${this.seq++}`,
            shopName: wp.spotName,
            item: wp.item,
            amount: wp.amount,
            billedTo: this.newcomerName,
            issuedBy: 'cartoon_you',
            dayNumber: this.dayNumber,
            timeLabel,
            note: 'Printed seconds ago by your cartoon double while you were across the street.',
            isAnomaly: true,
          };
          this.receipts.unshift(forgedReceipt);
          this.cartoonTauntLine = `Fresh receipt printed at ${wp.spotName} — billed to ${this.newcomerName}.`;
        }
        this.cartoonWaypointIdx = (this.cartoonWaypointIdx + 1) % CARTOON_YOU_WAYPOINTS.length;
      }
    }

    return { spottedNow, forgedReceipt };
  }

  /**
   * Player catches/confronts Cartoon You on the street!
   */
  public confrontCartoonYou(): DialogueCard {
    this.confrontations += 1;
    this.sightingsLogged += 1;
    this.cartoonWaypointIdx = (this.cartoonWaypointIdx + 2) % CARTOON_YOU_WAYPOINTS.length;
    const nextWp = CARTOON_YOU_WAYPOINTS[this.cartoonWaypointIdx];
    this.cartoonPos = { x: nextWp.x, z: nextWp.z };
    this.cartoonMode = 'evading_sightline';

    const card: DialogueCard = {
      id: `dlg-confront-${this.confrontations}`,
      speaker: `Cartoon ${this.newcomerName}`,
      speakerKind: 'cartoon_you',
      lines: [
        'Your cartoon double freezes under a streetlight—flat bright colors, crisp black ink lines, wearing your exact jacket.',
        `"Caught me! Sort of." They flick a warm thermal receipt into your palm. "You leave the city for five minutes and I’m the only one keeping your tab alive. See you tomorrow—check Mina’s."`,
        'Before you can grab their sleeve, they duck around the corner toward First Street.',
      ],
      actionLabel: 'Keep Hunting',
    };
    this.activeDialogue = card;
    return card;
  }

  /**
   * Autonomous "While You Were Away / Tomorrow" Engine:
   * Runs both when reopening the game after real elapsed hours OR when the player
   * triggers "Simulate Tomorrow (While You Were Away)" to witness what Cartoon You did overnight!
   */
  public simulateWhileAway(daysElapsed = 1): {
    newDay: number;
    newReceipt: ThermalReceiptEntry;
    discovery: string;
  } {
    const stepDays = Math.max(1, Math.min(7, Math.floor(daysElapsed)));
    this.dayNumber += stepDays;
    this.lastPlayedAtMs = Date.now();

    const pick = AWAY_ANOMALIES[(this.dayNumber - 2 + AWAY_ANOMALIES.length) % AWAY_ANOMALIES.length];
    const newReceipt: ThermalReceiptEntry = {
      id: `rcpt-away-d${this.dayNumber}-${this.seq++}`,
      shopName: pick.shopName,
      item: pick.item,
      amount: pick.amount,
      billedTo: this.newcomerName,
      issuedBy: 'cartoon_you',
      dayNumber: this.dayNumber,
      timeLabel: '03:14',
      note: pick.note,
      isAnomaly: true,
    };
    this.receipts.unshift(newReceipt);
    const discovery = `Day ${this.dayNumber}: ${pick.clue}`;
    this.awayDiscoveries.unshift(discovery);
    if (this.awayDiscoveries.length > 10) {
      this.awayDiscoveries.length = 10;
    }

    this.activeDialogue = {
      id: `dlg-away-day-${this.dayNumber}`,
      speaker: `Day ${this.dayNumber} · While You Were Away`,
      speakerKind: 'cartoon_you',
      lines: [
        `The dusk ferry returns for Day ${this.dayNumber}. While you were gone, the AI played Cartoon ${this.newcomerName}.`,
        pick.clue,
        `New receipt pinned to 14 First Street: "${pick.item}" ($${pick.amount}) at ${pick.shopName}.`,
      ],
      actionLabel: 'Inspect New Clue',
    };

    return { newDay: this.dayNumber, newReceipt, discovery };
  }

  public serialize(nowMs = Date.now()): string {
    const data: KeepYourReceiptSaveData = {
      version: 1,
      newcomerName: this.newcomerName,
      dayNumber: this.dayNumber,
      lastPlayedAtMs: nowMs,
      beat: this.beat,
      hasKey14: this.hasKey14,
      unlocked14FirstStreet: this.unlocked14FirstStreet,
      visitedBasement: this.visitedBasement,
      metMina: this.metMina,
      boughtSoupCount: this.boughtSoupCount,
      metCartoonPi: this.metCartoonPi,
      realPiArrived: this.realPiArrived,
      sightingsLogged: this.sightingsLogged,
      confrontations: this.confrontations,
      receipts: this.receipts.slice(0, 32),
      awayDiscoveries: this.awayDiscoveries.slice(0, 10),
    };
    return JSON.stringify(data);
  }

  private hydrate(raw: string, nowMs: number): void {
    try {
      const parsed = JSON.parse(raw) as Partial<KeepYourReceiptSaveData>;
      if (parsed.version !== 1) return;
      if (typeof parsed.newcomerName === 'string' && parsed.newcomerName.trim()) {
        this.newcomerName = parsed.newcomerName.trim();
      }
      if (typeof parsed.dayNumber === 'number' && parsed.dayNumber >= 1) {
        this.dayNumber = Math.floor(parsed.dayNumber);
      }
      if (typeof parsed.beat === 'string') {
        this.beat = parsed.beat as ReceiptBeatId;
      }
      this.hasKey14 = Boolean(parsed.hasKey14);
      this.unlocked14FirstStreet = Boolean(parsed.unlocked14FirstStreet);
      this.visitedBasement = Boolean(parsed.visitedBasement);
      this.metMina = Boolean(parsed.metMina);
      this.boughtSoupCount = typeof parsed.boughtSoupCount === 'number' ? parsed.boughtSoupCount : 0;
      this.metCartoonPi = Boolean(parsed.metCartoonPi);
      this.realPiArrived = Boolean(parsed.realPiArrived);
      this.sightingsLogged = typeof parsed.sightingsLogged === 'number' ? parsed.sightingsLogged : 0;
      this.confrontations = typeof parsed.confrontations === 'number' ? parsed.confrontations : 0;
      if (Array.isArray(parsed.receipts) && parsed.receipts.length > 0) {
        this.receipts = parsed.receipts;
      }
      if (Array.isArray(parsed.awayDiscoveries)) {
        this.awayDiscoveries = parsed.awayDiscoveries;
      }
      // If real time elapsed >= 4 hours while the player was away, Cartoon You acted overnight!
      const prevMs = typeof parsed.lastPlayedAtMs === 'number' ? parsed.lastPlayedAtMs : nowMs;
      const elapsedHours = (nowMs - prevMs) / (1000 * 60 * 60);
      if (elapsedHours >= 4) {
        const awayDays = Math.max(1, Math.min(3, Math.floor(elapsedHours / 12) || 1));
        this.simulateWhileAway(awayDays);
      }
      this.lastPlayedAtMs = nowMs;
    } catch {
      // ignore corrupted local storage
    }
  }

  public getSnapshot(): KeepYourReceiptSnapshot {
    const obj = getObjectiveForBeat(this.beat, this.newcomerName);
    return {
      active: this.active,
      newcomerName: this.newcomerName,
      dayNumber: this.dayNumber,
      beat: this.beat,
      objectiveTitle: obj.title,
      objectiveDetail: obj.detail,
      hasKey14: this.hasKey14,
      unlocked14FirstStreet: this.unlocked14FirstStreet,
      visitedBasement: this.visitedBasement,
      inBasement: this.inBasement,
      metMina: this.metMina,
      boughtSoupCount: this.boughtSoupCount,
      metCartoonPi: this.metCartoonPi,
      realPiArrived: this.realPiArrived,
      sightingsLogged: this.sightingsLogged,
      confrontations: this.confrontations,
      receipts: this.receipts.map((r) => ({ ...r })),
      awayDiscoveries: [...this.awayDiscoveries],
      cartoonYou: {
        x: this.cartoonPos.x,
        z: this.cartoonPos.z,
        yaw: this.cartoonYaw,
        mode: this.cartoonMode,
        lastSpottedDist: this.cartoonLastSpottedDist,
        tauntLine: this.cartoonTauntLine,
      },
      cartoonPiPos: { ...DUSK_LANDMARKS.cartoonPiSpot },
      realPiPos: { ...this.realPiPos, visible: this.realPiArrived },
      minaShopPos: { ...DUSK_LANDMARKS.minaSoupShop },
      shop14Pos: { ...DUSK_LANDMARKS.shop14FirstStreet },
      activeDialogue: this.activeDialogue
        ? { ...this.activeDialogue, lines: [...this.activeDialogue.lines] }
        : null,
    };
  }
}
