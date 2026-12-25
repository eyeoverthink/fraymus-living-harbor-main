
// Photo or wallpaper to fraymus-blueprint-v1 coastal outpost.
// Pure pixel math, client side only. Original image is never stored or sent.
import { hashString, seededRng } from "./eventLedger.ts";

export type PhotoFeatures = {
  seedHash: string;
  palette: { hex: string; share: number }[];
  skyRatio: number;
  waterRatio: number;
  landRatio: number;
  snowRatio: number;
  greenRatio: number;
  warmRatio: number;
  brightness: number;
  saturation: number;
  edgeDensity: number;
  mountain01: number;
  horizon01: number;
  cabinClusters: number;
  cabinColor: string;
  skyColor: string;
  waterColor: string;
  landColor: string;
};

function hex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}

export function analyzePixels(rgba: Uint8ClampedArray | number[], width: number, height: number): PhotoFeatures {
  const total = width * height;
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  let sky = 0, water = 0, land = 0, snow = 0, green = 0, warm = 0;
  let brightSum = 0, satSum = 0, edges = 0, edgeChecks = 0;
  let seedInput = width + "x" + height + "|";
  const warmColumns = new Array(width).fill(0);
  const peakRows: number[] = [];
  const rowWater = new Array(height).fill(0);
  const sums = {
    sky: [0, 0, 0, 0], water: [0, 0, 0, 0], land: [0, 0, 0, 0], cabin: [0, 0, 0, 0],
  } as Record<string, number[]>;

  const addSum = (key: string, r: number, g: number, b: number) => {
    const s = sums[key]; s[0] += r; s[1] += g; s[2] += b; s[3]++;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const light = max / 255;
      const sat = max === 0 ? 0 : (max - min) / max;
      brightSum += light; satSum += sat;
      if ((x + y * width) % 17 === 0) seedInput += r + "," + g + "," + b + ";";

      const q = hex(r >> 4 << 4, g >> 4 << 4, b >> 4 << 4);
      const bucket = buckets.get(q) ?? { count: 0, r: 0, g: 0, b: 0 };
      bucket.count++; bucket.r += r; bucket.g += g; bucket.b += b;
      buckets.set(q, bucket);

      const isSnow = light > 0.82 && sat < 0.18;
      const isBlue = b > r + 18 && b >= g - 10;
      const isGreen = g > r + 14 && g > b + 8;
      const isWarm = r > 110 && r > g + 35 && r > b + 45;
      const top = y < height * 0.38;
      const bottom = y > height * 0.58;

      if (isSnow) snow++;
      if (isGreen) green++;
      if (isWarm) {
        warm++;
        if (y > height * 0.35 && y < height * 0.82) { warmColumns[x]++; addSum("cabin", r, g, b); }
      }
      if (top && (isBlue || isSnow || light > 0.62)) { sky++; addSum("sky", r, g, b); }
      else if (bottom && isBlue) { water++; rowWater[y]++; addSum("water", r, g, b); }
      else { land++; addSum("land", r, g, b); }

      if (x + 1 < width) {
        const j = i + 4;
        const diff = Math.abs(r - rgba[j]) + Math.abs(g - rgba[j + 1]) + Math.abs(b - rgba[j + 2]);
        edgeChecks++; if (diff > 110) edges++;
      }
    }
  }

  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 24))) {
    let peak = height - 1;
    for (let y = 0; y < height; y++) {
      const i = (y * width + x) * 4;
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      const light = Math.max(r, g, b) / 255;
      const isSkyLike = light > 0.62 && b >= r;
      if (!isSkyLike) { peak = y; break; }
    }
    peakRows.push(peak / height);
  }
  peakRows.sort((a, b) => a - b);
  const medianPeak = peakRows[Math.floor(peakRows.length / 2)] ?? 0.5;

  let horizon01 = 0.65, bestJump = -1;
  for (let y = Math.floor(height * 0.4); y < height - 1; y++) {
    const jump = rowWater[y + 1] - rowWater[y];
    if (jump > bestJump) { bestJump = jump; horizon01 = (y + 1) / height; }
  }

  let cabinClusters = 0, inCluster = false;
  for (let x = 0; x < width; x++) {
    const hot = warmColumns[x] >= Math.max(2, height * 0.04);
    if (hot && !inCluster) cabinClusters++;
    inCluster = hot;
  }

  const avg = (key: string, fallback: string) => {
    const s = sums[key];
    return s[3] ? hex(s[0] / s[3], s[1] / s[3], s[2] / s[3]) : fallback;
  };
  const palette = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((b) => ({ hex: hex(b.r / b.count, b.g / b.count, b.b / b.count), share: Math.round((b.count / total) * 1000) / 1000 }));

  return {
    seedHash: hashString(seedInput).toString(16).padStart(8, "0"),
    palette,
    skyRatio: sky / total,
    waterRatio: water / total,
    landRatio: land / total,
    snowRatio: snow / total,
    greenRatio: green / total,
    warmRatio: warm / total,
    brightness: brightSum / total,
    saturation: satSum / total,
    edgeDensity: edgeChecks ? edges / edgeChecks : 0,
    mountain01: Math.max(0, Math.min(1, 1 - medianPeak)),
    horizon01,
    cabinClusters,
    cabinColor: avg("cabin", "#a63a2e"),
    skyColor: avg("sky", "#b8c9d6"),
    waterColor: avg("water", "#31566b"),
    landColor: avg("land", "#4b5a4a"),
  };
}

const NAME_A = ["Stillwater", "Red Cabin", "Low Light", "North Pier", "Quiet Fjord", "Lantern", "Cold Soup", "Brass Key"];
const NAME_B = ["Outpost", "Harbor", "Landing", "Cove", "Watch", "Ferry Stop"];

export function blueprintFromPhoto(f: PhotoFeatures, channel = "CH08") {
  const rng = seededRng("blueprint|" + f.seedHash);
  const cabinCount = Math.max(1, Math.min(7, f.cabinClusters || Math.round(2 + f.warmRatio * 20)));
  const boatCount = Math.max(0, Math.min(5, Math.round(f.waterRatio * 8 + rng() * 2)));
  const mountainHeightM = Math.round(35 + f.mountain01 * 145);
  const pierLengthM = Math.round(8 + f.waterRatio * 42);
  const pineDensity = Math.round(Math.min(1, f.greenRatio * 2.4) * 100) / 100;
  const name = NAME_A[Math.floor(rng() * NAME_A.length)] + " " + NAME_B[Math.floor(rng() * NAME_B.length)];
  const parts = [
    ...Array.from({ length: cabinCount }, (_, i) => ({
      kind: "cabin", id: "cabin-" + (i + 1), color: f.cabinColor,
      x: Math.round((i - (cabinCount - 1) / 2) * 7), z: Math.round(rng() * 4),
      roof: f.snowRatio > 0.08 ? "snow" : "dark",
    })),
    { kind: "pier", id: "pier-1", lengthM: pierLengthM },
    ...Array.from({ length: boatCount }, (_, i) => ({
      kind: "boat", id: "boat-" + (i + 1), x: Math.round((i - (boatCount - 1) / 2) * 5), z: pierLengthM,
    })),
    ...(f.edgeDensity > 0.16 ? [{ kind: "lighthouse", id: "light-1", heightM: 14 }] : []),
  ];
  return {
    format: "fraymus-blueprint-v1",
    id: "bp-" + f.seedHash,
    seedHash: f.seedHash,
    name,
    channel,
    source: { kind: "photo", storedOriginal: false, palette: f.palette },
    terrain: {
      mountainHeightM,
      snowline01: Math.round(Math.max(0.25, 1 - f.snowRatio * 2) * 100) / 100,
      waterRatio: Math.round(f.waterRatio * 1000) / 1000,
      horizon01: Math.round(f.horizon01 * 1000) / 1000,
      pineDensity,
      rockiness: Math.round(Math.min(1, f.edgeDensity * 3) * 100) / 100,
    },
    palette: { sky: f.skyColor, water: f.waterColor, land: f.landColor, cabin: f.cabinColor },
    ambience: {
      fog01: Math.round(Math.max(0, 0.75 - f.saturation) * 100) / 100,
      suggestedMinuteOfDay: f.brightness > 0.62 ? 600 : f.brightness > 0.42 ? 1080 : 1230,
    },
    parts,
    things: [{
      format: "fraymus-thing-v1",
      id: "bp-" + f.seedHash + "-kiosk",
      name: name + " Kiosk",
      channel,
      parts: {
        place: { x: 0, z: 4, turn: 0 },
        building: {
          // openThings draws a gable roof from "pointed" and clamps buildings to at least 6 wide, 5 deep.
          wide: 6, deep: 5, floors: 1, roof: "pointed", awning: "striped", door: "middle",
          colors: { wall: f.cabinColor, trim: "#fbeed3", roof: "#3a2a35", awning: f.waterColor, door: "#2c2440" },
        },
        sign: { text: name, line: "Ferry Desk stamped", board: "#17142a", ink: "#fff1d6" },
        shop: { kind: "ferry-kiosk", owner: "ferry-desk", opens: 8, closes: 20, till: 60 },
        goods: [{ id: "harbor-soup", name: "Harbor Soup", price: 6, stock: 24, look: "meal", use: { need: "food", amount: 20 } }],
      },
    }],
    receiptLines: [
      "FERRY DESK BLUEPRINT",
      name.toUpperCase(),
      cabinCount + " CABINS, " + boatCount + " BOATS",
      "MOUNTAIN " + mountainHeightM + "M, PIER " + pierLengthM + "M",
      "PHOTO STAYED ON YOUR DEVICE",
      "Stamped. Your photo has an address now.",
      "STAMP " + f.seedHash,
    ],
  };
}

export type PhotoBlueprint = ReturnType<typeof blueprintFromPhoto>;


// Browser entry point: draw the photo onto a 96x96 canvas and sample pixels only.
// EXIF never survives because nothing but downscaled pixels is read, and the
// original file is never stored, uploaded, or sent anywhere. $0 cloud cost.
export async function analyzePhotoBlob(blob: Blob, size = 96): Promise<PhotoFeatures> {
  if (typeof document === "undefined") throw new Error("analyzePhotoBlob needs a browser canvas");
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("canvas 2d context unavailable");
    ctx.drawImage(bitmap, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size);
    return analyzePixels(data.data, size, size);
  } finally {
    bitmap.close();
  }
}

export async function blueprintFromPhotoBlob(blob: Blob, channel = "CH08") {
  return blueprintFromPhoto(await analyzePhotoBlob(blob), channel);
}
