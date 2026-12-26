// Living City: how one citizen decides what to do next.
// Every decision comes back with a reason in plain words, so the screen can show it.
import type { CityEvent, CityState, Citizen, NeedName, Plan, Shop, Weather } from './types.ts';
import { NEED_OF_KIND, timeOfDayAt } from './types.ts';
import { balanceOf, citizenAccount } from './ledger.ts';
import { walkDistances } from './sidewalks.ts';
import { hasPaidOpening } from './city.ts';

/** How much faster or slower people walk in each kind of weather. */
export const WALK_SPEED: Record<Weather, number> = { clear: 1, rainbow: 1.05, fog: 0.8, rain: 1.25, snow: 0.7, storm: 1.5 };
/** How much each unit of distance puts people off in each kind of weather. */
export const WALK_RELUCTANCE: Record<Weather, number> = { clear: 1, rainbow: 0.8, fog: 1.2, rain: 2.2, snow: 2.5, storm: 6 };

export const MAX_WALK = 70;
export const URGENT = 45;
export const WORK_HOURS_PER_DAY = 6;
const NEW_SHOP_MINUTES = 24 * 60;

export interface Decision {
  plan: Plan;
  events: CityEvent[];
}

export function decide(state: CityState, citizen: Citizen, rng: () => number): Decision {
  const events: CityEvent[] = [];
  const tod = timeOfDayAt(state.clockMin);
  const weather = state.weather;
  const wallet = balanceOf(state.ledger, citizenAccount(citizen.id));
  const dist = walkDistances(state, citizen.nodeId);
  const home = citizen.homeId ? state.homes.find((h) => h.id === citizen.homeId) ?? null : null;
  const homeDist = home ? dist[home.nodeId] : undefined;
  const reachableShops = state.shops.filter((s) => !s.closed && dist[s.nodeId] !== undefined);

  // 1. A storm: get indoors, wherever is nearest.
  if (weather === 'storm') {
    let where: { id: string; label: string; d: number } | null = null;
    if (home && homeDist !== undefined) where = { id: home.id, label: 'home', d: homeDist };
    for (const s of reachableShops) {
      const d = dist[s.nodeId];
      if (!where || d < where.d) where = { id: s.id, label: s.name, d };
    }
    if (where) {
      events.push({ type: 'took-cover', citizenId: citizen.id, where: where.label });
      return { plan: { kind: 'shelter', targetId: where.id, reason: `Running for cover at ${where.label}` }, events };
    }
    return { plan: { kind: 'idle', targetId: null, reason: 'Caught in the storm with nowhere to go' }, events };
  }

  // 2. Night, or worn out: go home.
  if (home && homeDist !== undefined && (tod === 'night' || citizen.needs.energy < 15)) {
    return { plan: { kind: 'home', targetId: home.id, reason: tod === 'night' ? 'Heading home for the night' : 'Worn out, going home to rest' }, events };
  }

  // 3. No job: take one if a shop within reach has an opening.
  if (!citizen.jobShopId) {
    let best: Shop | null = null;
    for (const s of reachableShops) {
      if (!hasPaidOpening(state, s) || s.id === citizen.quitShopId) continue;
      if (!best || dist[s.nodeId] < dist[best.nodeId]) best = s;
    }
    if (best) {
      best.staff.push(citizen.id);
      citizen.jobShopId = best.id;
      citizen.unpaidHours = 0;
      events.push({ type: 'hired', citizenId: citizen.id, shopId: best.id });
    }
  }

  // 4. What do they need most that the city can actually give them? Start with the worst
  //    need; if nothing can fix it, say so (once an hour) and try the next.
  const needs: NeedName[] = ['hunger', 'fun', 'energy'];
  const ordered = needs.slice().sort((a, b) => citizen.needs[a] - citizen.needs[b]);
  let shopPlan: { shop: Shop; need: NeedName } | null = null;
  for (const need of ordered) {
    if (citizen.needs[need] >= 60) break;
    const fits = state.shops.filter((s) => !s.closed && NEED_OF_KIND[s.kind] === need);
    const reach = fits.filter((s) => dist[s.nodeId] !== undefined && dist[s.nodeId] * WALK_RELUCTANCE[weather] <= MAX_WALK);
    const afford = reach.filter((s) => s.price <= wallet);
    if (afford.length > 0) {
      let best = afford[0];
      let bestScore = -Infinity;
      for (const s of afford) {
        const fresh = state.clockMin - s.openedAtMin < NEW_SHOP_MINUTES && !citizen.visited.includes(s.id) ? 15 : 0;
        const score = fresh - dist[s.nodeId] * WALK_RELUCTANCE[weather] * 0.8 - s.price * 1.5 + s.level * 2 + rng() * 0.01;
        if (score > bestScore) {
          bestScore = score;
          best = s;
        }
      }
      shopPlan = { shop: best, need };
      break;
    }
    if (citizen.needs[need] < URGENT && state.clockMin - citizen.lastUnmetMin[need] >= 60) {
      citizen.lastUnmetMin[need] = state.clockMin;
      const cause = fits.length === 0 ? 'no-shop' : reach.length === 0 ? 'too-far' : 'too-dear';
      events.push({ type: 'unmet', citizenId: citizen.id, need, nodeId: citizen.nodeId, cause });
    }
  }
  const desperate = shopPlan !== null && citizen.needs[shopPlan.need] < 20;

  // 5. Has a job and it is working hours: go to work, unless something they can fix is desperate.
  const job = citizen.jobShopId ? state.shops.find((s) => s.id === citizen.jobShopId) ?? null : null;
  if (job && dist[job.nodeId] !== undefined && (tod === 'dawn' || tod === 'day') && citizen.hoursWorkedToday < WORK_HOURS_PER_DAY && !desperate) {
    return { plan: { kind: 'work', targetId: job.id, reason: `Working a shift at ${job.name}` }, events };
  }
  if (shopPlan) {
    const word = shopPlan.need === 'hunger' ? 'Hungry' : shopPlan.need === 'fun' ? 'Bored' : 'Tired';
    return { plan: { kind: 'shop', targetId: shopPlan.shop.id, reason: `${word}: walking to ${shopPlan.shop.name}` }, events };
  }

  // 6. A shop opened in the last day that this citizen has not seen: go and look.
  const curious = reachableShops.filter(
    (s) => state.clockMin - s.openedAtMin < NEW_SHOP_MINUTES && !citizen.visited.includes(s.id) && s.price <= wallet && dist[s.nodeId] * WALK_RELUCTANCE[weather] <= MAX_WALK,
  );
  if (curious.length > 0) {
    curious.sort((a, b) => dist[a.nodeId] - dist[b.nodeId]);
    return { plan: { kind: 'shop', targetId: curious[0].id, reason: `Trying the new place, ${curious[0].name}` }, events };
  }

  // 7. Nothing pressing. In fair weather, a stroll. In rain or snow, home.
  const fair = weather === 'clear' || weather === 'rainbow' || weather === 'fog';
  if (fair) {
    const near = Object.keys(dist).filter((id) => id !== citizen.nodeId && dist[id] <= 40);
    if (near.length > 0) {
      const pick = near[Math.floor(rng() * near.length)];
      return { plan: { kind: 'stroll', targetId: pick, reason: weather === 'rainbow' ? 'Out to see the rainbow' : 'Out for a walk' }, events };
    }
  }
  if (home && homeDist !== undefined) {
    return { plan: { kind: 'home', targetId: home.id, reason: weather === 'rain' ? 'Staying in out of the rain' : weather === 'snow' ? 'Staying in out of the snow' : 'Going home' }, events };
  }
  return { plan: { kind: 'idle', targetId: null, reason: 'Waiting' }, events };
}
