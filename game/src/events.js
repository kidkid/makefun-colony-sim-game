// Bramblewick Colony — random events: dawn encounters with a choice attached.
// One clear job: the event deck. Applying a choice's numbers lives here too.
import { EVENTS } from './config.js';

export function maybeTriggerEvent(state) {
  if (state.day < 3) return;
  if (state.day - state.lastEventDay < 2) return;
  if (state.event) return;
  if (!state.rng.chance(0.55)) return;
  const recent = state.recentEvents;
  const pool = EVENTS.filter((e) => !recent.includes(e.id));
  const event = state.rng.pick(pool.length ? pool : EVENTS);
  state.event = event;
  state.lastEventDay = state.day;
  state.recentEvents.push(event.id);
  if (state.recentEvents.length > 4) state.recentEvents.shift();
  state.paused = true;
  state.audio?.event?.();
}

// Apply one choice. Returns a one-line outcome for the log.
export function applyChoice(state, event, choice) {
  const apply = choice.apply ?? {};
  const hasTower = [...state.world.buildings.values()].some((b) => b.built && b.id === 'tower');
  let outcome = choice.label;
  if (choice.towerSafe && hasTower) {
    state.log.unshift(`Day ${state.day}: the Watchtower spots the wolves early — they slink away. No food lost.`);
    return 'The Watchtower saves the day.';
  }
  for (const [k, v] of Object.entries(apply)) {
    if (k === 'morale') state.morale = Math.max(0, Math.min(100, state.morale + v));
    else if (k === 'tools') state.resources.tools = Math.max(0, Math.min(10, state.resources.tools + v));
    else state.resources[k] = Math.max(0, state.resources[k] + v);
  }
  if (choice.damage === true) {
    const candidates = [...state.world.buildings.values()].filter((b) => b.built && b.kind !== 'townhall');
    if (candidates.length) {
      const victim = state.rng.pick(candidates);
      victim.damaged = true;
      state.log.unshift(`Day ${state.day}: the storm damages the ${victim.def.name} — it produces half until repaired.`);
      outcome = `The storm damages the ${victim.def.name}.`;
    }
  } else if (choice.damage === false) {
    const damaged = [...state.world.buildings.values()].find((b) => b.damaged);
    if (damaged) {
      damaged.damaged = false;
      state.log.unshift(`Day ${state.day}: the ${damaged.def.name} is repaired after the storm.`);
      outcome = `The ${damaged.def.name} is repaired.`;
    }
  }
  state.event = null;
  state.paused = false;
  return outcome;
}

// A damaged building's yield is halved; repairing costs 10 wood (button in the UI).
export function repairBuilding(state, building) {
  if (!building.damaged) return 'It is not damaged.';
  if (state.resources.wood < 10) return 'Need 10 wood to repair.';
  state.resources.wood -= 10;
  building.damaged = false;
  state.log.unshift(`Day ${state.day}: the ${building.def.name} is repaired.`);
  return '';
}
