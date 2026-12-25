// src/shared/keepYourReceiptCopy.ts
// Full 5-beat Keep Your Receipt script, dialogue lines, and human-friendly receipt copy.

export interface ReceiptBeatCopy {
  beatId: string;
  speaker: string;
  lines: string[];
  actionLabel: string;
}

export const KEEP_RECEIPT_BEATS: Record<string, ReceiptBeatCopy> = {
  ferry_dusk_arrival: {
    beatId: 'ferry_dusk_arrival',
    speaker: "Mina (Dusk Soup Kiosk)",
    lines: [
      "Same as yesterday? The clams are fresh out of the crate, but you look like you already ate here twice.",
      "Here's your bowl ($6). And... wait, why is there an extra receipt for a brass key stuck under the saucer?"
    ],
    actionLabel: "Take Soup & Examine Receipt",
  },
  mina_soup_and_key: {
    beatId: 'mina_soup_and_key',
    speaker: "Cartoon Pi (First Street Corner)",
    lines: [
      "Don't look at me like that, stranger. Some people have holes in their skin where their memories used to leak out.",
      "Check 14 First Street. Someone's been signing your name to leases while you were asleep."
    ],
    actionLabel: "Walk to 14 First Street",
  },
  street_two_pis: {
    beatId: 'street_two_pis',
    speaker: "First Street Leasing Board",
    lines: [
      "FOR LEASE: 14 First Street (Target: 120 credits).",
      "Current Pooling: Mina ($18), Pi ($12), You ($15). Penciled almost right in the ledger."
    ],
    actionLabel: "Contribute to Lease & Unlock Cellar",
  },
  unlock_14_first_street: {
    beatId: 'unlock_14_first_street',
    speaker: "Basement Corkboard",
    lines: [
      "A dim bulb swings above forty thermal receipts pinned in your exact handwriting.",
      "At the bottom of the stack: a Polaroid of you standing right where you're standing, taken twelve minutes ago."
    ],
    actionLabel: "Choose Upstairs Business Type",
  },
  basement_wall_revealed: {
    beatId: 'basement_wall_revealed',
    speaker: "Unknown Number (Payphone Ringing)",
    lines: [
      "See you yesterday. Don't let Cartoon You spend your last copper on extra string."
    ],
    actionLabel: "Open Shop & Start Trading",
  },
};
