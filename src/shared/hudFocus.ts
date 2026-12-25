// Decides what may be on the screen while walking. One big card at a time, and boards only when asked for.
export interface HudFocusInput {
  mode: 'build' | 'roam' | 'demolish';
  phoneOpen: boolean;
  callWaiting: boolean;
  job: boolean;
  dockOpen: boolean; // the player pressed "Show Controls"
  boardOpen: boolean; // the player pressed the board button at the pier
}
export interface HudFocus {
  call: boolean;
  mission: boolean;
  job: boolean;
  board: boolean;
  prompts: boolean; // small "press E" hints
  dock: boolean;
  tools: boolean; // the long row of buttons at the top
  radar: boolean; // the round map; it shares the left edge with the departures board, so never both
}

export function hudFocus(i: HudFocusInput): HudFocus {
  const building = i.mode !== 'roam';
  const call = i.callWaiting && !i.phoneOpen;
  const board = i.boardOpen && !call && !i.phoneOpen;
  const job = i.job && !call && !board && !i.phoneOpen;
  return {
    call,
    board,
    job,
    mission: !call && !board && !job && !i.phoneOpen,
    prompts: !call && !board && !i.phoneOpen,
    dock: building || i.dockOpen,
    tools: building || i.dockOpen,
    radar: !board,
  };
}
