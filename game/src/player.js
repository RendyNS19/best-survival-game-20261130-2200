// The survivor: movement, health, hunger, inventory and the gather/attack
// actions. The game loop calls update() once per frame; everything the
// player can do lives in this file.
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export const PLAYER_SPEED = 155;
export const GATHER_RANGE = 78;
export const ATTACK_RANGE = 58;
export const ATTACK_ARC = 1.1;

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 15;
    this.facing = 0; // radians, toward the mouse
    this.hp = 100;
    this.maxHp = 100;
    this.hunger = 100;
    this.maxHunger = 100;
    this.inventory = { wood: 0, stone: 0, fiber: 0, berry: 0 };
    this.hasTorch = false;
    this.hasSpear = false;
    this.speed = PLAYER_SPEED;
    this.attackCooldown = 0;
    this.gatherTarget = null;
    this.gatherProgress = 0;
    this.hurtFlash = 0;
    this.walkPhase = 0;
    this.moving = false;
    this.eatCooldown = 0;
  }

  // One frame of movement and needs. Returns events the game should announce.
  update(dt, input, world, night, raining) {
    const events = [];
    // Movement, clamped to the island and out of the pond.
    const move = input.moveVector();
    this.moving = move.x !== 0 || move.y !== 0;
    if (this.moving) {
      const nextX = this.x + move.x * this.speed * dt;
      const nextY = this.y + move.y * this.speed * dt;
      if (!world.isWater(nextX, this.y) && nextX > 24 && nextX < WORLD_WIDTH - 24) this.x = nextX;
      if (!world.isWater(this.x, nextY) && nextY > 24 && nextY < WORLD_HEIGHT - 24) this.y = nextY;
      this.walkPhase += dt * 11;
    }
    // Face the mouse (screen coords become world coords in main.js).
    // Hunger drains; rain makes the cold bite a little faster.
    const drain = (100 / 240) * (raining ? 1.25 : 1);
    this.hunger = Math.max(0, this.hunger - drain * dt);
    if (this.hunger <= 0) {
      this.hp = Math.max(0, this.hp - 2.2 * dt);
      if (this.hp <= 0) events.push('starved');
    }
    // A campfire nearby warms and slowly heals.
    const fire = world.structures.find(
      (s) => s.kind === 'campfire' && Math.hypot(s.x - this.x, s.y - this.y) < 170,
    );
    if (fire && this.hp > 0) this.hp = Math.min(this.maxHp, this.hp + 1.4 * dt);
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    if (this.eatCooldown > 0) this.eatCooldown -= dt;
    return events;
  }

  // Work the nearest gatherable node while E is held. Returns a yield object
  // when a node breaks, or null.
  gather(dt, input, world, sounds) {
    if (!input.held('e')) {
      this.gatherTarget = null;
      this.gatherProgress = 0;
      return null;
    }
    const node = world.nearestNode(this.x, this.y, GATHER_RANGE);
    if (!node) {
      this.gatherTarget = null;
      this.gatherProgress = 0;
      return null;
    }
    if (this.gatherTarget !== node) {
      this.gatherTarget = node;
      this.gatherProgress = 0;
    }
    // Trees and rocks take longer than bushes and grass.
    const rate = node.type === 'tree' ? 1.6 : node.type === 'rock' ? 1.25 : 2.6;
    this.gatherProgress += rate * dt;
    if (this.gatherProgress < 1) return null;
    this.gatherProgress = 0;
    this.gatherTarget = null;
    const gain = world.damageNode(node, 1, () => {
      if (node.type === 'tree') sounds.chop();
      else if (node.type === 'rock') sounds.mine();
      else sounds.pickup();
    });
    if (gain) {
      for (const [item, amount] of Object.entries(gain)) {
        this.inventory[item] += amount;
        world.spawnFloatText(node.x, node.y - 18, `+${amount} ${item}`, '#ffe9a8');
      }
      return gain;
    }
    // Node still standing: a chop/mine sound for the hit.
    if (node.type === 'tree') sounds.chop();
    else if (node.type === 'rock') sounds.mine();
    return null;
  }

  // A melee swing in the facing direction. Returns the creatures it hit.
  attack(creatures, world, sounds) {
    if (this.attackCooldown > 0) return [];
    this.attackCooldown = 0.42;
    const damage = this.hasSpear ? 34 : 12;
    const hit = [];
    const swingX = this.x + Math.cos(this.facing) * 34;
    const swingY = this.y + Math.sin(this.facing) * 34;
    for (const creature of creatures) {
      if (creature.hp <= 0) continue;
      const d = Math.hypot(creature.x - swingX, creature.y - swingY);
      if (d < ATTACK_RANGE) {
        creature.hp -= damage;
        creature.knockback(this.facing, 170);
        hit.push(creature);
        world.spawnParticles(creature.x, creature.y, '#b7a6ff', 8);
      }
    }
    // Walls take a beating too, if the player swings at one by mistake.
    void world;
    sounds.blip(240, 120, 0.07, 'triangle', 0.1);
    return hit;
  }

  eatBerry(sounds) {
    if (this.inventory.berry <= 0 || this.eatCooldown > 0) return false;
    if (this.hunger >= this.maxHunger && this.hp >= this.maxHp) return false;
    this.inventory.berry -= 1;
    this.hunger = Math.min(this.maxHunger, this.hunger + 26);
    this.hp = Math.min(this.maxHp, this.hp + 4);
    this.eatCooldown = 0.5;
    sounds.eat();
    return true;
  }

  takeDamage(amount) {
    if (this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 0.35;
  }

  addItem(item, amount) {
    this.inventory[item] = (this.inventory[item] || 0) + amount;
  }

  totalCarried() {
    return Object.values(this.inventory).reduce((sum, n) => sum + n, 0);
  }
}
