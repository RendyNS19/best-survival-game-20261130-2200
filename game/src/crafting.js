// Crafting and building: every recipe, its cost, and where it can go.
// Gathering leads to crafting, and crafting answers the night.
import { STONE_CIRCLE } from './world.js';

export const RECIPES = [
  {
    id: 'torch',
    name: 'Torch',
    cost: { wood: 1, fiber: 1 },
    hint: 'Light to carry into the dark. Needed to light the Beacon.',
    key: '1',
  },
  {
    id: 'spear',
    name: 'Spear',
    cost: { wood: 2, stone: 1 },
    hint: 'A real weapon: one hit fells a Gloomwisp.',
    key: '2',
  },
  {
    id: 'campfire',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    hint: 'Placed at your feet. Its light keeps wisps away and heals you.',
    key: '3',
  },
  {
    id: 'wall',
    name: 'Wooden wall',
    cost: { wood: 3 },
    hint: 'Placed at your feet. Blocks wisps until they break it.',
    key: '4',
  },
  {
    id: 'beacon',
    name: 'Beacon',
    cost: { wood: 8, stone: 6, fiber: 3 },
    hint: 'Only on the stone circle. Light it with your torch to win.',
    key: '5',
  },
];

export function canAfford(inventory, cost) {
  for (const [item, amount] of Object.entries(cost)) {
    if ((inventory[item] || 0) < amount) return false;
  }
  return true;
}

export function payCost(inventory, cost) {
  for (const [item, amount] of Object.entries(cost)) {
    inventory[item] -= amount;
  }
}

// Where a recipe may be built. Returns an error string, or null when fine.
export function placementError(recipeId, player, world) {
  if (recipeId === 'beacon') {
    const d = Math.hypot(player.x - STONE_CIRCLE.x, player.y - STONE_CIRCLE.y);
    if (d > STONE_CIRCLE.radius) return 'The Beacon only rises on the stone circle (marked on your map).';
    if (world.structures.some((s) => s.kind === 'beacon')) return 'The Beacon already stands.';
  }
  if (recipeId === 'campfire' || recipeId === 'wall') {
    if (world.isWater(player.x, player.y)) return 'Not on the water.';
  }
  return null;
}

// Craft or build a recipe. Returns { ok, message }.
export function craftRecipe(recipeId, player, world, sounds) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, message: 'No such recipe.' };
  if (recipeId === 'torch' && player.hasTorch) return { ok: false, message: 'You already carry a torch.' };
  if (recipeId === 'spear' && player.hasSpear) return { ok: false, message: 'You already carry a spear.' };
  const blocked = placementError(recipeId, player, world);
  if (blocked) return { ok: false, message: blocked };
  if (!canAfford(player.inventory, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, amount]) => (player.inventory[item] || 0) < amount)
      .map(([item, amount]) => `${amount - (player.inventory[item] || 0)} more ${item}`)
      .join(', ');
    return { ok: false, message: `Need ${missing}.` };
  }
  payCost(player.inventory, recipe.cost);
  if (recipeId === 'torch') {
    player.hasTorch = true;
    sounds.craft();
    return { ok: true, message: 'Torch crafted — the dark is a little less dark.' };
  }
  if (recipeId === 'spear') {
    player.hasSpear = true;
    sounds.craft();
    return { ok: true, message: 'Spear crafted — now you can fight back.' };
  }
  const structure = world.addStructure(recipeId, player.x, player.y);
  if (recipeId === 'campfire') {
    world.spawnParticles(player.x, player.y, '#ffb347', 14);
    sounds.build();
    return { ok: true, message: 'Campfire built — its light holds the night back.', structure };
  }
  if (recipeId === 'wall') {
    sounds.build();
    return { ok: true, message: 'Wall raised.', structure };
  }
  sounds.build();
  return { ok: true, message: 'The Beacon stands. Light it with your torch to be rescued.', structure };
}

// Light the beacon: needs a torch in hand and a built beacon nearby.
export function lightBeacon(player, world, sounds) {
  const beacon = world.structures.find((s) => s.kind === 'beacon');
  if (!beacon) return { ok: false, message: 'No Beacon built yet.' };
  if (Math.hypot(player.x - beacon.x, player.y - beacon.y) > 130) {
    return { ok: false, message: 'Stand beside the Beacon to light it.' };
  }
  if (!player.hasTorch) return { ok: false, message: 'You need a torch to light the Beacon.' };
  if (beacon.lit) return { ok: false, message: 'The Beacon already burns.' };
  beacon.lit = true;
  player.hasTorch = false;
  world.spawnParticles(beacon.x, beacon.y - 20, '#ffb347', 30);
  sounds.win();
  return { ok: true, message: 'The Beacon is lit — rescue is coming!' };
}
