// Personal Pocket Phone Engine for Harborblock City
// Handles Messages from people who know you, Invitations, Named Friends with shared history,
// and Calling a Ride (real-time dispatch, pickup, 3D chauffeur transit & dropoff).
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node test execution.

import type { CastId } from './characterBible.ts';
import { resolveHarborPlaceAlias } from './duetMerger.ts';

export type RidePhase =
  | 'idle'
  | 'driver_en_route'
  | 'in_ride'
  | 'dropped_off';

export type InvitationStatus = 'pending' | 'accepted' | 'declined';

export interface PhoneMessage {
  id: string;
  sender: 'friend' | 'player';
  senderName: string;
  text: string;
  timeLabel: string;
}

export interface PhoneFriend {
  id: CastId;
  fullName: string;
  shortName: string;
  initials: string;
  accentHex: string;
  role: string;
  howYouKnowThem: string;
  sharedMemory: string;
  spotName: string;
  spotX: number;
  spotZ: number;
  closeness: number; // 0..100
  relationshipLabel: string;
  onlineStatus: string;
  unreadCount: number;
  quickReplies: readonly [string, string, string];
  messages: PhoneMessage[];
}

export interface PhoneInvitation {
  id: string;
  fromId: CastId;
  fromName: string;
  accentHex: string;
  title: string;
  note: string;
  placeName: string;
  x: number;
  z: number;
  timeHint: string;
  rewardCash: number;
  status: InvitationStatus;
}

export interface RideDestination {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  city: 'harborblock' | 'frostspire';
  friendId?: CastId;
}

export interface RideDriverOption {
  id: 'harbor_cab' | 'commons_ev' | 'strait_suv';
  serviceName: string;
  driverId: CastId;
  driverName: string;
  vehicleLabel: string;
  vehicleColorHex: number;
  fare: number;
  etaSeconds: number;
  rideDurationSeconds: number;
  greetingLine: string;
}

export interface ActivePhoneRide {
  id: string;
  optionId: RideDriverOption['id'];
  serviceName: string;
  driverName: string;
  vehicleLabel: string;
  vehicleColorHex: number;
  fare: number;
  destinationName: string;
  originX: number;
  originZ: number;
  destX: number;
  destZ: number;
  carX: number;
  carZ: number;
  carHeading: number;
  phase: RidePhase;
  phaseElapsedSec: number;
  etaSec: number;
  rideDurationSec: number;
  driverNote: string;
}

export interface CompletedPhoneRide {
  id: string;
  driverName: string;
  serviceName: string;
  destinationName: string;
  fare: number;
  timeLabel: string;
  rated: boolean;
}

export interface PhoneNotification {
  id: string;
  kind: 'message' | 'invitation' | 'ride';
  fromId?: CastId;
  title: string;
  preview: string;
  accentHex: string;
}

export interface PersonalPhoneSnapshot {
  friends: PhoneFriend[];
  invitations: PhoneInvitation[];
  destinations: RideDestination[];
  driverOptions: RideDriverOption[];
  activeRide: ActivePhoneRide | null;
  recentRides: CompletedPhoneRide[];
  unreadMessages: number;
  pendingInvitations: number;
  totalBadgeCount: number;
  latestToast: PhoneNotification | null;
}

export const RIDE_DRIVER_OPTIONS: readonly RideDriverOption[] = [
  {
    id: 'harbor_cab',
    serviceName: 'Harbor Cab',
    driverId: 'dez',
    driverName: 'Dez Morales',
    vehicleLabel: 'Yellow Harbor Sedan',
    vehicleColorHex: 0xfacc15,
    fare: 12,
    etaSeconds: 2.6,
    rideDurationSeconds: 4.8,
    greetingLine: 'Dez: "Right around the block! Watch for the yellow cab — hopping on the avenue now."',
  },
  {
    id: 'commons_ev',
    serviceName: 'Commons EV',
    driverId: 'pi',
    driverName: 'Pi Lin',
    vehicleLabel: 'Teal Electric Cruiser',
    vehicleColorHex: 0x14b8a6,
    fare: 16,
    etaSeconds: 2.2,
    rideDurationSeconds: 4.2,
    greetingLine: 'Pi: "On my way in the quiet EV. Warm seats are on if we are crossing to Frostspire."',
  },
  {
    id: 'strait_suv',
    serviceName: 'Strait Express',
    driverId: 'sora',
    driverName: 'Sora Vance',
    vehicleLabel: 'Crimson Coastal SUV',
    vehicleColorHex: 0xf43f5e,
    fare: 22,
    etaSeconds: 1.8,
    rideDurationSeconds: 3.4,
    greetingLine: 'Sora: "Got your pin! Pulling up fast — buckle in for the scenic bridge lane."',
  },
];

export const RIDE_DESTINATIONS: readonly RideDestination[] = [
  {
    id: 'dest_pier_1',
    name: 'East Harbor Pier 1',
    district: 'Ferry Terminal & Split-Flap Board',
    x: 22.0,
    z: 9.2,
    city: 'harborblock',
  },
  {
    id: 'dest_plaza',
    name: 'Central Fountain Plaza',
    district: 'First Street Heart',
    x: 0.0,
    z: 10.5,
    city: 'harborblock',
  },
  {
    id: 'dest_bakehouse',
    name: 'Waterfront Bakehouse',
    district: 'Juno’s Corner Cafe',
    x: -11.5,
    z: 10.5,
    city: 'harborblock',
  },
  {
    id: 'dest_radio',
    name: 'Street Radio & Studio Row',
    district: '94.1 Harbor FM',
    x: -14.2,
    z: 4.2,
    city: 'harborblock',
  },
  {
    id: 'dest_boardwalk',
    name: 'South Boardwalk & Seafront Beach',
    district: 'Seafront Beach, Ferris Wheel & Midway',
    x: 0.0,
    z: 23.5,
    city: 'harborblock',
  },
  {
    id: 'dest_west_ferry',
    name: 'West Bay Ferry Slip',
    district: 'Cross-World Passport Terminal',
    x: -24.5,
    z: 4.0,
    city: 'harborblock',
  },
  {
    id: 'dest_union',
    name: 'Union Central Station',
    district: 'Strait Zephyr Rail Hub',
    x: -6.0,
    z: -19.0,
    city: 'harborblock',
  },
  {
    id: 'dest_frostspire_square',
    name: 'Frostspire Clocktower',
    district: 'Alpine Crossing Plaza',
    x: 72.0,
    z: 11.0,
    city: 'frostspire',
  },
  {
    id: 'dest_aurora_dome',
    name: 'Aurora Observatory',
    district: 'Frostspire North Ridge',
    x: 78.0,
    z: -12.5,
    city: 'frostspire',
  },
];

/**
 * Resolves free-text place names (including both `sea` and `beach` aliases) to a Harborblock ride destination.
 */
export function resolvePhoneDestinationByQuery(query: string): RideDestination | null {
  const canonical = resolveHarborPlaceAlias(query);
  if (canonical === 'beach' || canonical === 'boardwalk') {
    return RIDE_DESTINATIONS.find((d) => d.id === 'dest_boardwalk') ?? null;
  }
  if (canonical === 'ferry_pier') {
    return RIDE_DESTINATIONS.find((d) => d.id === 'dest_pier_1') ?? null;
  }
  if (canonical === 'west_ferry_terminal') {
    return RIDE_DESTINATIONS.find((d) => d.id === 'dest_west_ferry') ?? null;
  }
  if (canonical === 'plaza') {
    return RIDE_DESTINATIONS.find((d) => d.id === 'dest_plaza') ?? null;
  }
  if (canonical === 'radio_station') {
    return RIDE_DESTINATIONS.find((d) => d.id === 'dest_radio') ?? null;
  }
  if (canonical === 'bakehouse') {
    return RIDE_DESTINATIONS.find((d) => d.id === 'dest_bakehouse') ?? null;
  }
  if (canonical === 'frostspire') {
    return RIDE_DESTINATIONS.find((d) => d.id === 'dest_frostspire_square') ?? null;
  }
  const low = query.trim().toLowerCase();
  if (!low) return null;
  return (
    RIDE_DESTINATIONS.find(
      (d) => d.name.toLowerCase().includes(low) || d.district.toLowerCase().includes(low),
    ) ?? null
  );
}

export function closenessToLabel(closeness: number): string {
  if (closeness >= 85) return 'Best Friend';
  if (closeness >= 65) return 'Close Friend';
  if (closeness >= 40) return 'Good Friend';
  return 'Neighbor';
}

function createInitialFriends(): PhoneFriend[] {
  return [
    {
      id: 'juno',
      fullName: 'Juno Park',
      shortName: 'Juno',
      initials: 'JP',
      accentHex: '#34d399',
      role: 'Night-Shift Sourdough Baker',
      howYouKnowThem: 'Saves you the corner sea-salt loaf every morning after the ferry',
      sharedMemory: 'You helped her fix the proof-box latch during last month’s coastal squall.',
      spotName: 'Waterfront Bakehouse',
      spotX: -11.5,
      spotZ: 10.5,
      closeness: 72,
      relationshipLabel: 'Close Friend',
      onlineStatus: 'At Waterfront Bakehouse',
      unreadCount: 1,
      quickReplies: [
        'Save me that corner loaf — heading over!',
        'Just stepped outside, how’s the coffee?',
        'Meet you in 5, calling a cab now.',
      ],
      messages: [
        {
          id: 'm-juno-1',
          sender: 'friend',
          senderName: 'Juno Park',
          text: 'Hey you! I remembered how you like the extra-crusty sea-salt sourdough before it cools down.',
          timeLabel: '08:15',
        },
        {
          id: 'm-juno-2',
          sender: 'friend',
          senderName: 'Juno Park',
          text: 'Put one aside behind the counter with your name on the paper bag. Drop by whenever you’re free!',
          timeLabel: '08:16',
        },
      ],
    },
    {
      id: 'mateo',
      fullName: 'Mateo Valdez',
      shortName: 'Mateo',
      initials: 'MV',
      accentHex: '#f59e0b',
      role: '94.1 Harbor FM Host',
      howYouKnowThem: 'Met you at Pier 1 on your very first day and lent you his spare radio',
      sharedMemory: 'You stayed up till 2 AM helping him tune the harbor antenna above First Street.',
      spotName: 'Street Radio Tower',
      spotX: -14.2,
      spotZ: 4.2,
      closeness: 78,
      relationshipLabel: 'Close Friend',
      onlineStatus: 'Live on 94.1 Harbor FM',
      unreadCount: 1,
      quickReplies: [
        'Listening right now — signal sounds clean!',
        'Save me a mic, I’ll swing by the booth.',
        'Got a track request for Harborblock!',
      ],
      messages: [
        {
          id: 'm-mateo-1',
          sender: 'friend',
          senderName: 'Mateo Valdez',
          text: 'Morning! Still wild how much warmer First Street feels since you moved onto the block.',
          timeLabel: '08:40',
        },
        {
          id: 'm-mateo-2',
          sender: 'friend',
          senderName: 'Mateo Valdez',
          text: 'Just queued up your favorite coastal track for the top of the hour. Swing by the tower if you want to co-host a segment!',
          timeLabel: '08:42',
        },
      ],
    },
    {
      id: 'coach_bell',
      fullName: 'Coach Raymond Bell',
      shortName: 'Coach Bell',
      initials: 'RB',
      accentHex: '#eab308',
      role: 'Harbor Mentor & Rowing Coach',
      howYouKnowThem: 'Taught you the ferry currents and introduced you to half the pier',
      sharedMemory: 'Walked you across the Grand Strait Bridge the first time snow rolled in.',
      spotName: 'East Harbor Pier 1',
      spotX: 19.5,
      spotZ: 8.5,
      closeness: 82,
      relationshipLabel: 'Close Friend',
      onlineStatus: 'Watching the ferries at Pier 1',
      unreadCount: 1,
      quickReplies: [
        'Thanks Coach — always good hearing from you.',
        'I’m heading to the pier soon!',
        'Let’s catch up over coffee on the boardwalk.',
      ],
      messages: [
        {
          id: 'm-bell-1',
          sender: 'friend',
          senderName: 'Coach Raymond Bell',
          text: 'Saw the Harbor Ferry glide in right on the split-flap mark and thought of you, kid.',
          timeLabel: '09:05',
        },
        {
          id: 'm-bell-2',
          sender: 'friend',
          senderName: 'Coach Raymond Bell',
          text: 'Don’t work yourself nonstop today. Walk down to the boardwalk later if you want a breather.',
          timeLabel: '09:06',
        },
      ],
    },
    {
      id: 'ikenna',
      fullName: 'Ikenna Okafor',
      shortName: 'Ikenna',
      initials: 'IO',
      accentHex: '#38bdf8',
      role: 'Analog Beatmaker & Composer',
      howYouKnowThem: 'You backed his first First Street shop jingle when nobody else listened',
      sharedMemory: 'You both laughed for an hour when the studio tape machine sped up in the rain.',
      spotName: "Pi's Jingle Studio",
      spotX: -12.8,
      spotZ: -3.5,
      closeness: 68,
      relationshipLabel: 'Close Friend',
      onlineStatus: 'Mixing tape loops in Studio',
      unreadCount: 0,
      quickReplies: [
        'Send me a sneak peek of that new groove!',
        'You’ve got this — don’t let Marcus rattle you.',
        'Stopping by the studio in a bit.',
      ],
      messages: [
        {
          id: 'm-ikenna-1',
          sender: 'friend',
          senderName: 'Ikenna Okafor',
          text: 'Still owe you for having my back last week. Put a brass chord in the new street jingle just for you.',
          timeLabel: 'Yesterday',
        },
      ],
    },
    {
      id: 'pi',
      fullName: 'Pi Lin',
      shortName: 'Pi',
      initials: 'PL',
      accentHex: '#10b981',
      role: 'PiPet Shop Founder & EV Driver',
      howYouKnowThem: 'Your neighbor on First Street and go-to quiet EV ride across the bridge',
      sharedMemory: 'Their shop cat fell asleep on your jacket for two hours while you planned the plaza.',
      spotName: "PiPet's Pet Shop",
      spotX: 5.5,
      spotZ: 14.8,
      closeness: 74,
      relationshipLabel: 'Close Friend',
      onlineStatus: 'Available for Commons EV rides',
      unreadCount: 0,
      quickReplies: [
        'Tell the shop cat I said hi!',
        'Might call your EV for a Frostspire run later.',
        'Thanks for always keeping the block steady.',
      ],
      messages: [
        {
          id: 'm-pi-1',
          sender: 'friend',
          senderName: 'Pi Lin',
          text: 'Charged up the Teal EV to 100% this morning. If you ever need a smooth lift across the Strait Bridge, just tap Ride on your phone.',
          timeLabel: 'Yesterday',
        },
      ],
    },
    {
      id: 'astrid',
      fullName: 'Dr. Astrid Lindqvist',
      shortName: 'Dr. Astrid',
      initials: 'AL',
      accentHex: '#7dd3fc',
      role: 'Frostspire Aurora Physicist',
      howYouKnowThem: 'Gave you an open pass to the Frostspire Observatory roof',
      sharedMemory: 'You brought her hot Harborblock espresso during a -4°C aurora storm.',
      spotName: 'Aurora Observatory',
      spotX: 78.0,
      spotZ: -12.5,
      closeness: 64,
      relationshipLabel: 'Good Friend',
      onlineStatus: 'Calibrating Aurora Dome (-2°C)',
      unreadCount: 0,
      quickReplies: [
        'I’ll bring a thermos over the bridge!',
        'How are the northern lights looking tonight?',
        'Count me in for the dome watch.',
      ],
      messages: [
        {
          id: 'm-astrid-1',
          sender: 'friend',
          senderName: 'Dr. Astrid Lindqvist',
          text: 'The twin-city thermometer gap is extraordinary today. If you ride over to Frostspire, come up to the observatory deck!',
          timeLabel: 'Yesterday',
        },
      ],
    },
    {
      id: 'sora',
      fullName: 'Sora Vance',
      shortName: 'Sora',
      initials: 'SV',
      accentHex: '#fb923c',
      role: 'Bridge Photographer & Courier',
      howYouKnowThem: 'Snapped your favorite candid photo on the Grand Strait Bridge',
      sharedMemory: 'You raced the Strait Express ferry horn together from Pier 1 to the lighthouse.',
      spotName: 'East Harbor Pier 1',
      spotX: 21.5,
      spotZ: 6.5,
      closeness: 66,
      relationshipLabel: 'Close Friend',
      onlineStatus: 'Shooting golden hour at Pier 1',
      unreadCount: 0,
      quickReplies: [
        'Save me a print of that bridge shot!',
        'Meet you by the Pier 1 departure board.',
        'Need a fast Strait Express ride soon!',
      ],
      messages: [
        {
          id: 'm-sora-1',
          sender: 'friend',
          senderName: 'Sora Vance',
          text: 'Printed that photo of you by the lighthouse! Remind me to hand it to you next time we cross paths at the pier.',
          timeLabel: 'Yesterday',
        },
      ],
    },
    {
      id: 'nyx',
      fullName: 'Nyx Kovacs',
      shortName: 'Nyx',
      initials: 'NK',
      accentHex: '#c084fc',
      role: 'Civic Mesh Hacker',
      howYouKnowThem: 'Set up your phone on Harborblock’s private local mesh for free',
      sharedMemory: 'You two found the hidden Under-Grid entrance together without tipping off Marcus.',
      spotName: 'Central Fountain Plaza',
      spotX: 2.5,
      spotZ: 12.2,
      closeness: 61,
      relationshipLabel: 'Good Friend',
      onlineStatus: 'Auditing ferry relay packets',
      unreadCount: 0,
      quickReplies: [
        'Find anything strange on the Under-Grid?',
        'Thanks for hooking up my phone mesh.',
        'Let’s grab tacos at the plaza later.',
      ],
      messages: [
        {
          id: 'm-nyx-1',
          sender: 'friend',
          senderName: 'Nyx Kovacs',
          text: 'Patched your phone onto the local Harbor mesh — zero carrier fees, zero tracking. Don’t say I never do nice things.',
          timeLabel: 'Yesterday',
        },
      ],
    },
    {
      id: 'dez',
      fullName: 'Dez Morales',
      shortName: 'Dez',
      initials: 'DM',
      accentHex: '#facc15',
      role: 'Harbor Cab Driver & EV Tuner',
      howYouKnowThem: 'Your fastest cab driver in town — always waves when passing your block',
      sharedMemory: 'Gave you a free midnight lift back from Frostspire when the last ferry sailed.',
      spotName: 'Arcade & Scooter Dock',
      spotX: 8.5,
      spotZ: 12.0,
      closeness: 60,
      relationshipLabel: 'Good Friend',
      onlineStatus: 'On duty in Yellow Harbor Cab',
      unreadCount: 0,
      quickReplies: [
        'You’re a lifesaver behind the wheel, Dez.',
        'Calling your cab in a minute!',
        'Still got the top score at the Arcade?',
      ],
      messages: [
        {
          id: 'm-dez-1',
          sender: 'friend',
          senderName: 'Dez Morales',
          text: 'Just tuned the suspension on the yellow cab! Tap Ride anytime you don’t feel like walking across the bridge.',
          timeLabel: 'Yesterday',
        },
      ],
    },
    {
      id: 'marcus',
      fullName: 'Marcus Vane',
      shortName: 'Marcus',
      initials: 'MV',
      accentHex: '#f43f5e',
      role: 'Civic Auditor & Strategist',
      howYouKnowThem: 'Respects how cleanly you balance Harborblock’s neighborhood ledger',
      sharedMemory: 'Debated town dividends with you over black tea at Frostspire Grand Hall.',
      spotName: 'Frostspire Grand Hall',
      spotX: 72.0,
      spotZ: 14.5,
      closeness: 48,
      relationshipLabel: 'Good Friend',
      onlineStatus: 'Reviewing Frostspire treasury',
      unreadCount: 0,
      quickReplies: [
        'Keep the town surplus honest, Marcus.',
        'Let’s review the Frostspire numbers soon.',
        'Next round of tea is on me.',
      ],
      messages: [
        {
          id: 'm-marcus-1',
          sender: 'friend',
          senderName: 'Marcus Vane',
          text: 'Your name came up twice in the Frostspire civic audit — both times for keeping First Street thriving. Well played.',
          timeLabel: '2d ago',
        },
      ],
    },
  ];
}

function createInitialInvitations(): PhoneInvitation[] {
  return [
    {
      id: 'inv-juno-sourdough',
      fromId: 'juno',
      fromName: 'Juno Park',
      accentHex: '#34d399',
      title: 'Warm Sourdough & Coffee at Bakehouse',
      note: 'Pulled a fresh sea-salt batch out of the oven and saved your favorite corner loaf. Come hang out for ten minutes?',
      placeName: 'Waterfront Bakehouse',
      x: -11.5,
      z: 10.5,
      timeHint: 'Fresh out of the oven',
      rewardCash: 35,
      status: 'pending',
    },
    {
      id: 'inv-mateo-radio',
      fromId: 'mateo',
      fromName: 'Mateo Valdez',
      accentHex: '#f59e0b',
      title: 'Co-Host Sunset Hour on 94.1 FM',
      note: 'You know this city’s vibe better than anyone. Swing by the Radio Tower booth and pick the next coastal track with me.',
      placeName: 'Street Radio & Studio Row',
      x: -14.2,
      z: 4.2,
      timeHint: 'Top of the hour',
      rewardCash: 55,
      status: 'pending',
    },
    {
      id: 'inv-astrid-aurora',
      fromId: 'astrid',
      fromName: 'Dr. Astrid Lindqvist',
      accentHex: '#7dd3fc',
      title: 'Northern Lights Watch in Frostspire',
      note: 'Clear alpine sky across the bridge tonight — I kept a warm parka with your name on it at the Observatory dome.',
      placeName: 'Aurora Observatory',
      x: 78.0,
      z: -12.5,
      timeHint: 'Tonight · Clear Sky',
      rewardCash: 70,
      status: 'pending',
    },
    {
      id: 'inv-bell-boardwalk',
      fromId: 'coach_bell',
      fromName: 'Coach Raymond Bell',
      accentHex: '#eab308',
      title: 'Boardwalk Ferris Wheel & Catch-Up',
      note: 'Take a breather from building, kid. Meet me on the South Boardwalk Pier — first ride on the wheel is on me.',
      placeName: 'South Boardwalk Pier',
      x: 0.0,
      z: 23.5,
      timeHint: 'Whenever you’re ready',
      rewardCash: 45,
      status: 'pending',
    },
  ];
}

function buildPersonalReply(friend: PhoneFriend, playerText: string): string {
  const lower = playerText.toLowerCase();
  if (lower.includes('ride') || lower.includes('cab') || lower.includes('way') || lower.includes('meet')) {
    return `Awesome — I’m right over by ${friend.spotName}. Wave when you pull up!`;
  }
  if (lower.includes('coffee') || lower.includes('loaf') || lower.includes('tea') || lower.includes('bread')) {
    return `Already got yours waiting! You know I never forget how you take it.`;
  }
  if (lower.includes('bridge') || lower.includes('frostspire') || lower.includes('aurora') || lower.includes('ferry')) {
    return `The view across the East Strait is unreal right now — glad we’re in the same neighborhood.`;
  }
  if (lower.includes('track') || lower.includes('music') || lower.includes('radio') || lower.includes('song')) {
    return `You’ve still got the best taste on First Street. Queuing it up right now!`;
  }
  if (lower.includes('thanks') || lower.includes('thank')) {
    return `Anytime! That’s what friends in Harborblock are for.`;
  }

  const warmByFriend: Record<CastId, string> = {
    juno: 'Just put a fresh tray in — come grab a warm slice whenever you swing past the Bakehouse!',
    mateo: 'Heard you loud and clear! I’ll give you a shoutout on 94.1 Harbor FM next break.',
    coach_bell: 'Good to hear your voice, kid. Keep your head up and enjoy the sea breeze today.',
    ikenna: 'Appreciate you checking in! Playing you the rough mix the second you walk into the studio.',
    pi: 'Always happy to hear from you. The shop cat literally perked up when my phone chimed!',
    astrid: 'Wonderful hearing from you — the thermometer just dipped in Frostspire, so bring a scarf!',
    sora: 'Just caught an amazing ferry reflection! Saving the best print for when we hang out.',
    nyx: 'Ping received loud and clear on the private mesh. Catch you around Central Plaza.',
    dez: 'Copy that! Yellow cab is gassed up whenever you need a quick lift across town.',
    marcus: 'Noted with appreciation. Always a pleasure trading notes with someone who builds things well.',
  };
  return warmByFriend[friend.id] ?? `Good hearing from you! Catch up at ${friend.spotName} soon.`;
}

function computeRideInterpolation(ride: ActivePhoneRide, frac: number): { x: number; z: number; heading: number } {
  const t = Math.max(0, Math.min(1, frac));
  // Smooth S-curve ease
  const ease = t * t * (3 - 2 * t);

  // If crossing between Harborblock (x < 30) and Frostspire (x > 46), route smoothly via the Grand Strait Bridge (z = 0)!
  const crossesBridge =
    (ride.originX < 28 && ride.destX > 48) || (ride.originX > 48 && ride.destX < 28);

  if (crossesBridge) {
    const waypoints: Array<[number, number]> =
      ride.originX < ride.destX
        ? [
            [ride.originX, ride.originZ],
            [16.0, 0.0],
            [60.0, 0.0],
            [ride.destX, ride.destZ],
          ]
        : [
            [ride.originX, ride.originZ],
            [60.0, 0.0],
            [16.0, 0.0],
            [ride.destX, ride.destZ],
          ];
    const segCount = waypoints.length - 1;
    const scaled = ease * segCount;
    const idx = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - idx;
    const [x0, z0] = waypoints[idx];
    const [x1, z1] = waypoints[idx + 1];
    const x = x0 + (x1 - x0) * localT;
    const z = z0 + (z1 - z0) * localT;
    const heading = Math.atan2(x1 - x0, z1 - z0);
    return { x, z, heading };
  }

  const x = ride.originX + (ride.destX - ride.originX) * ease;
  const z = ride.originZ + (ride.destZ - ride.originZ) * ease;
  const heading = Math.atan2(ride.destX - ride.originX, ride.destZ - ride.originZ);
  return { x, z, heading };
}

export interface PersistedPhoneState {
  friends: Array<{
    id: CastId;
    closeness: number;
    unreadCount: number;
    messages: PhoneMessage[];
  }>;
  invitations: Array<{
    id: string;
    status: InvitationStatus;
  }>;
  recentRides: CompletedPhoneRide[];
}

export class PersonalPhoneEngine {
  private friends: PhoneFriend[];
  private invitations: PhoneInvitation[];
  private activeRide: ActivePhoneRide | null = null;
  private recentRides: CompletedPhoneRide[] = [];
  private latestToast: PhoneNotification | null = null;
  private msgCounter = 100;
  private rideCounter = 1;
  private ambientCheckinTimer = 75;
  private ambientCheckinCursor = 0;

  constructor() {
    this.friends = createInitialFriends();
    this.invitations = createInitialInvitations();
  }

  public getFriend(id: CastId): PhoneFriend | undefined {
    return this.friends.find((f) => f.id === id);
  }

  public markThreadRead(friendId: CastId): void {
    const f = this.getFriend(friendId);
    if (f) f.unreadCount = 0;
  }

  public dismissToast(): void {
    this.latestToast = null;
  }

  /**
   * Finds friend invitations matching a place query (supports both `sea` and `beach` aliases identically).
   */
  public findInvitationsByPlaceQuery(query: string): PhoneInvitation[] {
    const canonical = resolveHarborPlaceAlias(query);
    const low = query.trim().toLowerCase();
    return this.invitations.filter((inv) => {
      if (canonical) {
        const invCanonical = resolveHarborPlaceAlias(inv.placeName);
        if (invCanonical === canonical) return true;
        if (canonical === 'beach' && invCanonical === 'boardwalk') return true;
        if (canonical === 'boardwalk' && invCanonical === 'beach') return true;
      }
      return low.length > 0 && inv.placeName.toLowerCase().includes(low);
    });
  }

  /**
   * Sends an automatic Ferry Passport arrival or boarding receipt SMS into Sora Vance's harbor thread
   * and triggers a non-blocking Phone toast banner with fare deduction, civic ferry account, local wallet balance,
   * and deterministic Chronos HH:MM timestamp.
   */
  public recordFerryPassportSms(event: {
    kind: 'departure' | 'arrival';
    holderName: string;
    worldName: string;
    farePaid: number;
    ferryAccount: string;
    walletCredits: number;
    timeLabel: string;
    passportId?: string;
    skillsSummary?: string;
  }): { message: PhoneMessage; toast: PhoneNotification } | null {
    const dispatcher = this.getFriend('sora') ?? this.friends[0];
    if (!dispatcher) return null;

    const cleanWorld = event.worldName.replace(/_/g, ' ');
    const passTag = event.passportId ? ` [${event.passportId}]` : '';
    const skillsPart = event.skillsSummary ? ` Skills synced: ${event.skillsSummary}.` : '';
    const text =
      event.kind === 'departure'
        ? `Ferry Ticket (${event.timeLabel}): Stamped for ${cleanWorld}. Paid $${event.farePaid} at Pier 1. Your local savings of $${event.walletCredits} stay safe right here in Harborblock!${skillsPart}`
        : `Welcome back to Harborblock (${event.timeLabel})! Your journey from ${cleanWorld} went smoothly. Your local wallet ($${event.walletCredits}) is unchanged.${skillsPart}`;

    const message: PhoneMessage = {
      id: `m-ferry-${++this.msgCounter}`,
      sender: 'friend',
      senderName: dispatcher.fullName,
      text,
      timeLabel: event.timeLabel,
    };

    dispatcher.messages = [...dispatcher.messages, message].slice(-24);
    dispatcher.unreadCount += 1;

    const toast: PhoneNotification = {
      id: `toast-ferry-${this.msgCounter}`,
      kind: 'message',
      fromId: dispatcher.id,
      title: `${dispatcher.fullName} · Ferry Passport`,
      preview: text,
      accentHex: '#38bdf8',
    };
    this.latestToast = toast;
    return { message, toast };
  }

  /**
   * A 14 First Street / harbor text from a ledger event (Mina, Pi, your double). It goes into the
   * harbor thread (Sora, who already carries the ferry receipts) with the usual toast. The ledger
   * event id is the message key, so a text is never delivered twice, even after a reload.
   */
  public recordHarborText(event: { key: string; text: string; timeLabel: string }): PhoneMessage | null {
    const thread = this.getFriend('sora') ?? this.friends[0];
    if (!thread || !event.text.trim()) return null;
    const id = `m-harbor-${event.key}`;
    if (thread.messages.some((m) => m.id === id)) return null;
    const message: PhoneMessage = {
      id,
      sender: 'friend',
      senderName: event.text.split(':')[0].slice(0, 24) || '14 First Street',
      text: event.text,
      timeLabel: event.timeLabel,
    };
    thread.messages = [...thread.messages, message].slice(-24);
    thread.unreadCount += 1;
    this.latestToast = {
      id: `toast-${id}`,
      kind: 'message',
      fromId: thread.id,
      title: '14 First Street',
      preview: event.text,
      accentHex: '#f59e0b',
    };
    return message;
  }

  /**
   * Lets pressing [E] board a waiting HarborCab immediately when it is pulling up.
   */
  public boardWaitingRide(): ActivePhoneRide | null {
    if (!this.activeRide || this.activeRide.phase !== 'driver_en_route') return null;
    this.activeRide.phase = 'in_ride';
    this.activeRide.phaseElapsedSec = 0;
    this.activeRide.carX = this.activeRide.originX;
    this.activeRide.carZ = this.activeRide.originZ;
    this.activeRide.driverNote = `${this.activeRide.driverName}: "Hop in! Rolling out to ${this.activeRide.destinationName} now."`;
    return { ...this.activeRide };
  }

  /**
   * Sends a personal text from the player to a named friend who immediately replies
   * in character based on what the player wrote and raises friendship closeness.
   */
  public sendMessage(
    friendId: CastId,
    text: string,
    timeLabel: string,
  ): { ok: boolean; reply?: PhoneMessage; friendName?: string } {
    const clean = text.trim();
    const friend = this.getFriend(friendId);
    if (!friend || !clean) return { ok: false };

    friend.unreadCount = 0;
    const playerMsg: PhoneMessage = {
      id: `m-p-${++this.msgCounter}`,
      sender: 'player',
      senderName: 'You',
      text: clean,
      timeLabel,
    };
    const replyText = buildPersonalReply(friend, clean);
    const replyMsg: PhoneMessage = {
      id: `m-f-${++this.msgCounter}`,
      sender: 'friend',
      senderName: friend.fullName,
      text: replyText,
      timeLabel,
    };

    friend.messages = [...friend.messages, playerMsg, replyMsg].slice(-24);
    friend.closeness = Math.min(100, friend.closeness + 4);
    friend.relationshipLabel = closenessToLabel(friend.closeness);

    return { ok: true, reply: replyMsg, friendName: friend.fullName };
  }

  /**
   * Accepts or declines a friend's personal invitation, updating the invitation status,
   * dropping a warm follow-up text into their Messages thread, and returning meetup coordinates.
   */
  public respondToInvitation(
    invitationId: string,
    decision: 'accepted' | 'declined',
    timeLabel: string,
  ): {
    ok: boolean;
    invitation?: PhoneInvitation;
    rewardCash: number;
    summary: string;
  } {
    const inv = this.invitations.find((i) => i.id === invitationId);
    if (!inv) {
      return { ok: false, rewardCash: 0, summary: 'Invitation not found.' };
    }
    const alreadyHandled = inv.status !== 'pending';
    inv.status = decision;

    const friend = this.getFriend(inv.fromId);
    let rewardCash = 0;
    if (decision === 'accepted') {
      if (!alreadyHandled) rewardCash = inv.rewardCash;
      if (friend) {
        friend.closeness = Math.min(100, friend.closeness + 8);
        friend.relationshipLabel = closenessToLabel(friend.closeness);
        friend.messages = [
          ...friend.messages,
          {
            id: `m-inv-p-${++this.msgCounter}`,
            sender: 'player' as const,
            senderName: 'You',
            text: `Count me in for "${inv.title}" — see you at ${inv.placeName}!`,
            timeLabel,
          },
          {
            id: `m-inv-f-${++this.msgCounter}`,
            sender: 'friend' as const,
            senderName: friend.fullName,
            text: `Yes! Made my day. I’m saving a spot at ${inv.placeName} — call a ride over whenever you’re ready!`,
            timeLabel,
          },
        ].slice(-24);
      }
      return {
        ok: true,
        invitation: { ...inv },
        rewardCash,
        summary: `Accepted ${inv.fromName}’s invite to ${inv.placeName}!${rewardCash > 0 ? ` (+$${rewardCash} CR)` : ''}`,
      };
    }

    if (friend) {
      friend.messages = [
        ...friend.messages,
        {
          id: `m-inv-p-${++this.msgCounter}`,
          sender: 'player' as const,
          senderName: 'You',
          text: `Raincheck on "${inv.title}" — let’s catch up soon!`,
          timeLabel,
        },
        {
          id: `m-inv-f-${++this.msgCounter}`,
          sender: 'friend' as const,
          senderName: friend.fullName,
          text: `No worries at all! Next time you’re near ${inv.placeName}, give me a shout.`,
          timeLabel,
        },
      ].slice(-24);
    }
    return {
      ok: true,
      invitation: { ...inv },
      rewardCash: 0,
      summary: `Sent ${inv.fromName} a raincheck for ${inv.title}.`,
    };
  }

  /**
   * Dispatches a named co-op driver to pick the player up at (originX, originZ) and
   * smoothly chauffeur them to (destX, destZ).
   */
  public requestRide(input: {
    optionId: RideDriverOption['id'];
    destinationName: string;
    originX: number;
    originZ: number;
    destX: number;
    destZ: number;
    playerCash: number;
  }): { ok: boolean; cost: number; ride?: ActivePhoneRide; error?: string } {
    const option = RIDE_DRIVER_OPTIONS.find((o) => o.id === input.optionId) ?? RIDE_DRIVER_OPTIONS[0];
    if (this.activeRide && (this.activeRide.phase === 'driver_en_route' || this.activeRide.phase === 'in_ride')) {
      return { ok: false, cost: 0, error: `${this.activeRide.driverName} is already on a trip with you.` };
    }
    if (input.playerCash < option.fare) {
      return { ok: false, cost: option.fare, error: `Need $${option.fare} for ${option.serviceName}.` };
    }

    // Spawn the approaching cab ~12m away from player curb
    const approachAngle = Math.atan2(input.destX - input.originX, input.destZ - input.originZ) + Math.PI;
    const startCarX = input.originX + Math.sin(approachAngle) * 12;
    const startCarZ = input.originZ + Math.cos(approachAngle) * 12;
    const approachHeading = Math.atan2(input.originX - startCarX, input.originZ - startCarZ);

    const ride: ActivePhoneRide = {
      id: `phone-ride-${this.rideCounter++}`,
      optionId: option.id,
      serviceName: option.serviceName,
      driverName: option.driverName,
      vehicleLabel: option.vehicleLabel,
      vehicleColorHex: option.vehicleColorHex,
      fare: option.fare,
      destinationName: input.destinationName,
      originX: input.originX,
      originZ: input.originZ,
      destX: input.destX,
      destZ: input.destZ,
      carX: startCarX,
      carZ: startCarZ,
      carHeading: approachHeading,
      phase: 'driver_en_route',
      phaseElapsedSec: 0,
      etaSec: option.etaSeconds,
      rideDurationSec: option.rideDurationSeconds,
      driverNote: option.greetingLine,
    };

    this.activeRide = ride;
    this.latestToast = {
      id: `toast-ride-${ride.id}`,
      kind: 'ride',
      fromId: option.driverId,
      title: `${option.driverName} accepted your ride`,
      preview: `${option.vehicleLabel} arriving in ${Math.ceil(option.etaSeconds)}s → ${input.destinationName}`,
      accentHex: '#2dd4bf',
    };

    return { ok: true, cost: option.fare, ride: { ...ride } };
  }

  public cancelRide(): { ok: boolean; refund: number } {
    if (!this.activeRide || this.activeRide.phase !== 'driver_en_route') {
      return { ok: false, refund: 0 };
    }
    const refund = this.activeRide.fare;
    this.activeRide = null;
    return { ok: true, refund };
  }

  public skipToDropoff(timeLabel: string): CompletedPhoneRide | null {
    if (!this.activeRide) return null;
    this.activeRide.carX = this.activeRide.destX;
    this.activeRide.carZ = this.activeRide.destZ;
    return this.finishActiveRide(timeLabel);
  }

  public rateRecentRide(rideId: string): boolean {
    const r = this.recentRides.find((item) => item.id === rideId);
    if (!r || r.rated) return false;
    r.rated = true;
    const driverOpt = RIDE_DRIVER_OPTIONS.find((o) => o.driverName === r.driverName);
    if (driverOpt) {
      const friend = this.getFriend(driverOpt.driverId);
      if (friend) {
        friend.closeness = Math.min(100, friend.closeness + 3);
        friend.relationshipLabel = closenessToLabel(friend.closeness);
      }
    }
    return true;
  }

  private finishActiveRide(timeLabel: string): CompletedPhoneRide | null {
    if (!this.activeRide) return null;
    const completed: CompletedPhoneRide = {
      id: this.activeRide.id,
      driverName: this.activeRide.driverName,
      serviceName: this.activeRide.serviceName,
      destinationName: this.activeRide.destinationName,
      fare: this.activeRide.fare,
      timeLabel,
      rated: false,
    };
    this.recentRides = [completed, ...this.recentRides].slice(0, 6);
    this.activeRide = {
      ...this.activeRide,
      phase: 'dropped_off',
      phaseElapsedSec: 0,
      carX: this.activeRide.destX,
      carZ: this.activeRide.destZ,
      driverNote: `${this.activeRide.driverName}: "Dropped you right at ${this.activeRide.destinationName}. Catch you next time!"`,
    };
    return completed;
  }

  /**
   * Steps active ride approach/driving interpolation and periodic warm friend texts.
   */
  public step(
    dt: number,
    timeLabel: string,
  ): {
    justPickedUp?: ActivePhoneRide;
    justArrived?: CompletedPhoneRide;
    newNotification?: PhoneNotification;
  } {
    const safeDt = Math.max(0, Math.min(dt, 0.2));
    const result: {
      justPickedUp?: ActivePhoneRide;
      justArrived?: CompletedPhoneRide;
      newNotification?: PhoneNotification;
    } = {};

    if (this.activeRide) {
      if (this.activeRide.phase === 'driver_en_route') {
        this.activeRide.phaseElapsedSec += safeDt;
        const frac = Math.min(1, this.activeRide.phaseElapsedSec / Math.max(0.2, this.activeRide.etaSec));
        const approachAngle =
          Math.atan2(
            this.activeRide.destX - this.activeRide.originX,
            this.activeRide.destZ - this.activeRide.originZ,
          ) + Math.PI;
        const dist = 12 * (1 - frac);
        this.activeRide.carX = this.activeRide.originX + Math.sin(approachAngle) * dist;
        this.activeRide.carZ = this.activeRide.originZ + Math.cos(approachAngle) * dist;
        this.activeRide.carHeading = Math.atan2(
          this.activeRide.originX - this.activeRide.carX,
          this.activeRide.originZ - this.activeRide.carZ,
        );

        if (frac >= 1) {
          this.activeRide.phase = 'in_ride';
          this.activeRide.phaseElapsedSec = 0;
          this.activeRide.driverNote = `${this.activeRide.driverName}: "Hop in! Rolling out to ${this.activeRide.destinationName} now."`;
          result.justPickedUp = { ...this.activeRide };
        }
      } else if (this.activeRide.phase === 'in_ride') {
        this.activeRide.phaseElapsedSec += safeDt;
        const frac = Math.min(
          1,
          this.activeRide.phaseElapsedSec / Math.max(0.5, this.activeRide.rideDurationSec),
        );
        const pose = computeRideInterpolation(this.activeRide, frac);
        this.activeRide.carX = pose.x;
        this.activeRide.carZ = pose.z;
        this.activeRide.carHeading = pose.heading;

        if (frac >= 1) {
          const completed = this.finishActiveRide(timeLabel);
          if (completed) {
            result.justArrived = completed;
          }
        }
      } else if (this.activeRide.phase === 'dropped_off') {
        this.activeRide.phaseElapsedSec += safeDt;
        if (this.activeRide.phaseElapsedSec > 6.5) {
          this.activeRide = null;
        }
      }
    }

    // Periodic ambient check-in message from a friend who knows you
    this.ambientCheckinTimer -= safeDt;
    if (this.ambientCheckinTimer <= 0) {
      this.ambientCheckinTimer = 95;
      const ambientCheckins: Array<{ friendId: CastId; text: string }> = [
        {
          friendId: 'sora',
          text: 'Just watched the Harbor Ferry clear Pier 1 — the light on the water reminded me of our bridge walk!',
        },
        {
          friendId: 'ikenna',
          text: 'New synth bassline is sounding crazy warm in the studio. Swing by if you want first listen!',
        },
        {
          friendId: 'nyx',
          text: 'Quick heads up: local mesh latency is 0ms across both cities. Best neighborhood network on the coast.',
        },
        {
          friendId: 'juno',
          text: 'Afternoon cinnamon rolls just hit the counter — I tucked one away with your name on it.',
        },
      ];
      const pick = ambientCheckins[this.ambientCheckinCursor % ambientCheckins.length];
      this.ambientCheckinCursor += 1;
      const friend = this.getFriend(pick.friendId);
      if (friend) {
        friend.unreadCount += 1;
        friend.messages = [
          ...friend.messages,
          {
            id: `m-amb-${++this.msgCounter}`,
            sender: 'friend' as const,
            senderName: friend.fullName,
            text: pick.text,
            timeLabel,
          },
        ].slice(-24);
        const notif: PhoneNotification = {
          id: `toast-msg-${this.msgCounter}`,
          kind: 'message',
          fromId: friend.id,
          title: friend.fullName,
          preview: pick.text,
          accentHex: friend.accentHex,
        };
        this.latestToast = notif;
        result.newNotification = notif;
      }
    }

    return result;
  }

  public serialize(): PersistedPhoneState {
    return {
      friends: this.friends.map((f) => ({
        id: f.id,
        closeness: f.closeness,
        unreadCount: f.unreadCount,
        messages: f.messages.map((m) => ({ ...m })),
      })),
      invitations: this.invitations.map((i) => ({
        id: i.id,
        status: i.status,
      })),
      recentRides: this.recentRides.map((r) => ({ ...r })),
    };
  }

  public hydrate(saved: Partial<PersistedPhoneState> | null | undefined): void {
    if (!saved || typeof saved !== 'object') return;
    if (Array.isArray(saved.friends)) {
      for (const sf of saved.friends) {
        const target = this.getFriend(sf.id);
        if (!target) continue;
        if (typeof sf.closeness === 'number') {
          target.closeness = Math.max(0, Math.min(100, sf.closeness));
          target.relationshipLabel = closenessToLabel(target.closeness);
        }
        if (typeof sf.unreadCount === 'number') {
          target.unreadCount = Math.max(0, Math.floor(sf.unreadCount));
        }
        if (Array.isArray(sf.messages) && sf.messages.length > 0) {
          target.messages = sf.messages.slice(-24).map((m) => ({ ...m }));
        }
      }
    }
    if (Array.isArray(saved.invitations)) {
      for (const si of saved.invitations) {
        const target = this.invitations.find((i) => i.id === si.id);
        if (target && (si.status === 'pending' || si.status === 'accepted' || si.status === 'declined')) {
          target.status = si.status;
        }
      }
    }
    if (Array.isArray(saved.recentRides)) {
      this.recentRides = saved.recentRides.slice(0, 6).map((r) => ({ ...r }));
    }
  }

  public getSnapshot(): PersonalPhoneSnapshot {
    const unreadMessages = this.friends.reduce((sum, f) => sum + f.unreadCount, 0);
    const pendingInvitations = this.invitations.filter((i) => i.status === 'pending').length;
    return {
      friends: this.friends.map((f) => ({
        ...f,
        messages: f.messages.map((m) => ({ ...m })),
      })),
      invitations: this.invitations.map((i) => ({ ...i })),
      destinations: RIDE_DESTINATIONS.map((d) => ({ ...d })),
      driverOptions: RIDE_DRIVER_OPTIONS.map((o) => ({ ...o })),
      activeRide: this.activeRide ? { ...this.activeRide } : null,
      recentRides: this.recentRides.map((r) => ({ ...r })),
      unreadMessages,
      pendingInvitations,
      totalBadgeCount: unreadMessages + pendingInvitations,
      latestToast: this.latestToast ? { ...this.latestToast } : null,
    };
  }
}
