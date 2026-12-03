// Bramblewick Colony — input: mouse and keyboard.
// One clear job: turning clicks and keys into state changes. Drawing lives in render.js.
import { TILE, BUILDINGS, BUILD_ORDER } from './config.js';
import { placementError, buildingAt, terrainAt } from './world.js';
import { placeBuilding } from './economy.js';
import { applyChoice } from './events.js';

export function attachInput(state, canvas) {
  canvas.addEventListener('mousemove', (e) => {
    const tile = tileFromEvent(canvas, e);
    state.hover = tile;
    if (state.buildSel && tile) {
      state.ghost = { x: tile.x, y: tile.y, valid: placementError(state.world, state.buildSel, tile.x, tile.y) === '' };
    } else {
      state.ghost = null;
    }
  });
  canvas.addEventListener('mouseleave', () => { state.hover = null; state.ghost = null; });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (state.buildSel) { state.buildSel = null; state.ghost = null; }
    else state.selected = null;
    state.audio?.click?.();
  });
  canvas.addEventListener('click', (e) => {
    const tile = tileFromEvent(canvas, e);
    if (!tile) return;
    if (state.over) return;
    // A colonist standing close to the click gets selected first.
    const near = state.colonists.find((c) => Math.hypot(c.x - (tile.x * TILE + 20), c.y - (tile.y * TILE + 20)) < 26);
    if (state.buildSel) {
      const err = placementError(state.world, state.buildSel, tile.x, tile.y);
      if (err) {
        state.notice = err;
        state.audio?.error?.();
        return;
      }
      const fail = placeBuilding(state, state.buildSel, tile.x, tile.y);
      if (fail) { state.notice = fail; state.audio?.error?.(); return; }
      state.buildSel = null;
      state.ghost = null;
      state.selected = tile;
      return;
    }
    state.selected = tile;
    state.selectedColonist = near ?? null;
    state.audio?.click?.();
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    // An open event modal eats number keys as choices.
    if (state.event) {
      const idx = ['1', '2', '3'].indexOf(k);
      if (idx >= 0 && state.event.choices[idx]) {
        const choice = state.event.choices[idx];
        if (choice.need && !canAfford(state, choice.need)) { state.audio?.error?.(); return; }
        applyChoice(state, state.event, choice);
      }
      return;
    }
    if (k === ' ') { e.preventDefault(); togglePause(state); }
    else if (k === '1') setSpeed(state, 1);
    else if (k === '2') setSpeed(state, 2);
    else if (k === '3') setSpeed(state, 3);
    else if (k === 'b') { state.buildMenuOpen = !state.buildMenuOpen; state.buildSel = null; state.audio?.click?.(); }
    else if (k === 'm') { const muted = state.audio?.toggleMute?.(); state.muted = muted; }
    else if (k === 'h') { state.helpOpen = !state.helpOpen; }
    else if (k === 'escape') {
      if (state.helpOpen) state.helpOpen = false;
      else if (state.buildSel) { state.buildSel = null; state.ghost = null; }
      else if (state.buildMenuOpen) state.buildMenuOpen = false;
      else state.selected = null;
    } else if (BUILD_ORDER.some((id) => BUILDINGS[id].key === k)) {
      const id = BUILD_ORDER.find((bid) => BUILDINGS[bid].key === k);
      if (state.buildMenuOpen) {
        state.buildSel = state.buildSel === id ? null : id;
        state.audio?.click?.();
      }
    }
  });
}

export function canAfford(state, need) {
  return Object.entries(need).every(([res, n]) => state.resources[res] >= n);
}

export function togglePause(state) {
  state.paused = !state.paused;
  state.audio?.click?.();
}

export function setSpeed(state, speed) {
  state.speed = speed === 3 ? 4 : speed; // keys 1/2/3 mean 1x, 2x, 4x
  if (speed > 0) state.paused = false;
  state.audio?.click?.();
}

function tileFromEvent(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) / TILE);
  const y = Math.floor((e.clientY - rect.top) / TILE);
  if (x < 0 || y < 0 || x >= 25 || y >= 16) return null;
  return { x, y };
}

// Human-readable name for a terrain tile (sidebar "Selected" box).
export function terrainName(world, x, y) {
  const t = terrainAt(world, x, y);
  if (t === 'water') return 'Pond';
  if (t === 'fertile') return 'Fertile soil — farms thrive here';
  if (t === 'meadow') return 'Wildflower meadow';
  return 'Grassy ground';
}
export { buildingAt };
