import type {
  BoatKind,
  SeasonType,
  ShopKind,
  TimeOfDay,
  TreeKind,
  WeatherType,
} from './types';

export interface ParsedSpawnCommand {
  trees: Array<{ kind: TreeKind; count: number }>;
  lighthouses: number;
  boats: Array<{ kind: BoatKind; count: number }>;
  shops: Array<{ kind: ShopKind; count: number }>;
  citizens: number;
  cars: number;
  warpPipes: number;
  questionBlocks: number;
  coins: number;
}

export interface ParsedWorldPrompt {
  weather?: WeatherType;
  timeOfDay?: TimeOfDay;
  season?: SeasonType;
  targetCity?: 'harborblock' | 'frostspire';
  spawns: ParsedSpawnCommand;
  summary: string;
  matched: boolean;
}

const WORD_NUMBERS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  couple: 2,
  pair: 2,
  three: 3,
  few: 3,
  four: 4,
  five: 5,
  six: 6,
  several: 4,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  many: 6,
  lots: 6,
  bunch: 5,
  fleet: 5,
  forest: 8,
  grove: 5,
  crowd: 6,
};

function clampCount(n: number, max: number): number {
  return Math.max(1, Math.min(max, Math.round(n)));
}

function extractCountBefore(text: string, keywordPattern: RegExp, defaultCount: number, max: number): number {
  const match = text.match(keywordPattern);
  if (!match) return 0;
  const idx = match.index ?? 0;
  const before = text.slice(Math.max(0, idx - 24), idx).trim();
  const tokens = before.split(/[\s,]+/).filter(Boolean);
  const last = tokens[tokens.length - 1];
  const prev = tokens[tokens.length - 2];

  const matchedWord = match[0].toLowerCase();
  if (matchedWord === 'forest' || matchedWord === 'woods') return clampCount(8, max);
  if (matchedWord === 'grove' || matchedWord === 'orchard') return clampCount(5, max);
  if (matchedWord === 'fleet' || matchedWord === 'harbor') return clampCount(5, max);
  if (matchedWord === 'crowd' || matchedWord === 'tourists') return clampCount(5, max);

  if (last && /^\d+$/.test(last)) {
    return clampCount(parseInt(last, 10), max);
  }
  if (prev && last === 'of' && WORD_NUMBERS[prev] !== undefined) {
    return clampCount(WORD_NUMBERS[prev], max);
  }
  if (last && WORD_NUMBERS[last] !== undefined) {
    return clampCount(WORD_NUMBERS[last], max);
  }
  if (matchedWord.endsWith('s') && defaultCount === 1) return clampCount(3, max);
  return clampCount(defaultCount, max);
}

export function parseWorldPrompt(rawInput: string): ParsedWorldPrompt {
  const input = rawInput.trim().toLowerCase();
  const spawns: ParsedSpawnCommand = {
    trees: [],
    lighthouses: 0,
    boats: [],
    shops: [],
    citizens: 0,
    cars: 0,
    warpPipes: 0,
    questionBlocks: 0,
    coins: 0,
  };

  if (!input) {
    return {
      spawns,
      summary: 'Type a weather, season, or landscape idea first.',
      matched: false,
    };
  }

  let weather: WeatherType | undefined;
  let timeOfDay: TimeOfDay | undefined;
  let season: SeasonType | undefined;
  let targetCity: 'harborblock' | 'frostspire' | undefined;

  if (/\b(frostspire|nordic|alpine|new city|east city|snow city|glacier)\b/.test(input)) {
    targetCity = 'frostspire';
  } else if (/\b(harborblock|west city|harbor city|old city)\b/.test(input)) {
    targetCity = 'harborblock';
  }

  // Weather detection
  if (/\b(storm|stormy|thunder|thunderstorm|lightning|tempest|hurricane)\b/.test(input)) {
    weather = 'storm';
  } else if (/\b(snow|snowy|snowing|blizzard|frost|flurry)\b/.test(input)) {
    weather = 'snow';
    season = 'winter';
  } else if (/\b(rain|rainy|raining|drizzle|shower|downpour)\b/.test(input)) {
    weather = 'rain';
  } else if (/\b(fog|foggy|mist|misty|haze|hazy|overcast)\b/.test(input)) {
    weather = 'fog';
  } else if (/\b(rainbow|prism)\b/.test(input)) {
    weather = 'rainbow';
  } else if (/\b(sun|sunny|clear|bright|blue sky|fair)\b/.test(input)) {
    weather = 'clear';
  }

  // Time of day detection
  if (/\b(night|midnight|moon|moonlight|starry|stars|dark|evening)\b/.test(input)) {
    timeOfDay = 'night';
  } else if (/\b(sunset|dusk|golden hour|twilight|amber)\b/.test(input)) {
    timeOfDay = 'sunset';
  } else if (/\b(dawn|sunrise|morning|early)\b/.test(input)) {
    timeOfDay = 'dawn';
  } else if (/\b(noon|midday|daytime|afternoon|day)\b/.test(input)) {
    timeOfDay = 'day';
  }

  // Season / landscape biome detection
  if (/\b(sakura|cherry blossom|cherry|blossom)\b/.test(input)) {
    season = 'sakura';
  } else if (/\b(autumn|fall|amber leaves|october)\b/.test(input)) {
    season = 'autumn';
  } else if (/\b(winter|icy|arctic|frozen)\b/.test(input)) {
    season = 'winter';
  } else if (/\b(spring|bloom)\b/.test(input)) {
    season = 'spring';
  } else if (/\b(summer|tropical|coastal)\b/.test(input)) {
    season = 'summer';
  }

  // Trees
  let treesMatched = false;
  if (/\b(sakura|cherry blossom)\b/.test(input)) {
    const count = extractCountBefore(input, /\b(sakura trees?|cherry blossoms?|cherry trees?|trees?|grove|forest)\b/, 4, 12);
    spawns.trees.push({ kind: 'sakura', count: count || 4 });
    treesMatched = true;
  }
  if (/\b(palm|palms|tropical)\b/.test(input)) {
    const count = extractCountBefore(input, /\b(palm trees?|palms?)\b/, 3, 12);
    if (count > 0 || /\btropical\b/.test(input)) {
      spawns.trees.push({ kind: 'palm', count: count || 3 });
      treesMatched = true;
    }
  }
  if (/\b(pine|pines|evergreen|spruce|fir)\b/.test(input)) {
    const count = extractCountBefore(input, /\b(pine trees?|pines?|evergreens?|spruces?)\b/, 3, 12);
    spawns.trees.push({ kind: 'pine', count: count || 3 });
    treesMatched = true;
  }
  if (!treesMatched && /\b(tree|trees|oak|oaks|forest|woods|grove|park|orchard)\b/.test(input)) {
    const count = extractCountBefore(input, /\b(oak trees?|trees?|oaks?|forest|woods|grove|park|orchard)\b/, 3, 12);
    const kind: TreeKind = season === 'sakura' ? 'sakura' : season === 'winter' ? 'pine' : 'oak';
    spawns.trees.push({ kind, count });
  }

  // Lighthouses
  if (/\b(lighthouse|lighthouses|beacon|beacons)\b/.test(input)) {
    spawns.lighthouses = extractCountBefore(input, /\b(lighthouses?|beacons?)\b/, 1, 4);
  }

  // Boats
  let boatsMatched = false;
  if (/\b(tug|tugboat|tugboats|ferry|ferries|cargo)\b/.test(input)) {
    spawns.boats.push({
      kind: 'tugboat',
      count: extractCountBefore(input, /\b(tugboats?|tugs?|ferries|ferry|cargo)\b/, 1, 6),
    });
    boatsMatched = true;
  }
  if (/\b(yacht|yachts|cruiser|speedboat)\b/.test(input)) {
    spawns.boats.push({
      kind: 'yacht',
      count: extractCountBefore(input, /\b(yachts?|cruisers?|speedboats?)\b/, 1, 6),
    });
    boatsMatched = true;
  }
  if (!boatsMatched && /\b(boat|boats|sailboat|sailboats|ship|ships|fleet|sailing)\b/.test(input)) {
    spawns.boats.push({
      kind: 'sailboat',
      count: extractCountBefore(input, /\b(sailboats?|boats?|ships?|fleet|sailing)\b/, 2, 8),
    });
  }

  // Shops & Businesses
  if (/\b(cafe|coffee|coffee shop|roastery)\b/.test(input)) {
    spawns.shops.push({ kind: 'cafe', count: extractCountBefore(input, /\b(cafes?|coffee shops?|roasteries|coffee)\b/, 1, 3) });
  }
  if (/\b(bakery|bakeries|bread|pastry)\b/.test(input)) {
    spawns.shops.push({ kind: 'bakery', count: extractCountBefore(input, /\b(bakeries|bakery|pastry)\b/, 1, 3) });
  }
  if (/\b(pizza|pizzeria|pizzerias|restaurant|diner)\b/.test(input)) {
    spawns.shops.push({ kind: 'pizzeria', count: extractCountBefore(input, /\b(pizzerias?|pizza|restaurants?|diners?)\b/, 1, 3) });
  }
  if (/\b(arcade|arcades|game shop|bowling)\b/.test(input)) {
    spawns.shops.push({ kind: 'arcade', count: extractCountBefore(input, /\b(arcades?|game shops?)\b/, 1, 3) });
  }
  if (/\b(tech|electronics|market|shop|shops|store|stores|business|businesses|boutique)\b/.test(input) && spawns.shops.length === 0) {
    const count = extractCountBefore(input, /\b(shops?|stores?|businesses?|markets?|boutiques?|tech)\b/, 1, 3);
    const kind: ShopKind = /\b(tech|electronics)\b/.test(input) ? 'tech' : 'cafe';
    spawns.shops.push({ kind, count });
  }

  // Citizens / People
  if (/\b(people|person|citizen|citizens|crowd|sim|sims|villagers|residents|tourists|pedestrians)\b/.test(input)) {
    spawns.citizens = extractCountBefore(
      input,
      /\b(people|person|citizens?|crowd|sims?|villagers?|residents?|tourists?|pedestrians?)\b/,
      3,
      10,
    );
  }

  // Cars / Traffic
  if (/\b(car|cars|taxi|taxis|vehicle|vehicles|traffic|coupe|truck)\b/.test(input)) {
    spawns.cars = extractCountBefore(input, /\b(cars?|taxis?|vehicles?|traffic|coupes?|trucks?)\b/, 2, 5);
  }

  // Harbor Tunnels, Harbor Gear (crab pots, brass lanterns, pilings) & Glowing Shells (also accepts legacy warp/pipe/coin keywords)
  if (/\b(tunnel|tunnels|harbor tunnel|pipe|pipes|warp|mario)\b/.test(input)) {
    spawns.warpPipes = extractCountBefore(input, /\b(harbor tunnels?|tunnels?|warp pipes?|pipes?|warp|mario)\b/, 2, 4);
  }
  if (/\b(crab pots?|harbor gear|brass lanterns?|pilings?|crates?|question|mystery|mario)\b/.test(input)) {
    spawns.questionBlocks = extractCountBefore(input, /\b(crab pots?|harbor gear|brass lanterns?|pilings?|mystery crates?|crates?|question blocks?|mystery blocks?|mario)\b/, 2, 6);
  }
  if (/\b(shell|shells|seashell|seashells|pearl|coin|coins|gold|treasure|mario)\b/.test(input)) {
    spawns.coins = extractCountBefore(input, /\b(glowing shells?|seashells?|shells?|pearls?|coins?|gold|treasure|mario)\b/, 6, 15);
  }

  // Build readable summary
  const parts: string[] = [];
  if (weather) parts.push(`Weather -> ${weather}`);
  if (timeOfDay) parts.push(`Time -> ${timeOfDay}`);
  if (season) parts.push(`Season -> ${season}`);

  const totalTrees = spawns.trees.reduce((sum, t) => sum + t.count, 0);
  if (totalTrees > 0) parts.push(`+${totalTrees} ${totalTrees === 1 ? 'tree' : 'trees'}`);
  if (spawns.lighthouses > 0) parts.push(`+${spawns.lighthouses} ${spawns.lighthouses === 1 ? 'lighthouse' : 'lighthouses'}`);
  const totalBoats = spawns.boats.reduce((sum, b) => sum + b.count, 0);
  if (totalBoats > 0) parts.push(`+${totalBoats} ${totalBoats === 1 ? 'boat' : 'boats'}`);
  const totalShops = spawns.shops.reduce((sum, s) => sum + s.count, 0);
  if (totalShops > 0) parts.push(`+${totalShops} ${totalShops === 1 ? 'shop' : 'shops'}`);
  if (spawns.citizens > 0) parts.push(`+${spawns.citizens} ${spawns.citizens === 1 ? 'citizen' : 'citizens'}`);
  if (spawns.cars > 0) parts.push(`+${spawns.cars} ${spawns.cars === 1 ? 'car' : 'cars'}`);
  if (spawns.warpPipes > 0) parts.push(`+${spawns.warpPipes} harbor ${spawns.warpPipes === 1 ? 'tunnel' : 'tunnels'}`);
  if (spawns.questionBlocks > 0) parts.push(`+${spawns.questionBlocks} harbor gear`);
  if (spawns.coins > 0) parts.push(`+${spawns.coins} glowing shells`);

  const matched = parts.length > 0;
  const cityPrefix = targetCity ? `[${targetCity === 'frostspire' ? 'Frostspire' : 'Harborblock'}] ` : '';
  return {
    weather,
    timeOfDay,
    season,
    targetCity,
    spawns,
    summary: matched
      ? `${cityPrefix}${parts.join(' · ')}`
      : 'Try ideas like "stormy night with 2 lighthouses and 3 boats" or "sunset in frostspire with 3 ferries".',
    matched,
  };
}
