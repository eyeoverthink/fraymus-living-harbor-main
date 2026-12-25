// Where the ledger's place ids stand in Harborblock. Pure data and math, no engine imports.
// The director names a place; DioramaEngine.focusCamera looks it up here and frames the actor
// if one is standing there, else the place sign. Step off the ferry lands at spawn, facing the same.

export type HarborPlace = {
  id: string;
  name: string;
  signX: number; // what the camera frames when no actor is found
  signZ: number;
  spawnX: number; // where Step off the ferry puts the player, in front of the sign
  spawnZ: number;
};

export const HARBOR_PLACES: Record<string, HarborPlace> = {
  'pier-1': { id: 'pier-1', name: 'Pier 1', signX: 22.6, signZ: 5.15, spawnX: 22.6, spawnZ: 1.5 },
  lighthouse: { id: 'lighthouse', name: 'Lighthouse', signX: 21.5, signZ: -13.5, spawnX: 20.7, spawnZ: -16.4 },
  '14-first': { id: '14-first', name: '14 First Street', signX: -10.8, signZ: 5.95, spawnX: -10.8, spawnZ: 8.6 },
  'mina-shop': { id: 'mina-shop', name: "Mina's Soup", signX: -6.4, signZ: 11.95, spawnX: -6.4, spawnZ: 13.8 },
  'first-street': { id: 'first-street', name: 'First Street', signX: -13.2, signZ: -2.2, spawnX: -9.6, spawnZ: 0.6 },
  'first-street-tv': { id: 'first-street-tv', name: 'First Street TV', signX: 10.2, signZ: -19.2, spawnX: 10.2, spawnZ: -13.4 },
  'ch08-fjord': { id: 'ch08-fjord', name: 'CH 08 Fjord', signX: -18.5, signZ: -16.5, spawnX: -16.2, spawnZ: -11.2 },
  plaza: { id: 'plaza', name: 'Central Plaza', signX: 0, signZ: 0, spawnX: 0, spawnZ: 6.2 },
};

export function harborPlace(id: string): HarborPlace {
  return HARBOR_PLACES[id] ?? HARBOR_PLACES['pier-1'];
}

// The yaw DioramaEngine uses for the player: atan2(dx, dz) toward what they face.
export function facingYaw(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

// A CH 00 camera pose: back off from the target along the place's spawn side, a little above.
export function shotPose(place: HarborPlace, targetX: number, targetZ: number) {
  let dx = place.spawnX - place.signX;
  let dz = place.spawnZ - place.signZ;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len; dz /= len;
  return {
    posX: targetX + dx * 9.5 + dz * 2.2,
    posY: 5.8,
    posZ: targetZ + dz * 9.5 - dx * 2.2,
    lookX: targetX,
    lookY: 1.7,
    lookZ: targetZ,
  };
}

// The 14 First Street storefront the engine dresses with stageVisual, and where the open shop's
// fraymus-thing-v1 building stands once it opens (west of the stage props, clear of Star Coin Arcade).
export const FIRST_STREET_STAGE = { x: -10.8, z: 4.4 };
export const FIRST_STREET_THING_PLACE = { x: -12.6, z: 1.9, turn: 0 };
// Mina's counter, for the waiting object when 14 First has no counter yet.
export const MINA_COUNTER = { x: -6.4, y: 0.98, z: 12.15 };
export const FIRST_STREET_COUNTER = { x: -10.8, y: 0.98, z: 7.0 };

// Ferry Desk kiosks take turns on four dry city lots east of the CH 08 fjord (west of it is water).
// The newest stamp replaces whatever stood on its lot four stamps ago.
const FERRY_DESK_LOTS = [
  { x: -11, z: -20 },
  { x: -6.5, z: -20 },
  { x: -11, z: -17 },
  { x: -6.5, z: -17 },
];
export function ferryDeskKioskPlace(index: number, turn = 0) {
  const lot = FERRY_DESK_LOTS[((index % 4) + 4) % 4];
  return { x: lot.x, z: lot.z, turn };
}

// Things the spine places itself (the 14 First Street shop, Ferry Desk kiosks) carry this mark.
// Only those stand at their own place without switching to build mode; every other import keeps
// the old behaviour (a row at 3.5 + i*12, 4.5, then build mode), even if its file names a place.
export const HARBOR_SPINE_MARK = 'harbor-spine';

export function markSpinePlaced<T extends object>(thing: T): T & { placedBy: string } {
  return { ...thing, placedBy: HARBOR_SPINE_MARK };
}

export function spinePlace(t: {
  place: { x: number; z: number; turn: number } | null;
  raw: unknown;
}): { x: number; z: number; turn: number } | null {
  const raw = t.raw as { placedBy?: unknown } | null;
  return t.place && raw && typeof raw === 'object' && raw.placedBy === HARBOR_SPINE_MARK ? t.place : null;
}
