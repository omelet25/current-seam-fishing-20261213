// Current Seam — entry point and main loop.
// One river, three bands of current, two foam seams. Aim, cast, mend the
// drift, strike the take, fight on tension, log the catch, spend the day
// in the tackle shop, and beat tomorrow's bigger goal.

import { RIVER } from "./river-current.js";
import { catchValueDollars, catchWeightKg } from "./fish-species.js";
import { buyNextTier, gearStats } from "./gear-shop.js";
import { SoundBank } from "./synth-sounds.js";
import {
  beginCastCharge, updateCastCharge, releaseCast,
  updateDrift, updateBiteWindow, liftFlyEarly,
} from "./cast-and-drift.js";
import { startFight, updateFight } from "./fight-and-tension.js";
import {
  drawSkyAndBanks, drawWaterAndCurrent, drawFishShape,
  drawFisherAndRod, drawLineToTarget, drawAimRing,
  drawFlyAndRipples, drawFightSplashes,
} from "./draw-river-and-fish.js";
import {
  drawTopBar, drawSidePanel, drawHelpBar, drawCastPowerMeter,
  drawDriftQualityMeter, drawTensionMeter, drawStartBanner,
  drawLandedBanner, drawDaySummary, shopRowRects, formatClock,
} from "./draw-hud-log-shop.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status-line");
const sounds = new SoundBank();

export function timeOfDayFor(clockMinutes) {
  if (clockMinutes < 600) return "morning";
  if (clockMinutes < 960) return "midday";
  return "evening";
}

function freshState() {
  return {
    phase: "start",
    day: 1,
    clockMinutes: 420, // 07:00
    timeOfDay: "morning",
    money: 25,
    earnedToday: 0,
    goal: 150,
    todayCount: 0,
    todayWeightKg: 0,
    speciesToday: new Set(),
    bestToday: null,
    log: [],
    owned: { rod: 0, line: 0, flies: 0, waders: 0 },
    aim: { x: 520, y: 252 },
    power: 0,
    powerDirection: 1,
    fly: { x: 520, y: 252, vx: 0, vy: 0 },
    drift: null,
    fight: null,
    biteTimer: 0,
    biteWindowTotal: 1,
    landedTimer: 0,
    lastCatch: null,
    message: "Welcome to the seam. Press Enter or click to start Day 1.",
    rodTipNow: { x: RIVER.rodTipX, y: RIVER.rodTipY },
    tensionLimitNow: 104,
    totalLanded: 0,
  };
}

const state = freshState();
const input = {
  left: false, right: false, up: false, down: false,
  actionHeld: false, mouseHeld: false, mouseInRiver: false,
  mouseX: 520, mouseY: 252,
};

// --- Day cycle -----------------------------------------------------------

function startDay() {
  state.phase = "aim";
  state.message = `Day ${state.day}: earn $${state.goal} by 19:00. Aim at a foam seam and hold Space to cast.`;
}

function endDay() {
  state.phase = "day-end";
  state.message = `Day ${state.day} is done. Enter or click for Day ${state.day + 1}.`;
  sounds.dayEnds();
}

function nextDay() {
  state.day += 1;
  state.goal += 60;
  state.clockMinutes = 420;
  state.timeOfDay = "morning";
  state.earnedToday = 0;
  state.todayCount = 0;
  state.todayWeightKg = 0;
  state.speciesToday = new Set();
  state.bestToday = null;
  state.log = [];
  state.lastCatch = null;
  startDay();
}

function advanceClock(dt) {
  if (state.phase === "start" || state.phase === "day-end") return;
  // A day lasts about three and a half minutes of fishing; fighting and
  // drifting feel slower than standing and casting.
  const rate = state.phase === "fight" ? 2.2 : state.phase === "drift" ? 3.1 : 4.4;
  state.clockMinutes += dt * rate;
  state.timeOfDay = timeOfDayFor(state.clockMinutes);
  if (state.clockMinutes >= 1140 && (state.phase === "aim" || state.phase === "landed")) {
    endDay();
  }
}

// --- Catching ------------------------------------------------------------

function landCatch() {
  const fight = state.fight;
  const value = catchValueDollars(fight.species, fight.sizeCm);
  const weightKg = catchWeightKg(fight.species, fight.sizeCm);
  const entry = {
    species: fight.species,
    sizeCm: fight.sizeCm,
    weightKg,
    value,
    spot: state.drift ? state.drift.spot : "the seam",
    time: formatClock(state.clockMinutes),
  };
  state.log.push(entry);
  state.lastCatch = entry;
  state.todayCount += 1;
  state.totalLanded += 1;
  state.todayWeightKg = Math.round((state.todayWeightKg + weightKg) * 100) / 100;
  state.earnedToday += value;
  state.money += value;
  state.speciesToday.add(fight.species.id);
  if (!state.bestToday || entry.sizeCm > state.bestToday.sizeCm) state.bestToday = entry;
  state.phase = "landed";
  state.landedTimer = 3.4;
  state.message = `${entry.species.name} ${entry.sizeCm}cm landed — +$${value}. ${state.todayCount} fish today, $${state.earnedToday} earned.`;
  sounds.catchLanded();
}

function loseFish(outcome) {
  if (outcome === "snapped") sounds.lineSnaps();
  else sounds.fishSplash(false);
  state.phase = "aim";
  state.fight = null;
}

function buyGear(id) {
  const before = state.money;
  state.message = buyNextTier(state, id);
  if (state.money < before) sounds.coinSpent();
}

// --- Input: keyboard and mouse share every job ---------------------------

function pressAction(fromMouse = false) {
  sounds.ensureStarted();
  if (state.phase === "start") return startDay();
  if (state.phase === "day-end") return nextDay();
  if (state.phase === "landed") {
    state.phase = "aim";
    state.message = "Aim at a seam and hold Space / mouse to cast again.";
    return;
  }
  if (state.phase === "aim") return beginCastCharge(state);
  if (state.phase === "bite") {
    startFight(state);
    sounds.hookSet();
    sounds.fishSplash(true);
    return;
  }
  if (state.phase === "drift" && !fromMouse) {
    // Space during the drift lifts the fly — striking at nothing. Holding
    // the mouse instead mends the line toward the pointer's lane.
    liftFlyEarly(state);
  }
}

function releaseAction() {
  if (state.phase === "charging") {
    const outcome = releaseCast(state, Math.random);
    sounds.castWhoosh();
    if (outcome === "landed") sounds.flyLands();
    else sounds.fishSplash(false);
  }
}

const KEY_DIRECTIONS = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
};

window.addEventListener("keydown", (event) => {
  const direction = KEY_DIRECTIONS[event.code];
  if (direction) {
    input[direction] = true;
    event.preventDefault();
    return;
  }
  if (event.repeat) return;
  if (event.code === "Space") {
    event.preventDefault();
    input.actionHeld = true;
    pressAction();
  } else if (event.code === "Enter") {
    sounds.ensureStarted();
    if (state.phase === "start") startDay();
    else if (state.phase === "day-end") nextDay();
    else if (state.phase === "landed") pressAction();
  } else if (event.code === "KeyM") {
    sounds.ensureStarted();
    state.message = sounds.toggleMute() ? "Sound off. The river is quiet." : "Sound on.";
  } else if (event.code === "KeyR") {
    if (state.phase === "drift" || state.phase === "bite") {
      state.phase = "aim";
      state.message = "Retrieved. Cast again — pick a seam and commit to the drift.";
    }
  } else if (["Digit1", "Digit2", "Digit3", "Digit4"].includes(event.code)) {
    sounds.ensureStarted();
    buyGear(["rod", "line", "flies", "waders"][Number(event.code.slice(-1)) - 1]);
  }
});

window.addEventListener("keyup", (event) => {
  const direction = KEY_DIRECTIONS[event.code];
  if (direction) input[direction] = false;
  if (event.code === "Space") {
    input.actionHeld = false;
    releaseAction();
  }
});

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 720,
  };
}

canvas.addEventListener("pointermove", (event) => {
  const point = canvasPoint(event);
  input.mouseX = point.x;
  input.mouseY = point.y;
  input.mouseInRiver = point.x < RIVER.right && point.y > 54 && point.y < 664;
  if (input.mouseInRiver && (state.phase === "aim" || state.phase === "charging")) {
    state.aim.x = Math.max(30, Math.min(RIVER.right - 20, point.x));
    state.aim.y = Math.max(RIVER.top + 14, Math.min(RIVER.bottom - 12, point.y));
  }
});

canvas.addEventListener("pointerdown", (event) => {
  canvas.focus();
  const point = canvasPoint(event);
  input.mouseHeld = true;
  input.mouseX = point.x;
  input.mouseY = point.y;
  // Shop rows are clickable at any moment except mid-fight panic.
  for (const rect of shopRowRects()) {
    if (point.x >= rect.x && point.x <= rect.x + rect.w &&
        point.y >= rect.y && point.y <= rect.y + rect.h) {
      sounds.ensureStarted();
      buyGear(rect.id);
      return;
    }
  }
  if (point.x < RIVER.right) {
    input.actionHeld = true;
    pressAction(true);
  }
});

window.addEventListener("pointerup", () => {
  const wasHeld = input.actionHeld;
  input.mouseHeld = false;
  input.actionHeld = false;
  if (wasHeld) releaseAction();
});

// --- Update and draw ------------------------------------------------------

function update(dt) {
  advanceClock(dt);
  state.tensionLimitNow = gearStats(state.owned).tensionLimit;

  if (state.phase === "aim") {
    const aimSpeed = 340;
    if (input.left) state.aim.x -= aimSpeed * dt;
    if (input.right) state.aim.x += aimSpeed * dt;
    if (input.up) state.aim.y -= aimSpeed * dt;
    if (input.down) state.aim.y += aimSpeed * dt;
    state.aim.x = Math.max(30, Math.min(RIVER.right - 20, state.aim.x));
    state.aim.y = Math.max(RIVER.top + 14, Math.min(RIVER.bottom - 12, state.aim.y));
  } else if (state.phase === "charging") {
    updateCastCharge(state, dt);
  } else if (state.phase === "drift") {
    const event = updateDrift(state, dt, input, Math.random);
    if (event === "bite") sounds.biteAlert();
  } else if (state.phase === "bite") {
    updateBiteWindow(state, dt);
  } else if (state.phase === "fight") {
    const outcome = updateFight(state, dt, { ...input, reeling: input.actionHeld }, Math.random);
    if (input.actionHeld) {
      state.fight.reelClickTimer -= dt;
      if (state.fight.reelClickTimer <= 0) {
        sounds.reelClick();
        state.fight.reelClickTimer = 0.14;
      }
    }
    if (outcome === "landed") landCatch();
    else if (outcome) loseFish(outcome);
  } else if (state.phase === "landed") {
    state.landedTimer -= dt;
    if (state.landedTimer <= 0) {
      state.phase = "aim";
      if (state.clockMinutes >= 1140) endDay();
      else state.message = "Aim at a seam and hold Space / mouse to cast again.";
    }
  }
  updateStatusLine();
}

let lastStatus = "";
function updateStatusLine() {
  let text = `Day ${state.day}, ${formatClock(state.clockMinutes)}. ${state.message}`;
  if (state.phase === "fight") {
    text += ` Tension ${Math.round(state.fight.tension)} of ${state.tensionLimitNow}.`;
  }
  if (state.phase === "drift") {
    text += ` Drift quality ${Math.round(state.drift.quality * 100)} percent.`;
  }
  if (text !== lastStatus) {
    lastStatus = text;
    statusLine.textContent = text;
  }
}

function draw(time) {
  ctx.clearRect(0, 0, 1280, 720);
  drawSkyAndBanks(ctx, state, time);
  drawWaterAndCurrent(ctx, state, time);
  drawAimRing(ctx, state, time);
  drawFlyAndRipples(ctx, state, time);

  const jumpLift = drawFightSplashes(ctx, state, time) || 0;
  if (state.phase === "fight") {
    const fight = state.fight;
    const angle = Math.atan2(fight.vy, fight.vx);
    drawFishShape(ctx, fight.species, fight.sizeCm, fight.x, fight.y - jumpLift,
      angle, { scale: 1.12, time });
    // Name tag so the fish on the line is unmistakable.
    ctx.font = "800 17px 'Segoe UI', system-ui, sans-serif";
    const label = `${fight.species.name} ${fight.sizeCm}cm`;
    const width = ctx.measureText(label).width + 20;
    ctx.fillStyle = "rgba(16,38,48,0.82)";
    ctx.beginPath();
    ctx.roundRect(fight.x - width / 2, fight.y - jumpLift - 74, width, 28, 8);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.textAlign = "center";
    ctx.fillText(label, fight.x, fight.y - jumpLift - 54);
  }

  drawFisherAndRod(ctx, state, time);
  if (state.phase === "drift" || state.phase === "bite") {
    drawLineToTarget(ctx, state, state.fly.x, state.fly.y);
  } else if (state.phase === "fight") {
    drawLineToTarget(ctx, state, state.fight.x, state.fight.y - jumpLift);
  } else if (state.phase === "charging") {
    drawLineToTarget(ctx, state, state.aim.x, state.aim.y);
  }

  drawCastPowerMeter(ctx, state);
  drawDriftQualityMeter(ctx, state);
  drawTensionMeter(ctx, state);
  drawHelpBar(ctx, state);
  drawSidePanel(ctx, state);
  drawTopBar(ctx, state);
  drawStartBanner(ctx, state);
  drawLandedBanner(ctx, state, time);
  drawDaySummary(ctx, state);
}

let previousTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - previousTimestamp) / 1000);
  previousTimestamp = timestamp;
  update(dt);
  draw(timestamp / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
canvas.focus();
