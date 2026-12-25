// Where the ledger's place ids stand in Harborblock. Pure data and math, no engine imports.
import { FJORD, fjordLot } from './fjordPlace.ts';

// The director names a place; DioramaEngine.focusCamera looks it up here and frames the actor
// if one is standing there, else the place sign. Step off the ferry lands at spawn, facing the same.

export type HarborPlace = {
  id: string;
  name: string;
  signX: number; // what the camera frames when no actor is found
  signZ: number;
  spawnX: number; // where Step off the ferry puts the player, in front of the sign
  spawnZ: number;
  // Where CH 00's camera stands, measured from what it looks at. Looked at in pictures (npm run play):
  // from these spots no wall, tower or train stands in between.
  cam: { x: number; y: number; z: number };
  lookY?: number; // how high it looks; 1.7 is eye level
};

export const HARBOR_PLACES: Record<string, HarborPlace> = {
  'pier-1': { id: 'pier-1', name: 'Pier 1', signX: 22.6, signZ: 5.15, spawnX: 22.6, spawnZ: 1.5, cam: { x: -4, y: 5.5, z: 11 } },
  lighthouse: { id: 'lighthouse', name: 'Lighthouse', signX: 21.5, signZ: -13.5, spawnX: 20.7, spawnZ: -16.4, cam: { x: -8, y: 8.4, z: -13 }, lookY: 4.6 },
  '14-first': { id: '14-first', name: '14 First Street', signX: 1.4, signZ: 11.2, spawnX: 1.4, spawnZ: 13.4, cam: { x: -0.6, y: 4.8, z: 8.2 } },
  'mina-shop': { id: 'mina-shop', name: "Mina's Soup", signX: -1.8, signZ: 10.3, spawnX: -1.8, spawnZ: 12.6, cam: { x: 2.4, y: 4.2, z: 7.6 } },
  'first-street': { id: 'first-street', name: 'First Street', signX: -13.2, signZ: -2.2, spawnX: -9.6, spawnZ: 0.6, cam: { x: 8.7, y: 5.8, z: 5.9 } },
  'first-street-tv': { id: 'first-street-tv', name: 'First Street TV', signX: 10.2, signZ: -19.2, spawnX: 10.2, spawnZ: -13.4, cam: { x: 1.6, y: 3.4, z: 13.5 }, lookY: 6.4 },
  'ch08-fjord': { id: 'ch08-fjord', name: 'CH 08 Fjord', signX: FJORD.x, signZ: FJORD.z + 4, spawnX: FJORD.x, spawnZ: FJORD.z + 6, cam: { x: 3, y: 5.2, z: 17 } },
  plaza: { id: 'plaza', name: 'Central Plaza', signX: 0, signZ: 0, spawnX: 0, spawnZ: 3.6, cam: { x: 2.2, y: 5.8, z: 9.5 } },
};

export function harborPlace(id: string): HarborPlace {
  return HARBOR_PLACES[id] ?? HARBOR_PLACES['pier-1'];
}

// The yaw DioramaEngine uses for the player: atan2(dx, dz) toward what they face.
export function facingYaw(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

// A CH 00 camera pose: the place's own camera spot, moved along with whoever it follows.
export function shotPose(place: HarborPlace, targetX: number, targetZ: number) {
  return {
    posX: targetX + place.cam.x,
    posY: place.cam.y,
    posZ: targetZ + place.cam.z,
    lookX: targetX,
    lookY: place.lookY ?? 1.7,
    lookZ: targetZ,
  };
}

// The 14 First Street storefront the engine dresses with stageVisual, and where the open shop's
// fraymus-thing-v1 building stands once it opens, its front in the same line. The lot is the open grass
// between Mina's and the pizzeria, facing the south road: no traffic, tunnel or tree in front of the sign.
export const FIRST_STREET_STAGE = { x: 3, z: 8.4 };
export const FIRST_STREET_THING_PLACE = { x: 3, z: 7.8, turn: 0 };
// Mina's booth stands next door. Her counter holds the waiting object while 14 First has none.
export const MINA_BOOTH = { x: -1.8, z: 8.7 };
export const MINA_COUNTER = { x: -1.1, y: 0.98, z: 10.25 };
export const FIRST_STREET_COUNTER = { x: 3.4, y: 0.98, z: 10.9 };

// Ferry Desk stamps take turns on the four lots of the CH 08 shore, the middle one first.
// The newest stamp replaces whatever stood on its lot four stamps ago.
export function ferryDeskKioskPlace(index: number, turn = 0) {
  const lot = fjordLot(index);
  return { x: lot.x, z: lot.z - 1.6, turn };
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
