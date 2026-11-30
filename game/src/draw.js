// draw.js — how the Hollow looks: terrain, creatures, firelight and HUD.
// Everything is drawn on one canvas; the night is a darkness layer with
// radial light cut out around the hero, the fires and the torches.

import { TILE, WORLD_W, WORLD_H, T_GRASS, T_MEADOW, T_DIRT, T_WATER, T_ROCK } from './terrain.js';
import { noise2, wobble } from './seed.js';
import { RECIPES } from './build.js';

const VIEW_W = 1280;
const VIEW_H = 720;

let lightCanvas = null;

/** Daylight factor 0 (deep night) to 1 (midday) from the day clock 0..1. */
export function daylight(dayT) {
  // Day runs 0..0.66 (dawn 0, noon ~0.33, dusk 0.66); night 0.66..1.
  if (dayT < 0.66) {
    const s = Math.sin((dayT / 0.66) * Math.PI);
    return 0.35 + 0.65 * s;
  }
  const n = (dayT - 0.66) / 0.34;
  return 0.22 + 0.1 * Math.sin(n * Math.PI);
}

function clampCam(cam, worldPx) {
  cam.x = Math.max(VIEW_W / 2 - 60, Math.min(worldPx - VIEW_W / 2 + 60, cam.x));
  cam.y = Math.max(VIEW_H / 2 - 60, Math.min(worldPx - VIEW_H / 2 + 60, cam.y));
}

export function drawGame(ctx, g) {
  const worldPx = WORLD_W * TILE;
  const cam = { x: g.hero.x, y: g.hero.y };
  clampCam(cam, worldPx);
  const ox = Math.round(cam.x - VIEW_W / 2);
  const oy = Math.round(cam.y - VIEW_H / 2);
  ctx.save();
  ctx.translate(-ox, -oy);

  drawTerrain(ctx, g, ox, oy);
  drawDrawables(ctx, g);
  drawFloaters(ctx, g);

  ctx.restore();
  drawLighting(ctx, g, ox, oy);
  drawSkyTint(ctx, g);
  drawHUD(ctx, g);
  if (g.state === 'title') drawTitle(ctx, g);
  if (g.state === 'won') drawEnd(ctx, g, true);
  if (g.state === 'lost') drawEnd(ctx, g, false);
}

function drawTerrain(ctx, g, ox, oy) {
  const { world } = g;
  const x0 = Math.max(0, Math.floor(ox / TILE));
  const y0 = Math.max(0, Math.floor(oy / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((ox + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((oy + VIEW_H) / TILE));
  const light = daylight(g.dayT);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = world.at(x, y);
      const v = noise2(x, y, world.seed + 31);
      const px = x * TILE;
      const py = y * TILE;
      if (t === T_WATER) {
        const shimmer = 0.5 + 0.5 * Math.sin(g.time * 1.4 + (x + y) * 0.7);
        ctx.fillStyle = `rgb(${34 + shimmer * 14 | 0}, ${90 + shimmer * 18 | 0}, ${140 + shimmer * 22 | 0})`;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(px + ((x * 7 + y * 3) % 24), py + 8 + ((y * 5) % 16), 10, 2);
        continue;
      }
      let base;
      if (t === T_MEADOW) base = [116, 168, 74];
      else if (t === T_DIRT) base = [150, 118, 80];
      else if (t === T_ROCK) base = [104, 104, 108];
      else base = [96, 148, 66];
      const shade = 0.9 + v * 0.2;
      ctx.fillStyle = `rgb(${base[0] * shade | 0}, ${base[1] * shade | 0}, ${base[2] * shade | 0})`;
      ctx.fillRect(px, py, TILE, TILE);
      if (t === T_GRASS || t === T_MEADOW) {
        ctx.strokeStyle = 'rgba(40,90,30,0.5)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          const gx = px + 4 + noise2(x * 3 + i, y * 3, 7) * 24;
          const gy = py + 6 + noise2(x * 3, y * 3 + i, 11) * 20;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 2, gy - 5);
          ctx.stroke();
        }
      }
      if (t === T_DIRT) {
        ctx.fillStyle = 'rgba(90,66,40,0.35)';
        ctx.beginPath();
        ctx.arc(px + 8 + v * 14, py + 10 + v * 10, 2.5, 0, Math.PI * 2);
        ctx.arc(px + 20 - v * 8, py + 22 - v * 6, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (t === T_ROCK) {
        // Stone ground: small pebbles on grey, never a spiked field.
        ctx.fillStyle = 'rgba(52,52,58,0.55)';
        ctx.beginPath();
        ctx.arc(px + 9 + v * 12, py + 12 + v * 8, 3, 0, Math.PI * 2);
        ctx.arc(px + 20 - v * 6, py + 22 - v * 8, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(140,140,148,0.5)';
        ctx.beginPath();
        ctx.arc(px + 10 + v * 12, py + 11 + v * 8, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawDrawables(ctx, g) {
  const items = [];
  for (const n of g.world.nodes) if (n.grown) items.push({ y: (n.y + 0.5) * TILE, f: () => drawNode(ctx, g, n) });
  for (const s of g.structures) items.push({ y: s.y, f: () => drawStructure(ctx, g, s) });
  for (const w of g.wolves) items.push({ y: w.y, f: () => drawWolf(ctx, g, w) });
  items.push({ y: g.hero.y, f: () => drawHero(ctx, g) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.f();
}

function drawNode(ctx, g, n) {
  const x = (n.x + 0.5) * TILE;
  const y = (n.y + 0.5) * TILE;
  const sway = Math.sin(g.time * 0.9 + n.sway) * 2;
  if (n.kind === 'tree') {
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(x - 4, y - 2, 8, 16);
    const s = n.size;
    ctx.fillStyle = '#2d5a2e';
    ctx.beginPath();
    ctx.moveTo(x + sway, y - 46 * s);
    ctx.lineTo(x - 20 * s, y - 8);
    ctx.lineTo(x + 20 * s, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a7038';
    ctx.beginPath();
    ctx.moveTo(x + sway, y - 58 * s);
    ctx.lineTo(x - 15 * s, y - 26);
    ctx.lineTo(x + 15 * s, y - 26);
    ctx.closePath();
    ctx.fill();
    if (n.hp < n.maxHp) drawHpPips(ctx, x, y - 64 * s, n.hp, n.maxHp);
  } else if (n.kind === 'boulder') {
    ctx.fillStyle = '#8a8d92';
    ctx.beginPath();
    ctx.moveTo(x - 15, y + 8);
    ctx.lineTo(x - 10, y - 12);
    ctx.lineTo(x + 8, y - 14);
    ctx.lineTo(x + 16, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9adb3';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 12);
    ctx.lineTo(x + 2, y - 16);
    ctx.lineTo(x + 8, y - 6);
    ctx.lineTo(x - 4, y - 2);
    ctx.closePath();
    ctx.fill();
    if (n.hp < n.maxHp) drawHpPips(ctx, x, y - 22, n.hp, n.maxHp);
  } else if (n.kind === 'bush') {
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(x - 8, y + 2, 9, 0, Math.PI * 2);
    ctx.arc(x + 8, y + 2, 9, 0, Math.PI * 2);
    ctx.arc(x, y - 6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    for (let i = 0; i < 4; i++) {
      const bx = x - 9 + i * 6 + Math.sin(n.sway + i) * 2;
      ctx.beginPath();
      ctx.arc(bx, y - 4 + (i % 2) * 5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.kind === 'bloom') {
    ctx.strokeStyle = '#3f7a3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y - 8);
    ctx.stroke();
    const glow = 0.6 + 0.4 * Math.sin(g.time * 2 + n.sway);
    ctx.fillStyle = `rgba(255, ${140 + glow * 60 | 0}, 60, ${0.85})`;
    ctx.beginPath();
    ctx.arc(x, y - 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,190,90,0.5)';
    ctx.beginPath();
    ctx.arc(x, y - 10, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHpPips(ctx, x, y, hp, max) {
  for (let i = 0; i < max; i++) {
    ctx.fillStyle = i < hp ? '#ffd34d' : 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 12 + i * 8, y, 6, 5);
  }
}

function drawStructure(ctx, g, s) {
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#7a7d82';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 15, s.y + Math.sin(a) * 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x - 10, s.y + 6);
    ctx.lineTo(s.x + 10, s.y - 4);
    ctx.moveTo(s.x + 10, s.y + 6);
    ctx.lineTo(s.x - 10, s.y - 4);
    ctx.stroke();
    const fl = 1 + 0.25 * Math.sin(g.time * 9 + s.flicker);
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 26 * fl);
    ctx.quadraticCurveTo(s.x + 9, s.y - 6, s.x, s.y + 4);
    ctx.quadraticCurveTo(s.x - 9, s.y - 6, s.x, s.y - 26 * fl);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 15 * fl);
    ctx.quadraticCurveTo(s.x + 5, s.y - 2, s.x, s.y + 4);
    ctx.quadraticCurveTo(s.x - 5, s.y - 2, s.x, s.y - 15 * fl);
    ctx.fill();
    // Embers rising, deterministic from time.
    ctx.fillStyle = 'rgba(255,150,60,0.8)';
    for (let i = 0; i < 4; i++) {
      const t = (g.time * 0.5 + i * 0.27 + s.flicker) % 1;
      ctx.fillRect(s.x - 6 + wobble(g.time + i, 3) * 12, s.y - 8 - t * 34, 2, 2);
    }
  } else if (s.kind === 'wall') {
    ctx.fillStyle = '#7a5230';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * 11 - 5, s.y + 12);
      ctx.lineTo(s.x + i * 11, s.y - 16);
      ctx.lineTo(s.x + i * 11 + 5, s.y + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#8f6538';
    ctx.fillRect(s.x - 18, s.y - 4, 36, 4);
  } else if (s.kind === 'torch') {
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(s.x - 2, s.y - 4, 4, 18);
    const fl = 1 + 0.3 * Math.sin(g.time * 11 + s.flicker);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 10, 6 * fl, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 10, 3 * fl, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, g, w) {
  if (w.dead) {
    // A slain wolf lies on its side, still and cooling.
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(0.35);
    ctx.fillStyle = '#332e38';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(19, -2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#332e38';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.lineTo(-20, 12);
    ctx.moveTo(-6, 6);
    ctx.lineTo(-10, 14);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const bob = Math.sin(w.stride) * 2;
  const lunge = w.state === 'lunge';
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.fillStyle = '#4a4254';
  ctx.beginPath();
  ctx.ellipse(0, -2 + bob * 0.3, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  const hx = Math.cos(Math.atan2(g.hero.y - w.y, g.hero.x - w.x)) * 20;
  const hy = Math.sin(Math.atan2(g.hero.y - w.y, g.hero.x - w.x)) * 12;
  ctx.beginPath();
  ctx.arc(hx, -6 + bob * 0.3 + hy * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(hx - 6, -12);
  ctx.lineTo(hx - 8, -20);
  ctx.lineTo(hx - 2, -14);
  ctx.moveTo(hx + 6, -12);
  ctx.lineTo(hx + 8, -20);
  ctx.lineTo(hx + 2, -14);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#3a3340';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, -4);
  ctx.quadraticCurveTo(-28, -8 + bob, -24, -16 + bob);
  ctx.stroke();
  // Glowing amber eyes — the threat reads at a glance.
  ctx.fillStyle = lunge ? '#ff5a2e' : '#ffb02e';
  ctx.beginPath();
  ctx.arc(hx + 3, -8 + hy * 0.4, 2.8, 0, Math.PI * 2);
  ctx.arc(hx - 3, -8 + hy * 0.4, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,176,46,0.35)';
  ctx.beginPath();
  ctx.arc(hx + 3, -8 + hy * 0.4, 5.5, 0, Math.PI * 2);
  ctx.arc(hx - 3, -8 + hy * 0.4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  if (w.hp < 3) drawHpPips(ctx, 0, -30, w.hp, 3);
  ctx.restore();
}

function drawHero(ctx, g) {
  const h = g.hero;
  const bob = h.moving ? Math.sin(g.time * 11) * 2 : Math.sin(g.time * 2) * 1;
  ctx.save();
  ctx.translate(h.x, h.y);
  if (g.time - h.hurtAt < 0.25) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(g.time * 40);
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#4a6b4f';
  ctx.beginPath();
  ctx.moveTo(0, -16 + bob * 0.3);
  ctx.lineTo(-11, 12);
  ctx.lineTo(11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d8263';
  ctx.beginPath();
  ctx.arc(0, -10 + bob * 0.3, 8, 0, Math.PI * 2);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#3c5a41';
  ctx.beginPath();
  ctx.arc(0, -14 + bob * 0.3, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(Math.cos(h.face) * 2, -14 + bob * 0.3 + Math.sin(h.face) * 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Axe: held out toward the aim, swinging on attack.
  const swing = h.swing > 0 ? Math.sin((h.swing / 0.34) * Math.PI) * 1.1 : 0;
  const aa = h.face + swing;
  ctx.strokeStyle = '#8a6b42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(Math.cos(h.face) * 8, -4 + Math.sin(h.face) * 8);
  ctx.lineTo(Math.cos(aa) * 24, -4 + Math.sin(aa) * 24);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(Math.cos(aa) * 26, -4 + Math.sin(aa) * 26, 5, 0, Math.PI * 2);
  ctx.fill();
  // Swing arc flash.
  if (h.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 46, h.face - 1.0, h.face + 1.0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloaters(ctx, g) {
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of g.floaters) {
    const age = g.time - f.born;
    if (age > 1.1) continue;
    ctx.globalAlpha = 1 - age / 1.1;
    ctx.fillStyle = f.color || '#ffe9a8';
    ctx.fillText(f.text, f.x, f.y - age * 34);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, g, ox, oy) {
  const light = daylight(g.dayT);
  if (light > 0.92) return; // full day: no darkness to cut
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW_W, VIEW_H);
  const dark = 0.62 * (1 - light);
  lc.fillStyle = `rgba(8, 12, 40, ${dark.toFixed(3)})`;
  lc.fillRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'destination-out';
  const punch = (x, y, r) => {
    const sx = x - ox;
    const sy = y - oy;
    if (sx < -r || sy < -r || sx > VIEW_W + r || sy > VIEW_H + r) return;
    const grad = lc.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
    grad.addColorStop(0, 'rgba(0,0,0,0.95)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = grad;
    lc.beginPath();
    lc.arc(sx, sy, r, 0, Math.PI * 2);
    lc.fill();
  };
  punch(g.hero.x, g.hero.y, 95);
  for (const s of g.structures) {
    const recipe = RECIPES.find((r) => r.key === s.kind);
    if (recipe && recipe.light > 0) {
      const fl = s.kind === 'campfire' ? 1 + 0.08 * Math.sin(g.time * 7 + s.flicker) : 1;
      punch(s.x, s.y, recipe.light * fl);
    }
  }
  lc.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawSkyTint(ctx, g) {
  const light = daylight(g.dayT);
  let color = null;
  if (g.dayT < 0.08) color = 'rgba(255,170,90,0.14)'; // dawn
  else if (g.dayT > 0.55 && g.dayT < 0.66) color = 'rgba(255,120,50,0.16)'; // dusk
  else if (g.dayT >= 0.66) color = `rgba(30,50,120,${(0.10 * (1 - light)).toFixed(3)})`; // night blue
  if (color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// ---------------------------------------------------------------- HUD

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.max(0, Math.min(1, frac))), h, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

function drawHUD(ctx, g) {
  const h = g.hero;
  ctx.textBaseline = 'alphabetic';
  // Top-left: day + clock.
  ctx.fillStyle = 'rgba(20,16,10,0.55)';
  ctx.beginPath();
  ctx.roundRect(14, 12, 250, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${h.day} of 3`, 26, 38);
  const isNight = g.dayT >= 0.66;
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = isNight ? '#9db4ff' : '#ffd34d';
  ctx.fillText(isNight ? '☾ Night — the wolves hunt' : '☀ Day — gather and build', 26, 60);
  // Clock arc.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(238, 44, 18, Math.PI, 0);
  ctx.stroke();
  const ca = Math.PI + g.dayT * Math.PI;
  ctx.fillStyle = isNight ? '#cdd8ff' : '#ffd34d';
  ctx.beginPath();
  ctx.arc(238 + Math.cos(ca) * 18, 44 + Math.sin(ca) * 18, 6, 0, Math.PI * 2);
  ctx.fill();

  // Health + hunger bars.
  bar(ctx, 14, 86, 220, 18, h.health / h.maxHealth, '#c0392b', `♥ ${Math.ceil(h.health)}`);
  bar(ctx, 14, 110, 220, 18, h.hunger / h.maxHunger, '#d98a2b', `🍖 ${Math.ceil(h.hunger)}`);

  // Inventory slots, bottom centre.
  const items = [
    { k: 'wood', icon: '🪵', n: h.pack.wood },
    { k: 'stone', icon: '🪨', n: h.pack.stone },
    { k: 'berry', icon: '🫐', n: h.pack.berry },
    { k: 'meat', icon: '🍖', n: h.pack.meat },
  ];
  const iw = 62;
  const ix0 = VIEW_W / 2 - (items.length * iw) / 2;
  ctx.font = '20px Georgia, serif';
  items.forEach((it, i) => {
    const x = ix0 + i * iw;
    ctx.fillStyle = 'rgba(20,16,10,0.6)';
    ctx.beginPath();
    ctx.roundRect(x, VIEW_H - 58, iw - 6, 46, 8);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(it.icon, x + (iw - 6) / 2, VIEW_H - 30);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(String(it.n), x + (iw - 6) / 2, VIEW_H - 16);
    ctx.font = '20px Georgia, serif';
  });

  // Build menu, bottom right.
  const bx = VIEW_W - 250;
  const by = VIEW_H - 118;
  ctx.fillStyle = 'rgba(20,16,10,0.6)';
  ctx.beginPath();
  ctx.roundRect(bx, by, 236, 106, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Build  [B]', bx + 12, by + 20);
  ctx.font = '13px Georgia, serif';
  RECIPES.forEach((r, i) => {
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    const afford = RECIPES[i] && Object.entries(r.cost).every(([k, v]) => (h.pack[k] || 0) >= v);
    ctx.fillStyle = h.selected === i ? '#ffd34d' : afford ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.fillText(`${i + 1} ${r.name} — ${cost}`, bx + 12, by + 42 + i * 22);
  });

  // Controls hint, bottom left.
  ctx.fillStyle = 'rgba(20,16,10,0.5)';
  ctx.beginPath();
  ctx.roundRect(14, VIEW_H - 52, 300, 40, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px Georgia, serif';
  ctx.fillText('WASD move · Click / Space swing axe', 24, VIEW_H - 34);
  ctx.fillText('E gather · F eat · 1-3 choose · B build', 24, VIEW_H - 18);

  // Toasts (objectives / warnings).
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px Georgia, serif';
  g.messages.forEach((m, i) => {
    const age = g.time - m.born;
    if (age > 4) return;
    ctx.globalAlpha = age > 3 ? 4 - age : 1;
    ctx.fillStyle = m.color || '#ffe9a8';
    ctx.fillText(m.text, VIEW_W / 2, 96 + i * 24);
  });
  ctx.globalAlpha = 1;

  // Hurt vignette.
  if (g.time - h.hurtAt < 0.4) {
    const a = 0.35 * (1 - (g.time - h.hurtAt) / 0.4);
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    grad.addColorStop(0, 'rgba(180,0,0,0)');
    grad.addColorStop(1, `rgba(180,0,0,${a.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(10,10,18,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL HOLLOW', VIEW_W / 2, 220);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Three days. One hearth. The wolves come at night.', VIEW_W / 2, 264);
  ctx.fillStyle = '#fff';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Gather wood, stone and berries by day. Build fires and walls.', VIEW_W / 2, 330);
  ctx.fillText('Eat to stay strong. Survive all three nights to win.', VIEW_W / 2, 356);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 22px Georgia, serif';
  const pulse = 0.7 + 0.3 * Math.sin(g.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('— Click to begin —', VIEW_W / 2, 430);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('WASD move · Mouse aim · Click swing · E gather · F eat · B build', VIEW_W / 2, 480);
}

function drawEnd(ctx, g, won) {
  ctx.fillStyle = won ? 'rgba(20,40,16,0.66)' : 'rgba(30,8,8,0.7)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd34d' : '#ff7b6b';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(won ? 'THE HOLLOW ENDURES' : 'THE HOLLOW CLAIMS YOU', VIEW_W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(
    won
      ? `You survived all three nights — ${g.hero.gathered} gathered, ${g.hero.built} built, ${g.hero.slain} wolves slain.`
      : `You fell on day ${g.hero.day}. The fire burns on without you.`,
    VIEW_W / 2,
    350,
  );
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Press R to wander the Hollow again', VIEW_W / 2, 400);
}
