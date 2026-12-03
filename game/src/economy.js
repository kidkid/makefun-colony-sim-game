// Bramblewick Colony — the economy: yields, food, morale, construction, dawn.
// One clear job: the numbers. Movement lives in colonists.js, drawing in render.js.
import {
  BUILDINGS, BASE_FOOD_CAP, FOOD_PER_COLONIST_DAY,
  WIN_DAY_MIN, WIN_POP, WIN_FOOD, DAYS_PER_SEASON, SEASONS,
} from './config.js';
import { countNearby, key } from './world.js';
import { spawnColonist, freeColonist } from './colonists.js';

export function foodCap(state) {
  let cap = BASE_FOOD_CAP;
  for (const b of state.world.buildings.values()) {
    if (b.built && b.def?.foodCap) cap += b.def.foodCap;
  }
  return cap;
}

export function popCap(state) {
  let cap = 4; // the Town Hall houses four
  for (const b of state.world.buildings.values()) {
    if (b.built && b.def?.housing) cap += b.def.housing;
  }
  return cap;
}

export function moraleMultiplier(state) {
  return 0.8 + state.morale / 500; // 0.80 at morale 0, 1.00 at 100
}

export function toolsMultiplier(state) {
  return 1 + 0.08 * Math.min(state.resources.tools, 5);
}

// What one finished work cycle at this building hauls home.
export function economyYield(state, building) {
  const def = building.def;
  if (!def || !def.baseYield) return 0;
  let amount = def.baseYield;
  if (def.id === 'lumber') {
    amount += Math.floor(countNearby(state.world, building.x, building.y, 2, state.world.trees) / 2);
  }
  if (def.id === 'quarry') {
    amount += Math.floor(countNearby(state.world, building.x, building.y, 2, state.world.rocks) / 2);
  }
  if (def.id === 'farm') {
    const season = SEASONS[state.seasonIdx];
    if (season === 'Winter') return 0;
    if (season === 'Summer') amount = Math.round(amount * 1.5);
    if (state.world.terrain[building.y][building.x] === 'fertile') amount += 2;
  }
  if (def.id === 'workshop') {
    if (state.resources.wood < 4 || state.resources.stone < 4) return 0;
    state.resources.wood -= 4; state.resources.stone -= 4;
  }
  amount = Math.round(amount * moraleMultiplier(state) * toolsMultiplier(state));
  return Math.max(def.id === 'farm' && SEASONS[state.seasonIdx] === 'Winter' ? 0 : 1, amount);
}

// Construction ticks forward; a builder on site doubles the pace.
export function updateConstruction(state, dt) {
  for (const b of state.world.buildings.values()) {
    if (b.built) continue;
    const hasBuilder = state.colonists.some((c) => c.workplace === b && c.job === 'builder');
    b.progress += dt / (hasBuilder ? 6 : 12);
    if (b.progress >= 1) {
      b.progress = 1; b.built = true;
      if (b.def.morale) state.morale = Math.min(100, state.morale + b.def.morale);
      state.log.unshift(`Day ${state.day}: the ${b.def.name} is finished.`);
      state.audio?.build?.();
      const worker = state.colonists.find((c) => c.workplace === b && c.job === 'builder');
      if (worker) freeColonist(state, worker);
    }
  }
}

// Everything that happens at dawn, when the day counter rolls over.
export function dailyTick(state) {
  const pop = state.colonists.length;
  // 1. Breakfast: every colonist eats.
  const need = pop * FOOD_PER_COLONIST_DAY;
  if (state.resources.food >= need) {
    state.resources.food -= need;
    state.hungryDays = 0;
  } else {
    state.resources.food = 0;
    state.hungryDays++;
    state.morale = Math.max(0, state.morale - 12);
    state.log.unshift(`Day ${state.day}: not enough food — the colony goes hungry.`);
    if (state.hungryDays >= 3 && pop > 0) {
      const leaver = state.colonists[state.colonists.length - 1];
      state.colonists.pop();
      state.log.unshift(`Day ${state.day}: ${leaver.name} leaves Bramblewick, hungry and angry.`);
      state.hungryDays = 2;
    }
  }
  // 2. The Market sells surplus food.
  const hasMarket = [...state.world.buildings.values()].some((b) => b.built && b.id === 'market');
  if (hasMarket && state.resources.food > 100) {
    state.resources.food -= 10;
    state.resources.gold += 6;
    state.log.unshift(`Day ${state.day}: the Market sells 10 food for 6 gold.`);
  }
  // 3. Newcomers, when there is room, food and hope.
  if (state.colonists.length < popCap(state) && state.resources.food > 40 && state.morale >= 40) {
    state.daysSinceNewcomer++;
    if (state.daysSinceNewcomer >= 3) {
      const c = spawnColonist(state, 12, 9);
      state.log.unshift(`Day ${state.day}: a newcomer, ${c.name}, joins Bramblewick!`);
      state.audio?.newcomer?.();
      state.daysSinceNewcomer = 0;
    }
  } else {
    state.daysSinceNewcomer = 0;
  }
  // 4. Seasons turn every 10 days.
  if ((state.day - 1) % DAYS_PER_SEASON === 0 && state.day > 1) {
    const season = SEASONS[state.seasonIdx];
    state.log.unshift(`Day ${state.day}: ${season} arrives.`);
    if (season === 'Winter') state.log.unshift('Winter: farms sleep. Live off the stockpile.');
    if (season === 'Spring') state.log.unshift('Spring thaw: the fields wake up again.');
  }
  // 5. A sapling or two sprouts where the forest was thinned.
  for (let i = 0; i < 2; i++) {
    if (state.world.trees.size >= 34) break;
    if (!state.rng.chance(0.6)) continue;
    const x = state.rng.int(1, 24); const y = state.rng.int(1, 15);
    const t = state.world.terrain[y][x];
    if (t !== 'grass' || state.world.trees.has(key(x, y))) continue;
    if (state.world.rocks.has(key(x, y))) continue;
    state.world.trees.set(key(x, y), { hp: 3 });
  }
  // 6. Morale drifts back toward contentment.
  state.morale += state.morale < 60 ? 1 : -1;
  state.morale = Math.max(0, Math.min(100, state.morale));
  // 7. Win and lose.
  if (state.day >= WIN_DAY_MIN && state.colonists.length >= WIN_POP && state.resources.food >= WIN_FOOD) {
    state.over = 'win';
  }
  if (state.colonists.length <= 0) state.over = 'lose';
}

export function placeBuilding(state, kind, x, y) {
  const def = BUILDINGS[kind];
  const cost = def.cost;
  for (const [res, amount] of Object.entries(cost)) {
    if (state.resources[res] < amount) return `Need ${amount} ${res} (have ${state.resources[res]}).`;
  }
  for (const [res, amount] of Object.entries(cost)) state.resources[res] -= amount;
  const b = { id: `${kind}-${state.stats.built++}`, kind, def, name: def.name, x, y, w: 1, h: 1, built: false, progress: 0, damaged: false };
  state.world.buildings.set(key(x, y), b);
  state.log.unshift(`Day ${state.day}: construction begins on a ${def.name}.`);
  state.audio?.place?.();
  return '';
}

export function demolishBuilding(state, building) {
  if (building.kind === 'townhall') return 'The Town Hall cannot be demolished.';
  for (const [res, amount] of Object.entries(building.def.cost)) {
    state.resources[res] = Math.min(999, state.resources[res] + Math.floor(amount / 2));
  }
  for (const c of state.colonists) {
    if (c.workplace === building) freeColonist(state, c);
  }
  state.world.buildings.delete(key(building.x, building.y));
  state.resources.food = Math.min(state.resources.food, foodCap(state));
  state.log.unshift(`Day ${state.day}: the ${building.def.name} is demolished (half the materials salvaged).`);
  return '';
}

export function marketBuy(state, what) {
  if (what === 'wood' && state.resources.gold >= 10) {
    state.resources.gold -= 10; state.resources.wood = Math.min(999, state.resources.wood + 20); return '';
  }
  if (what === 'stone' && state.resources.gold >= 8) {
    state.resources.gold -= 8; state.resources.stone = Math.min(999, state.resources.stone + 15); return '';
  }
  if (what === 'food' && state.resources.food >= 10) {
    state.resources.food -= 10; state.resources.gold += 6; return '';
  }
  return 'Not enough to trade.';
}
