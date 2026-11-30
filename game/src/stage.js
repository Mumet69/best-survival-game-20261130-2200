// stage.js — staged scenes for the screenshots: real renders of the game
// with the world arranged so one frame shows the whole survival loop.
// Each shot is deterministic: same seed, same frame, every time.

import { TILE } from './terrain.js';
import { makeStructure } from './build.js';
import { makeWolf } from './wolves.js';

/** Place a structure at a tile, returning it. */
function placeAt(structures, kind, tx, ty, time) {
  const s = makeStructure(kind, (tx + 0.5) * TILE, (ty + 0.5) * TILE, time);
  structures.push(s);
  return s;
}

/** Move the hero beside a tile and face a direction. */
function stand(hero, tx, ty, face) {
  hero.x = (tx + 0.5) * TILE;
  hero.y = (ty + 0.5) * TILE;
  hero.face = face;
}

/**
 * Arrange a shot. `g` is the live game object; this only sets state the
 * game itself can reach by playing (positions, time, inventory, structures).
 */
export function applyShot(g, name) {
  const { world, hero } = g;
  const cx = world.cx;
  const cy = world.cy;
  g.state = 'playing';
  // The clock is driven by g.time, so stage the time itself, not just dayT:
  // dayT is recomputed from g.time every tick.
  const setClock = (dayT, day) => {
    g.time = dayT * 75;
    g.dayT = dayT;
    hero.day = day;
    g.spawnAt = g.time + 120; // no extra wolves wander into the frame
  };

  if (name === 'start') {
    // Day 1 morning: the Warden by a fresh campfire, pack already holding
    // the morning's gathering, a wolf scouting the treeline at the edge.
    setClock(0.12, 1);
    hero.health = 100;
    hero.hunger = 88;
    hero.pack = { wood: 7, stone: 3, berry: 4, meat: 0 };
    hero.gathered = 9;
    stand(hero, cx + 2, cy + 3, -Math.PI / 2);
    placeAt(g.structures, 'campfire', cx, cy + 1, g.time);
    placeAt(g.structures, 'torch', cx + 4, cy + 1, g.time);
    const w = makeWolf((cx - 6) * TILE, (cy - 5) * TILE, () => 0.5);
    w.state = 'stalk';
    g.wolves.push(w);
    g.messages.push({ text: 'Day 1 — gather wood and stone before dark', born: g.time, color: '#ffe9a8' });
  } else if (name === 'play') {
    // Night: the fire blazing, three wolves closing in, the axe mid-swing.
    setClock(0.78, 2);
    hero.health = 76;
    hero.hunger = 61;
    hero.pack = { wood: 4, stone: 2, berry: 2, meat: 1 };
    hero.gathered = 24;
    hero.built = 3;
    stand(hero, cx + 1, cy + 3, Math.PI / 4);
    hero.swing = 0.2;
    placeAt(g.structures, 'campfire', cx, cy + 1, g.time);
    placeAt(g.structures, 'wall', cx - 3, cy + 4, g.time);
    placeAt(g.structures, 'wall', cx + 4, cy + 4, g.time);
    placeAt(g.structures, 'torch', cx + 4, cy, g.time);
    placeAt(g.structures, 'torch', cx - 4, cy, g.time);
    const spots = [
      [cx + 5, cy - 3],
      [cx - 6, cy - 2],
      [cx + 2, cy - 6],
    ];
    for (const [tx, ty] of spots) {
      const w = makeWolf(tx * TILE, ty * TILE, () => 0.5);
      w.state = 'stalk';
      g.wolves.push(w);
    }
    g.messages.push({ text: 'Night 2 — hold the fire!', born: g.time, color: '#ffb02e' });
  } else if (name === 'end') {
    // Dawn of day 3: a built camp, the night's wolf slain, the sun rising.
    setClock(0.03, 3);
    hero.health = 92;
    hero.hunger = 74;
    hero.pack = { wood: 11, stone: 6, berry: 5, meat: 2 };
    hero.gathered = 41;
    hero.built = 7;
    hero.slain = 4;
    stand(hero, cx + 1, cy + 3, -Math.PI / 2);
    placeAt(g.structures, 'campfire', cx, cy + 1, g.time);
    placeAt(g.structures, 'wall', cx - 3, cy + 4, g.time);
    placeAt(g.structures, 'wall', cx - 2, cy + 4, g.time);
    placeAt(g.structures, 'wall', cx + 3, cy + 4, g.time);
    placeAt(g.structures, 'wall', cx + 4, cy + 4, g.time);
    placeAt(g.structures, 'torch', cx + 4, cy, g.time);
    placeAt(g.structures, 'torch', cx - 4, cy, g.time);
    const w = makeWolf((cx + 6) * TILE, (cy + 2) * TILE, () => 0.5);
    w.dead = true;
    g.wolves.push(w);
    g.messages.push({ text: 'Dawn of day 3 — one night left. The Hollow endures.', born: g.time, color: '#ffe9a8' });
  }
}
