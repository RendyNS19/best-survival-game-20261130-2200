// The night's threats: Gloomwisps that hunt the survivor after dark, and the
// Hollow Stalker that arrives from the third night on. They fear campfire
// light, burn away at dawn, and drop flax fibre when slain.
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export class Creature {
  constructor(kind, x, y) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.radius = kind === 'stalker' ? 22 : 13;
    this.hp = kind === 'stalker' ? 95 : 30;
    this.maxHp = this.hp;
    this.speed = kind === 'stalker' ? 118 : 96;
    this.damage = kind === 'stalker' ? 18 : 10;
    this.attackCooldown = 0;
    this.knockX = 0;
    this.knockY = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.alive = true;
  }

  knockback(angle, force) {
    this.knockX += Math.cos(angle) * force;
    this.knockY += Math.sin(angle) * force;
  }

  // Chase the player, steering around walls and trees. Returns 'hit' when it
  // lands a blow this frame.
  update(dt, player, world, time) {
    this.phase += dt * 3;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Wisps will not cross a campfire's light.
    const fire = world.structures.find(
      (s) => s.kind === 'campfire' && Math.hypot(s.x - this.x, s.y - this.y) < 150,
    );
    let vx = 0;
    let vy = 0;
    if (fire && this.kind === 'wisp') {
      // Circle the fire's edge instead of entering it.
      const away = Math.atan2(this.y - fire.y, this.x - fire.x);
      vx = Math.cos(away + 0.6) * this.speed * 0.55;
      vy = Math.sin(away + 0.6) * this.speed * 0.55;
    } else {
      // A wobble keeps the chase from looking robotic.
      const wobble = Math.sin(time * 2 + this.phase) * 0.35;
      const angle = Math.atan2(dy, dx) + wobble;
      vx = Math.cos(angle) * this.speed;
      vy = Math.sin(angle) * this.speed;
    }
    // Walls and trees block the path: slide along them.
    const nextX = this.x + (vx + this.knockX) * dt;
    const nextY = this.y + (vy + this.knockY) * dt;
    if (!world.blockedAt(nextX, this.y)) this.x = nextX;
    if (!world.blockedAt(this.x, nextY)) this.y = nextY;
    this.x = Math.max(20, Math.min(WORLD_WIDTH - 20, this.x));
    this.y = Math.max(20, Math.min(WORLD_HEIGHT - 20, this.y));
    this.knockX *= 0.86;
    this.knockY *= 0.86;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (dist < this.radius + player.radius + 6 && this.attackCooldown <= 0 && player.hp > 0) {
      this.attackCooldown = 1.1;
      player.takeDamage(this.damage);
      return 'hit';
    }
    return null;
  }
}

// How many wisps the dark brings, by night number.
export function spawnForNight(night, rng) {
  const count = Math.min(2 + night, 9);
  const creatures = [];
  for (let i = 0; i < count; i++) {
    const edge = rng.int(0, 3);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = rng.range(60, WORLD_WIDTH - 60);
      y = 60;
    } else if (edge === 1) {
      x = rng.range(60, WORLD_WIDTH - 60);
      y = WORLD_HEIGHT - 60;
    } else if (edge === 2) {
      x = 60;
      y = rng.range(60, WORLD_HEIGHT - 60);
    } else {
      x = WORLD_WIDTH - 60;
      y = rng.range(60, WORLD_HEIGHT - 60);
    }
    creatures.push(new Creature('wisp', x, y));
  }
  // From the third night, a Stalker joins the hunt.
  if (night >= 3) {
    creatures.push(new Creature('stalker', rng.range(200, WORLD_WIDTH - 200), 80));
  }
  return creatures;
}
