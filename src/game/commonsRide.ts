// CommonsRide Co-op Rideshare Engine (Driver & Passenger Modes + Back-Seat Cast Dialogue)
// 95% Driver Keep / 5% Town Road & Transit Fund.
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node 22 `node --test`.

import type { CastId } from './characterBible.ts';

export type RideStatus = 'offline' | 'seeking' | 'pickup' | 'in_transit' | 'passenger_ride';

export interface RideFareOffer {
  id: string;
  passengerId: CastId;
  passengerName: string;
  accentHex: string;
  pickupName: string;
  pickupX: number;
  pickupZ: number;
  dropoffName: string;
  dropoffX: number;
  dropoffZ: number;
  baseFare: number;
  backseatLines: string[];
}

export interface CompletedRideReceipt {
  passengerName: string;
  grossFare: number;
  driverTake: number; // 95%
  roadFundCut: number; // 5%
  tip: number;
  rating: number; // 1..5
  quote: string;
}

export interface CommonsRideSnapshot {
  status: RideStatus;
  driverOnline: boolean;
  activeOffer: RideFareOffer | null;
  currentDialogueIndex: number;
  currentBackseatLine: string | null;
  completedRides: number;
  totalEarned: number;
  roadFundContributed: number;
  averageRating: number;
  lastReceipt: CompletedRideReceipt | null;
  passengerTargetName: string | null;
  passengerTargetX: number;
  passengerTargetZ: number;
}

export const RIDE_ROUTES: readonly RideFareOffer[] = [
  {
    id: 'ride-nyx-obs',
    passengerId: 'nyx',
    passengerName: 'Nyx Kovacs',
    accentHex: '#c084fc',
    pickupName: 'Harborblock Central Plaza',
    pickupX: 2.5,
    pickupZ: 13.5,
    dropoffName: 'Frostspire Aurora Observatory',
    dropoffX: 76.0,
    dropoffZ: -12.5,
    baseFare: 120,
    backseatLines: [
      'Nyx: "Take the Grand Strait Bridge fast—my spectrum analyzer just caught another 0xDEADBEEF burst."',
      'Nyx: "Wait... you ever notice how the temperature snaps from 22°C to -2°C halfway across these cables?"',
      'Nyx: "Drop me by Astrid’s dome. Adding a tip—keep the radio off Marcus’s station."',
    ],
  },
  {
    id: 'ride-sora-pier',
    passengerId: 'sora',
    passengerName: 'Sora Vance',
    accentHex: '#f43f5e',
    pickupName: 'First Street Outdoor TV',
    pickupX: 10.5,
    pickupZ: -14.2,
    dropoffName: 'South Boardwalk Carnival Pier',
    dropoffX: 0.0,
    dropoffZ: 22.0,
    baseFare: 90,
    backseatLines: [
      'Sora: "Film crew is late and CH 2 goes live in four minutes—floor it down Harbor Boulevard!"',
      'Sora: "Did you see Ikenna’s callout post on FrameFeed? I’m totally winning tonight’s immunity vote."',
      'Sora: "Right here by the Ferris wheel! Five stars—you’re going in tonight’s B-roll."',
    ],
  },
  {
    id: 'ride-pi-studio',
    passengerId: 'pi',
    passengerName: 'Pi Lin',
    accentHex: '#10b981',
    pickupName: 'PiPet Shop Boulevard',
    pickupX: 5.5,
    pickupZ: 15.6,
    dropoffName: 'Jingle Studio & Radio Row',
    dropoffX: -14.2,
    dropoffZ: 4.2,
    baseFare: 80,
    backseatLines: [
      'Pi: "Careful over the bumps—I’ve got two analog synth decks and fresh bakery espresso in the back!"',
      'Pi: "Mateo says if our co-op ad beats Marcus’s buyout bid, the whole street gets a dawn dividend."',
      'Pi: "Studio curb right ahead. Five stars and a bonus tip for the smooth driving!"',
    ],
  },
  {
    id: 'ride-astrid-plaza',
    passengerId: 'astrid',
    passengerName: 'Dr. Astrid Lindqvist',
    accentHex: '#38bdf8',
    pickupName: 'Frostspire Clocktower Square',
    pickupX: 72.0,
    pickupZ: 12.2,
    dropoffName: 'Harborblock Civic Terminal',
    dropoffX: 5.2,
    dropoffZ: -14.5,
    baseFare: 140,
    backseatLines: [
      'Dr. Astrid: "Thank you for braving the alpine drift—CommonsRide keeps both cities connected."',
      'Dr. Astrid: "If you descend the Under-Grid, inspect Node-03. The geothermal bridge splitter is my life’s work."',
      'Dr. Astrid: "Splendid transit time. 5% goes straight into the bridge maintenance fund."',
    ],
  },
  {
    id: 'ride-bell-hall',
    passengerId: 'coach_bell',
    passengerName: 'Coach Raymond Bell',
    accentHex: '#f59e0b',
    pickupName: 'East Ferry Pier',
    pickupX: 13.5,
    pickupZ: 4.5,
    dropoffName: 'Frostspire Nordic Grand Hall',
    dropoffX: 72.0,
    dropoffZ: 14.5,
    baseFare: 130,
    backseatLines: [
      'Coach Bell: "Appreciate the lift, newcomer! Ikenna’s spirits are way up since you backed him."',
      'Coach Bell: "Keep an eye on the South Boardwalk—word is Marcus is skimming the school carnival pot."',
      'Coach Bell: "Right outside the Grand Hall! Solid 5-star shift."',
    ],
  },
];

export function computeCoopFareSplit(grossFare: number, tip: number): {
  driverTake: number;
  roadFundCut: number;
} {
  const roadFundCut = Math.max(1, Math.round(grossFare * 0.05));
  const driverTake = Math.max(1, grossFare - roadFundCut) + Math.max(0, Math.round(tip));
  return { driverTake, roadFundCut };
}

export class CommonsRideEngine {
  private status: RideStatus = 'offline';
  private activeOffer: RideFareOffer | null = null;
  private dialogueIdx = 0;
  private dialogueTimer = 0;
  private offerCursor = 0;
  private completedRides = 0;
  private totalEarned = 0;
  private roadFundContributed = 0;
  private ratingSum = 0;
  private lastReceipt: CompletedRideReceipt | null = null;
  private passengerTargetName: string | null = null;
  private passengerTargetX = 0;
  private passengerTargetZ = 0;

  public toggleDriverOnline(): { online: boolean; offer: RideFareOffer | null; summary: string } {
    if (this.status !== 'offline' && this.status !== 'passenger_ride') {
      this.status = 'offline';
      this.activeOffer = null;
      this.dialogueIdx = 0;
      return { online: false, offer: null, summary: 'CommonsRide Driver Mode went Offline.' };
    }
    const nextOffer = RIDE_ROUTES[this.offerCursor % RIDE_ROUTES.length];
    this.offerCursor += 1;
    this.activeOffer = { ...nextOffer, backseatLines: [...nextOffer.backseatLines] };
    this.status = 'pickup';
    this.dialogueIdx = 0;
    this.dialogueTimer = 0;
    return {
      online: true,
      offer: this.activeOffer,
      summary: `CommonsRide ONLINE (95% split)! Pick up ${nextOffer.passengerName} at ${nextOffer.pickupName}.`,
    };
  }

  public startPassengerChauffeur(targetName: string, targetX: number, targetZ: number): void {
    this.status = 'passenger_ride';
    this.activeOffer = null;
    this.passengerTargetName = targetName;
    this.passengerTargetX = targetX;
    this.passengerTargetZ = targetZ;
  }

  public finishPassengerChauffeur(): void {
    if (this.status === 'passenger_ride') {
      this.status = 'offline';
      this.passengerTargetName = null;
    }
  }

  /**
   * Checks proximity to active pickup or dropoff curb beacons and advances back-seat dialogue.
   */
  public updateDriverPosition(
    x: number,
    z: number,
    dt: number,
  ): {
    pickedUp?: RideFareOffer;
    completed?: CompletedRideReceipt;
    newLine?: string;
  } {
    if (!this.activeOffer) return {};

    if (this.status === 'pickup') {
      const dist = Math.hypot(x - this.activeOffer.pickupX, z - this.activeOffer.pickupZ);
      if (dist < 4.5) {
        this.status = 'in_transit';
        this.dialogueIdx = 0;
        this.dialogueTimer = 0;
        return {
          pickedUp: this.activeOffer,
          newLine: this.activeOffer.backseatLines[0],
        };
      }
      return {};
    }

    if (this.status === 'in_transit') {
      this.dialogueTimer += dt;
      let newLine: string | undefined;
      if (this.dialogueTimer >= 4.5 && this.dialogueIdx < this.activeOffer.backseatLines.length - 1) {
        this.dialogueTimer = 0;
        this.dialogueIdx += 1;
        newLine = this.activeOffer.backseatLines[this.dialogueIdx];
      }

      const dist = Math.hypot(x - this.activeOffer.dropoffX, z - this.activeOffer.dropoffZ);
      if (dist < 5.0) {
        const receipt = this.completeActiveRide();
        return { completed: receipt, newLine };
      }
      return { newLine };
    }

    return {};
  }

  /**
   * Allows completing the current ride cleanly (both via driving to the curb or instant dispatch test).
   */
  public completeActiveRide(): CompletedRideReceipt {
    const offer = this.activeOffer ?? RIDE_ROUTES[0];
    const tip = 15 + ((this.completedRides * 7) % 25);
    const { driverTake, roadFundCut } = computeCoopFareSplit(offer.baseFare, tip);
    const rating = 5;

    this.completedRides += 1;
    this.totalEarned += driverTake;
    this.roadFundContributed += roadFundCut;
    this.ratingSum += rating;

    const receipt: CompletedRideReceipt = {
      passengerName: offer.passengerName,
      grossFare: offer.baseFare,
      driverTake,
      roadFundCut,
      tip,
      rating,
      quote: offer.backseatLines[offer.backseatLines.length - 1],
    };
    this.lastReceipt = receipt;

    // Immediately queue the next passenger offer so driver stays busy!
    const nextOffer = RIDE_ROUTES[this.offerCursor % RIDE_ROUTES.length];
    this.offerCursor += 1;
    this.activeOffer = { ...nextOffer, backseatLines: [...nextOffer.backseatLines] };
    this.status = 'pickup';
    this.dialogueIdx = 0;
    this.dialogueTimer = 0;
    return receipt;
  }

  public getSnapshot(): CommonsRideSnapshot {
    const line =
      this.status === 'in_transit' && this.activeOffer
        ? this.activeOffer.backseatLines[this.dialogueIdx] ?? null
        : null;
    return {
      status: this.status,
      driverOnline: this.status === 'seeking' || this.status === 'pickup' || this.status === 'in_transit',
      activeOffer: this.activeOffer
        ? { ...this.activeOffer, backseatLines: [...this.activeOffer.backseatLines] }
        : null,
      currentDialogueIndex: this.dialogueIdx,
      currentBackseatLine: line,
      completedRides: this.completedRides,
      totalEarned: this.totalEarned,
      roadFundContributed: this.roadFundContributed,
      averageRating: this.completedRides > 0 ? Number((this.ratingSum / this.completedRides).toFixed(1)) : 5.0,
      lastReceipt: this.lastReceipt ? { ...this.lastReceipt } : null,
      passengerTargetName: this.passengerTargetName,
      passengerTargetX: this.passengerTargetX,
      passengerTargetZ: this.passengerTargetZ,
    };
  }
}
