import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SCENIC_FALLBACKS } from "./director.ts";
import { getTerrainZone } from "../game/worldLogic.ts";
import { HARBOR_PLACES, facingYaw, ferryDeskKioskPlace, harborPlace, shotPose } from "./harborPlaces.ts";

describe("harbor places", () => {
  test("every place the director and pack name has a spot", () => {
    for (const id of ["pier-1", "lighthouse", "14-first", "mina-shop", "ch08-fjord", ...SCENIC_FALLBACKS.map((s) => s.placeId)]) {
      assert.equal(harborPlace(id).id, id);
    }
    assert.equal(harborPlace("nowhere").id, "pier-1");
  });

  test("step off faces the sign and the shot looks at the target", () => {
    const p = HARBOR_PLACES["14-first"];
    const yaw = facingYaw(p.spawnX, p.spawnZ, p.signX, p.signZ);
    assert.ok(Math.abs(Math.abs(yaw) - Math.PI) < 1e-9); // sign is due -z of the spawn
    const pose = shotPose(p, p.signX, p.signZ);
    assert.equal(pose.lookX, p.signX);
    assert.ok(pose.posZ > p.signZ); // camera backs off on the spawn side
  });

  test("every spawn and kiosk lot is dry ground", () => {
    for (const p of Object.values(HARBOR_PLACES)) assert.notEqual(getTerrainZone(p.spawnX, p.spawnZ), "water", p.id);
    for (let i = 0; i < 4; i++) { const k = ferryDeskKioskPlace(i); assert.notEqual(getTerrainZone(k.x, k.z), "water"); }
  });

  test("ferry desk kiosks take turns on their lots", () => {
    assert.notDeepEqual(ferryDeskKioskPlace(0), ferryDeskKioskPlace(1));
    assert.deepEqual(ferryDeskKioskPlace(0), ferryDeskKioskPlace(4));
  });
});

describe("spine-placed things", () => {
  test("only things the spine marks keep their own place", async () => {
    const { openThings } = await import("./things.ts");
    const { makeFirstStreetThing } = await import("./firstStreet.ts");
    const { markSpinePlaced, spinePlace, FIRST_STREET_THING_PLACE } = await import("./harborPlaces.ts");
    const fs = { stage: "open", shopType: "soup-counter", shopName: "Holes In Skin" } as never;
    const thing = makeFirstStreetThing(fs, FIRST_STREET_THING_PLACE);
    const plain = openThings(JSON.stringify(thing), "someone-elses.json").things[0];
    assert.ok(plain.place, "the file names a place");
    assert.equal(spinePlace(plain), null, "an unmarked file falls back to the old import");
    const marked = openThings(JSON.stringify(markSpinePlaced(thing)), "14-first-street.json").things[0];
    assert.deepEqual(spinePlace(marked), marked.place);
  });
});
