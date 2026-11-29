// The Vale's creatures: dusk wolves that stalk at night, spore bats that own the
// dark, and moss deer that flee by day. Each one has a job — wolves punish a player
// with no fire, bats punish a player with no light, deer reward a player who hunts.
import { CREATURES, WORLD } from './config.js';
import { nearFire } from './craft.js';

export const KIND_WOLF = 'wolf';
export const KIND_BAT = 'bat';
export const KIND_DEER = 'deer';

/** Spawn one creature of `kind` at a random spot `dist` from the player, inside the Vale. */
export function spawnCreature(state, kind, dist) {
  const angle = Math.random() * Math.PI * 2;
  const x = Math.min(WORLD.width - 40, Math.max(40, state.player.x + Math.cos(angle) * dist));
  const y = Math.min(WORLD.height - 40, Math.max(40, state.player.y + Math.sin(angle) * dist));
  state.creatures.push({
    kind, x, y, hp: CREATURES[kind].hp, facing: angle, walkPhase: Math.random() * 6,
    attackTimer: 0, wanderTimer: 0, tx: x, ty: y, flash: 0, wobble: Math.random() * Math.PI * 2,
  });
}

function moveToward(creature, tx, ty, speed, dt) {
  const dx = tx - creature.x;
  const dy = ty - creature.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return dist;
  creature.x += (dx / dist) * speed * dt;
  creature.y += (dy / dist) * speed * dt;
  creature.facing = Math.atan2(dy, dx);
  creature.walkPhase += dt * 9;
  return dist - speed * dt;
}

function distanceToFire(state, x, y) {
  let best = Infinity;
  for (const fire of state.fires) {
    best = Math.min(best, Math.hypot(fire.x - x, fire.y - y));
  }
  return best;
}

/** One step of every creature. Returns nothing; bites set the player's health. */
export function updateCreatures(state, dt) {
  const player = state.player;
  const night = state.phase === 'night' || state.phase === 'dusk';
  for (const creature of state.creatures) {
    if (creature.hp <= 0) continue;
    if (creature.flash > 0) creature.flash -= dt;
    if (creature.attackTimer > 0) creature.attackTimer -= dt;
    const dx = player.x - creature.x;
    const dy = player.y - creature.y;
    const dist = Math.hypot(dx, dy);

    if (creature.kind === KIND_WOLF) {
      const fireDist = distanceToFire(state, creature.x, creature.y);
      const torchScare = state.gear.torch && dist < 170;
      if (fireDist < 170 || torchScare) {
        // Wolves will not cross firelight: circle the camp at a wary distance.
        const away = Math.atan2(creature.y - player.y, creature.x - player.x);
        creature.tx = player.x + Math.cos(away) * 240;
        creature.ty = player.y + Math.sin(away) * 240;
        moveToward(creature, creature.tx, creature.ty, CREATURES.wolf.speed * 0.7, dt);
      } else if (night || dist < 260) {
        const left = moveToward(creature, player.x, player.y, CREATURES.wolf.speed, dt);
        if (left < CREATURES.wolf.attackRange && creature.attackTimer <= 0) {
          creature.attackTimer = CREATURES.wolf.attackCooldown;
          hurtPlayer(state, CREATURES.wolf.damage, 'A dusk wolf bites — 16 health gone.');
        }
      } else {
        // By day, unwatched wolves wander the treeline.
        creature.wanderTimer -= dt;
        if (creature.wanderTimer <= 0) {
          creature.wanderTimer = 2 + Math.random() * 3;
          creature.tx = Math.min(WORLD.width - 40, Math.max(40, creature.x + (Math.random() - 0.5) * 300));
          creature.ty = Math.min(WORLD.height - 40, Math.max(40, creature.y + (Math.random() - 0.5) * 300));
        }
        moveToward(creature, creature.tx, creature.ty, CREATURES.wolf.speed * 0.45, dt);
      }
    } else if (creature.kind === KIND_BAT) {
      if (!night) {
        creature.hp = 0;
        continue;
      }
      creature.wobble += dt * 6;
      const wx = player.x + Math.sin(creature.wobble) * 60;
      const wy = player.y + Math.cos(creature.wobble * 0.7) * 40;
      const left = moveToward(creature, wx, wy, CREATURES.bat.speed, dt);
      if (left < CREATURES.bat.attackRange && creature.attackTimer <= 0 && !(state.gear.torch && dist < 150)) {
        creature.attackTimer = CREATURES.bat.attackCooldown;
        hurtPlayer(state, CREATURES.bat.damage, 'A spore bat nips — 8 health gone.');
      }
    } else {
      // Deer: graze, bolt from anything close, and never fight back.
      if (dist < 150) {
        const away = Math.atan2(creature.y - player.y, creature.x - player.x);
        creature.tx = creature.x + Math.cos(away) * 300;
        creature.ty = creature.y + Math.sin(away) * 300;
        moveToward(creature, creature.tx, creature.ty, CREATURES.deer.speed, dt);
      } else {
        creature.wanderTimer -= dt;
        if (creature.wanderTimer <= 0) {
          creature.wanderTimer = 3 + Math.random() * 4;
          creature.tx = Math.min(WORLD.width - 40, Math.max(40, creature.x + (Math.random() - 0.5) * 240));
          creature.ty = Math.min(WORLD.height - 40, Math.max(40, creature.y + (Math.random() - 0.5) * 240));
        }
        moveToward(creature, creature.tx, creature.ty, CREATURES.deer.speed * 0.3, dt);
      }
    }
    creature.x = Math.min(WORLD.width - 30, Math.max(30, creature.x));
    creature.y = Math.min(WORLD.height - 30, Math.max(30, creature.y));
  }
  state.creatures = state.creatures.filter((c) => c.hp > 0);
}

function hurtPlayer(state, damage, message) {
  state.health = Math.max(0, state.health - damage);
  state.player.hurtFlash = 0.35;
  state.addToast(message);
  if (state.health <= 0) state.over = true;
}
