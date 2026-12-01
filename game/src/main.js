// Emberhollow — entry point. Wires the world, the survivor, the night's
// creatures, the renderer and the input into one loop, and owns the day/night
// clock, the win/lose arc and the screenshot presets.
import { World, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { Player } from './player.js';
import { Creature, spawnForNight } from './creatures.js';
import { RECIPES, craftRecipe, lightBeacon } from './crafting.js';
import { Input } from './input.js';
import { SoundFX } from './audio.js';
import { draw, isNight } from './render.js';
import { applyShot } from './shots.js';
import { makeRng } from './random.js';

const DAY_LENGTH = 100; // seconds per full day/night cycle
const WIN_DAY = 5; // survive to the dawn of day 6, or light the Beacon

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sounds = new SoundFX();
    this.state = 'title';
    this.time = 0;
    this.day = 1;
    this.dayFrac = 0.2;
    this.raining = false;
    this.craftOpen = false;
    this.message = '';
    this.messageTime = 0;
    this.deathCause = '';
    this.frozen = false; // screenshot presets freeze the loop after one frame
    this.camera = { x: 0, y: 0 };
    this.creatures = [];
    this.nightSpawned = false;
    this.dayRng = makeRng(1234);
    this.world = null;
    this.player = null;
    this.startNewGame(7);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.canvas.width = 1280;
    this.canvas.height = 720;
  }

  startNewGame(seed) {
    this.world = new World(seed);
    this.player = new Player(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 260);
    this.creatures = [];
    this.day = 1;
    this.dayFrac = 0.2;
    this.raining = false;
    this.craftOpen = false;
    this.message = '';
    this.messageTime = 0;
    this.deathCause = '';
    this.nightSpawned = false;
    this.state = 'title';
    this.dayRng = makeRng(seed * 31 + 7);
    this.objective = 'Gather wood, stone and fibre — then press C to craft.';
    this.updateCamera(0);
  }

  say(text, seconds) {
    this.message = text;
    this.messageTime = seconds || 3.2;
  }

  updateCamera(dt) {
    const targetX = this.player.x - 640;
    const targetY = this.player.y - 360;
    const cx = Math.max(0, Math.min(WORLD_WIDTH - 1280, targetX));
    const cy = Math.max(0, Math.min(WORLD_HEIGHT - 720, targetY));
    if (dt === 0) {
      this.camera.x = cx;
      this.camera.y = cy;
    } else {
      this.camera.x += (cx - this.camera.x) * Math.min(1, dt * 6);
      this.camera.y += (cy - this.camera.y) * Math.min(1, dt * 6);
    }
  }

  // One frame. `dt` is seconds since the last frame, clamped.
  frame(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    if (this.messageTime > 0) this.messageTime -= dt;
    const input = this.input;
    const p = this.player;

    // Title screen: any click or Enter starts.
    if (this.state === 'title') {
      if (input.pressed('enter') || input.consumeClick()) {
        this.sounds.unlock();
        this.state = 'play';
        this.say('Day 1 — gather before dark. Hold E beside trees, rocks and bushes.', 4);
      }
      this.updateCamera(dt);
      draw(this.ctx, this);
      input.endFrame();
      return;
    }

    // Game over / victory: R restarts.
    if (this.state === 'over' || this.state === 'win') {
      if (input.pressed('r') || input.consumeClick()) {
        this.startNewGame((Math.random() * 100000) | 0);
        this.state = 'play';
      }
      draw(this.ctx, this);
      input.endFrame();
      return;
    }

    // Pause.
    if (input.pressed('p') && this.state === 'play') {
      this.state = 'pause';
      draw(this.ctx, this);
      input.endFrame();
      return;
    }
    if (this.state === 'pause') {
      if (input.pressed('p')) this.state = 'play';
      draw(this.ctx, this);
      input.endFrame();
      return;
    }

    if (this.frozen) {
      // Screenshot mode: render the preset frame, never advance the world.
      draw(this.ctx, this);
      input.endFrame();
      return;
    }

    // --- playing ---
    if (input.pressed('m')) {
      const muted = this.sounds.toggleMute();
      this.say(muted ? 'Sound muted.' : 'Sound on.', 1.5);
    }
    if (input.pressed('c') || input.pressed('escape')) {
      this.craftOpen = !this.craftOpen;
    }
    if (input.pressed('q')) {
      if (p.eatBerry(this.sounds)) this.say('Ate a berry. +26 hunger.', 1.6);
    }

    // Aim at the mouse.
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const worldMouseX = this.camera.x + input.mouseX * scaleX;
    const worldMouseY = this.camera.y + input.mouseY * scaleY;
    p.facing = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);

    // Craft hotkeys 1-5 (they also work with the menu closed). Each press is
    // consumed exactly once, inside the loop.
    for (const recipe of RECIPES) {
      if (input.pressed(recipe.key)) {
        const result = craftRecipe(recipe.id, p, this.world, this.sounds);
        this.say(result.message, 2.6);
        if (result.ok) this.craftOpen = false;
      }
    }

    // Attack: click or Space.
    if (input.consumeClick() || input.pressed(' ')) {
      const hit = p.attack(this.creatures, this.world, this.sounds);
      for (const c of hit) {
        if (c.hp <= 0) {
          c.alive = false;
          this.world.spawnParticles(c.x, c.y, '#b7a6ff', 12);
          this.sounds.wispDie();
          if (c.kind === 'wisp' && this.dayRng.chance(0.5)) {
            p.addItem('fiber', 1);
            this.say('The wisp dissolves — +1 fibre.', 1.8);
          }
        }
      }
    }
    // Light the beacon with F.
    if (input.pressed('f')) {
      const result = lightBeacon(p, this.world, this.sounds);
      this.say(result.message, 3);
      if (result.ok) {
        this.state = 'win';
        draw(this.ctx, this);
        input.endFrame();
        return;
      }
    }

    // Needs, movement, gathering.
    const events = p.update(dt, input, this.world, isNight(this.dayFrac), this.raining);
    p.gather(dt, input, this.world, this.sounds);
    if (events.includes('starved')) {
      this.die('Hunger took you');
    }

    // Day/night clock.
    const wasNight = isNight(this.dayFrac);
    this.dayFrac += dt / DAY_LENGTH;
    if (this.dayFrac >= 1) {
      this.dayFrac -= 1;
      this.day += 1;
      this.nightSpawned = false;
      this.sounds.dawn();
      this.say(`Day ${this.day} — the sun rises.`, 3);
      // A new day may bring rain.
      this.raining = this.dayRng.chance(0.22);
      if (this.day > WIN_DAY) {
        this.state = 'win';
        this.deathCause = '';
        draw(this.ctx, this);
        input.endFrame();
        return;
      }
    }
    // Dusk warning.
    if (!wasNight && isNight(this.dayFrac)) {
      this.say('Night falls — the Gloomwisps are coming.', 3.5);
    }
    // Night spawn, once per night.
    if (isNight(this.dayFrac) && !this.nightSpawned) {
      this.nightSpawned = true;
      const rng = makeRng(this.world.seed + this.day * 101);
      const fresh = spawnForNight(this.day, rng);
      this.creatures.push(...fresh);
      this.say(`${fresh.length} shapes stir in the dark…`, 3);
    }
    // Dawn burns the night's creatures away.
    if (wasNight && !isNight(this.dayFrac)) {
      for (const c of this.creatures) {
        if (c.hp > 0) {
          c.alive = false;
          this.world.spawnParticles(c.x, c.y, '#ffe9a8', 10);
        }
      }
      this.creatures = this.creatures.filter((c) => c.alive);
    }
    // Creatures hunt.
    for (const c of this.creatures) {
      if (!c.alive || c.hp <= 0) continue;
      const result = c.update(dt, p, this.world, this.time);
      if (result === 'hit') this.sounds.hurt();
      // Wisps that reach a wall chew through it.
      const wall = this.world.structures.find(
        (s) => s.kind === 'wall' && s.hp > 0 && Math.hypot(s.x - c.x, s.y - c.y) < 34,
      );
      if (wall && c.attackCooldown <= 0) {
        wall.hp -= c.damage;
        c.attackCooldown = 1.1;
        this.world.spawnParticles(wall.x, wall.y, '#8a5a2e', 6);
        if (wall.hp <= 0) {
          this.world.structures = this.world.structures.filter((s) => s !== wall);
          this.say('A wall was smashed!', 2.2);
        }
      }
    }
    this.creatures = this.creatures.filter((c) => c.alive && c.hp > 0);
    this.world.updateParticles(dt);
    this.updateCamera(dt);

    // Objective line follows the arc.
    const beacon = this.world.structures.find((s) => s.kind === 'beacon');
    if (beacon) {
      this.objective = p.hasTorch
        ? 'Stand by the Beacon and press F to light it!'
        : 'The Beacon stands — craft a torch, then light it (F).';
    } else if (p.hasTorch && p.hasSpear) {
      this.objective = 'You are armed — build the Beacon on the stone circle (C, key 5).';
    }

    if (p.hp <= 0 && this.state === 'play') {
      this.die('The night took you');
    }
    draw(this.ctx, this);
    input.endFrame();
  }

  die(cause) {
    this.state = 'over';
    this.deathCause = cause;
    this.sounds.lose();
  }
}

// Boot: read ?shot= and ?seed=, then run the loop.
const canvas = document.getElementById('game');
const game = new Game(canvas);
// Exposed for play-testing and debugging in the browser console.
window.__game = game;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '7', 10);
if (shot) {
  applyShot(game, shot, Number.isFinite(seed) ? seed : 7);
  game.frame(0.016);
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = (now - last) / 1000;
    last = now;
    game.frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
