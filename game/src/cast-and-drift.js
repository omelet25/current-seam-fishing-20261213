// Casting and the drift: charge a cast toward the aim ring, land the fly,
// then mend the line to keep it riding the seam while a fish makes up its
// mind. Reading the water here is the heart of the game — a fly dragged
// across the current fools nobody, a fly drifting naturally gets eaten.

import { RIVER, bandAt, spotNameAt, isInWater, hitsCover, currentSpeedAt, driftQualityAt } from "./river-current.js";
import { pickSpeciesForDrift, rollCatchSizeCm } from "./fish-species.js";
import { gearStats } from "./gear-shop.js";

export function aimDistancePx(state) {
  return Math.hypot(state.aim.x - RIVER.rodTipX, state.aim.y - RIVER.rodTipY);
}

// The power (0..100) that drops the fly exactly on the aim ring.
export function neededPower(state) {
  const stats = gearStats(state.owned);
  return Math.min(100, (aimDistancePx(state) / stats.castRangePx) * 100);
}

export function beginCastCharge(state) {
  state.phase = "charging";
  state.power = 0;
  state.powerDirection = 1;
  state.message = "Release to cast — land the fly on the seam.";
}

export function updateCastCharge(state, dt) {
  state.power += state.powerDirection * dt * 78;
  if (state.power >= 100) {
    state.power = 100;
    state.powerDirection = -1;
  } else if (state.power <= 0 && state.powerDirection < 0) {
    state.power = 0;
    state.powerDirection = 1;
  }
}

// Release the cast. Returns "landed", "snagged" or "bank" so the main loop
// can play the right sound and message.
export function releaseCast(state, random) {
  const stats = gearStats(state.owned);
  const needed = neededPower(state);
  const error = state.power - needed;
  const forgiven = Math.max(0, Math.abs(error) - stats.castSweetSpot);
  const reach = (state.power / 100) * stats.castRangePx;
  const angle = Math.atan2(state.aim.y - RIVER.rodTipY, state.aim.x - RIVER.rodTipX);
  const wobble = (random() - 0.5) * forgiven * 3.2;
  const landX = RIVER.rodTipX + Math.cos(angle) * reach + wobble;
  const landY = RIVER.rodTipY + Math.sin(angle) * reach + (random() - 0.5) * forgiven * 2.4;
  state.fly = { x: landX, y: landY, vx: 0, vy: 0 };
  state.castError = error;
  if (!isInWater(landX, landY)) {
    state.phase = "aim";
    state.message = landY <= RIVER.top + 6
      ? "Into the far-bank reeds. Ease off the power."
      : "That landed on the near bank. Give it more power.";
    return "bank";
  }
  const cover = hitsCover(landX, landY);
  if (cover) {
    state.phase = "aim";
    state.message = `Snagged on the ${cover.name.toLowerCase()}. Cast beside cover, not onto it.`;
    return "snagged";
  }
  startDrift(state, random);
  return "landed";
}

export function startDrift(state, random) {
  const band = bandAt(state.fly.x, state.fly.y);
  state.drift = {
    band,
    spot: spotNameAt(state.fly.x, state.fly.y),
    quality: 0, // 0..1, fills while the drift looks natural
    drag: 0, // line drag pulling the fly across the current
    seconds: 0,
    watcher: pickSpeciesForDrift(random, band, state.timeOfDay, 0),
    watcherSizeCm: 0,
    ripples: [],
  };
  state.drift.watcherSizeCm = rollCatchSizeCm(random, state.drift.watcher, 0.3);
  state.phase = "drift";
  state.message = `Fly down in the ${state.drift.spot}. Mend with ← → ↑ ↓ or the mouse to ride the seam.`;
}

// One frame of drift. Input mends the line: left/right check or feed the
// drift, up/down shift the fly across lanes toward a seam. Returns an event
// string: "bite", "drift-ended", or null while the fly still fishes.
export function updateDrift(state, dt, input, random) {
  const stats = gearStats(state.owned);
  const drift = state.drift;
  drift.seconds += dt;

  // Drag builds when the fly rides faster water than the line allows and
  // eases when the player mends upstream; waders resist it.
  const waterSpeed = currentSpeedAt(state.fly.x, state.fly.y);
  const natural = waterSpeed * 0.92;
  const mendX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const mendY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  drift.drag += ((waterSpeed - 58) / 260) * dt * stats.dragResistance;
  if (mendX !== 0) drift.drag -= dt * 0.85; // any mend repositions the line and sheds drag
  drift.drag = Math.max(-0.6, Math.min(1, drift.drag));

  state.fly.vx = natural * (1 - Math.max(0, drift.drag) * 0.45) + mendX * stats.mendPower * 0.55;
  state.fly.vy = mendY * stats.mendPower + Math.sin(drift.seconds * 2.2) * 5;
  if (input.mouseHeld && input.mouseInRiver) {
    // Holding the mouse and moving it also mends, toward the pointer lane.
    state.fly.vy += Math.max(-70, Math.min(70, (input.mouseY - state.fly.y) * 1.6));
  }
  state.fly.x += state.fly.vx * dt;
  state.fly.y += state.fly.vy * dt;
  state.fly.y = Math.max(RIVER.top + 12, Math.min(RIVER.bottom - 10, state.fly.y));

  const qualityNow = driftQualityAt(state.fly.x, state.fly.y, drift.drag);
  drift.qualityNow = qualityNow;
  const fillRate = qualityNow * 0.6 * stats.biteSpeed *
    (drift.watcher.activity[state.timeOfDay] || 0.6);
  drift.quality = Math.min(1, drift.quality + fillRate * dt - (qualityNow < 0.25 ? dt * 0.05 : 0));

  // The watching fish shows itself as ripples that close in as quality rises.
  if (random() < dt * (0.7 + drift.quality * 2.4)) {
    drift.ripples.push({
      x: state.fly.x + (random() - 0.5) * 90 * (1.1 - drift.quality),
      y: state.fly.y + (random() - 0.5) * 44,
      age: 0,
    });
  }
  for (const ripple of drift.ripples) ripple.age += dt;
  drift.ripples = drift.ripples.filter((r) => r.age < 1.6);

  if (drift.quality >= 1) {
    state.phase = "bite";
    state.biteTimer = drift.watcher.biteWindow + stats.biteWindowBonus;
    state.biteWindowTotal = state.biteTimer;
    state.message = "BITE! Press Space or click NOW to set the hook!";
    return "bite";
  }
  if (state.fly.x > RIVER.right - 26 || drift.seconds > 26) {
    state.phase = "aim";
    state.message = "The drift is done. Cast again — aim for a foam seam.";
    return "drift-ended";
  }
  return null;
}

// The bite window ticking down. Returns "missed" when it closes unanswered.
export function updateBiteWindow(state, dt) {
  state.biteTimer -= dt;
  if (state.biteTimer <= 0) {
    state.phase = "aim";
    state.message = `Too slow — the ${state.drift.watcher.name.toLowerCase()} spat the fly and spooked.`;
    return "missed";
  }
  return null;
}

export function liftFlyEarly(state) {
  state.phase = "aim";
  state.message = "You lifted the fly early. Let the drift breathe — watch the ripples close in.";
}
