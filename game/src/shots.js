// The screenshot scenes behind ?shot=start|play|harvest|end. Each one sets a fresh world
// to a fixed, hand-tended state — beds with crops at several stages of growth, a watering
// can in hand, a seed and harvest inventory, the season's calendar — so the frame is what
// a real game looks like at that moment, and the same seed always gives the same frame.

import { TOOL_CAN } from './world.js';
import { plotRect } from './geometry.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function setPlot(world, index, crop, progress, moisture, weed) {
  const plot = world.state.plots[index];
  plot.crop = crop;
  plot.progress = progress;
  plot.moisture = moisture;
  plot.weed = weed;
}

function mouseOverPlot(index) {
  const rect = plotRect(index);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, inside: true };
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the best year to
 * show, and the pointer state (the can in hand, hovering a bed) the scene is staged with.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    // A lush Summer noon: every growth stage on show, one weed, one ready bed.
    state.day = 12;
    state.coins = 86;
    state.earnedTotal = 56;
    state.seeds = [3, 2, 1, 2, 0];
    state.harvested = [4, 2, 0, 0, 0];
    state.harvestedTotal = 6;
    state.canWater = 60;
    state.tool = TOOL_CAN;
    state.dayTime = 0.45;
    setPlot(world, 0, 0, 2, 80, false); // Pip Pea, ripe
    setPlot(world, 1, 1, 2.2, 65, false); // Sunberry, nearly
    setPlot(world, 2, 2, 1.5, 40, false); // Golden Root, growing
    setPlot(world, 3, 3, 0.5, 90, false); // Moonmelon, sprout
    setPlot(world, 4, 4, 3, 55, false); // Ember Squash, half-grown
    setPlot(world, 5, 1, 3, 70, false); // Sunberry, ripe
    setPlot(world, 6, 0, 0.8, 30, false); // Pip Pea, young
    setPlot(world, 7, -1, 0, 60, true); // a weed to pull
    setPlot(world, 8, 2, 4, 75, false); // Golden Root, ripe
    setPlot(world, 9, -1, 0, 20, false); // empty, thirsty bed
    setPlot(world, 10, 3, 3.2, 50, false); // Moonmelon, growing
    setPlot(world, 11, 0, 1.4, 85, false); // Pip Pea, growing
    world.floater('+60c  Sunberry x2  ★ in season!', 640, 300, '#a34d1d');
    return { screen: SCREEN_PLAY, best: 212, ui: { hoverPlot: 0, mouse: mouseOverPlot(0), help: false } };
  }
  if (name === 'harvest') {
    // An Autumn morning heavy with ripe crops and a full basket.
    state.day = 19;
    state.coins = 143;
    state.earnedTotal = 213;
    state.seeds = [2, 1, 3, 0, 2];
    state.harvested = [12, 8, 6, 2, 0];
    state.harvestedTotal = 28;
    state.canWater = 90;
    state.tool = TOOL_CAN;
    state.dayTime = 0.2;
    setPlot(world, 0, 0, 2, 70, false);
    setPlot(world, 1, 1, 3, 60, false);
    setPlot(world, 2, 2, 4, 45, false);
    setPlot(world, 3, 3, 5, 80, false);
    setPlot(world, 4, 4, 3.5, 50, false);
    setPlot(world, 5, 0, 2, 65, false);
    setPlot(world, 6, 1, 3, 75, false);
    setPlot(world, 7, 2, 4, 40, false);
    setPlot(world, 8, 4, 6, 55, false);
    setPlot(world, 9, 0, 1, 30, false);
    setPlot(world, 10, 1, 1.2, 85, false);
    setPlot(world, 11, 3, 2.5, 60, false);
    // Day 19 is Autumn; Ember Squash is a Winter crop, so no season bonus:
    // 70c x 2 = 140c (was wrongly staged as +210c "in season").
    world.floater('+140c  Ember Squash x2', 700, 260, '#a34d1d');
    return { screen: SCREEN_PLAY, best: 212, ui: { hoverPlot: 3, mouse: mouseOverPlot(3), help: false } };
  }
  if (name === 'end') {
    // The year's last night: a Verdant Legend's tally.
    state.day = 28;
    state.yearOver = true;
    state.coins = 96;
    state.earnedTotal = 312;
    state.seeds = [1, 0, 2, 1, 0];
    state.harvested = [18, 12, 10, 6, 4];
    state.harvestedTotal = 50;
    state.canWater = 30;
    state.tool = TOOL_CAN;
    state.dayTime = 0.95;
    setPlot(world, 0, 0, 2, 40, false);
    setPlot(world, 1, 1, 3, 35, false);
    setPlot(world, 2, 2, 4, 30, false);
    setPlot(world, 3, -1, 0, 20, true);
    setPlot(world, 4, 4, 6, 45, false);
    setPlot(world, 5, 0, 1, 25, false);
    setPlot(world, 6, -1, 0, 15, false);
    setPlot(world, 7, 2, 2, 35, false);
    setPlot(world, 8, -1, 0, 10, false);
    setPlot(world, 9, 3, 5, 40, false); // Moonmelon, ripe
    setPlot(world, 10, -1, 0, 20, false);
    setPlot(world, 11, 1, 2, 30, false);
    return { screen: SCREEN_OVER, best: 312, ui: { hoverPlot: -1, mouse: { x: -100, y: -100, inside: false }, help: false } };
  }
  // start (and anything else): a Spring morning, beds freshly turned, title over it.
  state.day = 5;
  state.dayTime = 0.15;
  setPlot(world, 0, 0, 0.6, 80, false);
  setPlot(world, 1, 1, 1.1, 70, false);
  setPlot(world, 2, 2, 0.4, 60, false);
  setPlot(world, 5, 0, 1.3, 75, false);
  setPlot(world, 6, 3, 1.8, 65, false);
  setPlot(world, 10, 1, 2.4, 70, false);
  return { screen: SCREEN_TITLE, best: 212, ui: { hoverPlot: -1, mouse: { x: -100, y: -100, inside: false }, help: false } };
}
