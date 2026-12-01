// Screenshot presets for Emberhollow: deterministic game states driven by
// `?shot=<name>&seed=<n>` so the maker (and the grader) can reproduce the
// exact frame each screenshot shows. Each preset seeds the world, places the
// survivor, sets the clock and the inventory, and freezes the loop after the
// first render.
import { STONE_CIRCLE } from './world.js';

function give(game, items) {
  for (const [item, amount] of Object.entries(items)) {
    game.player.inventory[item] += amount;
  }
}

function placeNearFire(game) {
  const fire = game.world.addStructure('campfire', game.player.x + 90, game.player.y + 40);
  fire.lit = true;
  return fire;
}

function spawnWisps(game, count) {
  const { player } = game;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + 0.5;
    const dist = 260 + (i % 2) * 70;
    game.creatures.push({
      kind: 'wisp',
      x: player.x + Math.cos(angle) * dist,
      y: player.y + Math.sin(angle) * dist,
      radius: 13,
      hp: 30,
      maxHp: 30,
      speed: 96,
      damage: 10,
      attackCooldown: 0,
      knockX: 0,
      knockY: 0,
      phase: i,
      alive: true,
      knockback(a, f) {
        this.knockX += Math.cos(a) * f;
        this.knockY += Math.sin(a) * f;
      },
    });
  }
}

export function applyShot(game, name, seed) {
  game.startNewGame(seed);
  const p = game.player;
  if (name === 'day') {
    // Mid-day, day 2: campfire built, inventory stocked, chopping a tree.
    game.day = 2;
    game.dayFrac = 0.32;
    p.x = 1150;
    p.y = 1050;
    p.hp = 86;
    p.hunger = 71;
    p.hasTorch = true;
    p.hasSpear = true;
    give(game, { wood: 9, stone: 5, fiber: 4, berry: 3 });
    placeNearFire(game);
    game.world.addStructure('wall', p.x - 120, p.y + 90);
    const tree = game.world.nearestNode(p.x, p.y, 400, ['tree']);
    if (tree) {
      // Stand clear of the canopy so the survivor stays visible.
      p.x = tree.x - 62;
      p.y = tree.y + 26;
      p.gatherTarget = tree;
      p.gatherProgress = 0.55;
    }
    game.objective = 'Gather wood and stone — the Beacon needs 8 wood, 6 stone, 3 fibre.';
  } else if (name === 'night') {
    // Night 2: torch lit, wisps closing in, campfire glowing.
    game.day = 2;
    game.dayFrac = 0.85;
    p.x = 1200;
    p.y = 1000;
    p.hp = 64;
    p.hunger = 52;
    p.hasTorch = true;
    p.hasSpear = true;
    give(game, { wood: 6, stone: 4, fiber: 2, berry: 2 });
    placeNearFire(game);
    spawnWisps(game, 4);
    game.objective = 'Night 2 — hold the firelight until dawn.';
  } else if (name === 'craft') {
    // Dusk, day 3: the craft menu open over a camp, beacon half-affordable.
    game.day = 3;
    game.dayFrac = 0.64;
    p.x = STONE_CIRCLE.x - 60;
    p.y = STONE_CIRCLE.y + 40;
    p.hp = 78;
    p.hunger = 63;
    p.hasTorch = true;
    p.hasSpear = true;
    give(game, { wood: 11, stone: 7, fiber: 5, berry: 4 });
    placeNearFire(game);
    game.craftOpen = true;
    game.objective = 'Reach the stone circle — the Beacon needs 8 wood, 6 stone, 3 fibre.';
  } else if (name === 'title') {
    game.state = 'title';
    game.day = 1;
    game.dayFrac = 0.25;
    return;
  }
  game.state = 'play';
  game.frozen = true;
  game.message = '';
  game.messageTime = 0;
}
