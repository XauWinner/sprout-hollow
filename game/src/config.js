// Every tuning number, crop, season and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A year is four seasons of seven days. The game ends after the last day of Winter. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { name: 'Spring', short: 'SPR', color: '#7ec850', deep: '#4d8f2f', sky: '#aee3f5', ground: '#8a6b4a' },
  { name: 'Summer', short: 'SUM', color: '#f2b63d', deep: '#c98a1b', sky: '#8fd4f2', ground: '#7d5f3e' },
  { name: 'Autumn', short: 'AUT', color: '#e07b39', deep: '#a34d1d', sky: '#f2c98f', ground: '#6e5138' },
  { name: 'Winter', short: 'WIN', color: '#8fc3e8', deep: '#4d7ea6', sky: '#c9d9e8', ground: '#5d4a38' },
];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

/** Real seconds of daylight in one day before the sun sets on its own. */
export const DAY_LENGTH_SECONDS = 90;

/** Coins the player starts with, and the goal that grades the year. */
export const START_COINS = 30;
export const GOAL_COINS = 300;

/** How much moisture one watering adds, and what the can holds. */
export const WATER_PER_USE = 30;
export const CAN_CAPACITY = 90;
/** Moisture lost overnight: dry summers thirst, cold winters sip. */
export const EVAPORATION = [22, 34, 26, 14];
/** A crop left bone-dry this many mornings in a row loses a growth point. */
export const WILT_AFTER_DRY_MORNINGS = 2;
/** Chance each morning that a moist empty plot sprouts a weed. */
export const WEED_CHANCE = 0.16;

/**
 * The five crops. `days` is mornings of watered growth to maturity; `season` is the season
 * that rewards it (full-speed growth and a +50% harvest bonus); out of season a crop grows
 * at half speed. `yield` is how many the basket gains per harvest.
 */
export const CROPS = [
  {
    id: 'pea', name: 'Pip Pea', seedPrice: 4, sellPrice: 9, days: 2, yield: 2,
    season: -1, seasonName: 'any season', blurb: 'Quick and thrifty',
    leaf: '#5da83c', fruit: '#8fd14f', stem: '#3f7d2c',
  },
  {
    id: 'sunberry', name: 'Sunberry', seedPrice: 8, sellPrice: 20, days: 3, yield: 2,
    season: 1, seasonName: 'Summer', blurb: 'Sweet red clusters',
    leaf: '#3f8f3a', fruit: '#e5484d', stem: '#2f6b2a',
  },
  {
    id: 'root', name: 'Golden Root', seedPrice: 12, sellPrice: 30, days: 4, yield: 2,
    season: 2, seasonName: 'Autumn', blurb: 'Earthy and golden',
    leaf: '#4d9e4d', fruit: '#f2a93b', stem: '#3a7d33',
  },
  {
    id: 'melon', name: 'Moonmelon', seedPrice: 18, sellPrice: 48, days: 5, yield: 2,
    season: 1, seasonName: 'Summer', blurb: 'Pale, cool and huge',
    leaf: '#2f8f57', fruit: '#d9ead3', stem: '#237040',
  },
  {
    id: 'squash', name: 'Ember Squash', seedPrice: 25, sellPrice: 70, days: 6, yield: 2,
    season: 3, seasonName: 'Winter', blurb: 'The winter prize',
    leaf: '#3d7d33', fruit: '#e07b39', stem: '#2f5e26',
  },
];
/** In-season harvest bonus, as a fraction of the sell price. */
export const SEASON_BONUS = 0.5;

/** The garden: 4 beds across, 3 down. Plots are laid out by render.js from these. */
export const PLOTS_X = 4;
export const PLOTS_Y = 3;
export const PLOT_COUNT = PLOTS_X * PLOTS_Y;

/** Layout of the screen, in logical pixels. */
export const LAYOUT = {
  topBar: { height: 54 },
  calendar: { x: 14, y: 66, width: 196, height: 176 },
  garden: { x: 226, y: 66, width: 1040, height: 462 },
  toolbar: { y: 540, height: 166 },
  well: { x: 226, y: 540, width: 150, height: 166 },
};

export const PALETTE = {
  backdrop: '#20261c',
  skyTop: '#9fd8ef',
  skyBottom: '#e8f6d8',
  grass: '#79b657',
  grassDark: '#5d9c42',
  path: '#d9c49a',
  fence: '#a9805a',
  soil: '#6b4a2f',
  soilDark: '#54371f',
  soilDry: '#8a6f52',
  soilDryCrack: '#6e563d',
  panel: '#fff8e7',
  panelEdge: '#d9c49a',
  ink: '#2e3a24',
  muted: '#6b7a5e',
  gold: '#f2b63d',
  water: '#4aa8dd',
  red: '#e5484d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best year is kept between visits (this browser only). */
export const BEST_KEY = 'sprout-hollow.best';
