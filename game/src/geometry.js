// Where everything on screen is, in logical pixels: one module so the input hit-testing
// and the renderer agree exactly about every button, card and plot.

import { LAYOUT, PLOTS_X, PLOTS_Y } from './config.js';

const GARDEN = LAYOUT.garden;
const GAP = 12;
export const PLOT_W = (GARDEN.width - GAP * (PLOTS_X + 1)) / PLOTS_X;
export const PLOT_H = (GARDEN.height - GAP * (PLOTS_Y + 1)) / PLOTS_Y;

export function plotRect(index) {
  const col = index % PLOTS_X;
  const row = Math.floor(index / PLOTS_X);
  return {
    x: GARDEN.x + GAP + col * (PLOT_W + GAP),
    y: GARDEN.y + GAP + row * (PLOT_H + GAP),
    width: PLOT_W,
    height: PLOT_H,
  };
}

export function plotIndexAt(x, y) {
  if (x < GARDEN.x || y < GARDEN.y || x >= GARDEN.x + GARDEN.width || y >= GARDEN.y + GARDEN.height) return -1;
  const col = Math.floor((x - GARDEN.x - GAP) / (PLOT_W + GAP));
  const row = Math.floor((y - GARDEN.y - GAP) / (PLOT_H + GAP));
  if (col < 0 || col >= PLOTS_X || row < 0 || row >= PLOTS_Y) return -1;
  const rect = plotRect(row * PLOTS_X + col);
  if (x < rect.x || x >= rect.x + rect.width || y < rect.y || y >= rect.y + rect.height) return -1;
  return row * PLOTS_X + col;
}

/** The toolbar at the bottom: the well and can on the left, five seed cards, End Day right. */
export function wellRect() {
  return { x: 14, y: LAYOUT.toolbar.y, width: 196, height: LAYOUT.toolbar.height };
}

export function canButtonRect() {
  const well = wellRect();
  return { x: well.x + 10, y: well.y + 104, width: well.width - 20, height: 36 };
}

export function seedCardRect(index) {
  const width = 158;
  const gap = 10;
  return { x: 226 + index * (width + gap), y: LAYOUT.toolbar.y, width, height: LAYOUT.toolbar.height };
}

export function buyButtonRect(index) {
  const card = seedCardRect(index);
  return { x: card.x + card.width - 46, y: card.y + 100, width: 34, height: 28 };
}

export function endDayRect() {
  return { x: 1072, y: LAYOUT.toolbar.y, width: 194, height: LAYOUT.toolbar.height };
}

export function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}
