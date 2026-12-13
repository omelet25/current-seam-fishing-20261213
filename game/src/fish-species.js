// Fish species of the Current Seam river: where each one holds, when it feeds,
// how hard it fights, what it is worth, and the colours it is drawn with.
// Bands: "seam" = the foam line between fast and slow water, "slow" = eddies
// and margins, "fast" = the main push of the current, "deep" = the pool.

export const SPECIES = [
  {
    id: "rainbow-trout", name: "Rainbow Trout", band: "seam",
    minCm: 24, maxCm: 46, valuePerCm: 0.55, strength: 0.55,
    biteWindow: 0.95, rarity: 1.0,
    activity: { morning: 1.0, midday: 0.65, evening: 1.15 },
    colors: { body: "#7fae8e", belly: "#e8e3c8", fin: "#c96f5a", mark: "#b5446e" },
    pattern: "rainbow-band",
  },
  {
    id: "brown-trout", name: "Brown Trout", band: "slow",
    minCm: 26, maxCm: 54, valuePerCm: 0.62, strength: 0.7,
    biteWindow: 0.8, rarity: 0.8,
    activity: { morning: 0.8, midday: 0.5, evening: 1.3 },
    colors: { body: "#9a7b4f", belly: "#e6d3a3", fin: "#7c5a33", mark: "#4c3319" },
    pattern: "dark-spots",
  },
  {
    id: "grayling", name: "Grayling", band: "seam",
    minCm: 22, maxCm: 40, valuePerCm: 0.7, strength: 0.45,
    biteWindow: 0.85, rarity: 0.75,
    activity: { morning: 1.2, midday: 0.9, evening: 0.8 },
    colors: { body: "#8fa3b8", belly: "#dfe7ee", fin: "#7a5fa0", mark: "#54677c" },
    pattern: "sail-fin",
  },
  {
    id: "chub", name: "Chub", band: "slow",
    minCm: 25, maxCm: 48, valuePerCm: 0.34, strength: 0.5,
    biteWindow: 1.1, rarity: 1.15,
    activity: { morning: 0.9, midday: 1.1, evening: 0.9 },
    colors: { body: "#8b927f", belly: "#e3e0cd", fin: "#a85b4a", mark: "#5c6353" },
    pattern: "scales",
  },
  {
    id: "barbel", name: "Barbel", band: "fast",
    minCm: 34, maxCm: 66, valuePerCm: 0.5, strength: 0.95,
    biteWindow: 0.75, rarity: 0.55,
    activity: { morning: 0.7, midday: 1.0, evening: 1.1 },
    colors: { body: "#a08b62", belly: "#e8ddba", fin: "#8a6f45", mark: "#6d5836" },
    pattern: "whiskers",
  },
  {
    id: "pike", name: "Pike", band: "deep",
    minCm: 42, maxCm: 84, valuePerCm: 0.58, strength: 1.15,
    biteWindow: 0.7, rarity: 0.4,
    activity: { morning: 1.1, midday: 0.6, evening: 1.2 },
    colors: { body: "#5f7d4a", belly: "#d9e2b8", fin: "#49603a", mark: "#e8e6b0" },
    pattern: "pale-spots",
  },
  {
    id: "golden-dace", name: "Golden Dace", band: "seam",
    minCm: 18, maxCm: 30, valuePerCm: 1.9, strength: 0.4,
    biteWindow: 0.65, rarity: 0.16,
    activity: { morning: 0.35, midday: 0.15, evening: 1.6 },
    colors: { body: "#e0aa3e", belly: "#f7e3a1", fin: "#c97b2d", mark: "#a8641c" },
    pattern: "gold-shine",
  },
  {
    id: "stone-loach", name: "Stone Loach", band: "fast",
    minCm: 12, maxCm: 22, valuePerCm: 0.42, strength: 0.25,
    biteWindow: 1.2, rarity: 0.9,
    activity: { morning: 1.0, midday: 1.0, evening: 0.7 },
    colors: { body: "#b09a7a", belly: "#eadfc4", fin: "#967c58", mark: "#6e5638" },
    pattern: "mottle",
  },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

// How much a species likes the water the fly landed in: its home band counts
// most, a neighbouring band a little, the wrong water almost not at all.
export function bandAffinity(species, band) {
  if (species.band === band) return 1;
  const neighbours = {
    seam: ["fast", "slow"],
    fast: ["seam"],
    slow: ["seam", "deep"],
    deep: ["slow"],
  };
  return neighbours[species.band].includes(band) ? 0.35 : 0.06;
}

// Pick which fish is watching this drift, weighted by rarity, by how well
// the landing band suits it, and by whether this hour is its feeding time.
// A clean drift on the seam also tilts the table toward the better fish.
export function pickSpeciesForDrift(random, band, timeOfDay, driftQuality) {
  let total = 0;
  const weights = SPECIES.map((species) => {
    let weight = species.rarity * bandAffinity(species, band);
    weight *= species.activity[timeOfDay] || 0.5;
    if (driftQuality > 0.65 && species.valuePerCm > 0.55) weight *= 1.7;
    total += weight;
    return weight;
  });
  let roll = random() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[SPECIES.length - 1];
}

// Size is bell-shaped inside the species range; a long clean drift and the
// right hour both nudge the roll toward the bigger end.
export function rollCatchSizeCm(random, species, driftQuality) {
  const bell = (random() + random() + random()) / 3;
  const nudged = Math.min(1, bell + driftQuality * 0.14);
  return Math.round(species.minCm + (species.maxCm - species.minCm) * nudged);
}

export function catchValueDollars(species, sizeCm) {
  return Math.max(2, Math.round(sizeCm * species.valuePerCm));
}

export function catchWeightKg(species, sizeCm) {
  const girth = species.id === "pike" || species.id === "barbel" ? 1.25 : 1;
  return Math.round(Math.pow(sizeCm / 52, 3) * girth * 100) / 100;
}
