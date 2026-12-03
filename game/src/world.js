// Bramblewick Colony — the world: terrain, trees, rocks, buildings and pathfinding.
// One clear job: the map itself. No game rules live here, only the grid.
import { COLS, ROWS, TILE } from './config.js';
import { RNG } from './random.js';

export const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function createWorld(seed) {
  const rng = new RNG(seed);
  // terrain: 'grass' | 'meadow' | 'fertile' | 'water'
  const terrain = Array.from({ length: ROWS }, () => Array(COLS).fill('grass'));
  const trees = new Map(); // key -> {hp}
  const rocks = new Map(); // key -> {hp}
  const buildings = new Map(); // key -> building object

  const sprinkle = (count, fn) => {
    let placed = 0; let guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = rng.int(0, COLS - 1); const y = rng.int(0, ROWS - 1);
      if (fn(x, y)) placed++;
    }
  };
  // A pond in a random corner.
  const pondCx = rng.pick([2, COLS - 3]); const pondCy = rng.pick([2, ROWS - 3]);
  sprinkle(8, (x, y) => {
    if (terrain[y][x] !== 'grass') return false;
    if (Math.abs(x - pondCx) + Math.abs(y - pondCy) > 3) return false;
    terrain[y][x] = 'water'; return true;
  });
  // Forest clusters.
  for (let c = 0; c < 3; c++) {
    const cx = rng.int(2, COLS - 3); const cy = rng.int(2, ROWS - 3);
    sprinkle(7, (x, y) => {
      if (terrain[y][x] !== 'grass' || trees.has(key(x, y))) return false;
      if (Math.abs(x - cx) + Math.abs(y - cy) > 3) return false;
      trees.set(key(x, y), { hp: 3 }); return true;
    });
  }
  // Rock clusters.
  for (let c = 0; c < 2; c++) {
    const cx = rng.int(2, COLS - 3); const cy = rng.int(2, ROWS - 3);
    sprinkle(5, (x, y) => {
      if (terrain[y][x] !== 'grass' || rocks.has(key(x, y)) || trees.has(key(x, y))) return false;
      if (Math.abs(x - cx) + Math.abs(y - cy) > 2) return false;
      rocks.set(key(x, y), { hp: 4 }); return true;
    });
  }
  // Fertile soil patches near the middle, where farms belong.
  sprinkle(10, (x, y) => {
    if (terrain[y][x] !== 'grass') return false;
    if (Math.abs(x - 12) + Math.abs(y - 7) > 6) return false;
    terrain[y][x] = 'fertile'; return true;
  });
  // Wildflower meadow speckles.
  sprinkle(26, (x, y) => {
    if (terrain[y][x] !== 'grass') return false;
    terrain[y][x] = 'meadow'; return true;
  });

  const world = { terrain, trees, rocks, buildings, rng };
  // Town Hall, 2x2 at the centre, with a clear plaza around it.
  const th = { id: 'townhall', kind: 'townhall', name: 'Town Hall', x: 12, y: 7, w: 2, h: 2, built: true, progress: 1 };
  for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) {
    const x = 12 + dx; const y = 7 + dy;
    if (!inBounds(x, y)) continue;
    trees.delete(key(x, y)); rocks.delete(key(x, y));
    if (terrain[y][x] === 'water') terrain[y][x] = 'grass';
  }
  buildings.set(key(12, 7), th);
  return world;
}

export function terrainAt(world, x, y) {
  if (!inBounds(x, y)) return 'void';
  return world.terrain[y][x];
}

export function buildingAt(world, x, y) {
  if (world.buildings.has(key(x, y))) return world.buildings.get(key(x, y));
  for (const b of world.buildings.values()) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b;
  }
  return null;
}

// A tile blocks walking when it holds water, a tree, a rock or a building.
export function isBlocked(world, x, y, goalKey = null) {
  if (!inBounds(x, y)) return true;
  if (terrainAt(world, x, y) === 'water') return true;
  const k = key(x, y);
  if (goalKey !== k) {
    if (world.trees.has(k) || world.rocks.has(k)) return true;
    if (buildingAt(world, x, y)) return true;
  }
  return false;
}

// Breadth-first path on the grid. Returns tile centres as [{x, y}] or null.
export function findPath(world, sx, sy, tx, ty) {
  const startKey = key(sx, sy); const goalKey = key(tx, ty);
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Map([[startKey, null]]);
  const queue = [[sx, sy]];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length) {
    const [cx, cy] = queue.shift();
    for (const [dx, dy] of dirs) {
      const nx = cx + dx; const ny = cy + dy;
      const nk = key(nx, ny);
      if (prev.has(nk) || isBlocked(world, nx, ny, goalKey)) continue;
      prev.set(nk, [cx, cy]);
      if (nx === tx && ny === ty) {
        const path = [[tx, ty]];
        let cur = [cx, cy];
        while (cur) { path.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
        return path.map(([px, py]) => ({ x: px, y: py }));
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

// A free tile next to (x, y) a colonist can stand on, for working a spot.
export function freeNeighbour(world, x, y) {
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  for (const [dx, dy] of dirs) {
    const nx = x + dx; const ny = y + dy;
    if (!isBlocked(world, nx, ny)) return { x: nx, y: ny };
  }
  return { x, y };
}

// Nearest tree / rock tile to (x, y), or null when none remain.
export function nearestTree(world, x, y) {
  let best = null; let bestD = Infinity;
  for (const k of world.trees.keys()) {
    const [tx, ty] = k.split(',').map(Number);
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d < bestD) { bestD = d; best = { x: tx, y: ty }; }
  }
  return best;
}
export function nearestRock(world, x, y) {
  let best = null; let bestD = Infinity;
  for (const k of world.rocks.keys()) {
    const [tx, ty] = k.split(',').map(Number);
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d < bestD) { bestD = d; best = { x: tx, y: ty }; }
  }
  return best;
}

// Trees / rocks within Chebyshev distance r of a tile (for adjacency bonuses).
export function countNearby(world, x, y, r, set) {
  let n = 0;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx === 0 && dy === 0) continue;
    if (set.has(key(x + dx, y + dy))) n++;
  }
  return n;
}

// Can `kind` be built on tile (x, y)? Returns '' when fine, else a reason.
export function placementError(world, kind, x, y) {
  if (!inBounds(x, y)) return 'Outside the map.';
  const t = terrainAt(world, x, y);
  if (t === 'water') return 'Too wet to build here.';
  if (world.trees.has(key(x, y))) return 'A tree stands here — chop it first.';
  if (world.rocks.has(key(x, y))) return 'Rock blocks this tile.';
  if (buildingAt(world, x, y)) return 'Something is already built here.';
  if (kind === 'farm' && t !== 'fertile' && t !== 'grass') return 'Farms need open ground.';
  return '';
}

export function tileCenter(x, y) {
  return { x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 };
}
