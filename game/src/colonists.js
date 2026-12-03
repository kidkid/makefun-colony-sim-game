// Bramblewick Colony — colonists: named settlers who walk to work, work, and haul goods home.
// One clear job: the people. Rules about what work pays live in economy.js.
import { TILE, JOBS, COLONIST_NAMES, CLOAK_COLORS } from './config.js';
import { findPath, freeNeighbour, nearestTree, nearestRock, tileCenter, key } from './world.js';

let nextId = 1;

export function createColonist(name, cloak, tx, ty) {
  const c = tileCenter(tx, ty);
  return {
    id: nextId++, name, cloak,
    job: 'idle', state: 'idle',
    x: c.x, y: c.y, path: null, pathIdx: 0,
    workTile: null, workplace: null, workTimer: 0,
    carry: 0, carryKind: null, bob: Math.random() * 6.28,
    status: 'Arriving in Bramblewick',
  };
}

export function spawnColonist(state, tx, ty) {
  const used = new Set(state.colonists.map((c) => c.name));
  const name = COLONIST_NAMES.find((n) => !used.has(n)) || `Settler ${state.colonists.length + 1}`;
  const cloak = CLOAK_COLORS[state.colonists.length % CLOAK_COLORS.length];
  const c = createColonist(name, cloak, tx, ty);
  state.colonists.push(c);
  return c;
}

// Give every staffed building a worker, taking idle colonists first.
export function assignJobs(state) {
  const world = state.world;
  for (const b of world.buildings.values()) {
    if (!b.built || !b.def || !b.def.worker) continue;
    const hasWorker = state.colonists.some((c) => c.workplace === b);
    if (hasWorker) continue;
    const idle = state.colonists.find((c) => c.job === 'idle');
    if (!idle) continue;
    idle.job = b.def.worker;
    idle.workplace = b;
    idle.state = 'toWork';
    idle.status = `Heading to the ${b.def.name}`;
    sendToWork(state, idle);
  }
}

// Pick the tile this colonist works on, then walk there.
export function sendToWork(state, c) {
  const world = state.world;
  const b = c.workplace;
  if (!b) { c.state = 'idle'; c.job = 'idle'; return; }
  let spot = null;
  if (c.job === 'lumberjack') {
    const t = nearestTree(world, b.x, b.y);
    if (t) spot = freeNeighbour(world, t.x, t.y);
  } else if (c.job === 'miner') {
    const t = nearestRock(world, b.x, b.y);
    if (t) spot = freeNeighbour(world, t.x, t.y);
  }
  if (!spot) spot = freeNeighbour(world, b.x, b.y);
  c.workTile = spot;
  const tx = Math.floor(c.x / TILE); const ty = Math.floor(c.y / TILE);
  c.path = findPath(world, tx, ty, spot.x, spot.y);
  c.pathIdx = 0;
  c.state = 'toWork';
  c.status = `Going to ${JOBS[c.job].verb}`;
}

function stepAlongPath(c, dt) {
  if (!c.path || c.pathIdx >= c.path.length) return true;
  const node = c.path[c.pathIdx];
  const p = tileCenter(node.x, node.y);
  const dx = p.x - c.x; const dy = p.y - c.y;
  const dist = Math.hypot(dx, dy);
  const speed = 130; // px per second
  if (dist < 3) { c.pathIdx++; return c.pathIdx >= c.path.length; }
  const move = Math.min(dist, speed * dt);
  c.x += (dx / dist) * move;
  c.y += (dy / dist) * move;
  c.bob += dt * 10;
  return false;
}

export function updateColonists(state, dt) {
  for (const c of state.colonists) {
    if (c.state === 'toWork') {
      if (stepAlongPath(c, dt)) {
        c.state = 'working';
        c.workTimer = c.workplace?.def?.cycle ?? 4;
        c.status = `${JOBS[c.job].verb[0].toUpperCase()}${JOBS[c.job].verb.slice(1)} at the ${c.workplace?.def?.name ?? 'camp'}`;
      }
    } else if (c.state === 'working') {
      c.workTimer -= dt;
      c.bob += dt * 8;
      if (c.workTimer <= 0) finishWorkCycle(state, c);
    } else if (c.state === 'toHall') {
      if (stepAlongPath(c, dt)) {
        depositHaul(state, c);
      }
    } else if (c.state === 'toSite') {
      if (stepAlongPath(c, dt)) {
        c.state = 'hammering';
        c.status = 'Raising the new building';
      }
    } else if (c.state === 'hammering') {
      c.bob += dt * 9;
      const site = c.workplace;
      if (!site || site.built) {
        c.state = 'idle'; c.job = 'idle'; c.workplace = null;
        c.status = 'Looking for work';
      }
    }
    // Idle colonists mill about the plaza.
    if (c.state === 'idle' && c.job === 'idle') {
      c.bob += dt * 2;
      if (c.status.startsWith('Arriving')) c.status = 'Resting in the plaza';
    }
  }
  assignJobs(state);
  assignBuilders(state);
}

// A finished work cycle: pick up the yield and walk it to the Town Hall.
function finishWorkCycle(state, c) {
  const b = c.workplace;
  if (!b || !b.built) {
    c.state = 'idle'; c.job = 'idle'; c.workplace = null;
    c.status = 'Looking for work'; return;
  }
  const job = c.job;
  if (job === 'lumberjack') {
    const t = nearestTree(state.world, b.x, b.y);
    if (t) {
      const node = state.world.trees.get(key(t.x, t.y));
      node.hp -= 1;
      state.floats.push({ x: t.x * TILE + 20, y: t.y * TILE + 6, text: 'chop!', color: '#8d6e63', t: 0 });
      if (node.hp <= 0) {
        state.world.trees.delete(key(t.x, t.y));
        state.stats.treesFelled++;
        state.floats.push({ x: t.x * TILE + 20, y: t.y * TILE, text: '+2 wood', color: '#6d4c41', t: 0 });
        state.resources.wood = Math.min(state.resources.wood + 2, 999);
      }
    }
  } else if (job === 'miner') {
    const t = nearestRock(state.world, b.x, b.y);
    if (t) {
      const node = state.world.rocks.get(key(t.x, t.y));
      node.hp -= 1;
      state.floats.push({ x: t.x * TILE + 20, y: t.y * TILE + 6, text: 'clink!', color: '#78909c', t: 0 });
      if (node.hp <= 0) {
        state.world.rocks.delete(key(t.x, t.y));
        state.floats.push({ x: t.x * TILE + 20, y: t.y * TILE, text: '+2 stone', color: '#546e7a', t: 0 });
        state.resources.stone = Math.min(state.resources.stone + 2, 999);
      }
    }
  }
  c.carryKind = b.def.resource;
  c.carry = state.economyYield(b);
  if (c.carry <= 0) {
    // Nothing to haul this cycle (Winter farm, empty Workshop): back to work.
    sendToWork(state, c);
    return;
  }
  const hall = state.world.buildings.get(key(12, 7));
  const spot = freeNeighbour(state.world, hall.x, hall.y);
  const tx = Math.floor(c.x / TILE); const ty = Math.floor(c.y / TILE);
  c.path = findPath(state.world, tx, ty, spot.x, spot.y);
  c.pathIdx = 0;
  c.state = 'toHall';
  c.status = `Hauling ${c.carry} ${c.carryKind}`;
}

function depositHaul(state, c) {
  const kind = c.carryKind; const amount = c.carry;
  if (kind === 'food') {
    state.resources.food = Math.min(state.resources.food + amount, state.foodCap());
  } else {
    state.resources[kind] = Math.min((state.resources[kind] ?? 0) + amount, 999);
  }
  state.floats.push({ x: c.x, y: c.y - 14, text: `+${amount} ${kind}`, color: '#2e7d32', t: 0 });
  state.audio?.deposit?.();
  c.carry = 0; c.carryKind = null;
  sendToWork(state, c);
}

// One idle colonist walks to each unfinished building to hammer (visual; the build
// still progresses on its own, so a colony is never stuck waiting for a builder).
function assignBuilders(state) {
  for (const b of state.world.buildings.values()) {
    if (b.built) continue;
    const has = state.colonists.some((c) => c.workplace === b && c.job === 'builder');
    if (has) continue;
    const idle = state.colonists.find((c) => c.job === 'idle');
    if (!idle) continue;
    idle.job = 'builder'; idle.workplace = b;
    const spot = freeNeighbour(state.world, b.x, b.y);
    const tx = Math.floor(idle.x / TILE); const ty = Math.floor(idle.y / TILE);
    idle.path = findPath(state.world, tx, ty, spot.x, spot.y);
    idle.pathIdx = 0;
    idle.state = 'toSite';
    idle.status = `Going to build the ${b.def.name}`;
  }
}

export function freeColonist(state, colonist) {
  colonist.job = 'idle'; colonist.workplace = null;
  colonist.state = 'idle'; colonist.carry = 0; colonist.carryKind = null;
  colonist.path = null;
  colonist.status = 'Looking for work';
}
