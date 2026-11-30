// build.js — hands and hearth: gathering, crafting and building.
// The axe gathers wood, stone and berries; the pack builds campfires,
// palisade walls and torches. Everything costs what the Hollow provides.

export const RECIPES = [
  { key: 'campfire', name: 'Campfire', cost: { wood: 5 }, light: 150, blurb: 'Warmth, light, and safety. Wolves keep their distance.' },
  { key: 'wall', name: 'Palisade', cost: { wood: 4 }, light: 0, blurb: 'A staked wall. Wolves cannot pass it.' },
  { key: 'torch', name: 'Torch', cost: { wood: 2, stone: 1 }, light: 110, blurb: 'A small light to plant where the dark gathers.' },
];

export function canAfford(pack, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (pack[k] || 0) >= v);
}

export function payCost(pack, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) pack[k] -= v;
}

export function makeStructure(kind, x, y, time) {
  return { kind, x, y, born: time, flicker: Math.random() };
}

/** The nearest gatherable node inside axe range of a point and aim. */
export function nodeInReach(nodes, x, y, face, range, arc) {
  let best = null;
  let bestD = Infinity;
  for (const n of nodes) {
    if (!n.grown) continue;
    const nx = (n.x + 0.5) * 32;
    const ny = (n.y + 0.5) * 32;
    const dx = nx - x;
    const dy = ny - y;
    const d = Math.hypot(dx, dy);
    if (d > range + 20 || d < 4) continue;
    let da = Math.atan2(dy, dx) - face;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) > arc) continue;
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/** Strike a node: returns what the swing harvested, if anything. */
export function strikeNode(node, time) {
  node.hp--;
  if (node.kind === 'bush') {
    node.grown = false;
    node.regrowAt = time + 45;
    return { berry: 2 };
  }
  if (node.hp <= 0) {
    node.grown = false;
    node.regrowAt = time + 90;
    if (node.kind === 'tree') return { wood: 3 };
    if (node.kind === 'boulder') return { stone: 3 };
    if (node.kind === 'bloom') return { berry: 1, meat: 0 };
  }
  return {};
}

/** Regrow nodes whose time has come. */
export function regrowNodes(nodes, time) {
  for (const n of nodes) {
    if (!n.grown && time >= n.regrowAt) {
      n.grown = true;
      n.hp = n.maxHp;
    }
  }
}

/** Is the hero close enough to any fire to warm and heal? */
export function nearFire(structures, x, y) {
  for (const s of structures) {
    if (s.kind === 'campfire' && Math.hypot(x - s.x, y - s.y) < 130) return true;
  }
  return false;
}

/** All light sources: the hero's lantern plus every fire and torch. */
export function lights(structures, hero) {
  const out = [{ x: hero.x, y: hero.y, r: 90 }];
  for (const s of structures) {
    const recipe = RECIPES.find((r) => r.key === s.kind);
    if (recipe && recipe.light > 0) out.push({ x: s.x, y: s.y, r: recipe.light });
  }
  return out;
}
