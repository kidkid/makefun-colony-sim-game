// Bramblewick Colony — configuration: every tunable number, building and event lives here.
// One clear job: the game's data, no logic.
export const TILE = 40;
export const COLS = 25;
export const ROWS = 16;
export const MAP_W = COLS * TILE; // 1000
export const MAP_H = ROWS * TILE; // 640

export const DAY_SECONDS = 22; // one in-game day at 1x speed
export const DAYS_PER_SEASON = 10;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_TINTS = [
  'rgba(120, 200, 90, 0.05)', // spring: fresh green
  'rgba(40, 140, 40, 0.06)', // summer: deep green
  'rgba(220, 130, 40, 0.08)', // autumn: amber
  'rgba(200, 215, 240, 0.22)', // winter: pale blue
];

export const WIN_DAY_MIN = 10;
export const WIN_POP = 12;
export const WIN_FOOD = 150;

export const COLONIST_NAMES = [
  'Mara', 'Tomas', 'Ilya', 'Sef', 'Nadia', 'Bram', 'Wren', 'Odo',
  'Kessa', 'Pip', 'Alden', 'Yara', 'Finn', 'Lotta', 'Emil', 'Rosa',
  'Hazel', 'Corin', 'Petra', 'Joss', 'Mabel', 'Rurik', 'Tansy', 'Otto',
];
export const CLOAK_COLORS = [
  '#c0392b', '#2471a3', '#7d3c98', '#b7950b', '#148f77', '#d35400',
  '#2e86c1', '#8e44ad', '#229954', '#b03a2e', '#1a5276', '#7e5109',
];

// Jobs a colonist can hold. `building` ties the job to a building kind.
export const JOBS = {
  idle: { label: 'Idle', verb: 'waiting' },
  lumberjack: { label: 'Lumberjack', verb: 'chopping', building: 'lumber' },
  miner: { label: 'Miner', verb: 'mining', building: 'quarry' },
  farmer: { label: 'Farmer', verb: 'farming', building: 'farm' },
  craftsman: { label: 'Craftsman', verb: 'crafting', building: 'workshop' },
  builder: { label: 'Builder', verb: 'building', building: null },
};

// Buildings: cost, footprint, what they do, who works them.
export const BUILDINGS = {
  lumber: {
    id: 'lumber', name: 'Lumber Camp', key: '1',
    cost: { wood: 20 }, desc: 'A lumberjack fells nearby trees into wood. +1 wood per 2 trees nearby.',
    worker: 'lumberjack', baseYield: 4, resource: 'wood', cycle: 6, needs: 'tree',
  },
  quarry: {
    id: 'quarry', name: 'Quarry', key: '2',
    cost: { wood: 25, stone: 10 }, desc: 'A miner breaks nearby rock into stone. +1 stone per 2 rocks nearby.',
    worker: 'miner', baseYield: 3, resource: 'stone', cycle: 7, needs: 'rock',
  },
  farm: {
    id: 'farm', name: 'Farm Plot', key: '3',
    cost: { wood: 15 }, desc: 'A farmer grows food. Best on fertile soil; nothing grows in Winter.',
    worker: 'farmer', baseYield: 5, resource: 'food', cycle: 8, needs: null,
  },
  house: {
    id: 'house', name: 'Cottage', key: '4',
    cost: { wood: 30, stone: 10 }, desc: 'Houses 4 more colonists. Newcomers arrive when there is room and food.',
    worker: null, housing: 4,
  },
  granary: {
    id: 'granary', name: 'Granary', key: '5',
    cost: { wood: 20, stone: 15 }, desc: '+150 food storage. Without one, food spoils past 100.',
    worker: null, foodCap: 150,
  },
  workshop: {
    id: 'workshop', name: 'Workshop', key: '6',
    cost: { wood: 30, stone: 20 }, desc: 'A craftsman turns 4 wood + 4 stone into a Tool. Each Tool boosts all work by 8%.',
    worker: 'craftsman', baseYield: 1, resource: 'tools', cycle: 10, needs: null,
  },
  market: {
    id: 'market', name: 'Market Stall', key: '7',
    cost: { wood: 25, stone: 15 }, desc: 'Sells surplus food for gold each dawn and unlocks buying wood and stone.',
    worker: null,
  },
  well: {
    id: 'well', name: 'Well', key: '8',
    cost: { wood: 10, stone: 5 }, desc: '+12 morale. Happy colonists work faster.',
    worker: null, morale: 12,
  },
  tower: {
    id: 'tower', name: 'Watchtower', key: '9',
    cost: { wood: 20, stone: 15 }, desc: 'Spots danger early: wolf raids fail and storms hurt less.',
    worker: null, defense: true,
  },
};
export const BUILD_ORDER = ['lumber', 'quarry', 'farm', 'house', 'granary', 'workshop', 'market', 'well', 'tower'];

export const RESOURCE_DEFS = {
  wood: { label: 'Wood', icon: '🪵' },
  stone: { label: 'Stone', icon: '🪨' },
  food: { label: 'Food', icon: '🌾' },
  gold: { label: 'Gold', icon: '🪙' },
  tools: { label: 'Tools', icon: '🔧' },
};

export const START_RESOURCES = { wood: 45, stone: 25, food: 70, gold: 12, tools: 0 };
export const START_POP = 6;
export const BASE_FOOD_CAP = 100;
export const FOOD_PER_COLONIST_DAY = 1;

// Random events shown at dawn. Each has choices; effects are applied by events.js.
export const EVENTS = [
  {
    id: 'trader', title: 'Wandering Trader', icon: '🧳',
    text: 'A trader with a laden mule offers 25 gold for 30 wood. Her mule looks tired; the deal is fair.',
    choices: [
      { label: 'Sell 30 wood', sub: '+25 gold', apply: { wood: -30, gold: 25 }, need: { wood: 30 } },
      { label: 'Decline politely', sub: 'She moves on', apply: {} },
    ],
  },
  {
    id: 'wolves', title: 'Wolves at the Treeline', icon: '🐺',
    text: 'Grey shapes pace the treeline at dusk. The colonists bar the doors and wait for your call.',
    choices: [
      { label: 'Drive them off', sub: 'Needs a Watchtower, or lose 10 food', apply: { food: -10 }, towerSafe: true },
      { label: 'Leave 10 food out', sub: 'They eat and leave', apply: { food: -10 } },
    ],
  },
  {
    id: 'harvest', title: 'Bountiful Harvest', icon: '🌻',
    text: 'Wild berries ripen all at once along the meadow edge. Baskets fill fast in the morning sun.',
    choices: [{ label: 'Gather them', sub: '+25 food', apply: { food: 25 } }],
  },
  {
    id: 'storm', title: 'Summer Storm', icon: '⛈️',
    text: 'Black clouds roll over the ridge. Hail hammers the roofs; one building takes the worst of it.',
    choices: [
      { label: 'Repair it now', sub: 'Costs 10 wood', apply: { wood: -10 }, need: { wood: 10 }, damage: false },
      { label: 'Leave it damaged', sub: 'It produces half until repaired', apply: {}, damage: true },
    ],
  },
  {
    id: 'bard', title: 'A Travelling Bard', icon: '🎻',
    text: 'A bard with a battered fiddle offers an evening of songs for 5 gold. The colonists are already humming.',
    choices: [
      { label: 'Hire the bard', sub: '+10 morale, −5 gold', apply: { gold: -5, morale: 10 }, need: { gold: 5 } },
      { label: 'Send him on', sub: 'The evening stays quiet', apply: {} },
    ],
  },
  {
    id: 'stranger', title: 'Mysterious Stranger', icon: '🎒',
    text: 'A hooded stranger opens a pack: one fine steel tool, 15 gold, no questions asked. It gleams.',
    choices: [
      { label: 'Buy the tool', sub: '+1 tool, −15 gold', apply: { gold: -15, tools: 1 }, need: { gold: 15 } },
      { label: 'Wave him away', sub: 'He vanishes down the trail', apply: {} },
    ],
  },
  {
    id: 'geese', title: 'Geese on the Pond', icon: '🪿',
    text: 'A flock of geese settles on the pond. The children want to keep them; the cook has other ideas.',
    choices: [
      { label: 'Keep them as livestock', sub: '+15 food over time', apply: { food: 15 } },
      { label: 'Let them rest and go', sub: '+6 morale', apply: { morale: 6 } },
    ],
  },
  {
    id: 'fireflies', title: 'Night of Fireflies', icon: '✨',
    text: 'Fireflies rise from the meadow in their hundreds. Even the night watch stops to watch.',
    choices: [{ label: 'Enjoy the evening', sub: '+8 morale', apply: { morale: 8 } }],
  },
];

export const TIPS = [
  'Click a tile to inspect it. Press B for the build menu.',
  'Lumber Camps earn more wood near trees; Quarries near rocks.',
  'Farms grow nothing in Winter — stockpile food in Autumn.',
  'Each Tool in the Workshop boosts all work by 8%.',
  'Houses bring newcomers, but every mouth eats 1 food a day.',
  'Space pauses. 1 / 2 / 3 set the game speed.',
];
