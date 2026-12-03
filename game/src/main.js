// Bramblewick Colony — main: state, the game loop, and every DOM panel.
// One clear job: wiring. Rules live in economy.js, drawing in render.js.
import {
  TILE, COLS, ROWS, DAY_SECONDS, DAYS_PER_SEASON, SEASONS,
  BUILDINGS, BUILD_ORDER, RESOURCE_DEFS, START_RESOURCES, START_POP,
  WIN_POP, WIN_FOOD, WIN_DAY_MIN, TIPS,
} from './config.js';
import { RNG } from './random.js';
import { createWorld, buildingAt, terrainAt } from './world.js';
import { spawnColonist, updateColonists } from './colonists.js';
import { foodCap, popCap, economyYield, updateConstruction, dailyTick, demolishBuilding, marketBuy } from './economy.js';
import { maybeTriggerEvent, applyChoice, repairBuilding } from './events.js';
import { createAudio } from './audio.js';
import { drawGame, updateFx } from './render.js';
import { attachInput, canAfford, togglePause, setSpeed, terrainName } from './input.js';
import { setupShot } from './shots.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') ?? (Math.random() * 1e9) | 0);

export function createState(seed) {
  const world = createWorld(seed);
  const state = {
    seed, rng: new RNG(seed + 101),
    world, day: 1, seasonIdx: 0, dayTime: 0.3,
    time: 0, speed: 1, paused: false, started: false,
    resources: { ...START_RESOURCES },
    morale: 68, hungryDays: 0, daysSinceNewcomer: 0,
    lastEventDay: 0, recentEvents: [],
    colonists: [], selected: null, selectedColonist: null,
    buildSel: null, buildMenuOpen: false, ghost: null, hover: null,
    event: null, log: [], floats: [], particles: [],
    stats: { built: 0, treesFelled: 0 },
    over: null, notice: '', muted: false, helpOpen: false,
    audio: createAudio(),
  };
  state.foodCap = () => foodCap(state);
  state.economyYield = (b) => {
    const y = economyYield(state, b);
    return b.damaged ? Math.max(0, Math.floor(y / 2)) : y;
  };
  // Founders: a house and a farm already stand; the first colonists arrive at the hall.
  const house = { id: 'house-0', kind: 'house', def: BUILDINGS.house, name: 'Cottage', x: 10, y: 6, w: 1, h: 1, built: true, progress: 1 };
  const farm = { id: 'farm-0', kind: 'farm', def: BUILDINGS.farm, name: 'Farm Plot', x: 14, y: 6, w: 1, h: 1, built: true, progress: 1 };
  world.buildings.set('10,6', house);
  world.buildings.set('14,6', farm);
  state.stats.built = 2;
  for (let i = 0; i < START_POP; i++) {
    spawnColonist(state, 12 + (i % 2), 9 + Math.floor(i / 2));
  }
  state.log.unshift('Day 1: Bramblewick is founded. Six settlers, a cottage, a farm — and a whole valley to tame.');
  return state;
}

const state = createState(SEED);
window.__game = state;

const canvas = document.getElementById('game');
canvas.width = COLS * TILE;
canvas.height = ROWS * TILE;
const ctx = canvas.getContext('2d');
attachInput(state, canvas);

// ---- DOM wiring ----
const $ = (id) => document.getElementById(id);
const clockEl = $('clock'), dayEl = $('dayLabel'), resEl = $('resList'),
  popEl = $('popLine'), moraleEl = $('moraleFill'), moraleNum = $('moraleNum'),
  colEl = $('colonistList'), objEl = $('objective'), logEl = $('logList'),
  selEl = $('selectedBox'), marketEl = $('marketBox'), noticeEl = $('notice'),
  buildMenu = $('buildMenu'), buildGrid = $('buildGrid'),
  eventModal = $('eventModal'), startOverlay = $('startOverlay'),
  endOverlay = $('endOverlay'), helpOverlay = $('helpOverlay');

function fmtClock() {
  const mins = Math.floor(6 * 60 + state.dayTime * 16 * 60);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function buildMenuDom() {
  buildGrid.innerHTML = '';
  for (const id of BUILD_ORDER) {
    const def = BUILDINGS[id];
    const btn = document.createElement('button');
    btn.className = 'build-btn';
    btn.dataset.build = id;
    const cost = Object.entries(def.cost).map(([r, n]) => `${n} ${RESOURCE_DEFS[r].icon}`).join(' ');
    btn.innerHTML = `<b>${def.name}</b><span class="cost">${cost}</span><span class="desc">${def.desc}</span><span class="hotkey">[${def.key}]</span>`;
    btn.addEventListener('click', () => {
      state.buildSel = state.buildSel === id ? null : id;
      state.audio.click();
      refreshBuildMenu();
    });
    buildGrid.appendChild(btn);
  }
}

function refreshBuildMenu() {
  buildMenu.classList.toggle('open', state.buildMenuOpen);
  for (const btn of buildGrid.children) {
    const def = BUILDINGS[btn.dataset.build];
    const afford = Object.entries(def.cost).every(([r, n]) => state.resources[r] >= n);
    btn.classList.toggle('cant', !afford);
    btn.classList.toggle('picked', state.buildSel === btn.dataset.build);
  }
}

function refreshSidebar() {
  const res = state.resources;
  resEl.innerHTML = Object.entries(RESOURCE_DEFS).map(([k, d]) => {
    const cap = k === 'food' ? ` / ${state.foodCap()}` : '';
    return `<div class="res-row"><span class="res-icon">${d.icon}</span><span class="res-name">${d.label}</span><b class="res-num">${res[k]}${cap}</b></div>`;
  }).join('');
  popEl.innerHTML = `👥 Population <b>${state.colonists.length} / ${popCap(state)}</b> &nbsp;·&nbsp; 🏠 ${[...state.world.buildings.values()].filter((b) => b.built).length} buildings`;
  moraleEl.style.width = `${state.morale}%`;
  moraleNum.textContent = `${state.morale}`;
  colEl.innerHTML = state.colonists.map((c) => {
    const job = c.job === 'idle' ? 'Idle' : c.workplace?.def?.name ?? c.job;
    return `<div class="col-row" data-col="${c.id}"><span class="dot" style="background:${c.cloak}"></span><b>${c.name}</b><span class="col-job">${job}</span><span class="col-status">${c.status}</span></div>`;
  }).join('') || '<div class="muted">No colonists left.</div>';
  const winReady = state.day >= WIN_DAY_MIN && state.colonists.length >= WIN_POP && res.food >= WIN_FOOD;
  objEl.innerHTML = `🎯 <b>Goal:</b> reach <b>${WIN_POP}</b> colonists and <b>${WIN_FOOD}</b> food (from Day ${WIN_DAY_MIN}).<br>` +
    `Now: <b>${state.colonists.length}/${WIN_POP}</b> colonists · <b>${res.food}/${WIN_FOOD}</b> food ${winReady ? '— <b>thriving!</b>' : ''}`;
  logEl.innerHTML = state.log.slice(0, 5).map((l) => `<div class="log-line">${l}</div>`).join('');
  refreshSelected();
  const hasMarket = [...state.world.buildings.values()].some((b) => b.built && b.id === 'market');
  marketEl.style.display = hasMarket ? 'block' : 'none';
  if (hasMarket) {
    $('buyWood').disabled = res.gold < 10;
    $('buyStone').disabled = res.gold < 8;
    $('sellFood').disabled = res.food < 10;
  }
}

function refreshSelected() {
  const c = state.selectedColonist;
  if (c) {
    selEl.innerHTML = `<b>${c.name}</b> — ${c.job === 'idle' ? 'Idle' : c.workplace?.def?.name ?? c.job}<br><span class="muted">${c.status}</span><br><button data-action="deselect">Close</button>`;
    return;
  }
  const s = state.selected;
  if (!s) {
    selEl.innerHTML = `<span class="muted">Click a tile, a building or a colonist to inspect it. Tip: ${TIPS[state.day % TIPS.length]}</span>`;
    return;
  }
  const b = buildingAt(state.world, s.x, s.y);
  if (b) {
    const worker = state.colonists.find((col) => col.workplace === b);
    const status = !b.built ? `Under construction — ${Math.round(b.progress * 100)}%` : b.damaged ? 'Damaged — produces half' : 'Working';
    selEl.innerHTML = `<b>${b.def?.name ?? b.name}</b> <span class="muted">(${status})</span><br>` +
      (b.def?.desc ? `<span class="muted">${b.def.desc}</span><br>` : '') +
      (worker ? `Worked by <b>${worker.name}</b><br>` : '') +
      (b.damaged ? `<button data-action="repair">Repair (10 🪵)</button> ` : '') +
      (b.kind !== 'townhall' ? `<button data-action="demolish">Demolish</button> ` : '') +
      `<button data-action="deselect">Close</button>`;
    return;
  }
  const t = terrainAt(state.world, s.x, s.y);
  const tree = state.world.trees.has(`${s.x},${s.y}`);
  const rock = state.world.rocks.has(`${s.x},${s.y}`);
  selEl.innerHTML = `<b>${terrainName(state.world, s.x, s.y)}</b><br>` +
    (tree ? '<span class="muted">A pine tree — a Lumber Camp crew will chop it.</span><br>' : '') +
    (rock ? '<span class="muted">A boulder — a Quarry crew will break it.</span><br>' : '') +
    (t === 'fertile' ? '<span class="muted">Rich soil: farms here grow +2 food.</span><br>' : '') +
    `<button data-action="deselect">Close</button>`;
}

selEl.addEventListener('click', (e) => {
  const action = e.target?.dataset?.action;
  if (!action) return;
  if (action === 'deselect') { state.selected = null; state.selectedColonist = null; }
  if (action === 'demolish' && state.selected) {
    const b = buildingAt(state.world, state.selected.x, state.selected.y);
    if (b) {
      const msg = demolishBuilding(state, b);
      if (msg) state.notice = msg;
      state.selected = null;
    }
  }
  if (action === 'repair' && state.selected) {
    const b = buildingAt(state.world, state.selected.x, state.selected.y);
    if (b) {
      const msg = repairBuilding(state, b);
      if (msg) state.notice = msg;
    }
  }
  state.audio.click();
  refreshSidebar();
});

colEl.addEventListener('click', (e) => {
  const row = e.target.closest('.col-row');
  if (!row) return;
  const c = state.colonists.find((col) => col.id === Number(row.dataset.col));
  if (c) {
    state.selectedColonist = c;
    state.selected = { x: Math.floor(c.x / TILE), y: Math.floor(c.y / TILE) };
    refreshSidebar();
  }
});

$('buyWood').addEventListener('click', () => { const m = marketBuy(state, 'wood'); if (m) state.notice = m; else state.audio.deposit(); });
$('buyStone').addEventListener('click', () => { const m = marketBuy(state, 'stone'); if (m) state.notice = m; else state.audio.deposit(); });
$('sellFood').addEventListener('click', () => { const m = marketBuy(state, 'food'); if (m) state.notice = m; else state.audio.deposit(); });
$('buildBtn').addEventListener('click', () => { state.buildMenuOpen = !state.buildMenuOpen; state.buildSel = null; state.audio.click(); refreshBuildMenu(); });
$('closeBuild').addEventListener('click', () => { state.buildMenuOpen = false; state.buildSel = null; refreshBuildMenu(); });
$('pauseBtn').addEventListener('click', () => togglePause(state));
$('speedBtns').addEventListener('click', (e) => {
  const s = e.target?.dataset?.speed;
  if (s) setSpeed(state, Number(s));
});
$('muteBtn').addEventListener('click', () => {
  state.muted = state.audio.toggleMute();
  $('muteBtn').textContent = state.muted ? '🔇' : '🔊';
});
$('helpBtn').addEventListener('click', () => { state.helpOpen = !state.helpOpen; });
$('closeHelp').addEventListener('click', () => { state.helpOpen = false; });
$('startBtn').addEventListener('click', () => {
  state.started = true;
  startOverlay.classList.add('hidden');
  state.audio.click();
});
$('restartBtn').addEventListener('click', () => location.reload());

// Event modal: rendered whenever state.event changes.
let shownEvent = null;
function refreshEventModal() {
  if (state.event && shownEvent !== state.event) {
    shownEvent = state.event;
    const ev = state.event;
    $('eventTitle').textContent = `${ev.icon} ${ev.title}`;
    $('eventText').textContent = ev.text;
    const box = $('eventChoices');
    box.innerHTML = '';
    ev.choices.forEach((choice, i) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      const afford = !choice.need || canAfford(state, choice.need);
      btn.disabled = !afford;
      btn.innerHTML = `<b>${i + 1}. ${choice.label}</b><span>${choice.sub}${afford ? '' : ' — cannot afford'}</span>`;
      btn.addEventListener('click', () => {
        applyChoice(state, ev, choice);
        shownEvent = null;
        eventModal.classList.add('hidden');
        state.audio.click();
      });
      box.appendChild(btn);
    });
    eventModal.classList.remove('hidden');
  } else if (!state.event && shownEvent) {
    shownEvent = null;
    eventModal.classList.add('hidden');
  }
}

// End overlay.
let endShown = false;
function refreshEnd() {
  if (state.over && !endShown) {
    endShown = true;
    $('endTitle').textContent = state.over === 'win' ? '🏆 Bramblewick Thrives!' : '🥀 Bramblewick Falls';
    $('endText').textContent = state.over === 'win'
      ? `Day ${state.day}: ${state.colonists.length} colonists, ${state.resources.food} food in store, and a valley full of smoke and song. The council declares Bramblewick a thriving colony.`
      : `Day ${state.day}: the last colonist walks away down the valley road. The fires go out, one by one.`;
    endOverlay.classList.remove('hidden');
    if (state.over === 'win') state.audio.win();
  }
}

// ---- The loop ----
let last = performance.now();
let uiTick = 0;
function loop(now) {
  const rawDt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const running = state.started && !state.paused && !state.over && !state.event;
  if (running) {
    const dt = rawDt * state.speed;
    state.time += dt;
    state.dayTime += dt / DAY_SECONDS;
    if (state.dayTime >= 1) {
      state.dayTime -= 1;
      state.day += 1;
      state.seasonIdx = Math.floor((state.day - 1) / DAYS_PER_SEASON) % 4;
      dailyTick(state);
      maybeTriggerEvent(state);
    }
    updateColonists(state, dt);
    updateConstruction(state, dt);
    updateFx(state, dt);
  }
  drawGame(ctx, state);
  // Clock every frame; the sidebar a few times a second.
  clockEl.textContent = fmtClock();
  dayEl.textContent = `Day ${state.day} · ${SEASONS[state.seasonIdx]}${state.paused ? ' · Paused' : ''}`;
  $('pauseBtn').textContent = state.paused ? '▶️ Resume' : '⏸️ Pause';
  for (const btn of $('speedBtns').children) {
    const mapped = Number(btn.dataset.speed) === 3 ? 4 : Number(btn.dataset.speed);
    btn.classList.toggle('active', mapped === state.speed && !state.paused);
  }
  $('muteBtn').textContent = state.muted ? '🔇' : '🔊';
  helpOverlay.classList.toggle('hidden', !state.helpOpen);
  if (state.notice) {
    noticeEl.textContent = state.notice;
    noticeEl.classList.remove('hidden');
    clearTimeout(noticeEl._t);
    noticeEl._t = setTimeout(() => { state.notice = ''; noticeEl.classList.add('hidden'); }, 2600);
  }
  if (now - uiTick > 200) {
    uiTick = now;
    refreshSidebar();
    refreshBuildMenu();
    refreshEventModal();
    refreshEnd();
  }
  if (SHOT && !window.__shotReady) {
    if (!window.__shotAt) window.__shotAt = now + 900; // let the scene settle one beat
    if (now >= window.__shotAt) window.__shotReady = true;
  }
  requestAnimationFrame(loop);
}

buildMenuDom();
refreshSidebar();
refreshBuildMenu();
if (SHOT) {
  setupShot(state, SHOT);
  startOverlay.classList.add('hidden');
  state.started = true;
}
requestAnimationFrame(loop);
