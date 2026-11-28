// Gobble Dash — drawing only: the world's state and the current screen in,
// pixels out. The 1280x720 playfield is scaled to fit the window and centred.
// Every sprite is drawn from flat shapes in an autumn palette — the turkey,
// the farmer, the barn, the kitchen and its oven — so the game needs no image
// files. Text that holds a number is rebuilt only when the number changes, so
// a frame allocates nothing.
import {
  FIELD, FONT, KIND_CLEAVER, KIND_CORN, KIND_FEATHER, KIND_FENCE, KIND_HAY,
  KIND_KNIFE, KIND_OVEN, KIND_PIE, KIND_PIN, KIND_POT, KIND_PUMPKIN, LIVES,
  PALETTE, STAGES,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines. */
const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const HEART_SIZE = 22;

function cachedLabel(prefix) {
  let value = -1;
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
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('');
  const stageLabel = cachedLabel('');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  let lastStage = -1;
  let stageFlash = 0;
  let stageChangedAt = 0;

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

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  // ---------- backgrounds ----------

  function drawSky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low autumn sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1050, 130, 54, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 125, 0.35)';
    context.beginPath();
    context.arc(1050, 130, 84, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds, parallax slow.
    context.fillStyle = PALETTE.cloud;
    for (let index = 0; index < 4; index += 1) {
      const cx = ((index * 360 - state.scrollX * 0.1) % 1500 + 1500) % 1500 - 110;
      const cy = 70 + index * 46;
      context.beginPath();
      context.ellipse(cx, cy, 74, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 8, 54, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHills(state) {
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      const hillX = x + state.scrollX * 0.2;
      context.lineTo(x, FIELD.groundY - 90 - Math.sin(hillX * 0.004) * 40);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // A line of bare trees on the near hill.
    context.fillStyle = PALETTE.hillNear;
    for (let index = 0; index < 9; index += 1) {
      const tx = ((index * 173 - state.scrollX * 0.35) % 1400 + 1400) % 1400 - 60;
      const ty = FIELD.groundY - 78 - Math.sin((tx + state.scrollX * 0.2) * 0.004) * 40;
      context.fillRect(tx, ty - 52, 7, 56);
      context.beginPath();
      context.arc(tx + 3, ty - 58, 22, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFarmyard(state) {
    // A red barn sliding past in the middle distance, then a fence line.
    const barnX = 700 - ((state.scrollX * 0.5) % 1600);
    context.fillStyle = PALETTE.barnRed;
    context.fillRect(barnX, FIELD.groundY - 190, 220, 190);
    context.fillStyle = PALETTE.barnDark;
    context.beginPath();
    context.moveTo(barnX - 14, FIELD.groundY - 190);
    context.lineTo(barnX + 110, FIELD.groundY - 260);
    context.lineTo(barnX + 234, FIELD.groundY - 190);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.woodLight;
    context.fillRect(barnX + 82, FIELD.groundY - 110, 56, 110);
    context.fillStyle = PALETTE.cloud;
    context.beginPath();
    context.arc(barnX + 110, FIELD.groundY - 220, 26, 0, Math.PI * 2);
    context.fill();
    // Fence posts marching past at ground level.
    context.fillStyle = PALETTE.wood;
    for (let x = -((state.scrollX * 1) % 96); x < FIELD.width + 96; x += 96) {
      context.fillRect(x, FIELD.groundY - 46, 10, 46);
    }
    context.fillRect(0, FIELD.groundY - 40, FIELD.width, 7);
    context.fillRect(0, FIELD.groundY - 22, FIELD.width, 7);
  }

  function drawBarnInterior(state) {
    // Inside the barn: wooden plank walls, a hayloft beam and hanging lanterns.
    context.fillStyle = PALETTE.wood;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = PALETTE.woodLight;
    for (let x = 0; x < FIELD.width; x += 64) {
      context.fillRect(x, 0, 4, FIELD.groundY);
    }
    context.fillStyle = PALETTE.barnDark;
    context.fillRect(0, 120, FIELD.width, 18);
    // Hanging lanterns swaying gently.
    for (let index = 0; index < 3; index += 1) {
      const lx = 260 + index * 380 - ((state.scrollX * 0.4) % 380);
      const sway = Math.sin(state.elapsed * 1.4 + index) * 8;
      context.strokeStyle = PALETTE.woodLight;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(lx, 138);
      context.lineTo(lx + sway, 190);
      context.stroke();
      context.fillStyle = PALETTE.ovenGlow;
      context.beginPath();
      context.arc(lx + sway, 200, 16, 0, Math.PI * 2);
      context.fill();
    }
    // Hay bales stacked at the back.
    context.fillStyle = '#d9a441';
    for (let index = 0; index < 5; index += 1) {
      const hx = 120 + index * 260 - ((state.scrollX * 0.6) % 260);
      context.beginPath();
      context.arc(hx, FIELD.groundY - 30, 42, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawKitchen(state) {
    // The kitchen: cream tiles, a window onto the yard, hanging pots.
    context.fillStyle = PALETTE.kitchenWall;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = PALETTE.kitchenTile;
    for (let y = 0; y < FIELD.groundY; y += 56) {
      context.fillRect(0, y, FIELD.width, 3);
    }
    for (let x = 0; x < FIELD.width; x += 56) {
      context.fillRect(x, 0, 3, FIELD.groundY);
    }
    // Window with the autumn yard outside.
    const wx = 940 - ((state.scrollX * 0.3) % 1400);
    context.fillStyle = PALETTE.skyMid;
    context.fillRect(wx, 90, 220, 160);
    context.fillStyle = PALETTE.grass;
    context.fillRect(wx, 200, 220, 50);
    context.fillStyle = PALETTE.woodLight;
    context.fillRect(wx - 8, 82, 236, 10);
    context.fillRect(wx - 8, 250, 236, 10);
    context.fillRect(wx + 102, 82, 10, 178);
    // Hanging pots and pans.
    for (let index = 0; index < 4; index += 1) {
      const px = 120 + index * 150 - ((state.scrollX * 0.5) % 150);
      context.strokeStyle = PALETTE.wood;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(px, 0);
      context.lineTo(px, 60);
      context.stroke();
      context.fillStyle = '#5a5f6a';
      context.beginPath();
      context.arc(px, 84, 26, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    if (state.stage === 2) {
      // Kitchen floor: checker tiles instead of dirt.
      context.fillStyle = '#3a3f4a';
      for (let x = -((state.scrollX) % 80); x < FIELD.width; x += 80) {
        context.fillRect(x, FIELD.groundY + 30, 40, 40);
      }
    } else {
      context.fillStyle = PALETTE.grass;
      for (let x = -((state.scrollX) % 64); x < FIELD.width; x += 64) {
        context.beginPath();
        context.moveTo(x, FIELD.groundY);
        context.lineTo(x + 8, FIELD.groundY - 14);
        context.lineTo(x + 16, FIELD.groundY);
        context.closePath();
        context.fill();
      }
    }
  }

  // ---------- sprites ----------

  /** The turkey, running, jumping or sliding: tail fan, flapping wing, waddling legs. */
  function drawTurkey(player, state) {
    const cx = player.x + PLAYER_WIDTH / 2;
    const feet = player.y + PLAYER_HEIGHT;
    const run = player.runPhase;
    const airborne = !player.grounded;
    const sliding = player.sliding;
    const bodyY = feet - (sliding ? 22 : 34);
    const bob = player.grounded && !sliding ? Math.sin(run * 2) * 2 : 0;

    // Tail fan: five feathers fanning behind.
    for (let index = 0; index < 5; index += 1) {
      const angle = -0.9 + index * 0.45;
      const length = 46;
      const tx = cx - 18 + Math.cos(angle + Math.PI / 2) * length * 0.6;
      const ty = bodyY - 8 + Math.sin(angle + Math.PI / 2) * length * 0.6;
      context.strokeStyle = PALETTE.turkeyTail[index % PALETTE.turkeyTail.length];
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(cx - 16, bodyY - 6);
      context.lineTo(tx, ty);
      context.stroke();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, bodyY + bob, sliding ? 34 : 28, sliding ? 16 : 24, sliding ? -0.25 : 0, 0, Math.PI * 2);
    context.fill();
    // Wing, flapping with the run.
    const flap = airborne ? -0.9 : Math.sin(run * 2) * 0.35;
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 4, bodyY + 2 + bob, 16, 9, flap, 0, Math.PI * 2);
    context.fill();
    // Head, beak and wattle at the front.
    const headX = cx + (sliding ? 26 : 20);
    const headY = bodyY - (sliding ? 6 : 26) + bob;
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(headX, headY, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(headX + 8, headY - 2);
    context.lineTo(headX + 20, headY + 2);
    context.lineTo(headX + 8, headY + 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.arc(headX + 4, headY + 10, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1a1a1a';
    context.beginPath();
    context.arc(headX + 4, headY - 3, 2.5, 0, Math.PI * 2);
    context.fill();
    // Legs: alternating strides on the ground, tucked in the air.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    if (!airborne && !sliding) {
      const stride = Math.sin(run * 2) * 10;
      context.beginPath();
      context.moveTo(cx - 8, bodyY + 18);
      context.lineTo(cx - 8 + stride, feet);
      context.moveTo(cx + 8, bodyY + 18);
      context.lineTo(cx + 8 - stride, feet);
      context.stroke();
    }
  }

  const PLAYER_WIDTH = 56;
  const PLAYER_HEIGHT = 64;

  /** The farmer, closing in from the left when the gap runs low, pitchfork in hand. */
  function drawFarmer(state) {
    const gap = state.farmerGap;
    if (gap > 0.45) return;
    const fx = -90 + gap * 340;
    const feet = FIELD.groundY;
    const bob = Math.sin(state.elapsed * 10) * 3;
    // Legs.
    context.strokeStyle = '#3a2a1a';
    context.lineWidth = 7;
    const stride = Math.sin(state.elapsed * 10) * 12;
    context.beginPath();
    context.moveTo(fx + 30, feet - 60);
    context.lineTo(fx + 30 + stride, feet);
    context.moveTo(fx + 44, feet - 60);
    context.lineTo(fx + 44 - stride, feet);
    context.stroke();
    // Body in overalls and shirt.
    context.fillStyle = PALETTE.farmerShirt;
    roundRect(fx + 14, feet - 118 + bob, 52, 62, 10);
    context.fill();
    context.fillStyle = '#5a4a6a';
    context.fillRect(fx + 14, feet - 66 + bob, 52, 14);
    // Head, beard and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(fx + 40, feet - 134 + bob, 20, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerBeard;
    context.beginPath();
    context.arc(fx + 40, feet - 122 + bob, 14, 0, Math.PI);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(fx + 40, feet - 150 + bob, 34, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(fx + 26, feet - 168 + bob, 28, 20);
    // Pitchfork, raised and ready.
    context.strokeStyle = '#8a6a3a';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(fx + 66, feet - 40);
    context.lineTo(fx + 80, feet - 150 + bob);
    context.stroke();
    context.strokeStyle = '#dfe3ea';
    context.lineWidth = 3;
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.moveTo(fx + 80 + index * 7, feet - 150 + bob);
      context.lineTo(fx + 80 + index * 7, feet - 172 + bob);
      context.stroke();
    }
    // The shout when he is close enough to grab.
    if (gap < FARMER_SPOTTED) {
      text('!', fx + 40, feet - 196 + bob, 44, PALETTE.danger, 'center', true);
    }
  }

  const FARMER_SPOTTED = 0.25;

  function drawFence(item) {
    context.fillStyle = PALETTE.wood;
    context.fillRect(item.x, item.y, 8, item.height);
    context.fillRect(item.x + item.width - 8, item.y, 8, item.height);
    context.fillRect(item.x - 6, item.y + 14, item.width + 12, 9);
    context.fillRect(item.x - 6, item.y + 48, item.width + 12, 9);
  }

  function drawHay(item) {
    context.fillStyle = '#d9a441';
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b57f2a';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 3, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 6, 0, Math.PI * 2);
    context.stroke();
  }

  function drawPumpkin(item) {
    context.fillStyle = '#e8722a';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#c85a17';
    context.lineWidth = 3;
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.ellipse(item.x + item.width / 2 + index * 14, item.y + item.height / 2, 12, item.height / 2 - 4, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = '#6da34a';
    context.fillRect(item.x + item.width / 2 - 3, item.y - 8, 7, 12);
  }

  function drawCleaver(item) {
    // Rope from the beam above down to the blade; the blade hangs from it and
    // swings, spanning item.y..item.y+90 — the same box the world collides with.
    const cx = item.x + item.width / 2;
    context.strokeStyle = '#3a2a1a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(cx, 0);
    context.lineTo(cx, item.y);
    context.stroke();
    const swing = Math.sin(item.phase) * 0.45;
    context.save();
    context.translate(cx, item.y);
    context.rotate(swing);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-5, 0, 10, 22);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-16, 20);
    context.lineTo(16, 20);
    context.lineTo(10, 88);
    context.lineTo(-10, 88);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawOven(item, state) {
    const flicker = Math.sin(state.elapsed * 9 + item.x * 0.01) * 0.5 + 0.5;
    // Heat glow on the floor.
    context.fillStyle = `rgba(255, 123, 47, ${0.18 + flicker * 0.12})`;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, FIELD.groundY + 6, item.width * 0.75, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ovenBody;
    roundRect(item.x, item.y, item.width, item.height, 8);
    context.fill();
    context.fillStyle = '#23262e';
    context.fillRect(item.x + 8, item.y + 8, item.width - 16, 14);
    // The oven window: fire inside, and the door the turkey must clear.
    context.fillStyle = '#1a1c22';
    roundRect(item.x + 18, item.y + 34, item.width - 36, 56, 6);
    context.fill();
    context.fillStyle = PALETTE.ovenFire;
    context.beginPath();
    context.moveTo(item.x + 30, item.y + 84);
    context.quadraticCurveTo(item.x + 44, item.y + 44 + flicker * 8, item.x + 58, item.y + 84);
    context.quadraticCurveTo(item.x + 78, item.y + 52 + flicker * 10, item.x + 96, item.y + 84);
    context.quadraticCurveTo(item.x + 116, item.y + 48 + flicker * 8, item.x + 132, item.y + 84);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ovenGlow;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + 72, 8 + flicker * 3, 0, Math.PI * 2);
    context.fill();
  }

  function drawKnife(item) {
    // A shadow on the ground marks where it will land: the fair warning.
    const heightAbove = Math.max(0, FIELD.groundY - (item.y + item.height));
    const alpha = Math.max(0.12, 0.4 - heightAbove / 1400);
    context.fillStyle = `rgba(30, 18, 8, ${alpha})`;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, FIELD.groundY + 4, 22, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(0.6);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-4, -item.height / 2, 8, 18);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-13, -item.height / 2 + 16);
    context.lineTo(13, -item.height / 2 + 16);
    context.lineTo(0, item.height / 2);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawPot(item) {
    context.fillStyle = '#4a4f5a';
    roundRect(item.x, item.y + 8, item.width, item.height - 8, 10);
    context.fill();
    context.fillStyle = '#33373f';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + 10, item.width / 2, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#6a6f7a';
    context.fillRect(item.x - 8, item.y + 22, 10, 8);
    context.fillRect(item.x + item.width - 2, item.y + 22, 10, 8);
    // Steam.
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.lineWidth = 3;
    const wobble = Math.sin(item.x * 0.05) * 4;
    context.beginPath();
    context.moveTo(item.x + item.width / 2 + wobble, item.y);
    context.quadraticCurveTo(item.x + item.width / 2 + 8 + wobble, item.y - 16, item.x + item.width / 2 + wobble, item.y - 28);
    context.stroke();
  }

  function drawPin(item, state) {
    const rotation = state.scrollX * 0.02;
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(rotation % (Math.PI * 2));
    context.fillStyle = PALETTE.woodLight;
    roundRect(-item.width / 2, -item.height / 2, item.width, item.height, 12);
    context.fill();
    context.fillStyle = PALETTE.wood;
    context.fillRect(-item.width / 2 - 10, -4, 10, 8);
    context.fillRect(item.width / 2, -4, 10, 8);
    context.restore();
  }

  function drawObstacle(item, state) {
    if (item.kind === KIND_FENCE) drawFence(item);
    else if (item.kind === KIND_HAY) drawHay(item);
    else if (item.kind === KIND_PUMPKIN) drawPumpkin(item);
    else if (item.kind === KIND_CLEAVER) drawCleaver(item);
    else if (item.kind === KIND_OVEN) drawOven(item, state);
    else if (item.kind === KIND_KNIFE) drawKnife(item);
    else if (item.kind === KIND_POT) drawPot(item);
    else if (item.kind === KIND_PIN) drawPin(item, state);
  }

  function drawPickup(item, state) {
    const bob = Math.sin(item.phase) * 5;
    if (item.kind === KIND_CORN) {
      context.fillStyle = PALETTE.cornLeaf;
      context.beginPath();
      context.ellipse(item.x + 4, item.y + 18 + bob, 10, 5, -0.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2 + bob, 10, 14, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#d9a441';
      context.lineWidth = 1.5;
      for (let index = -1; index <= 1; index += 1) {
        context.beginPath();
        context.moveTo(item.x + item.width / 2 + index * 5, item.y + 4 + bob);
        context.lineTo(item.x + item.width / 2 + index * 5, item.y + 22 + bob);
        context.stroke();
      }
    } else if (item.kind === KIND_FEATHER) {
      const pulse = 0.6 + Math.sin(state.elapsed * 5) * 0.3;
      context.fillStyle = `rgba(255, 215, 0, ${pulse})`;
      context.beginPath();
      context.arc(item.x + 15, item.y + 15 + bob, 22, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.featherGold;
      context.beginPath();
      context.ellipse(item.x + 15, item.y + 15 + bob, 6, 14, 0.5, 0, Math.PI * 2);
      context.fill();
    } else if (item.kind === KIND_PIE) {
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.moveTo(item.x + 2, item.y + item.height);
      context.lineTo(item.x + item.width - 2, item.y + item.height);
      context.lineTo(item.x + item.width / 2, item.y + 2 + bob);
      context.closePath();
      context.fill();
      context.fillStyle = '#e8a33c';
      context.fillRect(item.x + 2, item.y + item.height - 8, item.width - 4, 6);
    }
  }

  function drawParticles(state) {
    for (let index = 0; index < state.particles.length; index += 1) {
      const p = state.particles[index];
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
  }

  function drawField(state) {
    if (state.stage === 2) {
      drawKitchen(state);
    } else {
      drawSky(state);
      drawHills(state);
      if (state.stage === 1) drawBarnInterior(state);
      else drawFarmyard(state);
    }
    drawGround(state);
    for (let index = 0; index < state.pickups.length; index += 1) {
      const item = state.pickups[index];
      if (item.active) drawPickup(item, state);
    }
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const item = state.obstacles[index];
      if (item.active) drawObstacle(item, state);
    }
    drawFarmer(state);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state);
    }
    drawParticles(state);
  }

  // ---------- HUD and panels ----------

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.heart : 'rgba(255, 255, 255, 0.25)';
    context.beginPath();
    context.moveTo(x, y + 6);
    context.bezierCurveTo(x, y, x + 6, y - 6, x + 11, y);
    context.bezierCurveTo(x + 16, y - 6, x + 22, y, x + 22, y + 6);
    context.bezierCurveTo(x + 22, y + 14, x + 11, y + 20, x + 11, y + 20);
    context.bezierCurveTo(x + 11, y + 20, x, y + 14, x, y + 6);
    context.closePath();
    context.fill();
  }

  function drawHud(state, best) {
    // Top bar: score and distance left, farmer meter centre, hearts and best right.
    context.fillStyle = PALETTE.panel;
    roundRect(12, 10, 330, 66, 12);
    context.fill();
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 26, 18, 26, PALETTE.text, 'left', true);
    text(`${Math.floor(state.distance)}m  ·  ${state.stageName}`, 26, 48, 18, PALETTE.muted, 'left');
    // Farmer meter.
    const meterX = FIELD.width / 2 - 130;
    context.fillStyle = PALETTE.panel;
    roundRect(meterX, 10, 260, 66, 12);
    context.fill();
    text('FARMER', meterX + 130, 16, 15, state.spotted ? PALETTE.danger : PALETTE.muted, 'center', true);
    context.fillStyle = 'rgba(255, 255, 255, 0.2)';
    roundRect(meterX + 16, 40, 228, 14, 7);
    context.fill();
    context.fillStyle = state.spotted ? PALETTE.danger : '#7fae4c';
    const gapWidth = Math.max(0, Math.min(1, state.farmerGap)) * 228;
    roundRect(meterX + 16, 40, gapWidth, 14, 7);
    context.fill();
    // Hearts and best.
    context.fillStyle = PALETTE.panel;
    roundRect(FIELD.width - 252, 10, 240, 66, 12);
    context.fill();
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(FIELD.width - 238 + life * 30, 24, life < state.lives);
    }
    text(bestLabel(best), FIELD.width - 26, 48, 18, PALETTE.muted, 'right');
    if (state.spotted) {
      const pulse = 0.6 + Math.sin(state.elapsed * 8) * 0.4;
      context.globalAlpha = pulse;
      text('SPOTTED! RUN!', FIELD.width / 2, 96, 30, PALETTE.danger, 'center', true);
      context.globalAlpha = 1;
    }
    if (stageFlash > 0) {
      context.globalAlpha = Math.min(1, stageFlash);
      text(state.stageName.toUpperCase(), FIELD.width / 2, 150, 44, PALETTE.text, 'center', true);
      context.globalAlpha = 1;
    }
    context.textBaseline = 'alphabetic';
    text('SPACE jump  ·  ↓ slide  ·  ← → move  ·  P pause  ·  M mute', 24, FIELD.height - 16, 15, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt, yTop) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = yTop === undefined ? (FIELD.height - height) / 2 : yTop;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center', true);
  }

  function drawTitle(state, best) {
    // Big comic title over the running turkey, instructions panel below it.
    context.textBaseline = 'alphabetic';
    text('GOBBLE', FIELD.width / 2, 118, 92, PALETTE.text, 'center', true);
    text('DASH', FIELD.width / 2, 200, 92, PALETTE.corn, 'center', true);
    text("The turkey's great escape from Thanksgiving dinner", FIELD.width / 2, 240, 24, PALETTE.text, 'center');
    drawPanel('How to run', [
      'SPACE / ↑ jump  ·  ↓ slide under the cleaver  ·  ← → sidestep the knives',
      'Grab corn (+10) and golden feathers (+50). Mind the oven in the kitchen!',
      `Run ${STAGES[2].to} m through the farmyard, the barn and the kitchen to reach the woods.`,
      bestLabel(best),
    ], 'Press Space or click to run', 258);
  }

  function drawOver(state, best) {
    if (state.outcome === 'escaped') {
      drawPanel('YOU ESCAPED!', [
        `The turkey made it to the woods — ${Math.floor(state.distance)} m, score ${state.score}.`,
        'Thanksgiving dinner will have to wait until next year.',
        bestLabel(best),
      ], 'Press Space or click to run again');
    } else {
      drawPanel('CAUGHT FOR DINNER', [
        `The farmer caught the turkey at ${Math.floor(state.distance)} m — score ${state.score}.`,
        'The oven was already warm. Better luck next Thanksgiving!',
        bestLabel(best),
      ], 'Press Space or click to try again');
    }
  }

  /** The woods the turkey escapes into: pines and fireflies over the field. */
  function drawWoods() {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, '#1e4a24');
    gradient.addColorStop(1, '#2a5a2e');
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = '#16381b';
    for (let index = 0; index < 8; index += 1) {
      const tx = index * 170 + 40;
      context.beginPath();
      context.moveTo(tx - 55, 260);
      context.lineTo(tx, 60);
      context.lineTo(tx + 55, 260);
      context.closePath();
      context.fill();
      context.fillRect(tx - 6, 260, 12, 30);
    }
    context.fillStyle = '#ffd97d';
    for (let index = 0; index < 12; index += 1) {
      const fx = (index * 211 + 60) % FIELD.width;
      const fy = 300 + ((index * 97) % 260);
      context.beginPath();
      context.arc(fx, fy, 3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#3a7a34';
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    // The stage banner fades on wall-clock time since the stage changed, so a
    // staged screenshot that paints slowly still settles instead of freezing
    // the banner on screen.
    if (state.stage !== lastStage) {
      lastStage = state.stage;
      stageChangedAt = performance.now();
    }
    stageFlash = Math.max(0, 1.6 - (performance.now() - stageChangedAt) / 1000);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#2a1a0c';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 40 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 30 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state);
    if (screen === SCREEN_OVER && state.outcome === 'escaped') drawWoods();
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits. The oven stays warm.'], 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      drawOver(state, best);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
