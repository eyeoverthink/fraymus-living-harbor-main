// The wallet (world.cash) is kept with the city: by itself while you play, and in harborblock_city_save_v1,
// which the player writes by hand. A lease contribution is charged to that same save at once, so reloading the save can't refund it.
// Only the cash field changes; everything else in the save stays exactly as the player saved it.
export function chargeSavedCity(raw: string | null, amount: number): string | null {
  if (!raw || !(amount > 0)) return null;
  try {
    const save = JSON.parse(raw) as Record<string, unknown> | null;
    if (!save || typeof save !== 'object' || typeof save.cash !== 'number' || !Number.isFinite(save.cash)) return null;
    return JSON.stringify({ ...save, cash: Math.max(0, save.cash - amount) });
  } catch {
    return null;
  }
}
