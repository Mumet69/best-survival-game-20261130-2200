// hero.js — the Warden: the player character, their body and their pack.
// Health, hunger, stamina-free movement and a four-slot inventory.

export const HERO_SPEED = 155; // px per second
export const HERO_RADIUS = 13;
export const AXE_RANGE = 52;
export const AXE_ARC = 1.0; // radians either side of the aim
export const AXE_COOLDOWN = 0.34; // seconds between swings

export function makeHero(world) {
  const spawn = { x: (world.cx + 0.5) * 32, y: (world.cy + 2.5) * 32 };
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    face: -Math.PI / 2, // facing up the clearing
    moving: false,
    health: 100,
    maxHealth: 100,
    hunger: 100,
    maxHunger: 100,
    day: 1,
    swing: 0, // seconds left on the axe swing animation
    swingAt: 0, // cooldown left before the next swing
    hurtAt: 0, // invulnerability window after taking a hit
    pack: { wood: 0, stone: 0, berry: 0, meat: 0 },
    gathered: 0, // lifetime gathered count (for the dossier of deeds)
    built: 0,
    slain: 0,
    selected: 0, // selected build slot: 0 campfire, 1 wall, 2 torch
  };
}

/** Eat one berry: +26 hunger. Eat one meat: +45 hunger, +6 health. */
export function eat(hero, kind) {
  if (kind === 'berry' && hero.pack.berry > 0 && hero.hunger < hero.maxHunger) {
    hero.pack.berry--;
    hero.hunger = Math.min(hero.maxHunger, hero.hunger + 26);
    return 'berry';
  }
  if (kind === 'meat' && hero.pack.meat > 0 && (hero.hunger < hero.maxHunger || hero.health < hero.maxHealth)) {
    hero.pack.meat--;
    hero.hunger = Math.min(hero.maxHunger, hero.hunger + 45);
    hero.health = Math.min(hero.maxHealth, hero.health + 6);
    return 'meat';
  }
  return null;
}

/** Move the hero, sliding along solid tiles and structures. */
export function moveHero(hero, world, structures, dt, ix, iy) {
  const len = Math.hypot(ix, iy);
  hero.moving = len > 0.01;
  if (!hero.moving) return;
  const nx = ix / len;
  const ny = iy / len;
  hero.face = Math.atan2(ny, nx);
  const step = HERO_SPEED * dt;
  const tryX = hero.x + nx * step;
  const tryY = hero.y + ny * step;
  if (!blocked(world, structures, tryX, hero.y, HERO_RADIUS)) hero.x = tryX;
  if (!blocked(world, structures, hero.x, tryY, HERO_RADIUS)) hero.y = tryY;
  const W = 72 * 32;
  hero.x = Math.max(HERO_RADIUS + 2, Math.min(W - HERO_RADIUS - 2, hero.x));
  hero.y = Math.max(HERO_RADIUS + 2, Math.min(W - HERO_RADIUS - 2, hero.y));
}

function blocked(world, structures, x, y, r) {
  const tx = Math.floor(x / 32);
  const ty = Math.floor(y / 32);
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      if (world.solid(tx + ox, ty + oy)) {
        const cx = (tx + ox) * 32;
        const cy = (ty + oy) * 32;
        const nx = Math.max(cx, Math.min(x, cx + 32));
        const ny = Math.max(cy, Math.min(y, cy + 32));
        if ((x - nx) * (x - nx) + (y - ny) * (y - ny) < r * r) return true;
      }
    }
  }
  for (const s of structures) {
    if (s.kind === 'wall') {
      const dx = x - s.x;
      const dy = y - s.y;
      if (dx * dx + dy * dy < (r + 15) * (r + 15)) return true;
    }
  }
  return false;
}

/** Drain hunger over time; starving drains health. Returns true when the hero dies. */
export function drainHero(hero, dt, nearFire) {
  hero.hunger = Math.max(0, hero.hunger - dt * 0.55);
  if (hero.hunger <= 0) hero.health -= dt * 2.2;
  if (nearFire && hero.hunger > 25 && hero.health < hero.maxHealth) {
    hero.health = Math.min(hero.maxHealth, hero.health + dt * 1.6);
  }
  return hero.health <= 0;
}
