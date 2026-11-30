// game.js — the Hollow's heartbeat: loop, clock, combat and the wolf director.
// One fixed timestep, one seeded world, three days to survive.

import { makeWorld, TILE, WORLD_W } from './terrain.js';
import { makeHero, moveHero, drainHero, eat, AXE_RANGE, AXE_ARC } from './hero.js';
import { makeWolf, spawnPoint, stepWolf, wolfBite } from './wolves.js';
import { RECIPES, canAfford, payCost, makeStructure, nodeInReach, strikeNode, regrowNodes, nearFire } from './build.js';
import { makeInput, moveVector, wasPressed, endTick } from './keys.js';
import { makeSound, unlockSound, sfx } from './sound.js';
import { drawGame } from './draw.js';
import { applyShot } from './stage.js';
import { mulberry32, hashSeed } from './seed.js';

const DAY_LENGTH = 75; // seconds per full day (50 day, 25 night)
const DAYS_TO_WIN = 3;
const STEP = 1 / 60;
const VIEW_W = 1280;
const VIEW_H = 720;

function params() {
  const q = new URLSearchParams(location.search);
  return {
    seed: q.get('seed') || 'emberfall-7',
    shot: q.get('shot') || '',
  };
}

function makeGame() {
  const { seed, shot } = params();
  const seedNum = hashSeed(seed);
  const world = makeWorld(seedNum);
  const hero = makeHero(world);
  const canvas = document.getElementById('game');
  const g = {
    world,
    hero,
    wolves: [],
    structures: [],
    floaters: [],
    messages: [],
    time: 0,
    dayT: 0.06, // morning of day 1
    state: shot ? 'playing' : 'title',
    input: makeInput(canvas),
    sound: makeSound(),
    rng: mulberry32(seedNum + 77),
    spawnAt: 0,
    over: false,
  };
  if (shot) applyShot(g, shot);
  else g.messages.push({ text: 'Day 1 — gather wood and stone before dark', born: 0, color: '#ffe9a8' });
  return g;
}

function toast(g, text, color) {
  g.messages.push({ text, born: g.time, color: color || '#ffe9a8' });
  if (g.messages.length > 4) g.messages.shift();
}

function floater(g, x, y, text, color) {
  g.floaters.push({ x, y, text, born: g.time, color: color || '#ffe9a8' });
  if (g.floaters.length > 12) g.floaters.shift();
}

function swingAxe(g) {
  const h = g.hero;
  if (h.swingAt > 0 || g.state !== 'playing') return;
  h.swingAt = 0.34;
  h.swing = 0.34;
  // Wolves first: the axe answers the threat before the trees.
  let hitWolf = false;
  for (const w of g.wolves) {
    if (w.dead) continue;
    const dx = w.x - h.x;
    const dy = w.y - h.y;
    const d = Math.hypot(dx, dy);
    if (d > AXE_RANGE + 14) continue;
    let da = Math.atan2(dy, dx) - h.face;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) > AXE_ARC) continue;
    w.hp--;
    hitWolf = true;
    floater(g, w.x, w.y - 24, 'hit!', '#ffb02e');
    if (w.hp <= 0) {
      w.dead = true;
      h.slain++;
      h.pack.meat += 1;
      floater(g, w.x, w.y - 40, '+1 meat', '#ff9a7a');
      sfx.wolfDie(g.sound);
    }
    break;
  }
  if (!hitWolf) {
    const node = nodeInReach(g.world.nodes, h.x, h.y, h.face, AXE_RANGE, AXE_ARC);
    if (node) {
      const got = strikeNode(node, g.time);
      sfx.chop(g.sound);
      for (const [k, v] of Object.entries(got)) {
        h.pack[k] = (h.pack[k] || 0) + v;
        h.gathered += v;
        const nx = (node.x + 0.5) * TILE;
        const ny = (node.y + 0.5) * TILE;
        floater(g, nx, ny - 20, `+${v} ${k}`, '#ffe9a8');
      }
      if (Object.keys(got).length === 0) floater(g, h.x, h.y - 30, 'chop…', '#fff');
    }
  }
}

function gatherNear(g) {
  const h = g.hero;
  let best = null;
  let bestD = 70;
  for (const n of g.world.nodes) {
    if (!n.grown) continue;
    const d = Math.hypot((n.x + 0.5) * TILE - h.x, (n.y + 0.5) * TILE - h.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  if (!best) return;
  h.face = Math.atan2((best.y + 0.5) * TILE - h.y, (best.x + 0.5) * TILE - h.x);
  swingAxe(g);
}

function tryBuild(g) {
  const h = g.hero;
  const recipe = RECIPES[h.selected];
  if (!recipe) return;
  if (!canAfford(h.pack, recipe)) {
    toast(g, `Need ${Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ')} for a ${recipe.name}`, '#ff9a7a');
    return;
  }
  const tx = Math.floor((h.x + Math.cos(h.face) * 48) / TILE);
  const ty = Math.floor((h.y + Math.sin(h.face) * 48) / TILE);
  if (g.world.solid(tx, ty)) {
    toast(g, 'No room to build there', '#ff9a7a');
    return;
  }
  const px = (tx + 0.5) * TILE;
  const py = (ty + 0.5) * TILE;
  if (g.structures.some((s) => Math.hypot(s.x - px, s.y - py) < 30)) {
    toast(g, 'Something already stands there', '#ff9a7a');
    return;
  }
  if (Math.hypot(h.x - px, h.y - py) < 26) {
    toast(g, 'Step back a little to build', '#ff9a7a');
    return;
  }
  payCost(h.pack, recipe);
  g.structures.push(makeStructure(recipe.key, px, py, g.time));
  h.built++;
  sfx.craft(g.sound);
  floater(g, px, py - 24, `${recipe.name} built!`, '#8aff9a');
}

function stepGame(g, dt) {
  const h = g.hero;
  const input = g.input;
  if (g.state === 'title') {
    if (input.clicked) {
      g.state = 'playing';
      unlockSound(g.sound);
    }
    endTick(input);
    return;
  }
  if (g.state === 'won' || g.state === 'lost') {
    if (wasPressed(input, 'r')) location.reload();
    endTick(input);
    return;
  }

  // Aim follows the mouse: compare the mouse with the hero's screen spot,
  // which is off-centre wherever the camera clamps at the world's edge.
  const worldPx = WORLD_W * TILE;
  const camX = Math.max(VIEW_W / 2 - 60, Math.min(worldPx - VIEW_W / 2 + 60, h.x));
  const camY = Math.max(VIEW_H / 2 - 60, Math.min(worldPx - VIEW_H / 2 + 60, h.y));
  const heroScreenX = h.x - (camX - VIEW_W / 2);
  const heroScreenY = h.y - (camY - VIEW_H / 2);
  const mdx = input.mouseX - heroScreenX;
  const mdy = input.mouseY - heroScreenY;
  if (Math.hypot(mdx, mdy) > 24) h.face = Math.atan2(mdy, mdx);

  const mv = moveVector(input);
  moveHero(h, g.world, g.structures, dt, mv.x, mv.y);

  h.swingAt = Math.max(0, h.swingAt - dt);
  h.swing = Math.max(0, h.swing - dt);
  if (input.clicked || wasPressed(input, ' ')) swingAxe(g);
  if (wasPressed(input, 'e')) gatherNear(g);
  if (wasPressed(input, 'f')) {
    const ate = eat(h, 'berry') || eat(h, 'meat');
    if (ate) sfx.eat(g.sound);
    else toast(g, h.pack.berry + h.pack.meat > 0 ? 'Not hungry right now' : 'Nothing to eat — gather berries', '#ff9a7a');
  }
  if (wasPressed(input, '1')) h.selected = 0;
  if (wasPressed(input, '2')) h.selected = 1;
  if (wasPressed(input, '3')) h.selected = 2;
  if (wasPressed(input, 'b')) tryBuild(g);
  if (wasPressed(input, 'r')) location.reload();

  // The clock: dayT 0..1 across DAY_LENGTH seconds; a wrap is a new day.
  const before = g.dayT;
  g.dayT = (g.time % DAY_LENGTH) / DAY_LENGTH;
  if (g.dayT < before) {
    h.day++;
    if (h.day > DAYS_TO_WIN) {
      g.state = 'won';
      sfx.dawn(g.sound);
    } else {
      toast(g, `Day ${h.day} — the Hollow wakes`, '#ffe9a8');
      sfx.dawn(g.sound);
    }
  }
  const wasNight = before >= 0.66;
  const isNight = g.dayT >= 0.66;
  if (isNight && !wasNight) {
    toast(g, `Night ${h.day} — the wolves hunt`, '#ffb02e');
    sfx.night(g.sound);
  }

  // Hunger, warmth and the slow cost of the night.
  if (drainHero(h, dt, nearFire(g.structures, h.x, h.y))) {
    g.state = 'lost';
    endTick(input);
    return;
  }

  // The wolf director: at night the Hollow sends hunters.
  const want = isNight ? Math.min(1 + h.day, 5) : 0;
  const alive = g.wolves.filter((w) => !w.dead).length;
  if (alive < want && g.time >= g.spawnAt) {
    const p = spawnPoint(h, g.rng, worldPx);
    g.wolves.push(makeWolf(p.x, p.y, g.rng));
    g.spawnAt = g.time + 4;
  }
  for (const w of g.wolves) {
    if (w.dead) continue;
    stepWolf(w, h, g.structures, g.world, dt, g.time);
    if (wolfBite(w, h) && g.time - h.hurtAt > 0.7) {
      h.health -= 12;
      h.hurtAt = g.time;
      sfx.hurt(g.sound);
      const d = Math.hypot(h.x - w.x, h.y - w.y) || 1;
      h.x += ((h.x - w.x) / d) * 18;
      h.y += ((h.y - w.y) / d) * 18;
      if (h.health <= 0) {
        g.state = 'lost';
        break;
      }
    }
  }
  regrowNodes(g.world.nodes, g.time);
  endTick(input);
}

function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const g = makeGame();
  window.__game = g;
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      g.time += STEP;
      stepGame(g, STEP);
      acc -= STEP;
    }
    drawGame(ctx, g);
    // Signal the screenshot harness that the first real frame is on screen.
    window.__shotReady = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main();
