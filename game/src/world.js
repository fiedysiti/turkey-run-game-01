// Gobble Dash — the game's rules and state, with no drawing and no browser in
// it: the turkey runs right while the farm scrolls left, jumping fences and
// hay bales, sliding under swinging cleavers, dodging falling knives and the
// oven, grabbing corn, while the farmer chases from behind. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.
import {
  ESCAPE_DISTANCE, FARMER, FIELD, KIND_CLEAVER, KIND_CORN, KIND_FEATHER,
  KIND_FENCE, KIND_HAY, KIND_KNIFE, KIND_OVEN, KIND_PIE, KIND_PIN,
  KIND_POT, KIND_PUMPKIN, LIVES, PLAYER, POOL_SIZE, PX_PER_METRE, SCORE,
  SPEED, STAGES,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_SPOTTED = 8;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** A forgiving hitbox: a few pixels shaved off each side so near-misses feel fair. */
function hitBox(entity, insetX, insetY) {
  return {
    x: entity.x + insetX,
    y: entity.y + insetY,
    width: entity.width - insetX * 2,
    height: entity.height - insetY * 2,
  };
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x,
    y: FIELD.groundY - PLAYER.height,
    vy: 0,
    grounded: true,
    sliding: false,
    invulnerable: 0,
    runPhase: 0,
  };
  const obstacles = [];
  const pickups = [];
  const particles = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, vy: 0, phase: 0 });
    pickups.push({ active: false, kind: KIND_CORN, x: 0, y: 0, width: 0, height: 0, phase: 0 });
  }
  for (let index = 0; index < POOL_SIZE; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' });
  }
  const state = {
    player,
    obstacles,
    pickups,
    particles,
    distance: 0,
    scrollX: 0,
    score: 0,
    bonus: 0,
    lives: LIVES,
    speed: SPEED.base,
    farmerGap: FARMER.startGap,
    stage: 0,
    stageName: STAGES[0].name,
    outcome: null,
    elapsed: 0,
    timeSinceHit: 99,
    speedBoost: 0,
    shake: 0,
    spotted: false,
    nextSpawnAt: 0,
    nextPickupAt: 0,
    dustTimer: 0,
    leafTimer: 0,
  };

  function reset() {
    player.x = PLAYER.x;
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.grounded = true;
    player.sliding = false;
    player.invulnerable = 0;
    player.runPhase = 0;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    for (const item of particles) item.active = false;
    state.distance = 0;
    state.scrollX = 0;
    state.score = 0;
    state.bonus = 0;
    state.lives = LIVES;
    state.speed = SPEED.base;
    state.farmerGap = FARMER.startGap;
    state.stage = 0;
    state.stageName = STAGES[0].name;
    state.outcome = null;
    state.elapsed = 0;
    state.timeSinceHit = 99;
    state.speedBoost = 0;
    state.shake = 0;
    state.spotted = false;
    state.nextSpawnAt = 700;
    state.nextPickupAt = 500;
    state.dustTimer = 0;
    state.leafTimer = 0;
  }

  function freeFrom(pool) {
    for (let index = 0; index < pool.length; index += 1) {
      if (!pool[index].active) return pool[index];
    }
    return null;
  }

  function burst(x, y, color, count, power) {
    for (let index = 0; index < count; index += 1) {
      const p = freeFrom(particles);
      if (p === null) return;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = (random() - 0.5) * power;
      p.vy = -random() * power * 0.8;
      p.maxLife = 0.4 + random() * 0.4;
      p.life = p.maxLife;
      p.size = 2 + random() * 4;
      p.color = color;
    }
  }

  function stageFor(distance) {
    for (let index = STAGES.length - 1; index >= 0; index -= 1) {
      if (distance >= STAGES[index].from) return index;
    }
    return 0;
  }

  /** Pick the next obstacle for the current stage: farmyard is fences and pumpkins, the barn adds cleavers and pins, the kitchen adds ovens and pots. */
  function pickObstacleKind() {
    const roll = random();
    if (state.stage === 0) {
      if (roll < 0.34) return KIND_FENCE;
      if (roll < 0.62) return KIND_PUMPKIN;
      if (roll < 0.82) return KIND_HAY;
      return KIND_KNIFE;
    }
    if (state.stage === 1) {
      if (roll < 0.22) return KIND_FENCE;
      if (roll < 0.42) return KIND_HAY;
      if (roll < 0.58) return KIND_CLEAVER;
      if (roll < 0.74) return KIND_PIN;
      if (roll < 0.88) return KIND_PUMPKIN;
      return KIND_KNIFE;
    }
    if (roll < 0.26) return KIND_OVEN;
    if (roll < 0.46) return KIND_CLEAVER;
    if (roll < 0.62) return KIND_POT;
    if (roll < 0.78) return KIND_KNIFE;
    if (roll < 0.9) return KIND_HAY;
    return KIND_PIN;
  }

  function spawnObstacle() {
    const item = freeFrom(obstacles);
    if (item === null) return;
    const kind = pickObstacleKind();
    item.active = true;
    item.kind = kind;
    item.phase = random() * Math.PI * 2;
    item.vy = 0;
    const startX = FIELD.width + 60 + random() * 120;
    if (kind === KIND_FENCE) {
      item.width = 26; item.height = 92;
      item.x = startX; item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_HAY) {
      item.width = 96; item.height = 84;
      item.x = startX; item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_PUMPKIN) {
      item.width = 74; item.height = 52;
      item.x = startX; item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_CLEAVER) {
      // Hangs from a beam and swings: slide under it while its blade is high.
      item.width = 26; item.height = 90;
      item.x = startX; item.y = 440;
    } else if (kind === KIND_OVEN) {
      item.width = 150; item.height = 115;
      item.x = startX; item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_KNIFE) {
      // Falls from the sky onto a marked spot: sidestep it.
      item.width = 30; item.height = 64;
      item.x = PLAYER.minX + random() * (PLAYER.maxX - PLAYER.minX);
      item.y = -item.height;
      item.vy = 60;
    } else if (kind === KIND_POT) {
      item.width = 62; item.height = 72;
      item.x = startX; item.y = FIELD.groundY - item.height;
    } else {
      // KIND_PIN: a rolling pin that rolls back toward the turkey, faster than the scroll.
      item.width = 70; item.height = 26;
      item.x = startX; item.y = FIELD.groundY - item.height;
    }
  }

  function spawnPickupArc() {
    // Three corn cobs in a little arc the turkey jumps through.
    const baseX = FIELD.width + 80 + random() * 200;
    const arcHigh = random() < 0.5;
    for (let index = 0; index < 3; index += 1) {
      const item = freeFrom(pickups);
      if (item === null) return;
      item.active = true;
      item.kind = KIND_CORN;
      item.width = 26;
      item.height = 26;
      item.x = baseX + index * 44;
      item.y = arcHigh ? FIELD.groundY - 190 + Math.abs(index - 1) * 44 : FIELD.groundY - 40;
      item.phase = random() * Math.PI * 2;
    }
  }

  function spawnRarePickup() {
    const item = freeFrom(pickups);
    if (item === null) return;
    const roll = random();
    item.active = true;
    item.x = FIELD.width + 80;
    item.phase = 0;
    if (roll < 0.6) {
      item.kind = KIND_FEATHER;
      item.width = 30;
      item.height = 30;
      item.y = FIELD.groundY - 230;
    } else {
      item.kind = KIND_PIE;
      item.width = 34;
      item.height = 28;
      item.y = FIELD.groundY - 34;
    }
  }

  function playerBox() {
    const height = player.sliding ? PLAYER.slideHeight : PLAYER.height;
    return { x: player.x, y: player.y + PLAYER.height - height, width: PLAYER.width, height };
  }

  function hurtTurkey(events) {
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitLoss);
    state.timeSinceHit = 0;
    state.shake = 0.35;
    burst(player.x + PLAYER.width / 2, player.y + 20, '#e8a33c', 14, 260);
    burst(player.x + PLAYER.width / 2, player.y + 30, '#8a5230', 10, 200);
    if (state.lives <= 0 || state.farmerGap <= 0) {
      state.outcome = 'caught';
      return events | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  /**
   * Jump the world forward to a distance, clearing hazards, so a screenshot
   * can stage the kitchen or the final stretch without playing the whole run.
   */
  function seek(distance) {
    state.scrollX = distance * PX_PER_METRE;
    state.distance = distance;
    state.stage = stageFor(distance);
    state.stageName = STAGES[state.stage].name;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    state.nextSpawnAt = state.scrollX + 500;
    state.nextPickupAt = state.scrollX + 900;
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.grounded = true;
    player.sliding = false;
  }

  /**
   * One fixed step. `input` is { direction, jump, slide }: direction -1/0/1,
   * jump true only on the frame it is pressed, slide true while held down.
   * With `harmless` set (the title screen's backdrop) the turkey runs and
   * the world scrolls, but nothing spawns and nothing can hurt it.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.timeSinceHit += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (state.speedBoost > 0) state.speedBoost = Math.max(0, state.speedBoost - dt);

    const boost = state.speedBoost > 0 ? 1.25 : 1;
    state.speed = Math.min(SPEED.max, SPEED.base + state.distance * SPEED.perMetre) * boost;
    state.scrollX += state.speed * dt;
    state.distance = state.scrollX / PX_PER_METRE;
    const stage = stageFor(state.distance);
    if (stage !== state.stage) {
      state.stage = stage;
      state.stageName = STAGES[stage].name;
    }
    if (!harmless) state.score = Math.floor(state.distance) * SCORE.metre + state.bonus;

    // The farmer gains on every stumble and falls back on every clean stretch.
    if (!harmless) {
      if (state.timeSinceHit > 5 && state.farmerGap < FARMER.recoverCap) {
        state.farmerGap = Math.min(FARMER.recoverCap, state.farmerGap + FARMER.recoverPerSecond * dt);
      }
      const spottedNow = state.farmerGap < FARMER.spottedBelow;
      if (spottedNow && !state.spotted) events |= EVENT_SPOTTED;
      state.spotted = spottedNow;
    }

    // Turkey physics: run, jump with a little air control, slide low, slam down from the air.
    player.x = Math.min(PLAYER.maxX, Math.max(PLAYER.minX, player.x + input.direction * PLAYER.runSpeed * dt));
    if (input.jump && player.grounded) {
      player.vy = -PLAYER.jumpVelocity;
      player.grounded = false;
      player.sliding = false;
    } else if (input.slide && !player.grounded) {
      player.vy = Math.max(player.vy, 520);
    }
    player.sliding = Boolean(input.slide && player.grounded);
    player.vy += PLAYER.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= FIELD.groundY - PLAYER.height) {
      player.y = FIELD.groundY - PLAYER.height;
      player.vy = 0;
      player.grounded = true;
    }
    player.runPhase += dt * (player.grounded ? state.speed / 28 : 0);

    // Dust puffs at the turkey's feet while it runs.
    state.dustTimer -= dt;
    if (state.dustTimer <= 0 && player.grounded && !harmless) {
      const p = freeFrom(particles);
      if (p !== null) {
        p.active = true;
        p.x = player.x + 8;
        p.y = FIELD.groundY - 4;
        p.vx = -40 - random() * 40;
        p.vy = -20 - random() * 30;
        p.maxLife = 0.35;
        p.life = p.maxLife;
        p.size = 3 + random() * 3;
        p.color = '#d8b48a';
      }
      state.dustTimer = 0.12;
    }
    // Autumn leaves drifting through the farmyard and the woods.
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      const p = freeFrom(particles);
      if (p !== null) {
        p.active = true;
        p.x = FIELD.width + 20;
        p.y = 60 + random() * 300;
        p.vx = -60 - random() * 60;
        p.vy = 20 + random() * 30;
        p.maxLife = 4;
        p.life = p.maxLife;
        p.size = 4 + random() * 4;
        p.color = random() < 0.5 ? '#e8a33c' : '#c96f4a';
      }
      state.leafTimer = 0.5 + random() * 0.7;
    }

    if (!harmless) {
      // Spawn the next hazard and the next snack.
      if (state.scrollX >= state.nextSpawnAt) {
        spawnObstacle();
        state.nextSpawnAt = state.scrollX + 340 + random() * 300;
      }
      if (state.scrollX >= state.nextPickupAt) {
        if (random() < 0.72) spawnPickupArc();
        else spawnRarePickup();
        state.nextPickupAt = state.scrollX + 620 + random() * 700;
      }
      if (state.distance >= ESCAPE_DISTANCE) {
        state.outcome = 'escaped';
        return events | EVENT_OVER;
      }
    }

    // Move hazards and snacks with the scroll; knives fall, cleavers swing.
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE) {
        item.vy += 1400 * dt;
        item.y += item.vy * dt;
        item.x -= state.speed * 0.25 * dt;
        if (item.y >= FIELD.groundY - 6) {
          item.active = false;
          burst(item.x + 15, FIELD.groundY - 4, '#d8b48a', 6, 120);
        }
        continue;
      }
      item.x -= state.speed * dt;
      if (item.kind === KIND_PIN) item.x -= 180 * dt;
      if (item.kind === KIND_CLEAVER) item.phase += dt * 2.6;
      if (item.x + item.width < -80) item.active = false;
    }
    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      item.x -= state.speed * dt;
      item.phase += dt * 3;
      if (item.x + item.width < -40) item.active = false;
    }
    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
    }

    if (harmless) return events;

    // Collisions: hazards hurt, snacks feed.
    const box = hitBox(playerBox(), 8, 4);
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      let itemBox;
      if (item.kind === KIND_CLEAVER) {
        // The swinging blade: its height follows the swing, low when it hangs straight.
        // It never drops below y 580, so a sliding turkey (top 586) always clears it.
        const swing = Math.sin(item.phase);
        const top = 440 + swing * 50;
        itemBox = { x: item.x + 4, y: top, width: item.width - 8, height: 90 };
        item.y = top;
      } else {
        itemBox = hitBox(item, 6, 4);
      }
      if (!overlaps(box, itemBox)) continue;
      if (player.invulnerable > 0) {
        item.active = false;
        continue;
      }
      item.active = false;
      events = hurtTurkey(events);
      if (events & EVENT_OVER) return events;
      break;
    }
    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      if (!overlaps(box, hitBox(item, 2, 2))) continue;
      item.active = false;
      if (item.kind === KIND_CORN) {
        state.bonus += SCORE.corn;
        state.farmerGap = Math.min(FARMER.recoverCap, state.farmerGap + FARMER.cornGain);
        burst(item.x + 13, item.y + 13, '#f2c94c', 8, 160);
      } else if (item.kind === KIND_FEATHER) {
        state.bonus += SCORE.feather;
        player.invulnerable = 2.5;
        state.speedBoost = 3;
        burst(item.x + 15, item.y + 15, '#ffd700', 14, 240);
      } else {
        state.bonus += 25;
        state.lives = Math.min(LIVES, state.lives + 1);
        burst(item.x + 17, item.y + 14, '#ff8fa3', 10, 180);
      }
      state.score = Math.floor(state.distance) * SCORE.metre + state.bonus;
      events |= EVENT_PICKUP;
    }
    return events;
  }

  reset();
  return { state, reset, step, seek };
}
