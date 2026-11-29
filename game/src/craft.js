// Crafting: the recipes that turn gathered things into answers for a danger.
// A torch lights the night and keeps bats off; a campfire is a warm circle wolves
// will not cross and the only place berries can be roasted; a spear hits harder
// and farther; roast berries are the meal that buys a whole night.
import { NODES } from './config.js';

export const RECIPES = [
  {
    id: 'torch', key: '1', name: 'Torch', cost: { wood: 2, flint: 1 },
    desc: 'Light for the night. Bats keep away.',
  },
  {
    id: 'campfire', key: '2', name: 'Campfire', cost: { wood: 5, stone: 3 },
    desc: 'Warm light. Wolves keep away. Cook here.',
  },
  {
    id: 'spear', key: '3', name: 'Spear', cost: { wood: 3, flint: 2 },
    desc: 'Longer reach, harder hits.',
  },
  {
    id: 'roast', key: '4', name: 'Roast berries', cost: { berry: 2 }, needsFire: true,
    desc: 'Cook 2 berries into a roast meal.',
  },
];

/** True when the player holds everything the recipe asks for (and stands by a fire, when it needs one). */
export function canCraft(state, recipe) {
  for (const item of Object.keys(recipe.cost)) {
    if ((state.inv[item] ?? 0) < recipe.cost[item]) return false;
  }
  if (recipe.id === 'torch' && state.gear.torch) return false;
  if (recipe.id === 'spear' && state.gear.spear) return false;
  if (recipe.needsFire && !nearFire(state, 130)) return false;
  return true;
}

/** Is the player within `range` of any lit campfire? */
export function nearFire(state, range) {
  for (const fire of state.fires) {
    const dx = fire.x - state.player.x;
    const dy = fire.y - state.player.y;
    if (dx * dx + dy * dy < range * range) return true;
  }
  return false;
}

/** Spend the cost and apply the recipe. Returns true when something was made. */
export function craftRecipe(state, id) {
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe || !canCraft(state, recipe)) return false;
  for (const item of Object.keys(recipe.cost)) state.inv[item] -= recipe.cost[item];
  if (id === 'torch') {
    state.gear.torch = true;
    state.addToast('Torch lit — the dark is smaller now.');
  } else if (id === 'campfire') {
    state.fires.push({ x: state.player.x + 46, y: state.player.y + 30, fuel: 1 });
    state.built += 1;
    state.addToast('Campfire built — wolves will not cross its light.');
  } else if (id === 'spear') {
    state.gear.spear = true;
    state.addToast('Spear ready — swing farther, hit harder.');
  } else if (id === 'roast') {
    state.inv.roast += 1;
    state.addToast('Roast berries — a meal worth a whole night.');
  }
  return true;
}

/** A short cost line for the HUD, e.g. "5 wood · 3 stone". */
export function costText(recipe) {
  return Object.keys(recipe.cost)
    .map((item) => `${recipe.cost[item]} ${item}`)
    .join(' · ');
}
