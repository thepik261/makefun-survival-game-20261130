// The player: Wren the forager. Movement, the swing that chops, mines and fights,
// and eating. Nothing here draws or listens to keys; the loop hands it a plain
// input object {mx, my, swing, aimX, aimY, eat} and the world owns the state.
import { CREATURES, NEEDS, NODES, PLAYER, WORLD } from './config.js';
import { nearFire } from './craft.js';

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

/** Move the player, pushed out of trees and rocks, and kept inside the Vale. */
export function movePlayer(state, dt, mx, my) {
  const player = state.player;
  const speed = state.raining > 0 ? PLAYER.rainSpeed : PLAYER.speed;
  const length = Math.hypot(mx, my);
  if (length > 0) {
    player.x += (mx / length) * speed * dt;
    player.y += (my / length) * speed * dt;
    player.facing = angleTo(0, 0, mx, my);
    player.walking = true;
    player.walkPhase += dt * 11;
  } else {
    player.walking = false;
  }
  player.x = Math.min(WORLD.width - 30, Math.max(30, player.x));
  player.y = Math.min(WORLD.height - 30, Math.max(30, player.y));
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const dx = player.x - node.x;
    const dy = player.y - node.y;
    const min = NODES[node.kind].radius * 0.7 + PLAYER.radius;
    const dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < min) {
      player.x = node.x + (dx / dist) * min;
      player.y = node.y + (dy / dist) * min;
    }
  }
}

/** One swing: harvest the nearest node inside the arc, or hurt creatures in it. */
export function swingAt(state, aimX, aimY) {
  const player = state.player;
  if (player.swingTimer > 0) return;
  player.swingTimer = PLAYER.swingCooldown;
  player.swingAngle = angleTo(player.x, player.y, aimX, aimY);
  player.facing = player.swingAngle;
  const range = state.gear.spear ? PLAYER.swingRange + 34 : PLAYER.swingRange;
  const damage = state.gear.spear ? PLAYER.hatchetDamage + 1 : PLAYER.hatchetDamage;
  let hitSomething = false;

  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const dx = node.x - player.x;
    const dy = node.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < range + NODES[node.kind].radius && angleDiff(angleTo(player.x, player.y, node.x, node.y), player.swingAngle) < PLAYER.swingArc) {
      node.amount -= 1;
      const gives = NODES[node.kind].gives;
      state.inv[gives] += 1;
      state.gathered += 1;
      state.addFloat(node.x, node.y - 24, `+1 ${gives}`, '#f2ead8');
      hitSomething = true;
      if (node.amount === 0) {
        state.addFloat(node.x, node.y - 44, node.kind === 'tree' ? 'Tree felled' : node.kind === 'bush' ? 'Bush picked clean' : 'Vein spent', '#d8b25c');
        state.regrow.push({ kind: node.kind, timer: 18 + Math.random() * 8 });
      }
      break;
    }
  }
  if (hitSomething) return;

  for (const creature of state.creatures) {
    if (creature.hp <= 0) continue;
    const dx = creature.x - player.x;
    const dy = creature.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < range + 20 && angleDiff(angleTo(player.x, player.y, creature.x, creature.y), player.swingAngle) < PLAYER.swingArc) {
      creature.hp -= damage;
      creature.flash = 0.18;
      creature.x += (dx / (dist || 1)) * 26;
      creature.y += (dy / (dist || 1)) * 26;
      state.addFloat(creature.x, creature.y - 26, `-${damage}`, '#ff8a7a');
      if (creature.hp <= 0) killCreature(state, creature);
      hitSomething = true;
    }
  }
  if (!hitSomething) state.addFloat(player.x + Math.cos(player.swingAngle) * 52, player.y + Math.sin(player.swingAngle) * 52, 'whiff', '#8b93a3');
}

function killCreature(state, creature) {
  state.kills += 1;
  state.score += CREATURES[creature.kind].score;
  if (creature.kind === 'deer') {
    state.inv.berry += 3;
    state.addToast('Moss deer down — 3 berries foraged from its cache.');
    state.addFloat(creature.x, creature.y - 30, '+3 berry', '#d94f5c');
  } else if (creature.kind === 'bat') {
    if (Math.random() < 0.5) {
      state.inv.flint += 1;
      state.addFloat(creature.x, creature.y - 30, '+1 flint', '#b9b9c4');
    }
    state.addToast('Spore bat driven off.');
  } else {
    state.addToast('Dusk wolf driven off — the Vale is a little safer.');
  }
}

/** Eat the best meal on hand: roast berries first, then raw berries. */
export function eatBerry(state) {
  if (state.inv.roast > 0) {
    state.inv.roast -= 1;
    state.hunger = Math.min(100, state.hunger + NEEDS.roastFood);
    state.addToast('Roast berries — warm, filling, worth the fire.');
    return true;
  }
  if (state.inv.berry > 0) {
    state.inv.berry -= 1;
    state.hunger = Math.min(100, state.hunger + NEEDS.berryFood);
    state.addToast('Berries eaten — tart, but they keep you going.');
    return true;
  }
  state.addToast('Nothing to eat. Gather berries from the bushes.');
  return false;
}

/** Hunger drains; a full belly heals, an empty one hurts. Standing by a fire halves the drain. */
export function updateNeeds(state, dt) {
  const drain = nearFire(state, 130) ? NEEDS.hungerDrainByFire : NEEDS.hungerDrain;
  state.hunger = Math.max(0, state.hunger - drain * dt);
  if (state.hunger <= 0) {
    state.health = Math.max(0, state.health - NEEDS.starveDamage * dt);
    if (state.health <= 0) state.over = true;
  } else if (state.hunger > NEEDS.healHungerAbove && state.health < 100) {
    state.health = Math.min(100, state.health + NEEDS.healRate * dt);
  }
}
