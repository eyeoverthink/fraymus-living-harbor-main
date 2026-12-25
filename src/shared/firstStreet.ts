// src/shared/firstStreet.ts
// 14 First Street Leasing state machine, stage visual descriptor, debtToMina, and makeFirstStreetThing() factory.

export type FirstStreetStage = 'vacant' | 'pooling' | 'leased' | 'framed' | 'signed' | 'open';

export interface FirstStreetState {
  stage: FirstStreetStage;
  poolAmount: number;
  leaseTarget: number;
  shopType: 'soup_counter' | 'lantern_repair' | 'jingle_booth' | null;
  shopName: string;
  debtToMina: number;
  lastTickMinute: number;
}

export function createInitialFirstStreetState(): FirstStreetState {
  return {
    stage: 'pooling',
    poolAmount: 45, // Mina 18 + Pi 12 + Player 15
    leaseTarget: 120,
    shopType: null,
    shopName: '14 First Street Shop',
    debtToMina: 0,
    lastTickMinute: 0,
  };
}

export function chooseShopType(state: FirstStreetState, choice: 'soup_counter' | 'lantern_repair' | 'jingle_booth', playerContribution: number): FirstStreetState {
  const nextPool = state.poolAmount + Math.max(0, playerContribution);
  const reached = nextPool >= state.leaseTarget;
  let nextStage: FirstStreetStage = state.stage;
  if (reached) {
    nextStage = 'leased';
  }
  let shopName = 'Mina’s Chowder Kiosk';
  if (choice === 'lantern_repair') shopName = 'Brass & Lantern Repair';
  if (choice === 'jingle_booth') shopName = 'Pi’s Jingle Booth';

  return {
    ...state,
    poolAmount: nextPool,
    stage: nextStage,
    shopType: choice,
    shopName,
  };
}

export function tickFirstStreet(state: FirstStreetState, currentMinute: number): FirstStreetState {
  if (state.stage === 'vacant' || state.stage === 'pooling') return state;

  const elapsed = currentMinute - state.lastTickMinute;
  if (elapsed < 120) return state; // Advance stage every 2 Chronos hours

  let nextStage = state.stage;
  if (state.stage === 'leased') nextStage = 'framed';
  else if (state.stage === 'framed') nextStage = 'signed';
  else if (state.stage === 'signed') nextStage = 'open';

  return {
    ...state,
    stage: nextStage,
    lastTickMinute: currentMinute,
  };
}

export function makeFirstStreetThing(state: FirstStreetState): Record<string, unknown> {
  const shopId = state.shopType || 'soup_counter';
  return {
    format: 'fraymus-thing-v1',
    id: `14-first-${shopId}`,
    name: state.shopName,
    about: `14 First Street ${state.shopName} — stage: ${state.stage}`,
    parts: {
      place: { x: -10.8, z: 4.4, turn: 0 },
      building: { kind: shopId, width: 6, depth: 6, height: 5, roof: 'gable' },
      sign: { text: state.shopName, stage: state.stage },
      shop: { kind: shopId, owner: 'player', opens: 8, closes: 20, till: 200 },
      goods: [
        { id: 'item-1', name: 'Specialty Item', price: 15, stock: 40, look: 'gift', use: { need: 'joy', amount: 30 } }
      ]
    }
  };
}
