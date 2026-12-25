
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { analyzePixels, blueprintFromPhoto } from "./photoBlueprint.ts";

function image(w: number, h: number, paint: (x: number, y: number) => [number, number, number]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = paint(x, y);
    const i = (y * w + x) * 4;
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
  }
  return data;
}

describe("photo blueprint", () => {
  test("Lofoten-like photo makes red cabins, mountain, pier", () => {
    const w = 96, h = 96;
    const px = image(w, h, (x, y) => {
      if (y < 28) return [170, 195, 215];
      if (y < 58) return x % 23 < 2 ? [235, 240, 242] : [48, 62, 58];
      if (y < 68) return (x % 18 >= 3 && x % 18 <= 9) ? [166, 52, 38] : [70, 76, 70];
      return [38, 78, 104];
    });
    const f = analyzePixels(px, w, h);
    const bp = blueprintFromPhoto(f);
    assert.ok(f.waterRatio > 0.2);
    assert.ok(f.cabinClusters >= 3);
    assert.equal(bp.format, "fraymus-blueprint-v1");
    assert.ok(bp.terrain.mountainHeightM > 90);
    assert.match(bp.receiptLines[4], /PHOTO STAYED/);
    assert.equal(bp.receiptLines[5], "Stamped. Your photo has an address now.");
    assert.equal(bp.channel, "CH08");
    const kinds = bp.parts.map((part) => part.kind);
    assert.ok(kinds.includes("cabin") && kinds.includes("pier") && kinds.includes("boat"));
    assert.equal(bp.things[0].format, "fraymus-thing-v1");
    assert.equal(bp.things[0].parts.shop.owner, "ferry-desk");
  });

  test("same photo same blueprint, desert differs", () => {
    const w = 64, h = 64;
    const desert = image(w, h, (_x, y) => y < 20 ? [225, 205, 170] : [196, 138, 82]);
    const a = blueprintFromPhoto(analyzePixels(desert, w, h));
    const b = blueprintFromPhoto(analyzePixels(desert, w, h));
    assert.equal(a.id, b.id);
    assert.ok(a.terrain.waterRatio < 0.05);
  });
});
