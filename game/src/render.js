// Every pixel of Emberhollow: the island, its creatures, the survivor, the
// night's darkness with its pools of light, the weather, the HUD and every
// screen. The game loop calls draw() once per frame with the whole state.
import { WORLD_WIDTH, WORLD_HEIGHT, STONE_CIRCLE } from './world.js';
import { RECIPES, canAfford } from './crafting.js';

const VIEW_W = 1280;
const VIEW_H = 720;

let darknessCanvas = null;

function getDarknessCanvas() {
  if (!darknessCanvas) {
    darknessCanvas = document.createElement('canvas');
    darknessCanvas.width = VIEW_W;
    darknessCanvas.height = VIEW_H;
  }
  return darknessCanvas;
}

// Sky tint for a time of day: 0 = dawn, 0.62 = dusk, 0.72..1 = night.
export function daylight(frac) {
  if (frac < 0.55) return 1;
  if (frac < 0.7) return 1 - (frac - 0.55) / 0.15;
  return 0;
}

export function isNight(frac) {
  return frac >= 0.7;
}

function lerpColor(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function draw(ctx, game) {
  const { player, world, camera } = game;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-Math.round(camera.x), -Math.round(camera.y));
  drawTerrain(ctx, game);
  drawStructures(ctx, game);
  drawNodes(ctx, game);
  drawCreatures(ctx, game);
  drawPlayer(ctx, game);
  drawParticles(ctx, game);
  if (game.raining) drawRain(ctx, game);
  ctx.restore();
  if (isNight(game.dayFrac)) drawNight(ctx, game);
  drawHud(ctx, game);
  if (game.craftOpen) drawCraftMenu(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'pause') drawPause(ctx);
  if (game.state === 'over') drawEndScreen(ctx, game, false);
  if (game.state === 'win') drawEndScreen(ctx, game, true);
  // A red flash while hurt.
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 30, 30, ${Math.min(0.28, player.hurtFlash * 0.5)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawTerrain(ctx, game) {
  const { world, camera } = game;
  // Grass base with a mown checker of two greens, so the ground reads as
  // terrain instead of a flat fill.
  const tile = 120;
  const x0 = Math.max(0, Math.floor(camera.x / tile) * tile);
  const y0 = Math.max(0, Math.floor(camera.y / tile) * tile);
  const x1 = Math.min(WORLD_WIDTH, camera.x + VIEW_W + tile);
  const y1 = Math.min(WORLD_HEIGHT, camera.y + VIEW_H + tile);
  for (let y = y0; y < y1; y += tile) {
    for (let x = x0; x < x1; x += tile) {
      const shade = ((x / tile + y / tile) % 2 === 0) ? '#5d8a46' : '#557f40';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, tile, tile);
    }
  }
  // Sandy rim around the island.
  ctx.strokeStyle = '#c9b078';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, WORLD_WIDTH - 26, WORLD_HEIGHT - 26);
  // The pond.
  ctx.fillStyle = '#3f7fb8';
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.ellipse(world.pond.x - 40, world.pond.y - 30, 90, 30, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Flowers.
  for (const f of world.flowers) {
    if (f.x < camera.x - 20 || f.x > camera.x + VIEW_W + 20) continue;
    if (f.y < camera.y - 20 || f.y > camera.y + VIEW_H + 20) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // The stone circle: the Beacon's home, ringed with standing stones.
  ctx.strokeStyle = '#9aa0a8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(STONE_CIRCLE.x, STONE_CIRCLE.y, STONE_CIRCLE.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120, 128, 138, 0.25)';
  ctx.beginPath();
  ctx.arc(STONE_CIRCLE.x, STONE_CIRCLE.y, STONE_CIRCLE.radius, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sx = STONE_CIRCLE.x + Math.cos(a) * STONE_CIRCLE.radius;
    const sy = STONE_CIRCLE.y + Math.sin(a) * STONE_CIRCLE.radius;
    ctx.fillStyle = '#7e8590';
    ctx.fillRect(sx - 6, sy - 14, 12, 28);
  }
}

function drawNodes(ctx, game) {
  const { world, camera, time } = game;
  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    if (node.x < camera.x - 60 || node.x > camera.x + VIEW_W + 60) continue;
    if (node.y < camera.y - 60 || node.y > camera.y + VIEW_H + 60) continue;
    const sway = Math.sin(time * 1.4 + node.sway) * 2;
    const s = node.size;
    if (node.type === 'tree') {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(node.x - 4 * s, node.y - 6, 8 * s, 22);
      ctx.fillStyle = '#2e6b34';
      ctx.beginPath();
      ctx.moveTo(node.x + sway, node.y - 52 * s);
      ctx.lineTo(node.x - 24 * s, node.y - 6);
      ctx.lineTo(node.x + 24 * s, node.y - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#357a3c';
      ctx.beginPath();
      ctx.moveTo(node.x + sway, node.y - 40 * s);
      ctx.lineTo(node.x - 18 * s, node.y - 2);
      ctx.lineTo(node.x + 18 * s, node.y - 2);
      ctx.closePath();
      ctx.fill();
    } else if (node.type === 'rock') {
      ctx.fillStyle = '#8a8f98';
      ctx.beginPath();
      ctx.moveTo(node.x - 20 * s, node.y + 10);
      ctx.lineTo(node.x - 12 * s, node.y - 16 * s);
      ctx.lineTo(node.x + 10 * s, node.y - 18 * s);
      ctx.lineTo(node.x + 20 * s, node.y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a9adb6';
      ctx.beginPath();
      ctx.moveTo(node.x - 12 * s, node.y - 16 * s);
      ctx.lineTo(node.x + 2 * s, node.y - 20 * s);
      ctx.lineTo(node.x + 10 * s, node.y - 8 * s);
      ctx.lineTo(node.x - 4 * s, node.y - 4);
      ctx.closePath();
      ctx.fill();
    } else if (node.type === 'bush') {
      ctx.fillStyle = '#3f7a37';
      ctx.beginPath();
      ctx.arc(node.x - 10 * s, node.y, 12 * s, 0, Math.PI * 2);
      ctx.arc(node.x + 10 * s, node.y, 12 * s, 0, Math.PI * 2);
      ctx.arc(node.x, node.y - 8 * s, 13 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8e3b9e';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.arc(node.x + Math.cos(a) * 10 * s, node.y - 4 + Math.sin(a) * 7 * s, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Flax grass tuft.
      ctx.strokeStyle = '#c2a95c';
      ctx.lineWidth = 2.5;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(node.x + i * 4 * s, node.y + 8);
        ctx.quadraticCurveTo(node.x + i * 5 * s + sway, node.y - 8, node.x + i * 7 * s + sway, node.y - 16 * s);
        ctx.stroke();
      }
    }
    // Damage ticks: a node shows its wear.
    if (node.hp < node.maxHp) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(node.x, node.y - 10, 18, -Math.PI / 2, -Math.PI / 2 + (node.hp / node.maxHp) * Math.PI * 2);
      ctx.stroke();
    }
  }
  // Gather progress ring on the node being worked.
  const p = game.player;
  if (p.gatherTarget && p.gatherProgress > 0) {
    const n = p.gatherTarget;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(n.x, n.y - 12, 24, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawStructures(ctx, game) {
  const { world, time } = game;
  for (const s of world.structures) {
    if (s.kind === 'campfire') {
      ctx.fillStyle = '#5d5d5d';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3d3d3d';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 11, 0, Math.PI * 2);
      ctx.fill();
      // Flame.
      const flick = Math.sin(time * 9 + s.x) * 3;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(s.x - 10, s.y);
      ctx.quadraticCurveTo(s.x - 6 + flick, s.y - 26, s.x, s.y - 34 - flick);
      ctx.quadraticCurveTo(s.x + 6 - flick, s.y - 26, s.x + 10, s.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(s.x - 5, s.y);
      ctx.quadraticCurveTo(s.x, s.y - 16, s.x, s.y - 22);
      ctx.quadraticCurveTo(s.x + 2, s.y - 14, s.x + 5, s.y);
      ctx.closePath();
      ctx.fill();
      // Logs.
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x - 14, s.y + 6);
      ctx.lineTo(s.x + 14, s.y - 4);
      ctx.moveTo(s.x - 14, s.y - 4);
      ctx.lineTo(s.x + 14, s.y + 6);
      ctx.stroke();
    } else if (s.kind === 'wall') {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(s.x - 22, s.y - 18, 44, 36);
      ctx.strokeStyle = '#5d3d22';
      ctx.lineWidth = 3;
      ctx.strokeRect(s.x - 22, s.y - 18, 44, 36);
      ctx.beginPath();
      ctx.moveTo(s.x - 22, s.y);
      ctx.lineTo(s.x + 22, s.y);
      ctx.stroke();
      if (s.hp < 40) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(s.x - 22, s.y - 18, 44, 36 * (1 - s.hp / 40));
      }
    } else if (s.kind === 'beacon') {
      // Stone plinth.
      ctx.fillStyle = '#8a8f98';
      ctx.fillRect(s.x - 18, s.y - 8, 36, 22);
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(s.x - 4, s.y - 52, 8, 46);
      ctx.fillStyle = '#8a5a2e';
      ctx.beginPath();
      ctx.moveTo(s.x - 16, s.y - 50);
      ctx.lineTo(s.x + 16, s.y - 50);
      ctx.lineTo(s.x, s.y - 72);
      ctx.closePath();
      ctx.fill();
      if (s.lit) {
        const flick = Math.sin(time * 11) * 4;
        ctx.fillStyle = '#ff9d2e';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 62, 16 + flick * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 62, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawCreatures(ctx, game) {
  const { time } = game;
  for (const c of game.creatures) {
    if (!c.alive || c.hp <= 0) continue;
    const bob = Math.sin(time * 3 + c.phase) * 4;
    if (c.kind === 'wisp') {
      // A floating violet flame with eyes.
      ctx.fillStyle = 'rgba(150, 110, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(c.x, c.y + bob, c.radius + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9a6bff';
      ctx.beginPath();
      ctx.arc(c.x, c.y + bob, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8ddff';
      ctx.beginPath();
      ctx.arc(c.x, c.y + bob - 4, c.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a0b2e';
      ctx.beginPath();
      ctx.arc(c.x - 4, c.y + bob - 2, 2.4, 0, Math.PI * 2);
      ctx.arc(c.x + 4, c.y + bob - 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // The Stalker: a hulking dark shape with ember eyes.
      ctx.fillStyle = 'rgba(60, 20, 20, 0.9)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + bob * 0.4, c.radius, c.radius * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a0f0f';
      ctx.beginPath();
      ctx.moveTo(c.x - c.radius, c.y - 6);
      ctx.lineTo(c.x - c.radius - 8, c.y - 22);
      ctx.lineTo(c.x - c.radius + 6, c.y - 10);
      ctx.moveTo(c.x + c.radius, c.y - 6);
      ctx.lineTo(c.x + c.radius + 8, c.y - 22);
      ctx.lineTo(c.x + c.radius - 6, c.y - 10);
      ctx.fill();
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath();
      ctx.arc(c.x - 7, c.y - 4, 3.4, 0, Math.PI * 2);
      ctx.arc(c.x + 7, c.y - 4, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Health bar when hurt.
    if (c.hp < c.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(c.x - 18, c.y - c.radius - 14, 36, 5);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(c.x - 18, c.y - c.radius - 14, 36 * (c.hp / c.maxHp), 5);
    }
  }
}

function drawPlayer(ctx, game) {
  const p = game.player;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = '#b3541e';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 16 + bob * 0.3);
  ctx.lineTo(p.x - 13, p.y + 12);
  ctx.lineTo(p.x + 13, p.y + 12);
  ctx.closePath();
  ctx.fill();
  // Hooded head.
  ctx.fillStyle = '#8f3f16';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14 + bob * 0.3, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 3, p.y - 14 + Math.sin(p.facing) * 3 + bob * 0.3, 6, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand, pointing where the player faces.
  if (p.hasSpear) {
    const hx = p.x + Math.cos(p.facing) * 12;
    const hy = p.y + Math.sin(p.facing) * 8;
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(p.facing) * 16, hy - Math.sin(p.facing) * 16);
    ctx.lineTo(hx + Math.cos(p.facing) * 26, hy + Math.sin(p.facing) * 26);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(p.facing) * 34, hy + Math.sin(p.facing) * 34);
    ctx.lineTo(hx + Math.cos(p.facing) * 22 - Math.sin(p.facing) * 4, hy + Math.sin(p.facing) * 22 + Math.cos(p.facing) * 4);
    ctx.lineTo(hx + Math.cos(p.facing) * 22 + Math.sin(p.facing) * 4, hy + Math.sin(p.facing) * 22 - Math.cos(p.facing) * 4);
    ctx.closePath();
    ctx.fill();
  }
  // Torch glow in hand.
  if (p.hasTorch) {
    const tx = p.x - Math.cos(p.facing) * 14;
    const ty = p.y + 6;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.arc(tx, ty - 8, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(tx, ty - 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Swing arc while attacking.
  if (p.attackCooldown > 0.28) {
    const t = (0.42 - p.attackCooldown) / 0.14;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 44, p.facing - 0.9 + t * 1.2, p.facing + 0.4 + t * 1.2);
    ctx.stroke();
  }
  // Name tag.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Ash', p.x, p.y - 30 + bob * 0.3);
}

function drawParticles(ctx, game) {
  for (const p of game.world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    if (p.text) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawRain(ctx, game) {
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
  ctx.lineWidth = 1.5;
  const { camera, time } = game;
  for (let i = 0; i < 60; i++) {
    const rx = ((i * 173 + time * 420) % (VIEW_W + 40)) - 20;
    const ry = ((i * 97 + time * 900) % (VIEW_H + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 6, ry + 16);
    ctx.stroke();
  }
  void camera;
}

function punchLight(dctx, x, y, radius, strength) {
  const g = dctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.55})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  dctx.globalCompositeOperation = 'destination-out';
  dctx.fillStyle = g;
  dctx.beginPath();
  dctx.arc(x, y, radius, 0, Math.PI * 2);
  dctx.fill();
  dctx.globalCompositeOperation = 'source-over';
}

function drawNight(ctx, game) {
  const dark = getDarknessCanvas();
  const dctx = dark.getContext('2d');
  const light = daylight(game.dayFrac);
  const alpha = 0.82 * (1 - light);
  dctx.clearRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = 'source-over';
  dctx.fillStyle = `rgba(8, 10, 34, ${alpha})`;
  dctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const { camera, player, world } = game;
  const px = player.x - camera.x;
  const py = player.y - camera.y;
  punchLight(dctx, px, py, player.hasTorch ? 190 : 110, 0.95);
  for (const s of world.structures) {
    const sx = s.x - camera.x;
    const sy = s.y - camera.y;
    if (sx < -260 || sx > VIEW_W + 260 || sy < -260 || sy > VIEW_H + 260) continue;
    if (s.kind === 'campfire') punchLight(dctx, sx, sy, 210, 0.98);
    if (s.kind === 'beacon' && s.lit) punchLight(dctx, sx, sy - 40, 280, 1);
  }
  // Wisps glow faintly in the dark so the player can spot the threat.
  for (const c of game.creatures) {
    if (c.hp <= 0) continue;
    const cx = c.x - camera.x;
    const cy = c.y - camera.y;
    punchLight(dctx, cx, cy, 46, 0.5);
  }
  ctx.drawImage(dark, 0, 0);
}

// ---------- HUD ----------

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h - 4);
  }
}

function drawHud(ctx, game) {
  const p = game.player;
  // Top-left: health and hunger.
  bar(ctx, 16, 16, 220, 20, p.hp / p.maxHp, p.hp < 30 ? '#c0392b' : '#4caf50', 'HEALTH', `${Math.ceil(p.hp)}`);
  bar(ctx, 16, 42, 220, 20, p.hunger / p.maxHunger, p.hunger < 30 ? '#e67e22' : '#f2b705', 'HUNGER', `${Math.ceil(p.hunger)}`);
  // Top-center: day and clock.
  const day = game.day;
  const frac = game.dayFrac;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW_W / 2 - 130, 12, 260, 46);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${day} / 5`, VIEW_W / 2, 34);
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  const phase = isNight(frac) ? 'NIGHT — the wisps hunt' : frac > 0.6 ? 'Dusk — get to your fire' : 'Daytime — gather and build';
  ctx.fillText(phase, VIEW_W / 2, 52);
  // Sun / moon dial.
  const dialX = VIEW_W / 2 + 148;
  const dialY = 34;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 16, Math.PI, 0);
  ctx.stroke();
  const sunAngle = Math.PI + frac * Math.PI;
  const sx = dialX + Math.cos(sunAngle) * 16;
  const sy = dialY - Math.sin(sunAngle) * 16;
  ctx.fillStyle = isNight(frac) ? '#dfe6ff' : '#ffd94d';
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.fill();
  // Objective line on a dark pill so it reads over any terrain or the night.
  const objective = game.objective || '';
  if (objective) {
    ctx.font = '13px sans-serif';
    const ow = ctx.measureText(objective).width + 28;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(VIEW_W / 2 - ow / 2, 62, ow, 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(objective, VIEW_W / 2, 78);
  }
  // Minimap, top-right.
  drawMinimap(ctx, game);
  // Bottom: inventory bar.
  const items = [
    { id: 'wood', label: 'Wood', color: '#8a5a2e' },
    { id: 'stone', label: 'Stone', color: '#9aa0a8' },
    { id: 'fiber', label: 'Fibre', color: '#c2a95c' },
    { id: 'berry', label: 'Berry', color: '#8e3b9e' },
  ];
  const bw = 118;
  const bx = VIEW_W / 2 - (items.length * bw) / 2;
  const by = VIEW_H - 58;
  items.forEach((item, i) => {
    const x = bx + i * bw;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x + 2, by, bw - 4, 40);
    ctx.fillStyle = item.color;
    ctx.fillRect(x + 10, by + 12, 16, 16);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${p.inventory[item.id]}`, x + 32, by + 26);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#ddd';
    ctx.fillText(item.label, x + 52, by + 26);
  });
  // Tools line.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(16, VIEW_H - 58, 250, 40);
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  const tools = [];
  if (p.hasTorch) tools.push('Torch');
  if (p.hasSpear) tools.push('Spear');
  ctx.fillText(tools.length ? `Tools: ${tools.join(' · ')}` : 'No tools yet — press C to craft', 26, VIEW_H - 40);
  ctx.fillStyle = '#ccc';
  ctx.font = '12px sans-serif';
  ctx.fillText('E gather · Click/Space attack · Q eat berry · C craft', 26, VIEW_H - 22);
  // Toast message.
  if (game.message && game.messageTime > 0) {
    ctx.globalAlpha = Math.min(1, game.messageTime);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    const tw = ctx.measureText(game.message).width + 28;
    ctx.fillRect(VIEW_W / 2 - tw / 2, 92, tw, 30);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW_W / 2, 112);
    ctx.globalAlpha = 1;
  }
  // Night warning banner at dusk.
  if (frac > 0.6 && frac < 0.72 && game.state === 'play') {
    ctx.fillStyle = 'rgba(120, 20, 60, 0.75)';
    ctx.fillRect(VIEW_W / 2 - 190, VIEW_H - 120, 380, 30);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Night falls — get to your campfire!', VIEW_W / 2, VIEW_H - 100);
  }
}

function drawMinimap(ctx, game) {
  const mw = 150;
  const mh = 112;
  const mx = VIEW_W - mw - 16;
  const my = 16;
  const sx = mw / WORLD_WIDTH;
  const sy = mh / WORLD_HEIGHT;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
  ctx.fillStyle = '#4a7038';
  ctx.fillRect(mx, my, mw, mh);
  const { world } = game;
  ctx.fillStyle = '#3f7fb8';
  ctx.beginPath();
  ctx.ellipse(mx + world.pond.x * sx, my + world.pond.y * sy, world.pond.rx * sx, world.pond.ry * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8d8d8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mx + STONE_CIRCLE.x * sx, my + STONE_CIRCLE.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
  for (const s of world.structures) {
    ctx.fillStyle = s.kind === 'beacon' ? '#ffe066' : '#ff9d2e';
    ctx.beginPath();
    ctx.arc(mx + s.x * sx, my + s.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const c of game.creatures) {
    if (c.hp <= 0) continue;
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(mx + c.x * sx, my + c.y * sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const p = game.player;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(mx + p.x * sx, my + p.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('○ stone circle', mx, my + mh + 14);
}

// ---------- Overlays ----------

function drawCraftMenu(ctx, game) {
  const p = game.player;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 560;
  const h = 330;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  ctx.fillStyle = '#1e2b1a';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CRAFT & BUILD', VIEW_W / 2, y + 36);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#ddd';
  ctx.fillText('Press 1–5 to craft · C or Esc to close', VIEW_W / 2, y + 58);
  RECIPES.forEach((recipe, i) => {
    const ry = y + 76 + i * 48;
    const afford = canAfford(p.inventory, recipe.cost);
    const owned = (recipe.id === 'torch' && p.hasTorch) || (recipe.id === 'spear' && p.hasSpear);
    ctx.fillStyle = owned ? 'rgba(120,120,120,0.5)' : afford ? 'rgba(70,110,60,0.65)' : 'rgba(60,60,60,0.65)';
    ctx.fillRect(x + 16, ry, w - 32, 42);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, x + 28, ry + 18);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#ccc';
    ctx.fillText(recipe.hint, x + 28, ry + 34);
    const cost = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.fillStyle = afford ? '#a8e6a1' : '#ff9d9d';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(owned ? 'OWNED' : cost, x + w - 28, ry + 18);
  });
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERHOLLOW', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Five days. One island. Light the Beacon.', VIEW_W / 2, 228);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  const lines = [
    'Gather wood, stone, fibre and berries — hold E beside a tree, rock, bush or grass.',
    'Craft a torch and a spear, raise a campfire and walls — press C for the craft menu.',
    'At night the Gloomwisps hunt. Firelight keeps them back; your spear finishes them.',
    'Build the Beacon on the stone circle and light it with your torch to be rescued.',
    '',
    'WASD / arrows — move    ·    Mouse — aim    ·    E — gather    ·    Click / Space — attack',
    'Q — eat a berry    ·    C — craft    ·    M — mute    ·    P — pause',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW_W / 2, 290 + i * 28);
  });
  const pulse = 0.65 + Math.sin(game.time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER or CLICK to begin', VIEW_W / 2, 560);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#aaa';
  ctx.font = '13px sans-serif';
  ctx.fillText('A complete survival game — day and night, hunger and health, gathering, crafting, building, and things that hunt you after dark.', VIEW_W / 2, 610);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '16px sans-serif';
  ctx.fillText('Press P to keep surviving', VIEW_W / 2, VIEW_H / 2 + 26);
}

function drawEndScreen(ctx, game, won) {
  ctx.fillStyle = won ? 'rgba(20, 40, 16, 0.78)' : 'rgba(24, 8, 12, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = won ? '#ffe066' : '#ff7b6b';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'RESCUED!' : 'THE HOLLOW KEEPS YOU', VIEW_W / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  const cause = won
    ? `The Beacon burned bright on day ${game.day} — a ship saw it and came.`
    : `${game.deathCause || 'You fell'} on day ${game.day}.`;
  ctx.fillText(cause, VIEW_W / 2, 300);
  ctx.font = '16px sans-serif';
  ctx.fillText(`Days survived: ${game.day}  ·  Wood ${game.player.inventory.wood}  ·  Stone ${game.player.inventory.stone}  ·  Fibre ${game.player.inventory.fiber}`, VIEW_W / 2, 340);
  const pulse = 0.65 + Math.sin(game.time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 420);
  ctx.globalAlpha = 1;
}
