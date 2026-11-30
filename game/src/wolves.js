// wolves.js — the Ember Wolves: the Hollow's night threat.
// They hunt by scent at night, keep clear of campfire light, and fall to
// three axe swings, leaving meat behind.

export const WOLF_SPEED = 138;
export const WOLF_RADIUS = 14;
export const WOLF_HP = 3;
export const WOLF_DAMAGE = 12;
export const WOLF_BITE_COOLDOWN = 0.9;

export function makeWolf(x, y, rng) {
  return {
    x, y,
    hp: WOLF_HP,
    state: 'stalk', // 'stalk' | 'lunge' | 'flee'
    biteAt: 0,
    howl: rng() * Math.PI * 2,
    stride: rng() * Math.PI * 2,
    dead: false,
    dropGiven: false,
  };
}

/** Where a wolf appears: just outside the camera, at the world's edge of night. */
export function spawnPoint(hero, rng, worldPx) {
  const angle = rng() * Math.PI * 2;
  const dist = 560 + rng() * 220;
  const x = Math.max(40, Math.min(worldPx - 40, hero.x + Math.cos(angle) * dist));
  const y = Math.max(40, Math.min(worldPx - 40, hero.y + Math.sin(angle) * dist));
  return { x, y };
}

function distToFire(x, y, structures) {
  let best = Infinity;
  for (const s of structures) {
    if (s.kind === 'campfire' || s.kind === 'torch') {
      const d = Math.hypot(x - s.x, y - s.y);
      if (d < best) best = d;
    }
  }
  return best;
}

/** Step one wolf: stalk the hero, lunge in range, shy from firelight. */
export function stepWolf(wolf, hero, structures, world, dt, time) {
  if (wolf.dead) return;
  wolf.biteAt = Math.max(0, wolf.biteAt - dt);
  const dx = hero.x - wolf.x;
  const dy = hero.y - wolf.y;
  const d = Math.hypot(dx, dy) || 1;
  const fire = distToFire(wolf.x, wolf.y, structures);
  const FIRE_SHY = 96; // wolves will not step inside a fire's glow

  let mx = dx / d;
  let my = dy / d;
  let speed = WOLF_SPEED;
  if (fire < FIRE_SHY && d > 130) {
    // Circle the fire's edge instead of charging through the light.
    const fx = wolf.x - hero.x;
    const fy = wolf.y - hero.y;
    const fd = Math.hypot(fx, fy) || 1;
    mx = -fy / fd;
    my = fx / fd;
    speed = WOLF_SPEED * 0.7;
  }
  if (d < 26 && wolf.biteAt <= 0) {
    wolf.state = 'lunge';
    wolf.biteAt = WOLF_BITE_COOLDOWN;
  } else if (d > 60) {
    wolf.state = 'stalk';
  }
  const step = speed * dt * (wolf.state === 'lunge' ? 1.6 : 1);
  const nx = wolf.x + mx * step;
  const ny = wolf.y + my * step;
  const tx = Math.floor(nx / 32);
  const ty = Math.floor(ny / 32);
  if (!world.solid(tx, ty)) {
    wolf.x = nx;
    wolf.y = ny;
  } else if (!world.solid(tx, Math.floor(wolf.y / 32))) {
    wolf.x = nx;
  } else if (!world.solid(Math.floor(wolf.x / 32), ty)) {
    wolf.y = ny;
  }
  wolf.stride += dt * (wolf.state === 'lunge' ? 14 : 9);
}

/** Does this wolf's bite land on the hero right now? */
export function wolfBite(wolf, hero) {
  if (wolf.dead) return false;
  if (wolf.state !== 'lunge') return false;
  const d = Math.hypot(hero.x - wolf.x, hero.y - wolf.y);
  return d < 30;
}
