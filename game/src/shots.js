// Bramblewick Colony — scripted screenshot scenes (?shot=overview|build|event|winter).
// One clear job: staging a lived-in colony for the camera, using the game's own
// placement and job code — nothing here is a mock or a borrowed image.
import { BUILDINGS, EVENTS } from './config.js';
import { placementError } from './world.js';
import { updateColonists, spawnColonist } from './colonists.js';
import { updateFx } from './render.js';

function instantBuild(state, kind, x, y) {
  const def = BUILDINGS[kind];
  const b = { id: `${kind}-shot`, kind, def, name: def.name, x, y, w: 1, h: 1, built: true, progress: 1 };
  state.world.buildings.set(`${x},${y}`, b);
  return b;
}

// First free tile for `kind`, scanning outward from (cx, cy); fertile first for farms.
function findSpot(state, kind, cx, cy) {
  const fertileFirst = [];
  for (let r = 1; r <= 9; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = cx + dx; const y = cy + dy;
      if (placementError(state.world, kind, x, y) !== '') continue;
      if (kind === 'farm' && state.world.terrain[y][x] === 'fertile') return { x, y };
      fertileFirst.push({ x, y });
    }
  }
  return fertileFirst[0] ?? null;
}

function fastForward(state, seconds) {
  const step = 0.25;
  for (let t = 0; t < seconds; t += step) {
    updateColonists(state, step);
    updateFx(state, step);
    state.time += step;
  }
}

function stageColony(state, plan) {
  state.resources = { wood: 999, stone: 999, food: 999, gold: 999, tools: 9 };
  const spots = {};
  for (const kind of plan.buildings) {
    const s = findSpot(state, kind, 12, 8);
    if (s) { instantBuild(state, kind, s.x, s.y); spots[kind] = s; }
  }
  while (state.colonists.length < plan.pop) spawnColonist(state, 12, 9);
  state.day = plan.day;
  state.seasonIdx = plan.seasonIdx;
  state.dayTime = plan.dayTime;
  state.morale = plan.morale;
  state.resources = { ...plan.resources };
  state.log = plan.log.concat(state.log);
  fastForward(state, 26);
  return spots;
}

export function setupShot(state, kind) {
  state.started = true;
  state.speed = 1;
  state.paused = false;
  window.__shotKind = kind;
  if (kind === 'overview') {
    const spots = stageColony(state, {
      buildings: ['lumber', 'quarry', 'farm', 'house', 'granary', 'workshop', 'market'],
      pop: 8, day: 12, seasonIdx: 1, dayTime: 0.45, morale: 74,
      resources: { wood: 86, stone: 54, food: 92, gold: 34, tools: 2 },
      log: [
        'Day 12: the Market sells 10 food for 6 gold.',
        'Day 11: the Workshop is finished.',
        'Day 10: Summer arrives.',
        'Day 9: a newcomer, Kessa, joins Bramblewick!',
      ],
    });
    if (spots.lumber) state.selected = { x: spots.lumber.x, y: spots.lumber.y };
  } else if (kind === 'build') {
    const spots = stageColony(state, {
      buildings: ['lumber', 'quarry', 'farm', 'house'],
      pop: 7, day: 9, seasonIdx: 0, dayTime: 0.35, morale: 70,
      resources: { wood: 64, stone: 40, food: 78, gold: 18, tools: 1 },
      log: [
        'Day 9: the Cottage is finished.',
        'Day 8: a newcomer, Pip, joins Bramblewick!',
        'Day 7: the Farm Plot is finished.',
      ],
    });
    state.buildMenuOpen = true;
    state.buildSel = 'farm';
    const s = findSpot(state, 'farm', 12, 8);
    if (s) state.ghost = { x: s.x, y: s.y, valid: true };
  } else if (kind === 'event') {
    stageColony(state, {
      buildings: ['lumber', 'quarry', 'farm', 'farm', 'house', 'house', 'granary', 'well'],
      pop: 9, day: 15, seasonIdx: 1, dayTime: 0.55, morale: 76,
      resources: { wood: 70, stone: 44, food: 88, gold: 22, tools: 1 },
      log: [
        'Day 14: the Well is finished.',
        'Day 13: the Granary is finished.',
        'Day 12: a newcomer, Yara, joins Bramblewick!',
      ],
    });
    state.event = EVENTS[0]; // the Wandering Trader
    state.paused = true;
  } else if (kind === 'winter') {
    const spots = stageColony(state, {
      buildings: ['lumber', 'quarry', 'farm', 'farm', 'house', 'house', 'granary', 'workshop', 'market', 'well', 'tower'],
      pop: 12, day: 33, seasonIdx: 3, dayTime: 0.3, morale: 66,
      resources: { wood: 120, stone: 80, food: 186, gold: 48, tools: 4 },
      log: [
        'Day 33: the Watchtower is finished.',
        'Day 31: Winter arrives. Farms sleep. Live off the stockpile.',
        'Day 30: a newcomer, Emil, joins Bramblewick!',
        'Day 29: the Market sells 10 food for 6 gold.',
      ],
    });
    if (spots.tower) state.selected = { x: spots.tower.x, y: spots.tower.y };
  }
}
