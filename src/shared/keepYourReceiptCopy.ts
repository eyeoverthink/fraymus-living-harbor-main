
// Keep Your Receipt copy pack. Human words only, no system jargon in player facing lines.
// Claude wires state, this file only speaks.

export const BASEMENT_REVEAL = {
  eyebrow: "14 FIRST STREET, BASEMENT",
  title: "Somebody kept your receipts.",
  body: "Soup you did not order. A key you did not ask for. Your face, drawn from memory, almost right.",
  corkboardNotes: [
    "Same as yesterday. He paid.",
    "Key 14. Do not sell to strangers.",
    "He hums when the ferry is late.",
    "If he comes back, act normal.",
  ],
  minaLine: "Mina: I told him not to pin those up.",
  piLine: "Pi: He said paper remembers better than people.",
  button: "Go back upstairs",
  secondary: "Read one more receipt",
};

export const SHOP_CHOICE = {
  eyebrow: "14 FIRST STREET IS EMPTY",
  title: "Your double already started.",
  body: "Mina, Pi, and the other you are pooling credits for the lease. Pick what this place becomes before he picks for you.",
  leaseLine: "Lease is 120 credits. They pool every day, with or without you.",
  cards: [
    {
      type: "soup-counter",
      title: "Soup Counter",
      pushedBy: "Mina wants this one.",
      tagline: "Hot soup, corner seat, no questions until the second bowl.",
      sells: "Harbor Soup, 6 credits",
      promise: "Steady money. People come back hungry.",
      risk: "Mina will know your order before you sit down.",
      names: ["Same As Yesterday", "Corner Seat", "Mina Was Right"],
    },
    {
      type: "lantern-repair",
      title: "Lantern Repair",
      pushedBy: "Your double wants this one.",
      tagline: "Broken lights fixed while the harbor gets dark.",
      sells: "Paper Lantern, 9 credits",
      promise: "Quiet money. Every boat needs light.",
      risk: "He may leave yours lit in the window.",
      names: ["Paper Moon", "Carry The Light", "Light, Repaired"],
    },
    {
      type: "jingle-booth",
      title: "Jingle Booth",
      pushedBy: "Pi wants this one.",
      tagline: "Tiny songs for shops, boats, and bad decisions.",
      sells: "Synth Jingle, 8 credits",
      promise: "Loud money. The whole street hears it open.",
      risk: "Pi will hide your name in a chorus.",
      names: ["Holes In Skin", "Brass Key Radio", "Same Song Yesterday"],
    },
  ],
  contributionTitle: "Put credits in?",
  contributions: [
    { amount: 30, label: "Put in 30", note: "Faster lease. Your name on the first receipt." },
    { amount: 10, label: "Put in 10", note: "In, but Mina will remember it was 10." },
    { amount: 0, label: "Just pick", note: "They will pool without you. He likes that." },
  ],
  confirm: "Stamp my choice",
  back: "Not yet",
  afterChoice: "Choice stamped. Watch the sign out front.",
};

export const POOLING_PHONE = {
  minaPooled: "Mina: Put my 18 in. Do not make me regret soup.",
  piPooled: "Pi: 12 in. I already wrote the opening song.",
  doublePooled: "Unknown number: 15 in. You were going to, right?",
  leased: "Mina: Lease paid. Keys are real now. Come see the sign.",
  framed: "Pi: Scaffold is up. It looks like a shop skeleton.",
  signed: "Unknown number: Sign looks good. I fixed one letter.",
  open: "Mina: We are open. First bowl has your name on it.",
  debt: "Mina: Covered the shortfall. You owe me, again.",
};

export const DOUBLE_NUDGES = [
  "Your double added a chair facing the door. For waiting, he said.",
  "Your double raised the price by 1. Confidence, he called it.",
  "Your double lowered the price by 1. Mercy, he called it.",
  "Your double painted the sign edge brass. Key 14 brass.",
  "Your double left your face on the menu board, smaller this time.",
];

export const DOUBLE_FLIP = {
  warning: "Unknown number: If you stay gone, I am changing the shop. Last chance to argue.",
  warningMina: "Mina: He is serious. Come back or let him cook.",
  flipped: "Your double changed the shop while you were gone. Menu crossed out, name kept.",
  flipReceipt: ["SHOP CHANGED WHILE GONE", "NAME KEPT", "MENU CROSSED OUT", "ARGUE WITH MINA"],
  flipBack: "Change it back",
  flipBackNote: "15 credits, or one errand for Mina.",
};

export const RETURN_RECEIPTS = {
  short: ["HARBORBLOCK CITY", "YOU WERE BARELY GONE", "SEAT STILL WARM", "NO CHARGE FOR MISSING YOU"],
  opened: ["HARBORBLOCK CITY", "WHILE YOU WERE GONE", "THE SHOP OPENED", "FIRST SALE HAS YOUR NAME ON IT", "CASH STAYS IN THE HARBOR"],
  struggling: ["HARBORBLOCK CITY", "WHILE YOU WERE GONE", "SLOW DAYS AT THE SHOP", "MINA COVERED THE REST", "YOU OWE HER, AGAIN"],
  footers: [
    "KEEP YOUR RECEIPT",
    "PAPER REMEMBERS",
    "SAME AS YESTERDAY?",
    "CASH STAYS IN THE HARBOR",
    "STAMPS TRAVEL WITH YOU",
  ],
};

export const FIRST_BILL = [
  "MINA, SOUP AND KEYS",
  "HARBOR SOUP        6",
  "BRASS KEY 14       ?",
  "SAME AS YESTERDAY  YES",
  "TOTAL             DUE",
  "KEEP YOUR RECEIPT",
];

export const CH00_CAPTIONS = {
  ferry: "The ferry is keeping harbor time.",
  minaSale: "Mina just sold soup to your double.",
  piJingle: "Pi is selling a song about the harbor.",
  scaffold: "Scaffolding is up at 14 First Street.",
  pooling: "Neighbors are pooling credits for 14 First.",
  open: "14 First Street is open for business.",
  fjord: "CH 08 is quiet. Red cabins, still water.",
  blueprint: "A photo just became a place on the fjord.",
};

export const FERRY_DESK_DROP = {
  title: "Drop a photo. Stamp a place.",
  body: "Wallpaper, screenshot, harbor, desert, your street at dusk. The Ferry Desk reads the colors and builds a coastal outpost from them.",
  dropLabel: "Drop photo here",
  privacy: "Photo stays on your device. Only the blueprint is saved.",
  previewTitle: "The desk sees this:",
  stamp: "Stamp it into CH 08",
  retry: "Try another photo",
  errors: {
    notImage: "The desk stamps photos, not that. Try an image.",
    tooBig: "Too big for the desk. Try under 12 MB.",
    unreadable: "The desk could not read that one. Try another photo.",
  },
  stamped: "Stamped. Your photo has an address now.",
  see: "See it on the shore",
};


export const BASEMENT_SCENE = [
  {
    beat: 1,
    id: "mina-knows-you",
    caption: "Dusk. Mina looks up like you owe her money and a story.",
    lines: [
      "Mina: Same as yesterday?",
      "Mina: Soup. Corner seat. You paid with exact change and a brass key story.",
      "Mina: Today you get the bill and the key back.",
    ],
    choices: ["I just got here.", "What did I have yesterday?"],
  },
  {
    beat: 2,
    id: "two-pis",
    caption: "Outside, a cartoon Pi is selling jingles at 12 frames a second.",
    lines: [
      "Cartoon Pi: Why does everyone have holes in their skin?",
      "Real Pi: Do not answer him. He writes it down.",
      "Cartoon Pi: New song. Newcomer has a key.",
      "Real Pi: 14 First Street. Empty shop. He has been going there at night.",
    ],
    choices: ["Whose key is this?", "Why holes?"],
  },
  {
    beat: 3,
    id: "the-door",
    caption: "14 First Street. FOR LEASE 0 / 120, fresh tape on the corner.",
    lines: [
      "Mina, by phone: Do not go downstairs alone.",
      "Pi, by phone: He already did. I mean the other him.",
      "Lease sign: Mina, Pi, and your name penciled almost right.",
    ],
    choices: ["Go downstairs", "Read the lease sign"],
  },
  {
    beat: 4,
    id: "corkboard",
    caption: "Somebody kept your receipts.",
    lines: [
      "Soup you did not order. A key you did not ask for. Your face, drawn from memory, almost right.",
      "Mina: I told him not to pin those up.",
      "Pi: He said paper remembers better than people.",
      "Mina: He also said you would pick the shop. Bold for a drawing.",
    ],
    choices: ["Read one more receipt", "Go back upstairs"],
  },
  {
    beat: 5,
    id: "shop-choice",
    caption: "Your double already started.",
    lines: [
      "Mina: Soup keeps people alive.",
      "Pi: Songs keep people awake.",
      "Unknown number: Lanterns keep people found.",
    ],
    choices: ["Soup Counter", "Lantern Repair", "Jingle Booth"],
  },
];

export const AFTER_STAMP = [
  "Mina: Good. Now it is real enough to owe money.",
  "Pi: I will write the opening song in pencil.",
  "Unknown number: See you yesterday.",
];
