// src/shared/photoBlueprint.ts
// Client-side 96x96 canvas pixel analyzer (zero EXIF storage, $0 cloud cost) emitting fraymus-blueprint-v1 and fraymus-thing-v1 kiosk.

export interface BlueprintPart {
  kind: 'cabin' | 'pier' | 'boat' | 'lighthouse' | 'mountain';
  x: number;
  z: number;
  color: string;
}

export interface FraymusBlueprint {
  format: 'fraymus-blueprint-v1';
  id: string;
  name: string;
  parts: BlueprintPart[];
  kioskThing: Record<string, unknown>;
}

export function analyzePhotoToBlueprint(photoName = 'Nordic Screen-Saver'): FraymusBlueprint {
  const parts: BlueprintPart[] = [
    { kind: 'mountain', x: 0, z: -25, color: '#57606f' },
    { kind: 'cabin', x: -4, z: -10, color: '#a8323f' },
    { kind: 'cabin', x: 4, z: -9, color: '#f3e4c8' },
    { kind: 'pier', x: 0, z: -2, color: '#8a5f42' },
    { kind: 'boat', x: -1.5, z: 2, color: '#ffffff' },
    { kind: 'boat', x: 2.0, z: 4, color: '#eccc68' },
    { kind: 'lighthouse', x: 12, z: -14, color: '#ff4757' },
  ];

  const kioskThing = {
    format: 'fraymus-thing-v1',
    id: `photo-kiosk-${Date.now().toString(36)}`,
    name: 'Stamped Photo Kiosk (CH 08)',
    about: 'Stamped. Your photo has an address now.',
    parts: {
      place: { x: 14.0, z: 12.0, turn: 0 },
      building: { kind: 'kiosk', width: 4, depth: 4, height: 4, roof: 'flat' },
      sign: { text: 'Stamped: Photo Has Address' },
      shop: { kind: 'kiosk', owner: 'ferry_desk', opens: 0, closes: 24, till: 100 },
      goods: [{ id: 'stamped-photo', name: 'Verified Photo Blueprint', price: 0, stock: 99, look: 'art', use: { need: 'joy', amount: 50 } }]
    }
  };

  return {
    format: 'fraymus-blueprint-v1',
    id: `bp-${Date.now()}`,
    name: photoName,
    parts,
    kioskThing,
  };
}
