// The game's rules and state, with no drawing and no browser in it: the garden beds, the
// five crops and their seasons, soil moisture that carries between days, weeds, the seed
// shop, the harvest basket and the year's coins. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.

import {
  CAN_CAPACITY, CROPS, DAY_LENGTH_SECONDS, DAYS_PER_SEASON, EVAPORATION, GOAL_COINS,
  PLOT_COUNT, SEASON_BONUS, SEASONS, START_COINS, TOTAL_DAYS, WATER_PER_USE,
  WEED_CHANCE, WILT_AFTER_DRY_MORNINGS,
} from './config.js';
import { plotRect } from './geometry.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_WEED = 8;
export const EVENT_BUY = 16;
export const EVENT_ERROR = 32;
export const EVENT_DAY_END = 64;
export const EVENT_YEAR_END = 128;
export const EVENT_REFILL = 256;

export const TOOL_CAN = -1;

/** Season index (0..3) of a day number (1-based). */
export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

/** True when this crop is in its rewarded season on this day. */
export function isInSeason(cropIndex, day) {
  const season = CROPS[cropIndex].season;
  return season === -1 || season === seasonOf(day);
}

/** Growth stage 0..4 of a planted plot, from its progress points. */
export function stageOf(plot) {
  if (plot.crop < 0) return -1;
  const crop = CROPS[plot.crop];
  return Math.min(4, Math.floor((plot.progress / crop.days) * 5));
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < PLOT_COUNT; index += 1) {
    plots.push({ crop: -1, progress: 0, moisture: 0, weed: false, dryMornings: 0, pulse: 0 });
  }
  const floaters = [];
  for (let index = 0; index < 24; index += 1) {
    floaters.push({ active: false, text: '', x: 0, y: 0, life: 0, color: '#2e3a24' });
  }
  const state = {
    plots,
    floaters,
    day: 1,
    dayTime: 0,
    coins: START_COINS,
    earnedTotal: 0,
    earnedToday: 0,
    seeds: [4, 2, 2, 1, 1],
    harvested: [0, 0, 0, 0, 0],
    harvestedTotal: 0,
    canWater: CAN_CAPACITY,
    tool: TOOL_CAN,
    selectedSeed: 0,
    elapsed: 0,
    report: null,
    yearOver: false,
  };

  function reset() {
    for (const plot of plots) {
      plot.crop = -1;
      plot.progress = 0;
      plot.moisture = 0;
      plot.weed = false;
      plot.dryMornings = 0;
      plot.pulse = 0;
    }
    for (const floater of floaters) floater.active = false;
    state.day = 1;
    state.dayTime = 0;
    state.coins = START_COINS;
    state.earnedTotal = 0;
    state.earnedToday = 0;
    state.seeds = [4, 2, 2, 1, 1];
    state.harvested = [0, 0, 0, 0, 0];
    state.harvestedTotal = 0;
    state.canWater = CAN_CAPACITY;
    state.tool = TOOL_CAN;
    state.selectedSeed = 0;
    state.elapsed = 0;
    state.report = null;
    state.yearOver = false;
  }

  function addFloater(text, x, y, color) {
    for (const floater of floaters) {
      if (floater.active) continue;
      floater.active = true;
      floater.text = text;
      floater.x = x;
      floater.y = y;
      floater.life = 1.4;
      floater.color = color;
      return;
    }
  }

  function plotCentre(index) {
    // The same rect render.js draws, so floaters sit over the plot they describe.
    const rect = plotRect(index);
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  }

  function plant(index) {
    const plot = plots[index];
    if (plot.crop >= 0 || plot.weed) return EVENT_ERROR;
    const cropIndex = state.selectedSeed;
    if (state.seeds[cropIndex] <= 0) return EVENT_ERROR;
    state.seeds[cropIndex] -= 1;
    plot.crop = cropIndex;
    plot.progress = 0;
    plot.dryMornings = 0;
    plot.pulse = 1;
    const at = plotCentre(index);
    addFloater(`Planted ${CROPS[cropIndex].name}`, at.x, at.y - 40, '#3f7d2c');
    return EVENT_PLANT;
  }

  function water(index) {
    const plot = plots[index];
    if (state.canWater < WATER_PER_USE) return EVENT_ERROR;
    state.canWater -= WATER_PER_USE;
    plot.moisture = Math.min(100, plot.moisture + 55);
    plot.pulse = 1;
    const at = plotCentre(index);
    addFloater('+water', at.x, at.y - 40, '#2f7fb8');
    return EVENT_WATER;
  }

  function harvest(index) {
    const plot = plots[index];
    if (plot.crop < 0 || plot.progress < CROPS[plot.crop].days) return EVENT_ERROR;
    const cropIndex = plot.crop;
    const crop = CROPS[cropIndex];
    const bonus = isInSeason(cropIndex, state.day);
    const per = Math.round(crop.sellPrice * (bonus ? 1 + SEASON_BONUS : 1));
    const gained = per * crop.yield;
    state.coins += gained;
    state.earnedTotal += gained;
    state.earnedToday += gained;
    state.harvested[cropIndex] += crop.yield;
    state.harvestedTotal += crop.yield;
    plot.crop = -1;
    plot.progress = 0;
    plot.dryMornings = 0;
    plot.pulse = 1;
    const at = plotCentre(index);
    addFloater(`+${gained}c  ${crop.name} x${crop.yield}${bonus ? '  ★ in season!' : ''}`, at.x, at.y - 40, '#a34d1d');
    return EVENT_HARVEST;
  }

  function pullWeed(index) {
    const plot = plots[index];
    if (!plot.weed) return EVENT_ERROR;
    plot.weed = false;
    plot.pulse = 1;
    const at = plotCentre(index);
    addFloater('Weed pulled', at.x, at.y - 40, '#5d7a3a');
    return EVENT_WEED;
  }

  /** One click on a plot does the sensible thing for what is there and what is in hand. */
  function actOnPlot(index) {
    const plot = plots[index];
    if (plot.weed) return pullWeed(index);
    if (plot.crop >= 0 && plot.progress >= CROPS[plot.crop].days) return harvest(index);
    if (state.tool === TOOL_CAN) return water(index);
    return plant(index);
  }

  function buySeed(cropIndex) {
    const crop = CROPS[cropIndex];
    if (state.coins < crop.seedPrice) return EVENT_ERROR;
    state.coins -= crop.seedPrice;
    state.seeds[cropIndex] += 1;
    return EVENT_BUY;
  }

  function refillCan() {
    if (state.canWater >= CAN_CAPACITY) return EVENT_ERROR;
    state.canWater = CAN_CAPACITY;
    return EVENT_REFILL;
  }

  /**
   * The night's work, run when a day ends: watered crops grow (in-season at full speed,
   * out of season at half), dry soil wilts, moisture evaporates, weeds sprout. Returns the
   * report the night panel shows.
   */
  function endDay() {
    const season = seasonOf(state.day);
    let grew = 0;
    let wilted = 0;
    let weeds = 0;
    for (const plot of plots) {
      if (plot.crop >= 0) {
        if (plot.weed) {
          // A weed chokes the crop: no growth this morning.
        } else if (plot.moisture > 0) {
          const before = stageOf(plot);
          plot.progress += isInSeason(plot.crop, state.day) ? 1 : 0.5;
          plot.dryMornings = 0;
          if (stageOf(plot) > before) grew += 1;
        } else {
          plot.dryMornings += 1;
          if (plot.dryMornings >= WILT_AFTER_DRY_MORNINGS) {
            plot.progress = Math.max(0, plot.progress - 1);
            plot.dryMornings = 0;
            wilted += 1;
          }
        }
      }
      plot.moisture = Math.max(0, plot.moisture - EVAPORATION[season]);
      if (plot.crop < 0 && !plot.weed && plot.moisture > 20 && random() < WEED_CHANCE) {
        plot.weed = true;
        weeds += 1;
      }
    }
    const earned = state.earnedToday;
    state.earnedToday = 0;
    const seasonChanged = state.day % DAYS_PER_SEASON === 0 && state.day < TOTAL_DAYS;
    state.day += 1;
    state.dayTime = 0;
    state.report = {
      day: state.day - 1,
      grew,
      wilted,
      weeds,
      earned,
      seasonChanged,
      seasonName: seasonChanged ? SEASONS[seasonOf(state.day)].name : null,
    };
    if (state.day > TOTAL_DAYS) {
      state.yearOver = true;
      return EVENT_DAY_END | EVENT_YEAR_END;
    }
    return EVENT_DAY_END;
  }

  /**
   * One fixed step. During play the daylight drains; at sunset the day ends itself.
   * `harmless` (the title screen's backdrop) only runs the clock for the ambient scene.
   */
  function step(dt, playing) {
    state.elapsed += dt;
    for (const floater of floaters) {
      if (!floater.active) continue;
      floater.life -= dt;
      floater.y -= 22 * dt;
      if (floater.life <= 0) floater.active = false;
    }
    for (const plot of plots) {
      if (plot.pulse > 0) plot.pulse = Math.max(0, plot.pulse - dt * 2.5);
    }
    if (!playing) return 0;
    state.dayTime += dt / DAY_LENGTH_SECONDS;
    if (state.dayTime >= 1) return endDay();
    return 0;
  }

  reset();
  return {
    state, reset, step, plant, water, harvest, pullWeed, actOnPlot, buySeed, refillCan,
    endDay, floater: addFloater, goal: GOAL_COINS,
  };
}
