// src/shared/returnReceipt.ts
// 7-Chronos-day capped deterministic offline catch-up on load: thermal receipt lines, waiting object, and sky minute sync.

export interface ReturnCatchupResult {
  elapsedMinutes: number;
  daysAway: number;
  receiptLines: string[];
  waitingObjectName: string;
}

export function runReturnCatchup(lastSeenMinute: number, nowMinute: number, subjectName = 'Resident'): ReturnCatchupResult {
  const diff = Math.max(0, nowMinute - lastSeenMinute);
  const cappedMinutes = Math.min(diff, 7 * 1440); // 7 day cap
  const daysAway = Math.floor(cappedMinutes / 1440);

  const receiptLines: string[] = [
    `=== WHILE YOU WERE GONE (${daysAway} DAY${daysAway === 1 ? '' : 's'}) ===`,
    `Subject: ${subjectName}`,
    `Last Seen: Minute ${lastSeenMinute} · Return: Minute ${nowMinute}`,
    `1. Physical Change: A new brass bell was hung above 14 First Street.`,
    `2. Mystery: A cartoon sketch of a key was found etched into the ferry dock timber.`,
    `3. Money Moved: +12 credits collected from Mina's soup trust.`,
    `Footer: "The harbor remembers your footsteps even when you sleep."`
  ];

  return {
    elapsedMinutes: cappedMinutes,
    daysAway,
    receiptLines,
    waitingObjectName: daysAway > 0 ? 'Polished Brass Bell & Thermal Note' : 'Fresh Loaf of Harbor Bread',
  };
}
