// The world: the Vale itself — its trees, rocks, berry bushes and flint, the pond,
// the day that turns into night, the rain that comes and goes, and the one step()
// that advances all of it. Drawing lives in render.js; rules live here.
import { CREATURES, DAY_LENGTH, DAYS_TO_WIN, NODES, PLAYER, WORLD } from './config.js';
import { movePlayer, swingAt, eatBerry, updateNeeds } from './player.js';
import { spawnCreature, updateCreatures } from './creatures.js';
import { craftRecipe } from './craft.js';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;

/** Day phase from the clock: 0–0.56 day, 0.56–0.66 dusk, 0.66–0.94 night, else dawn. */
export function phaseOf(time) {
  const t = time / DAY_LENGTH;
  if (t < 0.56) return 'day';
  if (t < 0.66) return 'dusk';
  if (t < 0.94) return 'night';
  return 'dawn';
}

/** How bright the world is, 1 in full day down to 0.22 in deep night. */
export function lightLevel(time) {
  const t = time / DAY_LENGTH;
  if (t < 0.5) return 1;
  if (t < 0.66) return 1 - ((t - 0.5) / 0.16) * 0.72;
  if (t < 0.9) return 0.28;
  if (t < 0.98) return 0.28 + ((t - 0.9) / 0.08) * 0.72;
  return 1;
}

const POND = { x: 1650, y: 1050, rx: 220, ry: 130 };

function scatter(random, count, margin, avoidPond) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = margin + random() * (WORLD.width - margin * 2);
    const y = margin + random() * (WORLD.height - margin * 2);
    if (avoidPond) {
      const px = (x - POND.x) / (POND.rx + 60);
      const py = (y - POND.y) / (POND.ry + 60);
      if (px * px + py * py < 1) continue;
    }
    if (Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) < 120) continue;
    let clear = true;
    for (const spot of spots) {
      if (Math.hypot(spot.x - x, spot.y - y) < 70) { clear = false; break; }
    }
    if (clear) spots.push({ x, y });
  }
  return spots;
}

export function createWorld(random) {
  const state = {
    time: 8, day: 1, phase: 'day',
    player: { x: WORLD.width / 2, y: WORLD.height / 2, facing: -Math.PI / 2, swingTimer: 0, swingAngle: 0, walkPhase: 0, walking: false, hurtFlash: 0 },
    nodes: [], creatures: [], fires: [], regrow: [],
    inv: { wood: 0, stone: 0, berry: 0, flint: 0, roast: 0 },
    gear: { torch: false, spear: false },
    health: 100, hunger: 100, score: 0, kills: 0, gathered: 0, built: 0,
    raining: 0, rainTimer: 14, wolfTimer: 20, batTimer: 6, deerTimer: 4,
    toasts: [], floats: [], elapsed: 0, over: false, won: false,
    addToast(text) {
      state.toasts.push({ text, t: 4.5 });
      if (state.toasts.length > 3) state.toasts.shift();
    },
    addFloat(x, y, text, color) {
      state.floats.push({ x, y, text, color, t: 1.1 });
      if (state.floats.length > 24) state.floats.shift();
    },
  };

  function reset() {
    state.time = 8;
    state.day = 1;
    state.phase = 'day';
    state.player.x = WORLD.width / 2;
    state.player.y = WORLD.height / 2;
    state.player.facing = -Math.PI / 2;
    state.player.swingTimer = 0;
    state.player.hurtFlash = 0;
    state.nodes = [];
    for (const spot of scatter(random, 26, 70, true)) state.nodes.push({ kind: 'tree', x: spot.x, y: spot.y, amount: NODES.tree.amount });
    for (const spot of scatter(random, 16, 70, true)) state.nodes.push({ kind: 'rock', x: spot.x, y: spot.y, amount: NODES.rock.amount });
    for (const spot of scatter(random, 14, 70, true)) state.nodes.push({ kind: 'bush', x: spot.x, y: spot.y, amount: NODES.bush.amount });
    for (const spot of scatter(random, 10, 70, true)) state.nodes.push({ kind: 'flint', x: spot.x, y: spot.y, amount: NODES.flint.amount });
    state.decor = [];
    for (let i = 0; i < 90; i += 1) {
      state.decor.push({ x: 40 + random() * (WORLD.width - 80), y: 40 + random() * (WORLD.height - 80), kind: random() < 0.6 ? 'flower' : 'tuft', shade: random() });
    }
    state.creatures = [];
    state.fires = [];
    state.regrow = [];
    state.inv = { wood: 0, stone: 0, berry: 0, flint: 0, roast: 0 };
    state.gear = { torch: false, spear: false };
    state.health = 100;
    state.hunger = 100;
    state.score = 0;
    state.kills = 0;
    state.gathered = 0;
    state.built = 0;
    state.raining = 0;
    state.rainTimer = 14;
    state.wolfTimer = 20;
    state.batTimer = 6;
    state.deerTimer = 4;
    state.toasts = [];
    state.floats = [];
    state.elapsed = 0;
    state.over = false;
    state.won = false;
    spawnCreature(state, 'deer', 420);
    spawnCreature(state, 'deer', 520);
  }

  function spawnWaves() {
    if (state.phase === 'night' || state.phase === 'dusk') {
      state.wolfTimer -= 1 / 60;
      if (state.wolfTimer <= 0) {
        state.wolfTimer = 16 + random() * 10;
        const wolves = state.creatures.filter((c) => c.kind === 'wolf').length;
        if (wolves < 3) spawnCreature(state, 'wolf', 620);
      }
      state.batTimer -= 1 / 60;
      if (state.batTimer <= 0) {
        state.batTimer = 9 + random() * 8;
        const bats = state.creatures.filter((c) => c.kind === 'bat').length;
        if (bats < 4) spawnCreature(state, 'bat', 560);
      }
    } else {
      state.deerTimer -= 1 / 60;
      if (state.deerTimer <= 0) {
        state.deerTimer = 22 + random() * 14;
        const deer = state.creatures.filter((c) => c.kind === 'deer').length;
        if (deer < 3) spawnCreature(state, 'deer', 600);
      }
      if (state.phase === 'day' && random() < 0.0004) spawnCreature(state, 'wolf', 700);
    }
  }

  function updateRain(dt) {
    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      if (state.raining > 0) {
        state.raining = 0;
        state.rainTimer = 24 + random() * 30;
      } else {
        state.raining = 1;
        state.rainTimer = 9 + random() * 12;
        state.addToast('Rain rolls in over the Vale.');
      }
    }
  }

  function regrowNodes(dt) {
    for (const item of state.regrow) item.timer -= dt;
    const done = state.regrow.filter((item) => item.timer <= 0);
    state.regrow = state.regrow.filter((item) => item.timer > 0);
    for (const item of done) {
      const spots = scatter(random, 1, 70, true);
      if (spots.length > 0) state.nodes.push({ kind: item.kind, x: spots[0].x, y: spots[0].y, amount: NODES[item.kind].amount });
    }
  }

  /**
   * One fixed step. `input` is {mx, my, swing, aimX, aimY, craft, eat} — the loop
   * builds it from keys and mouse, the screenshot autopilot builds it from the state.
   * Returns bit flags: EVENT_GATHER when something was picked up, EVENT_HIT when the
   * player was hurt, EVENT_OVER / EVENT_WIN when the run ends.
   */
  function step(dt, input) {
    let events = 0;
    if (state.over || state.won) return events;
    state.elapsed += dt;
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      if (state.day > DAYS_TO_WIN) {
        state.won = true;
        state.score += 500;
        return EVENT_WIN;
      }
      state.addToast(`Day ${state.day} — the Vale wakes again.`);
    }
    const nextPhase = phaseOf(state.time);
    if (nextPhase !== state.phase) {
      state.phase = nextPhase;
      if (nextPhase === 'dusk') state.addToast('Dusk — wolves stir. Get a fire lit.');
      if (nextPhase === 'night') state.addToast('Night falls. Stay in the light.');
      if (nextPhase === 'dawn') state.addToast('Dawn — you made it through the night.');
    }

    const healthBefore = state.health;
    movePlayer(state, dt, input.mx || 0, input.my || 0);
    if (state.player.swingTimer > 0) state.player.swingTimer -= dt;
    if (state.player.hurtFlash > 0) state.player.hurtFlash -= dt;
    if (input.swing) swingAt(state, input.aimX ?? state.player.x, input.aimY ?? state.player.y);
    if (input.craft) craftRecipe(state, input.craft);
    if (input.eat) eatBerry(state);
    updateNeeds(state, dt);
    updateCreatures(state, dt);
    spawnWaves();
    updateRain(dt);
    regrowNodes(dt);
    for (const fire of state.fires) fire.fuel = Math.max(0.4, fire.fuel - dt * 0.004);
    for (const toast of state.toasts) toast.t -= dt;
    state.toasts = state.toasts.filter((t) => t.t > 0);
    for (const f of state.floats) { f.t -= dt; f.y -= 22 * dt; }
    state.floats = state.floats.filter((f) => f.t > 0);
    if (state.health < healthBefore) events |= EVENT_HIT;
    if (state.over) events |= EVENT_OVER;
    return events;
  }

  /** Jump the clock (screenshot staging only): the world keeps its rules, only the sun moves. */
  function setTimeOfDay(fraction) {
    state.time = Math.max(0, Math.min(0.999, fraction)) * DAY_LENGTH;
    state.phase = phaseOf(state.time);
  }

  reset();
  return { state, reset, step, setTimeOfDay, pond: POND };
}
