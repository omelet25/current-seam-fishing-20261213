// The tackle shop: four lines of gear, three tiers each. Every purchase
// changes how the cast, the drift or the fight actually behaves, and the
// side panel shows the next tier and its price at all times.

export const GEAR = [
  {
    id: "rod", name: "Rod", keyHint: "1",
    tiers: [
      { name: "Hazel Wand", price: 0, effect: "short, forgiving casts" },
      { name: "Split-Cane Rod", price: 45, effect: "longer, surer casts" },
      { name: "Graphite Seam Rod", price: 120, effect: "reach the far seam" },
    ],
  },
  {
    id: "line", name: "Line", keyHint: "2",
    tiers: [
      { name: "Cotton Line", price: 0, effect: "snaps if you bully a fish" },
      { name: "Silk Line", price: 35, effect: "holds far more tension" },
      { name: "Braided River Line", price: 95, effect: "lean on big fish safely" },
    ],
  },
  {
    id: "flies", name: "Flies", keyHint: "3",
    tiers: [
      { name: "Grey Midge", price: 0, effect: "fish inspect it slowly" },
      { name: "Seam Emerger", price: 30, effect: "sooner bites, wider window" },
      { name: "Golden Dun Box", price: 85, effect: "rare fish rise to these" },
    ],
  },
  {
    id: "waders", name: "Waders", keyHint: "4",
    tiers: [
      { name: "Rolled Trousers", price: 0, effect: "drag pulls the fly off the seam" },
      { name: "Canvas Waders", price: 40, effect: "steadier mend, less drag" },
      { name: "Felt-Sole Waders", price: 100, effect: "drift stays true" },
    ],
  },
];

export function gearById(id) {
  return GEAR.find((g) => g.id === id);
}

export function nextTier(owned, id) {
  const gear = gearById(id);
  const level = owned[id] || 0;
  return level + 1 < gear.tiers.length ? gear.tiers[level + 1] : null;
}

export function ownedTierName(owned, id) {
  return gearById(id).tiers[owned[id] || 0].name;
}

// Translate owned tiers into the numbers the cast, drift and fight use.
export function gearStats(owned) {
  const rod = owned.rod || 0;
  const line = owned.line || 0;
  const flies = owned.flies || 0;
  const waders = owned.waders || 0;
  return {
    castRangePx: [560, 700, 840][rod],
    castSweetSpot: [13, 19, 26][rod], // power points of forgiveness
    tensionLimit: [104, 126, 148][line],
    biteSpeed: [1, 1.35, 1.8][flies],
    biteWindowBonus: [0, 0.18, 0.36][flies],
    rareFishBonus: [0, 0.04, 0.12][flies],
    dragResistance: [1, 0.62, 0.34][waders],
    mendPower: [46, 64, 86][waders],
  };
}

// Try to buy the next tier of a gear line. Returns a message for the player
// either way; money never goes negative and a maxed line stays maxed.
export function buyNextTier(state, id) {
  const gear = gearById(id);
  const tier = nextTier(state.owned, id);
  if (!tier) return `${gear.name} is already your best.`;
  if (state.money < tier.price) {
    return `${tier.name} costs $${tier.price} — you have $${state.money}.`;
  }
  state.money -= tier.price;
  state.owned[id] = (state.owned[id] || 0) + 1;
  return `Bought ${tier.name} for $${tier.price}: ${tier.effect}.`;
}
