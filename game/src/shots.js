// The screenshot scenes behind ?shot=day|night|craft. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest thing worth gathering, swing when close, build a
// campfire as soon as it can be afforded, eat when hungry), so the frame is what a
// short game really looks like and the same seed always grows the same Vale.
import { STEP } from './config.js';
import { craftRecipe } from './craft.js';
import { spawnCreature } from './creatures.js';
import { SCREEN_PLAY } from './render.js';

function nearestNode(state, kinds) {
  let best = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    if (kinds && !kinds.includes(node.kind)) continue;
    const dist = Math.hypot(node.x - state.player.x, node.y - state.player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = node;
    }
  }
  return { node: best, dist: bestDist };
}

function nearestCreature(state, kinds) {
  let best = null;
  let bestDist = Infinity;
  for (const creature of state.creatures) {
    if (creature.hp <= 0) continue;
    if (kinds && !kinds.includes(creature.kind)) continue;
    const dist = Math.hypot(creature.x - state.player.x, creature.y - state.player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = creature;
    }
  }
  return { creature: best, dist: bestDist };
}

/** One autopilot decision: where to walk, what to swing at, what to make. */
function autopilot(state) {
  const input = { mx: 0, my: 0, swing: false, aimX: state.player.x, aimY: state.player.y, craft: null, eat: false };
  const wolf = nearestCreature(state, ['wolf', 'bat']);
  if (wolf.creature && wolf.dist < 130) {
    input.aimX = wolf.creature.x;
    input.aimY = wolf.creature.y;
    if (wolf.dist < 110) input.swing = true;
    else {
      input.mx = (wolf.creature.x - state.player.x) / wolf.dist;
      input.my = (wolf.creature.y - state.player.y) / wolf.dist;
    }
    return input;
  }
  if (state.fires.length === 0 && state.inv.wood >= 5 && state.inv.stone >= 3) {
    input.craft = 'campfire';
    return input;
  }
  if (!state.gear.torch && state.inv.wood >= 2 && state.inv.flint >= 1) {
    input.craft = 'torch';
    return input;
  }
  if (state.hunger < 45 && (state.inv.berry > 0 || state.inv.roast > 0)) {
    input.eat = true;
    return input;
  }
  const found = nearestNode(state, null);
  if (found.node) {
    const dx = found.node.x - state.player.x;
    const dy = found.node.y - state.player.y;
    if (found.dist > 70) {
      input.mx = dx / found.dist;
      input.my = dy / found.dist;
    } else {
      input.aimX = found.node.x;
      input.aimY = found.node.y;
      input.swing = true;
    }
  }
  return input;
}

function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over || world.state.won) break;
    world.step(STEP, autopilot(world.state));
  }
}

/** A few steps with the player standing still, so staged creatures close in without the player wandering off. */
function idleSteps(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over || world.state.won) break;
    world.step(STEP, { mx: 0, my: 0, swing: false, aimX: world.state.player.x, aimY: world.state.player.y, craft: null, eat: false });
  }
}

/** Frame the shot: the player stands by the campfire, the fire in the same frame. */
function frameByFire(world) {
  const state = world.state;
  const fire = state.fires[0];
  if (fire) {
    state.player.x = fire.x - 110;
    state.player.y = fire.y + 50;
    state.player.facing = Math.atan2(fire.y - state.player.y, fire.x - state.player.x);
  }
}

/** Make sure the scene has what the screenshot must show, using the game's own craft. */
function guaranteeBase(world) {
  const state = world.state;
  if (state.inv.wood < 6) state.inv.wood = 6;
  if (state.inv.stone < 4) state.inv.stone = 4;
  if (state.inv.berry < 3) state.inv.berry = 3;
  if (state.inv.flint < 2) state.inv.flint = 2;
  if (state.fires.length === 0) craftRecipe(state, 'campfire');
  if (!state.gear.torch) craftRecipe(state, 'torch');
  state.player.x = Math.min(state.player.x, 1100);
  state.player.y = Math.min(state.player.y, 800);
}

/**
 * Set `world` to the named scene (day, night or craft; any other name is day) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'night') {
    simulate(world, 46);
    guaranteeBase(world);
    world.setTimeOfDay(0.8);
    world.state.raining = 0;
    frameByFire(world);
    // The night must show its teeth: wolves circling the firelight, bats overhead.
    // Spawned last, so the autopilot cannot kill them before the shutter.
    spawnCreature(world.state, 'wolf', 330);
    spawnCreature(world.state, 'wolf', 340);
    spawnCreature(world.state, 'bat', 300);
    spawnCreature(world.state, 'bat', 320);
    idleSteps(world, 0.8);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'craft') {
    simulate(world, 42);
    guaranteeBase(world);
    world.setTimeOfDay(0.58);
    world.state.craftOpen = true;
    world.state.raining = 0;
    frameByFire(world);
    spawnCreature(world.state, 'deer', 280);
    spawnCreature(world.state, 'wolf', 330);
    idleSteps(world, 0.5);
    return { screen: SCREEN_PLAY };
  }
  simulate(world, 50);
  guaranteeBase(world);
  world.setTimeOfDay(0.18);
  world.state.raining = 0;
  frameByFire(world);
  // A dusk wolf prowling the treeline and a deer grazing nearby: the cover shows
  // the threat and the life of the Vale in one frame.
  spawnCreature(world.state, 'wolf', 300);
  spawnCreature(world.state, 'deer', 300);
  idleSteps(world, 0.5);
  return { screen: SCREEN_PLAY };
}
