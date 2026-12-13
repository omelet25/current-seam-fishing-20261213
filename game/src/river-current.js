// The river itself: its banks, the fast and slow bands of current, the two
// foam seams between them, and the named spots a cast can land in.
// The whole game is about reading this water, so the flow field lives here
// and every other module asks it questions instead of guessing.

export const RIVER = {
  left: 0,
  right: 896, // the side panel owns everything right of here
  top: 122, // far bank ends, water begins
  bottom: 606, // water ends, near bank begins
  fisherX: 168,
  fisherY: 648,
  rodTipX: 302,
  rodTipY: 518,
};

// Two seams snake down the river: fast water above the upper seam, a slow
// glide between the seams, then the deep slow margin along the near bank.
const SEAM_BASES = [252, 468];

export function seamYAt(x, index) {
  const base = SEAM_BASES[index];
  return base + Math.sin(x * 0.006 + index * 2.1) * 26 + Math.sin(x * 0.017 + index) * 8;
}

export function nearestSeamDistance(x, y) {
  return Math.min(Math.abs(y - seamYAt(x, 0)), Math.abs(y - seamYAt(x, 1)));
}

// Current speed in pixels per second at a point. Fast tongue in the middle
// of the upper band, slack water in the eddies behind the rocks and log.
export function currentSpeedAt(x, y) {
  let speed;
  if (y < seamYAt(x, 0)) speed = 118; // fast tongue
  else if (y < seamYAt(x, 1)) speed = 58; // middle glide
  else speed = 26; // slow margin
  // Ease the steps so the seams themselves feel like a gradient.
  for (let i = 0; i < 2; i++) {
    const d = y - seamYAt(x, i);
    if (Math.abs(d) < 34) speed += (i === 0 ? -30 : -16) * (d / 34) * 0.5;
  }
  for (const eddy of EDDIES) {
    const dx = x - eddy.x;
    const dy = y - eddy.y;
    const dist = Math.hypot(dx, dy);
    if (dist < eddy.radius) speed *= 0.25 + 0.75 * (dist / eddy.radius);
  }
  return Math.max(6, speed);
}

// Rocks and the fallen log: slack pockets behind them, and cover a hooked
// fish will run for during the fight.
export const EDDIES = [
  { x: 512, y: 300, radius: 96, kind: "rock", name: "Rock Eddy" },
  { x: 700, y: 176, radius: 78, kind: "rock", name: "Split Rock" },
  { x: 756, y: 512, radius: 104, kind: "log", name: "Log Cover" },
];

export const DEEP_POOL = { x: 640, y: 392, radiusX: 190, radiusY: 92 };

// Which kind of water a point sits in, for species choice and spot names.
export function bandAt(x, y) {
  const poolDx = (x - DEEP_POOL.x) / DEEP_POOL.radiusX;
  const poolDy = (y - DEEP_POOL.y) / DEEP_POOL.radiusY;
  if (poolDx * poolDx + poolDy * poolDy < 1 && y > seamYAt(x, 0)) return "deep";
  if (nearestSeamDistance(x, y) < 30) return "seam";
  if (y < seamYAt(x, 0)) return "fast";
  if (y > seamYAt(x, 1)) return "slow";
  return "seam";
}

export function spotNameAt(x, y) {
  for (const eddy of EDDIES) {
    if (Math.hypot(x - eddy.x, y - eddy.y) < eddy.radius) return eddy.name;
  }
  const band = bandAt(x, y);
  if (band === "deep") return "Deep Pool";
  if (band === "seam") return y < 360 ? "Upper Seam" : "Lower Seam";
  if (band === "fast") return "Fast Tongue";
  return "Slow Margin";
}

export function isInWater(x, y) {
  return x > 14 && x < RIVER.right - 8 && y > RIVER.top + 6 && y < RIVER.bottom - 4;
}

export function hitsCover(x, y) {
  for (const eddy of EDDIES) {
    const core = eddy.kind === "log" ? 52 : 34;
    if (Math.hypot(x - eddy.x, y - eddy.y) < core) return eddy;
  }
  return null;
}

// Drift quality 0..1 at a point: best right on a seam, in water slow enough
// for the fly to look alive, and ruined by line drag pulling it across.
export function driftQualityAt(x, y, drag) {
  const seamCloseness = Math.max(0, 1 - nearestSeamDistance(x, y) / 92);
  const speed = currentSpeedAt(x, y);
  const speedScore = speed < 34 ? 0.55 : speed < 84 ? 1 : 0.45;
  const dragPenalty = Math.min(0.75, Math.abs(drag) * 0.8);
  return Math.max(0, Math.min(1, seamCloseness * 0.72 + speedScore * 0.38 - dragPenalty));
}
