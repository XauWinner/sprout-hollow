// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Everything is drawn with canvas
// paths — no image files — so the game ships as code alone: sky, sun and clouds, fenced
// beds with soil that shows its moisture, five crops at five visible stages of growth,
// a gardener with a watering can, the season calendar, the seed and harvest inventories,
// and the night and year-end panels. Text that holds a number is rebuilt only when the
// number changes, so a frame allocates nothing.

import {
  CAN_CAPACITY, CROPS, DAYS_PER_SEASON, FIELD, FONT, LAYOUT, PALETTE, SEASONS,
  TOTAL_DAYS,
} from './config.js';
import { isInSeason, seasonOf, stageOf, TOOL_CAN } from './world.js';
import { canButtonRect, buyButtonRect, endDayRect, plotRect, seedCardRect, wellRect } from './geometry.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_NIGHT = 'night';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  const coinsLabel = cachedLabel('');
  const dayLabel = cachedLabel('Day ');
  const earnedLabel = cachedLabel('');
  const bestLabel = cachedLabel('Best year: ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function panel(x, y, w, h, fill) {
    roundRect(x, y, w, h, 12);
    context.fillStyle = fill || PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, TAU);
    context.fill();
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, TAU);
    context.fill();
  }

  function leaf(x, y, len, angle, color) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(len / 2, 0, len / 2, len / 4.2, 0, 0, TAU);
    context.fill();
    context.restore();
  }

  // ---- sky and scenery -------------------------------------------------------

  function drawSky(state) {
    const season = SEASONS[seasonOf(state.day)];
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, season.sky);
    grad.addColorStop(0.55, mixHex(season.sky, '#ffffff', 0.45));
    grad.addColorStop(1, '#e8f6d8');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun rides across the day.
    const sunX = lerp(90, FIELD.width - 90, Math.min(1, state.dayTime));
    const sunY = 66 - Math.sin(Math.min(1, state.dayTime) * Math.PI) * 34;
    context.save();
    context.globalAlpha = 0.9;
    circle(sunX, sunY, 30, '#ffd94d');
    circle(sunX, sunY, 22, '#ffe98a');
    context.restore();
    // Drifting clouds, placed from elapsed time so the scene lives.
    for (let i = 0; i < 3; i += 1) {
      const speed = 6 + i * 3;
      const cx = ((state.elapsed * speed + i * 430) % (FIELD.width + 260)) - 130;
      const cy = 44 + i * 26;
      context.fillStyle = 'rgba(255,255,255,0.85)';
      ellipse(cx, cy, 52, 15, 'rgba(255,255,255,0.85)');
      ellipse(cx + 34, cy + 4, 38, 12, 'rgba(255,255,255,0.85)');
      ellipse(cx - 36, cy + 5, 32, 11, 'rgba(255,255,255,0.85)');
    }
    // Rolling hills behind the garden.
    context.fillStyle = mixHex(PALETTE.grass, '#ffffff', 0.25);
    context.beginPath();
    context.moveTo(0, 120);
    context.quadraticCurveTo(320, 66, 640, 112);
    context.quadraticCurveTo(980, 152, 1280, 104);
    context.lineTo(1280, 190);
    context.lineTo(0, 190);
    context.closePath();
    context.fill();
    // Grass.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 180, FIELD.width, FIELD.height - 180);
    context.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const gx = (i * 137.5) % FIELD.width;
      const gy = 200 + ((i * 89) % 480);
      context.fillRect(gx, gy, 26, 4);
    }
  }

  function drawFence() {
    const y = LAYOUT.garden.y - 16;
    context.fillStyle = PALETTE.fence;
    context.fillRect(LAYOUT.garden.x - 8, y, LAYOUT.garden.width + 16, 8);
    for (let x = LAYOUT.garden.x; x < LAYOUT.garden.x + LAYOUT.garden.width; x += 86) {
      context.fillRect(x, y - 14, 10, 26);
      context.beginPath();
      context.moveTo(x, y - 14);
      context.lineTo(x + 5, y - 22);
      context.lineTo(x + 10, y - 14);
      context.closePath();
      context.fill();
    }
  }

  // ---- plants ----------------------------------------------------------------

  /** One crop plant, rooted at (cx, baseY), drawn at growth stage 0..4. */
  function drawPlant(cropIndex, stage, cx, baseY, t) {
    const crop = CROPS[cropIndex];
    const h = 12 + stage * 15;
    const sway = Math.sin(t * 1.6 + cx * 0.05) * (1 + stage * 0.6);
    context.save();
    context.translate(cx + sway * 0.4, baseY);
    if (cropIndex === 0) {
      // Pip Pea: a curling vine with tendrils and hanging pods.
      context.strokeStyle = crop.stem;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(6, -h * 0.6, -2, -h);
      context.stroke();
      leaf(-8, -h * 0.35, 16, -2.4, crop.leaf);
      leaf(8, -h * 0.55, 16, -0.7, crop.leaf);
      if (stage >= 2) leaf(0, -h * 0.75, 15, -1.8, crop.leaf);
      if (stage >= 3) {
        context.strokeStyle = crop.stem;
        context.lineWidth = 1.6;
        context.beginPath();
        context.arc(8, -h * 0.8, 5, -1.2, 1.8);
        context.stroke();
      }
      if (stage >= 4) {
        for (let i = 0; i < 3; i += 1) {
          const px = -14 + i * 13;
          const py = -h * 0.55 - (i % 2) * 8;
          roundRect(px, py, 9, 20, 4);
          context.fillStyle = crop.fruit;
          context.fill();
          context.fillStyle = '#6aa83c';
          context.fillRect(px + 3, py + 4, 2, 12);
        }
      }
    } else if (cropIndex === 1) {
      // Sunberry: a round bush, red berries when ripe.
      for (let i = -1; i <= 1; i += 1) {
        context.strokeStyle = crop.stem;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(0, 0);
        context.quadraticCurveTo(i * 8, -h * 0.5, i * 12, -h * (0.7 + (i === 0 ? 0.25 : 0)));
        context.stroke();
      }
      const r = 10 + stage * 6;
      ellipse(0, -h * 0.72, r + 6, r * 0.72, crop.leaf);
      ellipse(-r * 0.6, -h * 0.5, r * 0.6, r * 0.45, crop.leaf);
      ellipse(r * 0.6, -h * 0.5, r * 0.6, r * 0.45, crop.leaf);
      if (stage >= 3) {
        circle(-6, -h * 0.62, 3.4, '#c93338');
        circle(7, -h * 0.78, 3.4, '#c93338');
      }
      if (stage >= 4) {
        const berries = [[-12, -h * 0.7], [2, -h * 0.92], [12, -h * 0.62], [-2, -h * 0.55], [8, -h * 0.85]];
        for (const [bx, by] of berries) {
          circle(bx, by, 5, crop.fruit);
          circle(bx - 1.5, by - 1.5, 1.6, '#ff9a9e');
        }
      }
    } else if (cropIndex === 2) {
      // Golden Root: feathery tops, orange roots peeking from the soil when ripe.
      for (let i = -2; i <= 2; i += 1) {
        leaf(i * 5, -h * 0.45, 20, -1.57 + i * 0.35, i % 2 === 0 ? crop.leaf : '#6db35a');
      }
      if (stage >= 3) {
        ellipse(-8, -2, 8, 6, crop.fruit);
        ellipse(9, -3, 9, 6.5, crop.fruit);
      }
      if (stage >= 4) {
        ellipse(-10, -4, 11, 8, crop.fruit);
        ellipse(10, -5, 12, 8.5, crop.fruit);
        ellipse(0, -2, 9, 7, '#f7c65c');
      }
    } else if (cropIndex === 3) {
      // Moonmelon: broad lobed leaves on a sprawling vine, one pale melon when ripe.
      context.strokeStyle = crop.stem;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(18, -6, 26, -h * 0.4);
      context.stroke();
      leaf(-14, -h * 0.3, 26, -2.6, crop.leaf);
      leaf(4, -h * 0.55, 26, -0.5, crop.leaf);
      leaf(-4, -h * 0.8, 24, -1.9, crop.leaf);
      if (stage >= 2) leaf(16, -h * 0.35, 22, -0.9, '#3aa868');
      if (stage >= 4) {
        ellipse(16, -6, 20, 15, crop.fruit);
        context.strokeStyle = '#9db894';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(2, -12);
        context.quadraticCurveTo(16, -20, 30, -12);
        context.stroke();
        ellipse(12, -10, 5, 3, '#eef6e4');
      }
    } else {
      // Ember Squash: big leaves, a ribbed orange squash when ripe.
      leaf(-16, -h * 0.3, 30, -2.5, crop.leaf);
      leaf(14, -h * 0.45, 30, -0.6, crop.leaf);
      leaf(0, -h * 0.75, 28, -1.7, '#4d9e4d');
      if (stage >= 3) {
        ellipse(0, -4, 12, 8, '#d96a2b');
      }
      if (stage >= 4) {
        ellipse(0, -8, 22, 16, crop.fruit);
        context.strokeStyle = '#b34d1d';
        context.lineWidth = 1.6;
        for (const off of [-10, 0, 10]) {
          context.beginPath();
          context.moveTo(off, -22);
          context.quadraticCurveTo(off * 1.4, -8, off, 6);
          context.stroke();
        }
        context.strokeStyle = crop.stem;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(0, -22);
        context.quadraticCurveTo(4, -30, 10, -28);
        context.stroke();
      }
    }
    context.restore();
  }

  function drawWeed(cx, baseY, t) {
    context.save();
    context.translate(cx, baseY);
    context.fillStyle = '#7a8c4d';
    for (let i = -2; i <= 2; i += 1) {
      context.save();
      context.rotate(i * 0.35 + Math.sin(t * 2 + i) * 0.06);
      context.beginPath();
      context.moveTo(i * 7, 0);
      context.lineTo(i * 7 - 4, -22 - Math.abs(i) * -2);
      context.lineTo(i * 7 + 4, -22 - Math.abs(i) * -2);
      context.closePath();
      context.fill();
      context.restore();
    }
    context.restore();
  }

  function drawSparkle(x, y, t, size) {
    const s = size * (0.7 + 0.3 * Math.sin(t * 4 + x));
    context.save();
    context.translate(x, y);
    context.rotate(t * 0.8);
    context.fillStyle = 'rgba(255,236,140,0.95)';
    context.beginPath();
    context.moveTo(0, -s);
    context.quadraticCurveTo(s * 0.25, -s * 0.25, s, 0);
    context.quadraticCurveTo(s * 0.25, s * 0.25, 0, s);
    context.quadraticCurveTo(-s * 0.25, s * 0.25, -s, 0);
    context.quadraticCurveTo(-s * 0.25, -s * 0.25, 0, -s);
    context.fill();
    context.restore();
  }

  // ---- the watering can, in hand ---------------------------------------------

  /** A watering can, tilted as if pouring, at (x, y). `pour` draws the falling drops. */
  function drawCan(x, y, scale, pour, t) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.rotate(-0.12);
    // Body.
    roundRect(-22, -14, 44, 30, 8);
    context.fillStyle = '#5b8c5a';
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = '#3d633c';
    context.stroke();
    // Spout.
    context.strokeStyle = '#3d633c';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(-20, -6);
    context.quadraticCurveTo(-36, -12, -42, 2);
    context.stroke();
    circle(-43, 4, 6, '#7fb069');
    // Handle.
    context.lineWidth = 4;
    context.beginPath();
    context.arc(24, 2, 12, -1.2, 1.2);
    context.stroke();
    // Water inside the opening.
    ellipse(0, -13, 12, 3, PALETTE.water);
    context.restore();
    if (pour) {
      context.fillStyle = 'rgba(74,168,221,0.85)';
      for (let i = 0; i < 5; i += 1) {
        const dropY = y + 22 + ((t * 90 + i * 17) % 46);
        const dropX = x - 44 + Math.sin((t * 3 + i) * 2) * 3;
        ellipse(dropX, dropY, 2.6, 4.2, 'rgba(74,168,221,0.85)');
      }
    }
  }

  /** The gardener, standing by the well with the can in hand. */
  function drawGardener(x, y, t) {
    const bob = Math.sin(t * 2) * 1.5;
    context.save();
    context.translate(x, y + bob);
    // Legs and boots.
    context.fillStyle = '#5a4632';
    context.fillRect(-9, -16, 7, 16);
    context.fillRect(3, -16, 7, 16);
    context.fillStyle = '#6b4a2f';
    context.fillRect(-11, -3, 11, 5);
    context.fillRect(1, -3, 11, 5);
    // Apron body.
    roundRect(-13, -44, 26, 30, 8);
    context.fillStyle = '#3f7d5a';
    context.fill();
    // Arms reaching to the can.
    context.strokeStyle = '#f2c89b';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-10, -38);
    context.lineTo(16, -26);
    context.stroke();
    // Head and straw hat.
    circle(0, -52, 11, '#f2c89b');
    ellipse(0, -58, 19, 6, '#e8c96a');
    ellipse(0, -62, 10, 7, '#e8c96a');
    context.fillStyle = '#2e3a24';
    circle(-4, -53, 1.6, '#2e3a24');
    circle(4, -53, 1.6, '#2e3a24');
    context.restore();
    drawCan(x + 30, y - 22 + bob, 0.62, false, t);
  }

  // ---- garden ------------------------------------------------------------------

  function drawGarden(state, ui) {
    drawFence();
    const t = state.elapsed;
    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      const rect = plotRect(index);
      const wet = plot.moisture / 100;
      // Soil: dry soil is pale and cracked, wet soil dark and rich.
      roundRect(rect.x, rect.y, rect.width, rect.height, 10);
      context.fillStyle = mixHex(PALETTE.soilDry, PALETTE.soilDark, wet);
      context.fill();
      // Furrows.
      context.strokeStyle = 'rgba(0,0,0,0.18)';
      context.lineWidth = 3;
      for (let r = 1; r <= 2; r += 1) {
        const fy = rect.y + (rect.height * r) / 3;
        context.beginPath();
        context.moveTo(rect.x + 8, fy);
        context.lineTo(rect.x + rect.width - 8, fy);
        context.stroke();
      }
      if (wet < 0.35) {
        // Cracks in thirsty soil.
        context.strokeStyle = PALETTE.soilDryCrack;
        context.lineWidth = 1.6;
        context.beginPath();
        context.moveTo(rect.x + 30, rect.y + 26);
        context.lineTo(rect.x + 44, rect.y + 40);
        context.lineTo(rect.x + 38, rect.y + 56);
        context.moveTo(rect.x + rect.width - 46, rect.y + 70);
        context.lineTo(rect.x + rect.width - 30, rect.y + 84);
        context.stroke();
      }
      const cx = rect.x + rect.width / 2;
      const baseY = rect.y + rect.height - 22;
      if (plot.weed) {
        drawWeed(cx - 52, baseY, t);
        drawWeed(cx + 52, baseY, t);
      }
      if (plot.crop >= 0) {
        const stage = stageOf(plot);
        const pulse = 1 + plot.pulse * 0.12;
        context.save();
        context.translate(cx, baseY);
        context.scale(pulse, pulse);
        context.translate(-cx, -baseY);
        drawPlant(plot.crop, stage, cx - 42, baseY, t);
        drawPlant(plot.crop, stage, cx + 42, baseY, t);
        drawPlant(plot.crop, Math.max(0, stage - 1), cx, baseY + 6, t);
        context.restore();
        // READY means harvestable: only at full maturity (progress >= days).
        // Stage 4 starts at 80% growth, but harvest() needs 100% — showing
        // READY earlier told the player to click a bed that cannot be harvested.
        if (plot.progress >= CROPS[plot.crop].days) {
          drawSparkle(cx - 52, baseY - 62, t, 7);
          drawSparkle(cx + 56, baseY - 48, t, 5);
          context.save();
          context.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3);
          roundRect(rect.x, rect.y, rect.width, rect.height, 10);
          context.strokeStyle = '#ffd94d';
          context.lineWidth = 3;
          context.stroke();
          context.restore();
          text('READY', cx, rect.y + 18, 13, '#ffd94d', 'center', 'bold');
        }
      } else if (!plot.weed) {
        text('empty bed', cx, rect.y + rect.height / 2 + 5, 13, 'rgba(255,248,231,0.5)', 'center', 'italic');
      }
      // Moisture meter: three drops at the plot's foot.
      for (let d = 0; d < 3; d += 1) {
        const filled = plot.moisture > d * 34;
        circle(rect.x + 16 + d * 14, rect.y + rect.height - 10, 4.5, filled ? PALETTE.water : 'rgba(255,255,255,0.25)');
      }
      if (plot.weed) text('weed! click to pull', cx, rect.y + 18, 12, '#ffe9a8', 'center', 'bold');
      // Hover: gold frame, and the can pours when it is the tool in hand.
      if (ui.hoverPlot === index) {
        roundRect(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4, 12);
        context.strokeStyle = '#ffd94d';
        context.lineWidth = 3;
        context.stroke();
        if (state.tool === TOOL_CAN && ui.mouse.inside) {
          drawCan(ui.mouse.x - 6, ui.mouse.y - 48, 1.0, true, t);
        }
      }
    }
    // Butterflies over the beds.
    for (let i = 0; i < 2; i += 1) {
      const bx = LAYOUT.garden.x + 120 + ((t * (18 + i * 9) + i * 500) % (LAYOUT.garden.width - 240));
      const by = LAYOUT.garden.y + 40 + Math.sin(t * 1.3 + i * 2.4) * 26 + i * 60;
      const flap = Math.sin(t * 14 + i) * 0.7;
      context.save();
      context.translate(bx, by);
      context.fillStyle = i === 0 ? '#f2a93b' : '#e58bb1';
      context.beginPath();
      context.ellipse(-4, -flap * 3, 5, 7, -0.5, 0, TAU);
      context.ellipse(4, flap * 3, 5, 7, 0.5, 0, TAU);
      context.fill();
      context.restore();
    }
  }

  // ---- side panels ---------------------------------------------------------------

  function drawCalendar(state) {
    const cal = LAYOUT.calendar;
    const shownDay = Math.min(state.day, TOTAL_DAYS);
    panel(cal.x, cal.y, cal.width, cal.height);
    text("Season's Calendar", cal.x + 12, cal.y + 22, 15, PALETTE.ink, 'left', 'bold');
    const season = seasonOf(state.day);
    text(`${SEASONS[season].name} · Day ${shownDay} of ${TOTAL_DAYS}`, cal.x + 12, cal.y + 40, 12, PALETTE.muted, 'left');
    const cell = 19;
    const gridX = cal.x + 10;
    const gridY = cal.y + 48;
    for (let s = 0; s < SEASONS.length; s += 1) {
      text(SEASONS[s].short, gridX + 20, gridY + s * 24 + 14, 10, SEASONS[s].deep, 'right', 'bold');
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dayNum = s * DAYS_PER_SEASON + d + 1;
        const x = gridX + 24 + d * (cell + 2);
        const y = gridY + s * 24;
        roundRect(x, y, cell, cell, 5);
        context.fillStyle = dayNum === shownDay ? SEASONS[s].color : mixHex(SEASONS[s].color, '#ffffff', dayNum < shownDay ? 0.75 : 0.45);
        context.fill();
        if (dayNum === shownDay) {
          context.lineWidth = 2.5;
          context.strokeStyle = PALETTE.ink;
          context.stroke();
        }
        text(String(dayNum), x + cell / 2, y + 15, 11, dayNum === shownDay ? '#ffffff' : PALETTE.ink, 'center', dayNum === shownDay ? 'bold' : '');
      }
    }
    // What this season rewards, on one short line.
    const rewarded = CROPS.filter((crop) => crop.season === season);
    const names = rewarded.length > 0 ? rewarded.map((c) => c.name).join(' & ') : 'Pip Pea';
    text(`★ ${names} +50%`, cal.x + 12, cal.y + cal.height - 10, 11, '#a34d1d', 'left', 'bold');
  }

  function drawHarvestPanel(state) {
    const x = 14;
    const y = LAYOUT.calendar.y + LAYOUT.calendar.height + 12;
    const w = 196;
    const h = 528 - y + 12;
    panel(x, y, w, h);
    text('Harvest Basket', x + 12, y + 22, 15, PALETTE.ink, 'left', 'bold');
    let rowY = y + 48;
    for (let i = 0; i < CROPS.length; i += 1) {
      circle(x + 20, rowY - 4, 6, CROPS[i].fruit);
      text(CROPS[i].name, x + 32, rowY, 13, PALETTE.ink, 'left');
      text(`x${state.harvested[i]}`, x + w - 12, rowY, 13, PALETTE.muted, 'right', 'bold');
      rowY += 26;
    }
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x + 12, rowY + 2);
    context.lineTo(x + w - 12, rowY + 2);
    context.stroke();
    text('Harvested', x + 12, rowY + 26, 13, PALETTE.muted, 'left');
    text(`${state.harvestedTotal} crops`, x + w - 12, rowY + 26, 13, PALETTE.ink, 'right', 'bold');
    text('Earned this year', x + 12, rowY + 50, 13, PALETTE.muted, 'left');
    text(earnedLabel(`${state.earnedTotal}c`), x + w - 12, rowY + 50, 13, '#a34d1d', 'right', 'bold');
    text(`Goal: ${state.earnedTotal >= 300 ? 'reached!' : `${300 - state.earnedTotal}c to go`}`, x + 12, rowY + 74, 12, state.earnedTotal >= 300 ? '#3f7d2c' : PALETTE.muted, 'left', 'bold');
  }

  // ---- top bar and toolbar ---------------------------------------------------------

  function drawTopBar(state, best) {
    panel(14, 8, 1252, 46, 'rgba(255,248,231,0.96)');
    // Sprout mark.
    context.strokeStyle = '#3f7d2c';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(34, 44);
    context.quadraticCurveTo(34, 30, 34, 26);
    context.stroke();
    leaf(34, 30, 14, -2.3, '#5da83c');
    leaf(34, 30, 14, -0.8, '#7ec850');
    text('Sprout Hollow', 52, 36, 22, PALETTE.ink, 'left', 'bold');
    text('A Garden of Seasons', 234, 36, 13, PALETTE.muted, 'left', 'italic');
    const season = SEASONS[seasonOf(state.day)];
    text(dayLabel(`${Math.min(state.day, TOTAL_DAYS)} / ${TOTAL_DAYS} · ${season.name}`), 640, 36, 16, season.deep, 'center', 'bold');
    // Daylight track.
    const trackX = 760;
    context.fillStyle = '#e8dcc0';
    roundRect(trackX, 24, 120, 8, 4);
    context.fill();
    context.fillStyle = '#f2b63d';
    roundRect(trackX, 24, 120 * Math.min(1, state.dayTime), 8, 4);
    context.fill();
    circle(trackX + 120 * Math.min(1, state.dayTime), 28, 7, '#ffd94d');
    text(state.dayTime > 0.85 ? 'dusk' : state.dayTime > 0.5 ? 'afternoon' : 'morning', trackX + 60, 48, 10, PALETTE.muted, 'center');
    // Coins and goal.
    circle(920, 31, 11, '#f2b63d');
    circle(920, 31, 7, '#ffd94d');
    text('c', 920, 35, 12, '#8a6d1b', 'center', 'bold');
    text(coinsLabel(`${state.coins}c`), 938, 36, 18, PALETTE.ink, 'left', 'bold');
    context.fillStyle = '#e8dcc0';
    roundRect(1010, 22, 120, 14, 7);
    context.fill();
    context.fillStyle = '#7ec850';
    roundRect(1010, 22, 120 * Math.min(1, state.earnedTotal / 300), 14, 7);
    context.fill();
    text(`goal ${state.earnedTotal}/300c`, 1070, 48, 10, PALETTE.muted, 'center');
    text(bestLabel(best), 1240, 36, 11, PALETTE.muted, 'right');
  }

  /** A little stone well with a roof, for the toolbar's corner scene. */
  function drawWell(x, y) {
    context.fillStyle = '#8a6b4a';
    context.fillRect(x - 20, y - 34, 5, 34);
    context.fillRect(x + 15, y - 34, 5, 34);
    context.fillStyle = '#a34d1d';
    context.beginPath();
    context.moveTo(x - 28, y - 32);
    context.lineTo(x, y - 48);
    context.lineTo(x + 28, y - 32);
    context.closePath();
    context.fill();
    roundRect(x - 22, y - 14, 44, 16, 4);
    context.fillStyle = '#9a9a92';
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = '#6e6e66';
    context.stroke();
    ellipse(x, y - 14, 20, 5, '#5d5d55');
  }

  function drawToolbar(state, ui) {
    // The well and the watering can: the gardener and the well above, the can button below.
    const well = wellRect();
    panel(well.x, well.y, well.width, well.height);
    text('The Well', well.x + 12, well.y + 22, 14, PALETTE.ink, 'left', 'bold');
    drawGardener(well.x + 36, well.y + 92, state.elapsed);
    drawWell(well.x + 152, well.y + 92);
    const canBtn = canButtonRect();
    roundRect(canBtn.x, canBtn.y, canBtn.width, canBtn.height, 8);
    context.fillStyle = state.tool === TOOL_CAN ? '#cfe8c0' : '#eef3e4';
    context.fill();
    context.lineWidth = state.tool === TOOL_CAN ? 2.5 : 1.5;
    context.strokeStyle = state.tool === TOOL_CAN ? '#3f7d2c' : PALETTE.panelEdge;
    context.stroke();
    text('Watering Can', canBtn.x + 12, canBtn.y + 23, 11, PALETTE.ink, 'left', 'bold');
    text(state.tool === TOOL_CAN ? 'IN HAND' : 'take [W]', canBtn.x + canBtn.width - 12, canBtn.y + 23, 11, state.tool === TOOL_CAN ? '#3f7d2c' : PALETTE.muted, 'right', 'bold');
    // Water meter.
    context.fillStyle = '#dbe9f2';
    roundRect(well.x + 12, well.y + 144, well.width - 24, 8, 4);
    context.fill();
    context.fillStyle = PALETTE.water;
    roundRect(well.x + 12, well.y + 144, (well.width - 24) * (state.canWater / CAN_CAPACITY), 8, 4);
    context.fill();
    text(`water ${state.canWater}/${CAN_CAPACITY} · click the well to refill`, well.x + 12, well.y + 160, 10, PALETTE.muted, 'left');

    // Seed cards.
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const card = seedCardRect(i);
      const selected = state.tool !== TOOL_CAN && state.selectedSeed === i;
      panel(card.x, card.y, card.width, card.height, selected ? '#e6f3d8' : PALETTE.panel);
      if (selected) {
        roundRect(card.x - 2, card.y - 2, card.width + 4, card.height + 4, 14);
        context.strokeStyle = '#3f7d2c';
        context.lineWidth = 3;
        context.stroke();
      }
      circle(card.x + 20, card.y + 22, 9, crop.fruit);
      text(crop.name, card.x + 34, card.y + 26, 13, PALETTE.ink, 'left', 'bold');
      text(`[${i + 1}]`, card.x + card.width - 14, card.y + 26, 11, PALETTE.muted, 'right');
      text(`${crop.days} days to grow`, card.x + 12, card.y + 50, 12, PALETTE.muted, 'left');
      text(`sells ${crop.sellPrice}c each`, card.x + 12, card.y + 68, 12, PALETTE.muted, 'left');
      if (isInSeason(i, state.day)) text(`★ ${crop.seasonName} +50%`, card.x + 12, card.y + 86, 12, '#a34d1d', 'left', 'bold');
      else if (crop.season >= 0) text(`${crop.seasonName} crop · half speed`, card.x + 12, card.y + 86, 11, PALETTE.muted, 'left');
      else text(crop.blurb, card.x + 12, card.y + 86, 11, PALETTE.muted, 'left');
      // Seed count and the buy button.
      text(`seeds: ${state.seeds[i]}`, card.x + 12, card.y + 116, 13, PALETTE.ink, 'left', 'bold');
      const buy = buyButtonRect(i);
      roundRect(buy.x, buy.y, buy.width, buy.height, 7);
      context.fillStyle = state.coins >= crop.seedPrice ? '#f2b63d' : '#e0d8c4';
      context.fill();
      text(`+${crop.seedPrice}c`, buy.x + buy.width / 2, buy.y + 19, 11, '#5a4632', 'center', 'bold');
      text(selected ? 'planting — click a bed' : 'click card to pick', card.x + 12, card.y + 142, 11, selected ? '#3f7d2c' : PALETTE.muted, 'left', selected ? 'bold' : '');
    }

    // End Day.
    const end = endDayRect();
    roundRect(end.x, end.y, end.width, end.height, 12);
    context.fillStyle = '#3f5a7d';
    context.fill();
    context.fillStyle = '#ffd94d';
    circle(end.x + 34, end.y + 40, 14, '#ffd94d');
    context.fillStyle = '#3f5a7d';
    context.beginPath();
    context.moveTo(end.x + 26, end.y + 40);
    context.lineTo(end.x + 42, end.y + 40);
    context.lineTo(end.x + 34, end.y + 52);
    context.closePath();
    context.fill();
    text('End Day', end.x + 62, end.y + 46, 22, '#ffffff', 'left', 'bold');
    text('let the garden sleep', end.x + 62, end.y + 68, 12, '#c9d9e8', 'left');
    text('and grow overnight', end.x + 62, end.y + 84, 12, '#c9d9e8', 'left');
    text('Press Enter ⏎', end.x + end.width / 2, end.y + 122, 13, '#ffd94d', 'center', 'bold');
    text('or click here', end.x + end.width / 2, end.y + 142, 12, '#c9d9e8', 'center');
  }

  // ---- floating feedback ---------------------------------------------------------

  function drawFloaters(state) {
    for (const floater of state.floaters) {
      if (!floater.active) continue;
      context.save();
      context.globalAlpha = Math.min(1, floater.life);
      // A soft light halo first, so the words read over leaves and soil alike.
      context.font = `bold 15px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      context.lineWidth = 4;
      context.strokeStyle = 'rgba(255,248,231,0.9)';
      context.strokeText(floater.text, floater.x, floater.y);
      text(floater.text, floater.x, floater.y, 15, floater.color, 'center', 'bold');
      context.restore();
    }
  }

  // ---- panels ----------------------------------------------------------------------

  function drawCenterPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    panel(x, y, width, height, 'rgba(255,248,231,0.97)');
    text(title, FIELD.width / 2, y + 62, 40, accent || PALETTE.ink, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 108 + i * 30, 18, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 18, '#a34d1d', 'center', 'bold');
  }

  function drawTitle(state, best) {
    drawCenterPanel(
      'Sprout Hollow',
      [
        'A garden of four seasons, twelve beds, and one watering can.',
        'Plant seeds, keep the soil wet, pull the weeds, harvest at the right time —',
        'and earn 300 coins before Winter ends.',
        best > 0 ? `Best year so far: ${best} coins.` : '',
        'Keys: 1–5 pick a seed · W takes the can · Enter ends the day',
        'P pauses · M mutes · H help',
      ].filter((line) => line !== ''),
      'Press Space or click to start',
    );
  }

  function drawNight(state) {
    const report = state.report;
    const lines = [];
    if (report) {
      lines.push(`Day ${report.day} is done. ${report.grew} crop${report.grew === 1 ? '' : 's'} grew a stage${report.grew === 0 ? ' — the soil was thirsty' : ''}.`);
      if (report.wilted > 0) lines.push(`${report.wilted} crop${report.wilted === 1 ? '' : 's'} wilted in dry soil — water them!`);
      if (report.weeds > 0) lines.push(`${report.weeds} weed${report.weeds === 1 ? '' : 's'} sprouted overnight.`);
      lines.push(`You earned ${report.earned} coins today.`);
      if (report.seasonChanged) lines.push(`Tomorrow is ${report.seasonName} — new crops come into season.`);
      else lines.push(`Tomorrow is Day ${report.day + 1} of ${TOTAL_DAYS}.`);
    }
    drawCenterPanel('Night falls over the hollow', lines, 'Press Enter to greet the new day', '#3f5a7d');
  }

  function drawPaused() {
    drawCenterPanel('Paused', ['The garden waits for you.'], 'Press P to keep gardening');
  }

  function gradeFor(coins) {
    if (coins >= 300) return 'Verdant Legend';
    if (coins >= 200) return 'Master Gardener';
    if (coins >= 100) return 'Green Thumb';
    return 'Sprout';
  }

  function drawOver(state, best) {
    const lines = [
      `You earned ${state.earnedTotal} coins in ${TOTAL_DAYS} days — grade: ${gradeFor(state.earnedTotal)}.`,
      `Harvested ${state.harvestedTotal} crops from twelve beds.`,
      best > 0 ? `Best year: ${best} coins.` : '',
    ].filter((line) => line !== '');
    drawCenterPanel('The year is done!', lines, 'Press Space to plant a new year', '#a34d1d');
  }

  function drawHelp() {
    const lines = [
      '1–5 pick a seed · W takes the watering can · Q cycles tools',
      'Click a bed to plant, water, or harvest when READY',
      'Click a weed to pull it · click the well to refill the can',
      'Click +Nc on a seed card to buy another seed',
      'Enter ends the day — watered crops grow overnight, dry ones wilt',
      'In-season crops grow full speed and sell for +50%',
      'P pauses · M mutes the music · H closes this help',
    ];
    drawCenterPanel('How to garden', lines, '');
  }

  /** Paint one frame: the scene, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, ui) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawGarden(state, ui);
    drawCalendar(state);
    drawHarvestPanel(state);
    drawTopBar(state, best);
    drawToolbar(state, ui);
    drawFloaters(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_NIGHT) drawNight(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    if (ui.help) drawHelp();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
