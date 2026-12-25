import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SCENIC_FALLBACKS } from "./director.ts";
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

  test("ferry desk kiosks take turns along the fjord shore", () => {
    assert.notDeepEqual(ferryDeskKioskPlace(0), ferryDeskKioskPlace(1));
    assert.deepEqual(ferryDeskKioskPlace(0), ferryDeskKioskPlace(4));
  });
});
