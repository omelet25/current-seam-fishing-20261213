// The interface around the water: top bar with the clock and the day's goal,
// the always-visible side panel (day tally, catch log, tackle shop with
// prices), the meters for cast power, drift quality and line tension, and
// the banners for the start, a landed catch and the end of the day.

import { GEAR, nextTier, ownedTierName } from "./gear-shop.js";
import { neededPower } from "./cast-and-drift.js";
import { tensionLabel } from "./fight-and-tension.js";
import { drawFishShape } from "./draw-river-and-fish.js";

export const PANEL = { x: 896, width: 384 };
const INK = "#17323e";
const PAPER = "#f7efdb";
const ACCENT = "#c96f3f";

function panelBox(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + 10, y);
  ctx.arcTo(x + w, y, x + w, y + h, 10);
  ctx.arcTo(x + w, y + h, x, y + h, 10);
  ctx.arcTo(x, y + h, x, y, 10);
  ctx.arcTo(x, y, x + w, y, 10);
  ctx.closePath();
  ctx.fill();
}

export function formatClock(clockMinutes) {
  const hours = Math.floor(clockMinutes / 60);
  const minutes = Math.floor(clockMinutes % 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1280, 54);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = "900 27px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("CURRENT SEAM", 20, 37);
  ctx.fillStyle = "#cfe3e8";
  ctx.font = "600 17px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("read the drift · fish the foam line", 252, 36);

  const timeLabel = { morning: "Morning rise", midday: "Midday glide", evening: "Evening hatch" }[state.timeOfDay];
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 24px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`Day ${state.day} · ${formatClock(state.clockMinutes)}`, 700, 37);
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 19px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(timeLabel, 880, 37);
  ctx.fillStyle = "#9fc6cf";
  ctx.font = "600 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("in pocket", 1148, 37);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 27px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`$${state.money}`, 1258, 38);
}

// The side panel never hides: tally, log and shop are part of the game, so
// they stay on screen through every cast, drift and fight.
export function drawSidePanel(ctx, state) {
  ctx.fillStyle = "#20404e";
  ctx.fillRect(PANEL.x, 54, PANEL.width, 720 - 54);
  const x = PANEL.x + 16;
  const w = PANEL.width - 32;

  // Day tally: the counted catch.
  panelBox(ctx, x, 68, w, 104, PAPER);
  ctx.textAlign = "left";
  ctx.fillStyle = ACCENT;
  ctx.font = "900 19px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`TODAY'S CATCH — DAY ${state.day}`, x + 16, 96);
  ctx.fillStyle = INK;
  ctx.font = "900 34px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`${state.todayCount} fish`, x + 16, 136);
  ctx.font = "800 24px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`${state.todayWeightKg.toFixed(2)} kg`, x + 168, 136);
  ctx.fillStyle = "#2e7d4f";
  ctx.fillText(`$${state.earnedToday}`, x + 272, 136);
  ctx.fillStyle = "#5a6d75";
  ctx.font = "600 16px 'Segoe UI', system-ui, sans-serif";
  const goalText = state.earnedToday >= state.goal
    ? `Goal $${state.goal} reached — keep fishing!`
    : `Goal: earn $${state.goal} before 19:00`;
  ctx.fillText(goalText, x + 16, 162);

  drawCatchLog(ctx, state, x, 186, w);
  drawTackleShop(ctx, state, x, 404, w);
}

function drawCatchLog(ctx, state, x, y, w) {
  panelBox(ctx, x, y, w, 204, "#fdf8ea");
  ctx.textAlign = "left";
  ctx.fillStyle = ACCENT;
  ctx.font = "900 19px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("CATCH LOG", x + 16, y + 30);
  ctx.fillStyle = "#5a6d75";
  ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`${state.speciesToday.size} species today`, x + w - 16, y + 30);
  ctx.textAlign = "left";

  if (state.log.length === 0) {
    ctx.fillStyle = "#7a8a90";
    ctx.font = "italic 600 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("No fish yet — the seam is waiting.", x + 16, y + 68);
    ctx.fillText("Land one and it is written here,", x + 16, y + 96);
    ctx.fillText("with its size, spot and price.", x + 16, y + 124);
    return;
  }
  const rows = state.log.slice(-4).reverse();
  rows.forEach((entry, i) => {
    const rowY = y + 60 + i * 37;
    if (i === 0) {
      panelBox(ctx, x + 8, rowY - 22, w - 16, 35, "rgba(255,209,102,0.4)");
    }
    ctx.fillStyle = entry.species.colors.body;
    ctx.beginPath();
    ctx.arc(x + 22, rowY - 7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(23,50,62,0.4)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "700 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`${entry.species.name} ${entry.sizeCm}cm`, x + 40, rowY);
    ctx.fillStyle = "#5a6d75";
    ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`${entry.spot} · ${entry.time} · ${entry.weightKg.toFixed(2)} kg`, x + 40, rowY + 17);
    ctx.textAlign = "right";
    ctx.fillStyle = "#2e7d4f";
    ctx.font = "900 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`+$${entry.value}`, x + w - 16, rowY);
    ctx.textAlign = "left";
  });
}

// Shop rows double as click targets; shopRowRects is the single source of
// truth for where they are, shared by drawing and mouse handling.
export function shopRowRects() {
  const x = PANEL.x + 16;
  const w = PANEL.width - 32;
  return GEAR.map((gear, i) => ({ id: gear.id, x: x + 8, y: 404 + 46 + i * 58, w: w - 16, h: 52 }));
}

function drawTackleShop(ctx, state, x, y, w) {
  panelBox(ctx, x, y, w, 300, PAPER);
  ctx.textAlign = "left";
  ctx.fillStyle = ACCENT;
  ctx.font = "900 19px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("TACKLE SHOP", x + 16, y + 30);
  ctx.fillStyle = "#5a6d75";
  ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("click or keys 1–4", x + w - 16, y + 30);
  ctx.textAlign = "left";

  for (const rect of shopRowRects()) {
    const gear = GEAR.find((g) => g.id === rect.id);
    const tier = nextTier(state.owned, gear.id);
    const level = state.owned[gear.id] || 0;
    const affordable = tier && state.money >= tier.price;
    panelBox(ctx, rect.x, rect.y, rect.w, rect.h, tier ? (affordable ? "#eaf4e4" : "#f0e9d8") : "#e4e0d2");
    ctx.strokeStyle = affordable ? "#2e7d4f" : "rgba(23,50,62,0.25)";
    ctx.lineWidth = affordable ? 2.4 : 1.4;
    ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);

    ctx.fillStyle = INK;
    ctx.font = "800 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`${gear.keyHint} ${gear.name}: ${ownedTierName(state.owned, gear.id)}`, rect.x + 12, rect.y + 22);
    // Tier pips.
    for (let pip = 0; pip < 3; pip++) {
      ctx.fillStyle = pip <= level ? ACCENT : "rgba(23,50,62,0.22)";
      ctx.beginPath();
      ctx.arc(rect.x + rect.w - 52 + pip * 17, rect.y + 16, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
    if (tier) {
      ctx.fillStyle = affordable ? "#2e7d4f" : "#9a6a4a";
      ctx.fillText(`→ ${tier.name} · ${tier.effect}`, rect.x + 12, rect.y + 43, rect.w - 78);
      ctx.textAlign = "right";
      ctx.font = "900 20px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = affordable ? "#2e7d4f" : "#b03a2e";
      ctx.fillText(`$${tier.price}`, rect.x + rect.w - 12, rect.y + 44);
      ctx.textAlign = "left";
    } else {
      ctx.fillStyle = "#5a6d75";
      ctx.fillText("Best you can buy — fish it well.", rect.x + 12, rect.y + 43);
    }
  }
}

// Bottom strip: the current instruction in large type, plus the controls
// that always apply. This is where a new player learns the game.
export function drawHelpBar(ctx, state) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 664, PANEL.x, 56);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 19px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(state.message, 20, 690);
  ctx.fillStyle = "#9fc6cf";
  ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Mouse / arrows aim · hold Space or mouse to cast & reel · 1–4 shop · M sound · R retrieve", 20, 712);
}

function meterFrame(ctx, x, y, w, label) {
  panelBox(ctx, x - 12, y - 34, w + 24, 76, "rgba(16,38,48,0.82)");
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 18px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(label, x, y - 12);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  panelBox(ctx, x, y, w, 20, "rgba(255,255,255,0.22)");
}

export function drawCastPowerMeter(ctx, state) {
  if (state.phase !== "charging" && state.phase !== "aim") return;
  const x = 300;
  const y = 606;
  const w = 420;
  meterFrame(ctx, x, y, w, state.phase === "charging" ? "CAST POWER — release on the gold" : "CAST POWER — hold Space / mouse");
  const needed = neededPower(state);
  // Sweet zone around the power that lands on the aim ring.
  ctx.fillStyle = "rgba(255,209,102,0.85)";
  ctx.fillRect(x + ((needed - 9) / 100) * w, y, (18 / 100) * w, 20);
  if (state.phase === "charging") {
    ctx.fillStyle = Math.abs(state.power - needed) <= 9 ? "#7ee08a" : "#f4a261";
    ctx.fillRect(x, y, (state.power / 100) * w, 20);
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`aim needs ${Math.round(needed)}`, x + w, y - 12);
  ctx.textAlign = "left";
}

export function drawDriftQualityMeter(ctx, state) {
  if (state.phase !== "drift" && state.phase !== "bite") return;
  const x = 300;
  const y = 606;
  const w = 420;
  const quality = state.phase === "bite" ? 1 : state.drift.quality;
  meterFrame(ctx, x, y, w, state.phase === "bite" ? "THE FLY IS TAKEN!" : `DRIFT QUALITY — ${state.drift.spot}`);
  const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
  gradient.addColorStop(0, "#7fb5c9");
  gradient.addColorStop(0.65, "#7ee08a");
  gradient.addColorStop(1, "#ffd166");
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, quality * w, 20);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "right";
  const dragText = Math.abs(state.drift.drag) > 0.45 ? "drag! mend ←" : "natural drift";
  ctx.fillText(state.phase === "bite" ? "strike now!" : dragText, x + w, y - 12);
  ctx.textAlign = "left";
}

export function drawTensionMeter(ctx, state) {
  if (state.phase !== "fight") return;
  const x = 300;
  const y = 606;
  const w = 420;
  const limit = state.tensionLimitNow || 82;
  const fight = state.fight;
  meterFrame(ctx, x, y, w, "LINE TENSION");
  // Zones: slack, safe, strong, snap.
  const zones = [
    { to: 13 / limit, color: "#7fb5c9" },
    { to: 0.55, color: "#7ee08a" },
    { to: 0.84, color: "#ffd166" },
    { to: 1.12, color: "#e63946" },
  ];
  let from = 0;
  for (const zone of zones) {
    ctx.fillStyle = zone.color;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x + from * w, y, (zone.to - from) * w, 20);
    from = zone.to;
  }
  ctx.globalAlpha = 1;
  const ratio = Math.min(1.12, fight.tension / limit);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + ratio * w - 3, y - 5, 6, 30);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + ratio * w - 3, y - 5, 6, 30);
  // Fish stamina as a thin bar under the tension zones.
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(x, y + 26, w, 7);
  ctx.fillStyle = "#f4a261";
  ctx.fillRect(x, y + 26, w * Math.max(0, fight.stamina / fight.staminaMax), 7);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(tensionLabel(fight.tension, limit), x + w, y - 12);
  ctx.textAlign = "left";
}

export function drawStartBanner(ctx, state) {
  if (state.phase !== "start") return;
  ctx.fillStyle = "rgba(10,30,40,0.45)";
  ctx.fillRect(0, 54, PANEL.x, 610);
  panelBox(ctx, 148, 150, 600, 400, PAPER);
  ctx.textAlign = "center";
  ctx.fillStyle = ACCENT;
  ctx.font = "900 46px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("CURRENT SEAM", 448, 216);
  ctx.fillStyle = INK;
  ctx.font = "700 21px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Fish the foam line where fast water meets slow.", 448, 252);
  ctx.textAlign = "left";
  ctx.font = "600 19px 'Segoe UI', system-ui, sans-serif";
  const lines = [
    "1. Aim at a seam, hold Space / mouse, release to cast.",
    "2. Mend the line (← → ↑ ↓) so the fly drifts naturally.",
    "3. Ripples close in — strike the instant the fish takes.",
    "4. Reel in the green, ease off in the red, steer from cover.",
    "5. Sell the day in the log, upgrade in the shop, beat the goal.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 196, 302 + i * 36));
  panelBox(ctx, 298, 478, 300, 50, "#2e7d4f");
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "900 24px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Press Enter or click to fish", 448, 511);
}

export function drawLandedBanner(ctx, state, time) {
  if (state.phase !== "landed" || !state.lastCatch) return;
  const entry = state.lastCatch;
  panelBox(ctx, 238, 168, 420, 252, PAPER);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 3;
  ctx.strokeRect(240, 170, 416, 248);
  ctx.textAlign = "center";
  ctx.fillStyle = ACCENT;
  ctx.font = "900 24px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("LANDED!", 448, 208);
  const bannerScale = Math.max(0.95, Math.min(2.3, 150 / (entry.sizeCm * 2.5)));
  drawFishShape(ctx, entry.species, entry.sizeCm, 448, 272, -0.08, { scale: bannerScale, time });
  ctx.fillStyle = INK;
  ctx.font = "900 30px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`${entry.species.name} · ${entry.sizeCm} cm`, 448, 348);
  ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#2e7d4f";
  ctx.fillText(`${entry.weightKg.toFixed(2)} kg · worth $${entry.value} · ${entry.spot}`, 448, 380);
  ctx.fillStyle = "#5a6d75";
  ctx.font = "600 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Written in the log. Cast again when ready.", 448, 406);
}

export function drawDaySummary(ctx, state) {
  if (state.phase !== "day-end") return;
  ctx.fillStyle = "rgba(10,30,40,0.5)";
  ctx.fillRect(0, 54, PANEL.x, 610);
  panelBox(ctx, 198, 150, 500, 410, PAPER);
  ctx.textAlign = "center";
  ctx.fillStyle = ACCENT;
  ctx.font = "900 38px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`DAY ${state.day} — THE RIVER RESTS`, 448, 212);
  ctx.fillStyle = INK;
  ctx.font = "700 23px 'Segoe UI', system-ui, sans-serif";
  const verdict = state.earnedToday >= state.goal
    ? `Goal beaten: $${state.earnedToday} of $${state.goal}.`
    : `Short of the goal: $${state.earnedToday} of $${state.goal}.`;
  ctx.fillText(verdict, 448, 258);
  ctx.textAlign = "left";
  ctx.font = "600 21px 'Segoe UI', system-ui, sans-serif";
  const best = state.bestToday
    ? `${state.bestToday.species.name}, ${state.bestToday.sizeCm} cm`
    : "none — tomorrow, then";
  const rows = [
    `Fish landed: ${state.todayCount}  (${state.todayWeightKg.toFixed(2)} kg)`,
    `Species met: ${state.speciesToday.size} of 8`,
    `Best fish: ${best}`,
    `Money in pocket: $${state.money}`,
    `Tomorrow's goal: $${state.goal + 60} — dawn at 07:00`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, 258, 312 + i * 40));
  panelBox(ctx, 298, 492, 300, 50, "#2e7d4f");
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "900 24px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Enter / click — next day", 448, 525);
}
