// "World Mirror — AI's Way" Live Event Engine
// Refracts real-world calendar dates/seasons, weather telemetry, and macro pulses into
// diegetic Harborblock Commonwealth allegories, transit modifiers, and economy bonuses.
// Pure deterministic TypeScript (zero DOM / Three.js deps) so Node 22 `node --test` runs natively.

import type { WeatherType } from './types.ts';

export type MirrorSignalCategory =
  | 'holiday_calendar'
  | 'live_weather'
  | 'tech_breakthrough'
  | 'labor_economy'
  | 'culture_premiere';

export interface WorldMirrorEvent {
  id: string;
  realSignalCategory: MirrorSignalCategory;
  title: string;
  realWorldAnchor: string;
  headlineOnFirstStreetTv: string;
  radioCommentary: { speaker: 'mateo' | 'nyx' | 'pi' | 'ikenna'; speakerName: string; line: string };
  suggestedWeather?: WeatherType;
  lanternsLit: boolean;
  transitModifier: {
    groundAviation: boolean;
    freePublicTransit: boolean;
    rideshareDemandMultiplier: number;
  };
  economyModifier: {
    boostedHustle: 'code_ux' | 'broadcast_ads' | 'sonic_synth' | 'driving_transit';
    payoutMultiplier: number;
    holidayDividendBonusCr: number;
  };
}

export interface WorldMirrorSnapshot {
  activeEvent: WorldMirrorEvent;
  availablePulses: WorldMirrorEvent[];
  claimedHolidayBonus: boolean;
  lastSyncedCalendarLabel: string;
}

export const WORLD_MIRROR_PULSES: readonly WorldMirrorEvent[] = [
  {
    id: 'mirror-holiday-solstice',
    realSignalCategory: 'holiday_calendar',
    title: 'Winter Solstice & Harbor Lantern Eve',
    realWorldAnchor: 'December 24 Holiday Eve Calendar Sync',
    headlineOnFirstStreetTv:
      'HOLIDAY EVE SPECIAL · HARBOR LANTERNS LIT · STRAIT ZEPHYR HOLIDAY EXPRESS RUNNING DOUBLE CONSISTS · +75 CR SOLSTICE SURPLUS!',
    radioCommentary: {
      speaker: 'mateo',
      speakerName: 'Mateo Valdez (94.1 Harbor FM)',
      line: 'Warm lanterns are glowing down First Street and Frostspire is running the Solstice light show — grab your free rail pass and year-end UBD bonus!',
    },
    suggestedWeather: 'snow',
    lanternsLit: true,
    transitModifier: {
      groundAviation: false,
      freePublicTransit: true,
      rideshareDemandMultiplier: 1.25,
    },
    economyModifier: {
      boostedHustle: 'sonic_synth',
      payoutMultiplier: 1.35,
      holidayDividendBonusCr: 75,
    },
  },
  {
    id: 'mirror-tech-compute',
    realSignalCategory: 'tech_breakthrough',
    title: 'Frostspire Compute Rush',
    realWorldAnchor: 'Global Frontier AI Model & Server Crunch Signal',
    headlineOnFirstStreetTv:
      'COMPUTE RUSH AT AURORA LAB · DR. ASTRID OPENS EMERGENCY SERVER GIGS · CODE & APP PAYOUTS +40%!',
    radioCommentary: {
      speaker: 'nyx',
      speakerName: 'Nyx Kovacs (101.7 Neon Midnight)',
      line: 'Models dreaming inside models tonight — Frostspire’s geothermal racks are humming and Polytechnic bounties just jumped forty percent.',
    },
    lanternsLit: false,
    transitModifier: {
      groundAviation: false,
      freePublicTransit: false,
      rideshareDemandMultiplier: 1.15,
    },
    economyModifier: {
      boostedHustle: 'code_ux',
      payoutMultiplier: 1.4,
      holidayDividendBonusCr: 0,
    },
  },
  {
    id: 'mirror-labor-solidarity',
    realSignalCategory: 'labor_economy',
    title: 'Union Station Co-op Solidarity Rally',
    realWorldAnchor: 'Transit Workers & Gig-Economy Fairness Pulse',
    headlineOnFirstStreetTv:
      'CO-OP SOLIDARITY RALLY AT UNION STATION · STRAIT ZEPHYR & HARBOR FERRY 100% FARE-FREE · COMMONSRIDE 95% DRIVER KEEP!',
    radioCommentary: {
      speaker: 'pi',
      speakerName: 'Pi Lin (88.9 Commons Public)',
      line: 'Coach Bell and the bakery co-op just unlocked fare-free Strait Zephyr and Subway rides all day — public transit belongs to the people!',
    },
    lanternsLit: false,
    transitModifier: {
      groundAviation: false,
      freePublicTransit: true,
      rideshareDemandMultiplier: 1.3,
    },
    economyModifier: {
      boostedHustle: 'driving_transit',
      payoutMultiplier: 1.3,
      holidayDividendBonusCr: 30,
    },
  },
  {
    id: 'mirror-live-weather',
    realSignalCategory: 'live_weather',
    title: 'Coastal Atmospheric River Surge',
    realWorldAnchor: 'Pacific Coastal Fog & Storm Telemetry Mirror',
    headlineOnFirstStreetTv:
      'PACIFIC STORM FRONT · SEAPLANE HB-402 ON WEATHER HOLD · HARBOR FERRY & STRAIT ZEPHYR RIDERSHIP DOUBLED · COMMONSRIDE TIPS 1.5X!',
    radioCommentary: {
      speaker: 'ikenna',
      speakerName: 'Ikenna Okafor (94.1 Harbor FM)',
      line: 'Seaplanes are tied down at the Lighthouse float dock — hop on the Strait Zephyr or flip CommonsRide online for 1.5x rainy-day tips!',
    },
    suggestedWeather: 'storm',
    lanternsLit: false,
    transitModifier: {
      groundAviation: true,
      freePublicTransit: false,
      rideshareDemandMultiplier: 1.5,
    },
    economyModifier: {
      boostedHustle: 'driving_transit',
      payoutMultiplier: 1.5,
      holidayDividendBonusCr: 0,
    },
  },
  {
    id: 'mirror-culture-premiere',
    realSignalCategory: 'culture_premiere',
    title: 'CH 2 Finale & First Street Watch Party',
    realWorldAnchor: 'Global Prime-Time Awards & Viral Culture Wave',
    headlineOnFirstStreetTv:
      'PRIME-TIME WATCH PARTY ON FIRST STREET · GOLD LINE TRAM FULL · COMMERCIAL AD AIRTIME PAYOUTS 2.0X!',
    radioCommentary: {
      speaker: 'mateo',
      speakerName: 'Mateo Valdez (94.1 Harbor FM)',
      line: 'Every citizen in both cities is riding the Gold Line to First Street Cinema — air a fray:// commercial tonight for double payouts!',
    },
    lanternsLit: true,
    transitModifier: {
      groundAviation: false,
      freePublicTransit: false,
      rideshareDemandMultiplier: 1.35,
    },
    economyModifier: {
      boostedHustle: 'broadcast_ads',
      payoutMultiplier: 2.0,
      holidayDividendBonusCr: 0,
    },
  },
];

export class WorldMirrorEngine {
  private activeEvent: WorldMirrorEvent;
  private claimedBonusIds = new Set<string>();
  private lastSyncedCalendarLabel: string;

  constructor(nowDate: Date = new Date()) {
    const { event, label } = this.resolveCalendarDefault(nowDate);
    this.activeEvent = event;
    this.lastSyncedCalendarLabel = label;
  }

  private resolveCalendarDefault(nowDate: Date): { event: WorldMirrorEvent; label: string } {
    const month = nowDate.getMonth() + 1;
    const day = nowDate.getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const label = `${months[nowDate.getMonth()]} ${day}, ${nowDate.getFullYear()}`;
    if (month === 12 && day >= 20 && day <= 26) {
      return { event: WORLD_MIRROR_PULSES[0], label: `${label} · Winter Holiday Eve` };
    }
    return { event: WORLD_MIRROR_PULSES[1], label };
  }

  public syncCalendar(nowDate: Date = new Date()): WorldMirrorEvent {
    const { event, label } = this.resolveCalendarDefault(nowDate);
    this.activeEvent = event;
    this.lastSyncedCalendarLabel = label;
    return event;
  }

  public activatePulse(category: MirrorSignalCategory): WorldMirrorEvent {
    const found = WORLD_MIRROR_PULSES.find((p) => p.realSignalCategory === category);
    if (found) {
      this.activeEvent = found;
    }
    return this.activeEvent;
  }

  public claimActiveDividendBonus(): { ok: boolean; amount: number; summary: string } {
    const bonus = this.activeEvent.economyModifier.holidayDividendBonusCr;
    if (bonus <= 0) {
      return { ok: false, amount: 0, summary: 'No bonus dividend attached to this World Mirror pulse.' };
    }
    if (this.claimedBonusIds.has(this.activeEvent.id)) {
      return { ok: false, amount: 0, summary: `Already claimed the ${this.activeEvent.title} bonus!` };
    }
    this.claimedBonusIds.add(this.activeEvent.id);
    return {
      ok: true,
      amount: bonus,
      summary: `Claimed +$${bonus} CR Commonwealth Mirror Bonus (${this.activeEvent.title})!`,
    };
  }

  public getSnapshot(): WorldMirrorSnapshot {
    return {
      activeEvent: {
        ...this.activeEvent,
        radioCommentary: { ...this.activeEvent.radioCommentary },
        transitModifier: { ...this.activeEvent.transitModifier },
        economyModifier: { ...this.activeEvent.economyModifier },
      },
      availablePulses: WORLD_MIRROR_PULSES.map((p) => ({ ...p })),
      claimedHolidayBonus: this.claimedBonusIds.has(this.activeEvent.id),
      lastSyncedCalendarLabel: this.lastSyncedCalendarLabel,
    };
  }
}
