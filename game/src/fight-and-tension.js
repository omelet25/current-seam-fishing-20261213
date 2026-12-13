// The fight: a hooked fish runs for cover, the line's tension is the whole
// conversation. Reel to gain line and tire the fish, ease off when the
// tension climbs toward the snap point, steer with ← → to turn it away
// from the rocks and the log, and never let the line go slack for long.

import { RIVER, EDDIES } from "./river-current.js";
import { gearStats } from "./gear-shop.js";

export function startFight(state) {
  const species = state.drift.watcher;
  state.fight = {
    species,
    sizeCm: state.drift.watcherSizeCm,
    x: state.fly.x,
    y: state.fly.y,
    vx: 30,
    vy: -20,
    tension: 42,
    stamina: 55 + species.strength * 70 + state.drift.watcherSizeCm * 0.55,
    staminaMax: 55 + species.strength * 70 + state.drift.watcherSizeCm * 0.55,
    runTimer: 1.5,
    running: false,
    snapDanger: 0,
    slackDanger: 0,
    snagDanger: 0,
    runToCover: false,
    jumpTimer: 2.2,
    jumping: 0,
    seconds: 0,
    reelClickTimer: 0,
  };
  state.phase = "fight";
  state.message = `Hooked a ${species.name}, ${state.fight.sizeCm}cm! Hold Space / mouse to reel, release to give line, ← → to steer.`;
}

export function tensionLabel(tension, limit) {
  const ratio = tension / limit;
  if (ratio < 0.18) return "SLACK — hook may slip";
  if (ratio < 0.55) return "steady pressure";
  if (ratio < 0.82) return "strong — fish tiring";
  if (ratio < 1) return "DANGER — ease off!";
  return "SNAPPING!";
}

export function distanceToBankPx(fight) {
  return Math.hypot(fight.x - RIVER.fisherX, fight.y - (RIVER.bottom - 18));
}

// One frame of fight. Returns "landed", "snapped", "slipped", "snagged"
// or null. The fish thinks in runs: it bolts for the nearest cover, rests,
// then bolts again, weaker each time its stamina drains under pressure.
export function updateFight(state, dt, input, random) {
  const fight = state.fight;
  const stats = gearStats(state.owned);
  fight.seconds += dt;

  fight.runTimer -= dt;
  if (fight.runTimer <= 0) {
    fight.running = !fight.running;
    if (fight.running) fight.runToCover = random() < 0.55;
    fight.runTimer = fight.running
      ? 0.8 + random() * 1.1
      : 0.9 + random() * 1.4 * (1.4 - fight.stamina / fight.staminaMax);
  }

  // Steering: rod angle pulls the fish sideways, away from cover.
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const homeX = RIVER.fisherX + 40;
  const homeY = RIVER.bottom - 24;
  const toHome = Math.atan2(homeY - fight.y, homeX - fight.x);

  let pullX = 0;
  let pullY = 0;
  if (input.reeling) {
    const reelSpeed = 152 - fight.species.strength * 30;
    pullX += Math.cos(toHome) * reelSpeed;
    pullY += Math.sin(toHome) * reelSpeed;
  }
  if (fight.running) {
    const cover = nearestCover(fight.x, fight.y);
    // Some runs bolt for cover, others just tear downstream into open water.
    const runAngle = fight.runToCover
      ? Math.atan2(cover.y - fight.y, cover.x - fight.x)
      : Math.atan2((fight.y < 360 ? -0.4 : 0.4), 1);
    const runSpeed = (56 + fight.species.strength * 60) * (0.4 + 0.6 * fight.stamina / fight.staminaMax);
    pullX += Math.cos(runAngle) * runSpeed;
    pullY += Math.sin(runAngle) * runSpeed;
  } else {
    // A resting fish still holds station against the current.
    pullX += 16;
    pullY += Math.sin(fight.seconds * 2.6) * 22;
  }
  pullX += steer * 112;
  fight.vx += (pullX - fight.vx) * Math.min(1, dt * 3.2);
  fight.vy += (pullY - fight.vy) * Math.min(1, dt * 3.2);
  fight.x = Math.max(30, Math.min(RIVER.right - 24, fight.x + fight.vx * dt));
  fight.y = Math.max(RIVER.top + 16, Math.min(RIVER.bottom - 8, fight.y + fight.vy * dt));

  // Tension: reeling and a running fish load the line, giving line unloads
  // it, and a long line out in fast water adds its own steady pull.
  let tensionTarget = 16 + distanceToBankPx(fight) * 0.045;
  if (input.reeling) tensionTarget += 40 + fight.species.strength * 12;
  if (fight.running) tensionTarget += 20 + fight.species.strength * 13;
  if (steer !== 0) tensionTarget -= 7;
  fight.tension += (tensionTarget - fight.tension) * Math.min(1, dt * 4.5);
  fight.tension = Math.max(0, fight.tension);

  const ratio = fight.tension / stats.tensionLimit;
  if (ratio > 0.55 && ratio < 1.02) {
    fight.stamina -= dt * (9 + ratio * 16) * (input.reeling ? 1.25 : 0.7);
  }
  fight.snapDanger = ratio >= 1 ? fight.snapDanger + dt : Math.max(0, fight.snapDanger - dt * 2);
  fight.slackDanger = fight.tension < 13 ? fight.slackDanger + dt : Math.max(0, fight.slackDanger - dt * 2);

  fight.jumpTimer -= dt;
  if (fight.jumpTimer <= 0 && fight.stamina < fight.staminaMax * 0.75) {
    fight.jumping = 0.55;
    fight.jumpTimer = 1.6 + random() * 2.2;
  }
  if (fight.jumping > 0) fight.jumping -= dt;

  if (fight.snapDanger > 0.45) return endFight(state, "snapped");
  if (fight.slackDanger > 1.5) return endFight(state, "slipped");
  const cover = nearestCover(fight.x, fight.y);
  const inCover = Math.hypot(fight.x - cover.x, fight.y - cover.y) < 34 &&
    fight.stamina > fight.staminaMax * 0.3;
  fight.snagDanger = inCover ? fight.snagDanger + dt : Math.max(0, fight.snagDanger - dt * 1.6);
  if (fight.snagDanger > 0.9) return endFight(state, "snagged");
  if (distanceToBankPx(fight) < 86 || fight.stamina <= 0) {
    return endFight(state, "landed");
  }
  return null;
}

function nearestCover(x, y) {
  let best = EDDIES[0];
  let bestDist = Infinity;
  for (const eddy of EDDIES) {
    const dist = Math.hypot(x - eddy.x, y - eddy.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = eddy;
    }
  }
  return best;
}

function endFight(state, outcome) {
  const name = state.fight.species.name;
  if (outcome === "snapped") state.message = `The line snapped! The ${name.toLowerCase()} is gone — ease off in the red.`;
  if (outcome === "slipped") state.message = `Slack line — the hook slipped and the ${name.toLowerCase()} rolled free.`;
  if (outcome === "snagged") state.message = `It reached the cover and snagged you solid. Steer fish away from rocks and logs.`;
  return outcome;
}
