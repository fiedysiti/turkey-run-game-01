// Gobble Dash — the screenshot scenes behind ?shot=start|play|kitchen|escaped|caught.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (jump the fences, slide under the cleavers, sidestep the
// falling knives, chase the corn), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 14;
const KITCHEN_SECONDS = 7;
const ESCAPE_START = 1350;
const END_LIMIT_SECONDS = 600;

const JUMP_KINDS = new Set(['fence', 'hay', 'pumpkin', 'oven', 'pot', 'pin']);

/** The nearest hazard ahead of the turkey, or null when the road is clear. */
function nearestHazard(state) {
  let nearest = null;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active) continue;
    if (item.x + item.width < state.player.x) continue;
    if (nearest === null || item.x < nearest.x) nearest = item;
  }
  return nearest;
}

/** The nearest corn cob ahead, or null. */
function nearestCorn(state) {
  let nearest = null;
  for (let index = 0; index < state.pickups.length; index += 1) {
    const item = state.pickups[index];
    if (!item.active || item.kind !== 'corn') continue;
    if (item.x < state.player.x) continue;
    if (nearest === null || item.x < nearest.x) nearest = item;
  }
  return nearest;
}

/**
 * One autopilot decision: jump the ground hazards in time, slide under a low
 * cleaver blade, sidestep a falling knife, and drift toward the nearest corn
 * when the road is clear. `careful` looks further ahead and never takes a risk.
 */
function autopilot(state, careful) {
  const player = state.player;
  const speed = state.speed;
  const lookJump = careful ? 0.55 : 0.42;
  const hazard = nearestHazard(state);
  let jump = false;
  let slide = false;
  let direction = 0;

  // A falling knife outranks everything: sidestep early, before it is the
  // nearest hazard, while it is still high enough to walk away from.
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active || item.kind !== 'knife') continue;
    const knifeCentre = item.x + item.width / 2;
    const playerCentre = player.x + PLAYER.width / 2;
    if (Math.abs(knifeCentre - playerCentre) < 90 && item.y < FIELD.groundY - 60) {
      direction = knifeCentre > playerCentre ? -1 : 1;
      return { direction, jump: false, slide: false };
    }
  }

  if (hazard !== null) {
    const gap = hazard.x - (player.x + PLAYER.width);
    const secondsToReach = gap / speed;
    if (hazard.kind === 'knife') {
      // A knife lands where its shadow is: step away from its x.
      const knifeCentre = hazard.x + hazard.width / 2;
      const playerCentre = player.x + PLAYER.width / 2;
      if (Math.abs(knifeCentre - playerCentre) < 70 && hazard.y < FIELD.groundY - 200) {
        direction = knifeCentre > playerCentre ? -1 : 1;
      }
    } else if (hazard.kind === 'cleaver') {
      // Slide while the blade hangs low and the turkey is under it.
      const bladeBottom = hazard.y + 90;
      if (gap < 240 && bladeBottom > 500) slide = true;
      if (gap < 120 && bladeBottom > 470) slide = true;
    } else if (JUMP_KINDS.has(hazard.kind)) {
      if (secondsToReach < lookJump && secondsToReach > 0 && player.grounded) jump = true;
    }
  }
  if (!jump && !slide) {
    const corn = nearestCorn(state);
    if (corn !== null) {
      const centre = player.x + PLAYER.width / 2;
      const target = corn.x + corn.width / 2;
      if (target > centre + 10) direction = 1;
      else if (target < centre - 10) direction = -1;
    }
  }
  return { direction, jump, slide };
}

function playFor(world, seconds, careful) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    const input = autopilot(world.state, careful);
    if (world.step(STEP, input, false) & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playFor(world, PLAY_SECONDS, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'kitchen') {
    world.seek(1000);
    // Play until the oven is on screen (the kitchen's signature hazard) or
    // 12 seconds pass, so the frame shows the oven, not an empty kitchen.
    for (let index = 0; index < KITCHEN_SECONDS * 2 / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state, true), false) & EVENT_OVER) break;
      const ovenVisible = world.state.obstacles.some(
        (item) => item.active && item.kind === 'oven' && item.x > 200 && item.x < 1200,
      );
      if (ovenVisible) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'escaped') {
    world.seek(ESCAPE_START);
    playFor(world, 30, true);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'caught') {
    // A hurried player: short lookahead, so the farmer catches it.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state, false), false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    world.step(STEP, { direction: 0, jump: false, slide: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
