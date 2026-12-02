// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, night (the day's report),
// paused and year-end, with a help overlay on top of play.
//
// ?seed=N fixes the garden's weeds and weather. ?shot=start|play|harvest|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_BUY, EVENT_DAY_END, EVENT_ERROR, EVENT_HARVEST, EVENT_PLANT, EVENT_REFILL, EVENT_WATER, EVENT_WEED, EVENT_YEAR_END, TOOL_CAN } from './world.js';
import { ACTION_CONFIRM, ACTION_CYCLE_TOOL, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { plotIndexAt } from './geometry.js';
import { createRenderer, SCREEN_NIGHT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best year then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let help = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startYear() {
    world.reset();
    accumulator = 0;
    help = false;
    screen = SCREEN_PLAY;
    announce('Playing. Day 1 of 28, Spring. Plant seeds, water the beds, harvest when ready.');
  }

  function finishYear() {
    screen = SCREEN_OVER;
    if (world.state.earnedTotal > best) {
      best = world.state.earnedTotal;
      saveBest(best);
    }
    announce(`The year is done. You earned ${world.state.earnedTotal} coins. Best ${best}.`);
  }

  function endDay() {
    const events = world.endDay();
    audio.dayEnd();
    if (world.state.report && world.state.report.seasonChanged) audio.season();
    if (events & EVENT_YEAR_END) finishYear();
    else {
      screen = SCREEN_NIGHT;
      announce(`Night falls. Day ${world.state.report.day} is done. Press Enter for the new day.`);
    }
  }

  function playSound(events) {
    if (events & EVENT_PLANT) audio.plant();
    else if (events & EVENT_WATER) audio.water();
    else if (events & EVENT_HARVEST) { audio.harvest(); audio.coin(); }
    else if (events & EVENT_WEED) audio.weed();
    else if (events & EVENT_BUY) audio.coin();
    else if (events & EVENT_REFILL) audio.refill();
    else if (events & EVENT_ERROR) audio.error();
  }

  function handleActions() {
    const actions = input.takeActions();
    const seedPick = input.takeSeedPick();
    const canPick = input.takeCanPick();
    if (canPick && screen === SCREEN_PLAY) {
      world.state.tool = TOOL_CAN;
    }
    if (seedPick >= 0 && seedPick < CROPS.length && screen === SCREEN_PLAY) {
      world.state.tool = seedPick;
      world.state.selectedSeed = seedPick;
    }
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_HELP && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      help = !help;
    }
    if (actions & ACTION_CYCLE_TOOL && screen === SCREEN_PLAY) {
      const state = world.state;
      if (state.tool === TOOL_CAN) {
        state.tool = 0;
        state.selectedSeed = 0;
      } else if (state.selectedSeed < CROPS.length - 1) {
        state.selectedSeed += 1;
        state.tool = state.selectedSeed;
      } else {
        state.tool = TOOL_CAN;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startYear();
      else if (screen === SCREEN_NIGHT) {
        screen = SCREEN_PLAY;
        announce(`Day ${world.state.day}.`);
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        if (help) help = false;
        else endDay();
      }
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        if (click.type === 'confirm') startYear();
        continue;
      }
      if (screen === SCREEN_NIGHT) {
        if (click.type === 'confirm' || click.type === 'endday') screen = SCREEN_PLAY;
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      const state = world.state;
      if (click.type === 'confirm') {
        if (help) help = false;
        continue;
      }
      if (click.type === 'endday') {
        endDay();
        continue;
      }
      if (click.type === 'well') {
        playSound(world.refillCan());
        continue;
      }
      if (click.type === 'can') {
        state.tool = TOOL_CAN;
        continue;
      }
      if (click.type === 'seed') {
        state.tool = click.index;
        state.selectedSeed = click.index;
        continue;
      }
      if (click.type === 'buy') {
        playSound(world.buySeed(click.index));
        continue;
      }
      if (click.type === 'plot') playSound(world.actOnPlot(click.index));
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, false);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, true);
    if (events & EVENT_DAY_END) {
      audio.dayEnd();
      if (world.state.report && world.state.report.seasonChanged) audio.season();
      if (events & EVENT_YEAR_END) finishYear();
      else {
        screen = SCREEN_NIGHT;
        announce(`Night falls. Day ${world.state.report.day} is done. Press Enter for the new day.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
    if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) accumulator = 0;
    const hoverPlot = screen === SCREEN_PLAY && input.mouse.inside
      ? plotIndexAt(input.mouse.x, input.mouse.y)
      : -1;
    renderer.draw(world.state, screen, best, { hoverPlot, mouse: input.mouse, help });
  }

  // Leaving the tab pauses a running game rather than letting the sun set unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for automated QA: read the world, drive it, watch the screen.
  window.__sprout = {
    world,
    screen: () => screen,
    best: () => best,
  };

  announce('Sprout Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
