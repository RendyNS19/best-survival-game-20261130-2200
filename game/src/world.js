// The island of Emberhollow: seeded terrain, resource nodes and structures.
// Everything the player gathers, builds or hides behind lives here.
import { makeRng } from './random.js';

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1800;
export const STONE_CIRCLE = { x: 1200, y: 900, radius: 110 };

// What one node gives when it is worked, and how tough it is.
export const NODE_TYPES = {
  tree: { hp: 3, yield: { wood: 3 }, label: 'Pine', color: '#2e6b34' },
  rock: { hp: 4, yield: { stone: 2 }, label: 'Rock', color: '#8a8f98' },
  bush: { hp: 1, yield: { berry: 2 }, label: 'Berry bush', color: '#7a3b8f' },
  grass: { hp: 1, yield: { fiber: 1 }, label: 'Flax grass', color: '#c2a95c' },
};

export class World {
  constructor(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.nodes = [];
    this.structures = [];
    this.particles = [];
    this.rain = false;
    this.generate();
  }

  generate() {
    const rng = this.rng;
    // A pond in the north-west, drawn as water, not a node.
    this.pond = { x: 420, y: 380, rx: 220, ry: 150 };
    // Scatter trees, rocks, bushes and grass, kept out of the pond and the
    // stone circle so the clearing stays walkable.
    const scatter = (type, count, margin) => {
      for (let i = 0; i < count; i++) {
        const x = rng.range(margin, WORLD_WIDTH - margin);
        const y = rng.range(margin, WORLD_HEIGHT - margin);
        if (this.inPond(x, y, 60)) continue;
        if (Math.hypot(x - STONE_CIRCLE.x, y - STONE_CIRCLE.y) < STONE_CIRCLE.radius + 50) continue;
        const def = NODE_TYPES[type];
        this.nodes.push({
          type,
          x,
          y,
          hp: def.hp,
          maxHp: def.hp,
          sway: rng.range(0, Math.PI * 2),
          size: rng.range(0.85, 1.25),
        });
      }
    };
    scatter('tree', 64, 90);
    scatter('rock', 34, 90);
    scatter('bush', 30, 90);
    scatter('grass', 70, 70);
    // A few decorative flowers that are not nodes.
    this.flowers = [];
    for (let i = 0; i < 90; i++) {
      this.flowers.push({
        x: rng.range(60, WORLD_WIDTH - 60),
        y: rng.range(60, WORLD_HEIGHT - 60),
        color: rng.pick(['#e86a92', '#f2d06b', '#8f7ee8', '#ffffff']),
      });
    }
  }

  inPond(x, y, pad) {
    const dx = (x - this.pond.x) / (this.pond.rx + (pad || 0));
    const dy = (y - this.pond.y) / (this.pond.ry + (pad || 0));
    return dx * dx + dy * dy < 1;
  }

  isWater(x, y) {
    return this.inPond(x, y, 0);
  }

  // The closest living node of any of `types` within `range` of (x, y).
  nearestNode(x, y, range, types) {
    let best = null;
    let bestDist = range;
    for (const node of this.nodes) {
      if (node.hp <= 0) continue;
      if (types && !types.includes(node.type)) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  // Work a node once: returns the yield when it breaks, or null while it
  // still stands. `onBreak` receives the node for particles/sound.
  damageNode(node, amount, onBreak) {
    node.hp -= amount;
    this.spawnParticles(node.x, node.y, NODE_TYPES[node.type].color, 6);
    if (node.hp > 0) return null;
    const gain = { ...NODE_TYPES[node.type].yield };
    if (onBreak) onBreak(node);
    return gain;
  }

  // Structures the player built: campfires, walls, the beacon.
  addStructure(kind, x, y) {
    const structure = { kind, x, y, hp: kind === 'wall' ? 40 : Infinity, lit: kind === 'campfire' };
    this.structures.push(structure);
    return structure;
  }

  structureAt(x, y, radius) {
    for (const s of this.structures) {
      if (Math.hypot(s.x - x, s.y - y) < radius) return s;
    }
    return null;
  }

  // Is (x, y) blocked by a wall or a living tree/rock? Used by creatures so
  // they walk around, not through, the player's defences.
  blockedAt(x, y) {
    for (const s of this.structures) {
      if (s.kind === 'wall' && Math.hypot(s.x - x, s.y - y) < 26) return s;
    }
    for (const node of this.nodes) {
      if (node.hp <= 0) continue;
      if (node.type === 'tree' && Math.hypot(node.x - x, node.y - y) < 16) return node;
      if (node.type === 'rock' && Math.hypot(node.x - x, node.y - y) < 20) return node;
    }
    return null;
  }

  spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 90,
        vy: -Math.random() * 70 - 10,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  // Floating "+3 wood" style text.
  spawnFloatText(x, y, text, color) {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: -34,
      life: 1.1,
      maxLife: 1.1,
      color: color || '#ffffff',
      size: 15,
      text,
    });
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  // Count of a resource still standing in the world.
  remaining(type) {
    let n = 0;
    for (const node of this.nodes) if (node.type === type && node.hp > 0) n++;
    return n;
  }
}
