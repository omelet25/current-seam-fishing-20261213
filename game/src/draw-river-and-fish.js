// Drawing the river: sky and far bank, the three bands of current with
// their foam seams, rocks and the fallen log, the fisher with a bending
// rod, the line under tension, and fish that look like their species.

import { RIVER, EDDIES, DEEP_POOL, seamYAt, currentSpeedAt } from "./river-current.js";

export const TIME_PALETTES = {
  morning: {
    skyTop: "#a8d4e6", skyBottom: "#e8f0d8", farBank: "#5d8a5a", nearBank: "#6f9a5e",
    fast: "#3d8fa8", glide: "#57a8b4", margin: "#7dbcb2", pool: "#2f7d96",
    foam: "rgba(255,255,255,0.85)", sun: "#fff3b0",
  },
  midday: {
    skyTop: "#7ec3e8", skyBottom: "#d8f0e8", farBank: "#4e7f52", nearBank: "#5f9257",
    fast: "#2f8aa8", glide: "#47a3b5", margin: "#6fb5a8", pool: "#256f8c",
    foam: "rgba(255,255,255,0.9)", sun: "#fff8cc",
  },
  evening: {
    skyTop: "#d97b4a", skyBottom: "#f7c873", farBank: "#4c5e42", nearBank: "#57684a",
    fast: "#3f6d86", glide: "#52858f", margin: "#6d968a", pool: "#2f576e",
    foam: "rgba(255,240,214,0.95)", sun: "#ff9e3d",
  },
};

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSkyAndBanks(ctx, state, time) {
  const palette = TIME_PALETTES[state.timeOfDay];
  const sky = ctx.createLinearGradient(0, 54, 0, RIVER.top);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 54, RIVER.right, RIVER.top - 54);

  // Sun travelling across the day.
  const dayFraction = (state.clockMinutes - 420) / 720;
  const sunX = 90 + dayFraction * 720;
  const sunY = 108 - Math.sin(Math.max(0, Math.min(1, dayFraction)) * Math.PI) * 34;
  ctx.fillStyle = palette.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();

  // Far bank: a tree line of overlapping canopies.
  ctx.fillStyle = palette.farBank;
  ctx.fillRect(0, RIVER.top - 26, RIVER.right, 30);
  for (let i = 0; i < 26; i++) {
    const x = (i * 173) % RIVER.right;
    const r = 15 + ((i * 37) % 13);
    ctx.fillStyle = i % 3 === 0 ? palette.nearBank : palette.farBank;
    ctx.beginPath();
    ctx.arc(x, RIVER.top - 18 - (i % 4) * 4, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Near bank where the fisher stands.
  ctx.fillStyle = palette.nearBank;
  ctx.fillRect(0, RIVER.bottom, RIVER.right, 720 - RIVER.bottom);
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.fillRect(0, RIVER.bottom, RIVER.right, 7);
  drawReeds(ctx, time, palette);
}

function drawReeds(ctx, time, palette) {
  ctx.strokeStyle = palette.farBank;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (let i = 0; i < 44; i++) {
    const x = (i * 211 + 40) % RIVER.right;
    if (Math.abs(x - RIVER.fisherX) < 70) continue;
    const sway = Math.sin(time * 1.4 + i * 1.7) * 4;
    const h = 22 + (i * 13) % 20;
    ctx.beginPath();
    ctx.moveTo(x, RIVER.bottom + 12);
    ctx.quadraticCurveTo(x + sway * 0.4, RIVER.bottom + 12 - h * 0.6, x + sway, RIVER.bottom + 12 - h);
    ctx.stroke();
  }
}

// The water: three bands split by the snaking seams, foam streaks moving at
// each band's own speed, and a bright foam line riding each seam so the
// player can read exactly where fast water meets slow.
export function drawWaterAndCurrent(ctx, state, time) {
  const palette = TIME_PALETTES[state.timeOfDay];
  const bands = [
    { color: palette.fast, top: () => RIVER.top, bottom: (x) => seamYAt(x, 0) },
    { color: palette.glide, top: (x) => seamYAt(x, 0), bottom: (x) => seamYAt(x, 1) },
    { color: palette.margin, top: (x) => seamYAt(x, 1), bottom: () => RIVER.bottom },
  ];
  for (const band of bands) {
    ctx.fillStyle = band.color;
    ctx.beginPath();
    ctx.moveTo(0, band.top(0));
    for (let x = 0; x <= RIVER.right; x += 32) ctx.lineTo(x, band.top(x));
    for (let x = RIVER.right; x >= 0; x -= 32) ctx.lineTo(x, band.bottom(x));
    ctx.closePath();
    ctx.fill();
  }

  // The deep pool: a darker lens of slow water.
  ctx.fillStyle = palette.pool;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(DEEP_POOL.x, DEEP_POOL.y, DEEP_POOL.radiusX, DEEP_POOL.radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  drawFoamStreaks(ctx, palette, time);
  drawSeamFoam(ctx, palette, time);
  drawCover(ctx, palette, time);
  drawSpotLabels(ctx, state);
}

function drawFoamStreaks(ctx, palette, time) {
  ctx.strokeStyle = palette.foam;
  ctx.lineCap = "round";
  for (let i = 0; i < 130; i++) {
    const laneY = RIVER.top + 14 + ((i * 89) % (RIVER.bottom - RIVER.top - 28));
    const speed = currentSpeedAt(450, laneY);
    const span = RIVER.right + 140;
    const x = ((i * 263 + time * speed * 1.15) % span) - 70;
    const length = 16 + speed * 0.34;
    ctx.globalAlpha = 0.16 + Math.min(0.4, speed / 260);
    ctx.lineWidth = speed > 90 ? 3.4 : 2.4;
    ctx.beginPath();
    ctx.moveTo(x, laneY);
    ctx.lineTo(x + length, laneY + Math.sin(i * 2.3) * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSeamFoam(ctx, palette, time) {
  for (let seam = 0; seam < 2; seam++) {
    ctx.fillStyle = palette.foam;
    for (let i = 0; i < 56; i++) {
      const span = RIVER.right + 60;
      const x = ((i * 149 + time * (seam === 0 ? 86 : 46)) % span) - 30;
      const y = seamYAt(x, seam) + Math.sin(i * 3.1 + time * 2) * 4;
      const r = 2.4 + ((i * 7) % 4);
      ctx.globalAlpha = 0.55 + ((i * 11) % 40) / 100;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.1, r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawCover(ctx, palette, time) {
  for (const eddy of EDDIES) {
    // Slack eddy ring behind the cover.
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 2.5;
    for (let ring = 0; ring < 2; ring++) {
      ctx.beginPath();
      ctx.ellipse(eddy.x + 26, eddy.y + 8, eddy.radius * (0.55 + ring * 0.3),
        eddy.radius * (0.3 + ring * 0.16), 0, time * 0.5 + ring, time * 0.5 + ring + 4.2);
      ctx.stroke();
    }
    if (eddy.kind === "rock") {
      ctx.fillStyle = "#6d7278";
      ctx.beginPath();
      ctx.ellipse(eddy.x, eddy.y, 40, 27, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8b9096";
      ctx.beginPath();
      ctx.ellipse(eddy.x - 10, eddy.y - 9, 26, 16, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#565b61";
      ctx.beginPath();
      ctx.ellipse(eddy.x + 22, eddy.y + 12, 17, 11, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(eddy.x, eddy.y);
      ctx.rotate(-0.32);
      ctx.fillStyle = "#6e4f30";
      roundedRect(ctx, -78, -13, 156, 26, 12);
      ctx.fill();
      ctx.fillStyle = "#85643e";
      roundedRect(ctx, -78, -13, 156, 10, 5);
      ctx.fill();
      ctx.strokeStyle = "#543d24";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-30, -8);
      ctx.lineTo(-52, -34);
      ctx.moveTo(34, -6);
      ctx.lineTo(58, -30);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawSpotLabels(ctx, state) {
  ctx.font = "600 16px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  const labels = [
    { text: "FAST TONGUE", x: 300, y: 176 },
    { text: "UPPER SEAM", x: 330, y: 238 },
    { text: "DEEP POOL", x: DEEP_POOL.x, y: DEEP_POOL.y + 4 },
    { text: "ROCK EDDY", x: 512, y: 252 },
    { text: "LOWER SEAM", x: 300, y: 452 },
    { text: "LOG COVER", x: 756, y: 452 },
    { text: "SLOW MARGIN", x: 470, y: 566 },
  ];
  for (const label of labels) {
    const width = ctx.measureText(label.text).width + 18;
    ctx.fillStyle = "rgba(10,38,48,0.42)";
    roundedRect(ctx, label.x - width / 2, label.y - 17, width, 25, 12);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillText(label.text, label.x, label.y + 1);
  }
  if (state.phase === "aim" || state.phase === "charging") {
    ctx.fillStyle = "rgba(10,38,48,0.55)";
    roundedRect(ctx, 24, RIVER.top + 12, 330, 30, 8);
    ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.textAlign = "left";
    ctx.font = "700 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Cast onto a foam seam — fish hold on the edge", 36, RIVER.top + 33);
  }
}

// One fish, drawn from its species colours and pattern. Length scales with
// its size in centimetres so a big barbel reads big next to a stone loach.
export function drawFishShape(ctx, species, sizeCm, x, y, angle, options = {}) {
  const length = Math.max(44, sizeCm * 2.5) * (options.scale || 1);
  const height = length * (species.id === "pike" ? 0.2 : 0.27);
  const alpha = options.alpha === undefined ? 1 : options.alpha;
  const wiggle = Math.sin((options.time || 0) * 9 + x * 0.02) * 0.14;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  // Tail fin, sweeping with the wiggle.
  ctx.fillStyle = species.colors.fin;
  ctx.beginPath();
  ctx.moveTo(-length * 0.42, 0);
  ctx.lineTo(-length * 0.66, -height * 0.85 + wiggle * length * 0.3);
  ctx.lineTo(-length * 0.6, wiggle * length * 0.18);
  ctx.lineTo(-length * 0.66, height * 0.85 + wiggle * length * 0.3);
  ctx.closePath();
  ctx.fill();

  // Body.
  const bodyGradient = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
  bodyGradient.addColorStop(0, species.colors.body);
  bodyGradient.addColorStop(0.62, species.colors.body);
  bodyGradient.addColorStop(1, species.colors.belly);
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  ctx.moveTo(length * 0.52, 0);
  ctx.quadraticCurveTo(length * 0.28, -height * 0.62, -length * 0.12, -height * 0.5);
  ctx.quadraticCurveTo(-length * 0.44, -height * 0.3, -length * 0.46, 0);
  ctx.quadraticCurveTo(-length * 0.44, height * 0.3, -length * 0.12, height * 0.5);
  ctx.quadraticCurveTo(length * 0.28, height * 0.62, length * 0.52, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(20,40,40,0.35)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawSpeciesPattern(ctx, species, length, height);

  // Dorsal and pectoral fins; the grayling's sail is its signature.
  ctx.fillStyle = species.colors.fin;
  ctx.globalAlpha = alpha * 0.92;
  ctx.beginPath();
  if (species.pattern === "sail-fin") {
    ctx.moveTo(-length * 0.16, -height * 0.42);
    ctx.quadraticCurveTo(length * 0.02, -height * 1.5, length * 0.2, -height * 0.4);
    ctx.quadraticCurveTo(0, -height * 0.62, -length * 0.16, -height * 0.42);
  } else {
    ctx.moveTo(-length * 0.14, -height * 0.44);
    ctx.quadraticCurveTo(length * 0.04, -height * 0.95, length * 0.18, -height * 0.42);
    ctx.quadraticCurveTo(0, -height * 0.56, -length * 0.14, -height * 0.44);
  }
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(length * 0.18, height * 0.34, length * 0.11, height * 0.2, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;

  // Gill curve and eye.
  ctx.strokeStyle = "rgba(20,40,40,0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(length * 0.3, 0, height * 0.42, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(length * 0.4, -height * 0.14, Math.max(3, height * 0.13), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#14202a";
  ctx.beginPath();
  ctx.arc(length * 0.41, -height * 0.14, Math.max(1.8, height * 0.07), 0, Math.PI * 2);
  ctx.fill();

  if (species.pattern === "whiskers") {
    ctx.strokeStyle = species.colors.mark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(length * 0.5, height * 0.1);
    ctx.quadraticCurveTo(length * 0.62, height * 0.3, length * 0.58, height * 0.52);
    ctx.moveTo(length * 0.5, -height * 0.02);
    ctx.quadraticCurveTo(length * 0.64, -height * 0.14, length * 0.62, -height * 0.36);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpeciesPattern(ctx, species, length, height) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, length * 0.48, height * 0.52, 0, 0, Math.PI * 2);
  ctx.clip();
  if (species.pattern === "rainbow-band" || species.pattern === "gold-shine") {
    ctx.fillStyle = species.colors.mark;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(-length * 0.5, -height * 0.13, length, height * 0.26);
    ctx.globalAlpha = 1;
  }
  if (species.pattern === "dark-spots" || species.pattern === "pale-spots" || species.pattern === "mottle") {
    ctx.fillStyle = species.colors.mark;
    for (let i = 0; i < 26; i++) {
      const px = -length * 0.42 + ((i * 61) % 100) / 100 * length * 0.82;
      const py = -height * 0.36 + ((i * 37) % 100) / 100 * height * 0.72;
      ctx.globalAlpha = 0.55 + ((i * 13) % 40) / 100;
      ctx.beginPath();
      ctx.arc(px, py, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (species.pattern === "scales") {
    ctx.strokeStyle = species.colors.mark;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.5;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 8; col++) {
        ctx.beginPath();
        ctx.arc(-length * 0.36 + col * length * 0.1, -height * 0.3 + row * height * 0.2,
          length * 0.055, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// The fisher on the near bank, rod bending with the line's tension so the
// strain is readable even before you look at the tension gauge.
export function drawFisherAndRod(ctx, state, time) {
  const x = RIVER.fisherX;
  const y = RIVER.fisherY;
  const tension = state.phase === "fight" ? state.fight.tension : state.phase === "charging" ? state.power * 0.4 : 8;
  const bend = Math.min(46, tension * 0.42);

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 44, 42, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs in waders, torso, head with a flat cap.
  ctx.strokeStyle = "#4c5e52";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 6);
  ctx.lineTo(x - 14, y + 42);
  ctx.moveTo(x + 8, y + 6);
  ctx.lineTo(x + 20, y + 42);
  ctx.stroke();
  ctx.fillStyle = "#c96f3f";
  roundedRect(ctx, x - 17, y - 44, 36, 54, 12);
  ctx.fill();
  ctx.fillStyle = "#a8562f";
  roundedRect(ctx, x - 17, y - 8, 36, 18, 8);
  ctx.fill();
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath();
  ctx.arc(x + 2, y - 58, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#37505c";
  ctx.beginPath();
  ctx.ellipse(x + 3, y - 68, 19, 8, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + 10, y - 70, 22, 5);

  // Arms reaching to the rod handle.
  const handX = x + 34;
  const handY = y - 34;
  ctx.strokeStyle = "#c96f3f";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 36);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath();
  ctx.arc(handX, handY, 7, 0, Math.PI * 2);
  ctx.fill();

  // The rod: a curve from handle to tip, pulled down by tension.
  const tipX = RIVER.rodTipX + bend * 0.55;
  const tipY = RIVER.rodTipY + bend;
  state.rodTipNow = { x: tipX, y: tipY };
  ctx.strokeStyle = "#5a4632";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(handX - 12, handY + 12);
  ctx.quadraticCurveTo(x + 96, y - 96 + bend * 0.4, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = "#8a6f4d";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + 60, y - 72 + bend * 0.22);
  ctx.quadraticCurveTo(x + 110, y - 100 + bend * 0.5, tipX, tipY);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = "#2e3d47";
  ctx.beginPath();
  ctx.arc(handX + 2, handY + 14, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#cfd8dc";
  ctx.beginPath();
  ctx.arc(handX + 2, handY + 14, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

// The line from rod tip to fly or fish. Slack line sags in a deep curve;
// loaded line straightens and shifts colour from white through amber to red.
export function drawLineToTarget(ctx, state, targetX, targetY) {
  const tip = state.rodTipNow || { x: RIVER.rodTipX, y: RIVER.rodTipY };
  let tension = 10;
  if (state.phase === "fight") tension = state.fight.tension;
  if (state.phase === "bite") tension = 55;
  const sag = Math.max(2, 64 - tension * 0.62);
  const midX = (tip.x + targetX) / 2;
  const midY = (tip.y + targetY) / 2 + sag;
  ctx.strokeStyle = tension > 86 ? "#e63946" : tension > 58 ? "#f4a261" : "rgba(255,255,255,0.92)";
  ctx.lineWidth = tension > 58 ? 3 : 2.2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, targetX, targetY);
  ctx.stroke();
}

export function drawAimRing(ctx, state, time) {
  if (state.phase !== "aim" && state.phase !== "charging") return;
  const pulse = 15 + Math.sin(time * 4.4) * 3;
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(state.aim.x, state.aim.y, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(state.aim.x, state.aim.y, pulse + 8, time * 1.6, time * 1.6 + 4.4);
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(state.aim.x, state.aim.y, 3.6, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFlyAndRipples(ctx, state, time) {
  if (state.phase !== "drift" && state.phase !== "bite") return;
  if (state.drift) {
    for (const ripple of state.drift.ripples) {
      ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.75 - ripple.age * 0.45)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(ripple.x, ripple.y, 8 + ripple.age * 30, 4 + ripple.age * 13, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The watching fish: a shadow that firms up as the drift improves.
    if (state.drift.quality > 0.18) {
      const shadowAngle = Math.atan2(state.fly.y - (state.fly.y + 34), state.fly.x - (state.fly.x - 58));
      drawFishShape(ctx, state.drift.watcher, state.drift.watcherSizeCm,
        state.fly.x - 58 + state.drift.quality * 26, state.fly.y + 34 - state.drift.quality * 16,
        shadowAngle, { alpha: 0.16 + state.drift.quality * 0.4, time });
    }
  }
  // The fly itself, with its own small ring.
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(state.fly.x, state.fly.y, 11 + Math.sin(time * 5) * 2, 5.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f4f1de";
  ctx.beginPath();
  ctx.arc(state.fly.x, state.fly.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a3324";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(state.fly.x - 7, state.fly.y - 6);
  ctx.lineTo(state.fly.x + 7, state.fly.y + 5);
  ctx.moveTo(state.fly.x + 7, state.fly.y - 6);
  ctx.lineTo(state.fly.x - 7, state.fly.y + 5);
  ctx.stroke();

  if (state.phase === "bite") drawBiteMarker(ctx, state, time);
}

function drawBiteMarker(ctx, state, time) {
  const bounce = Math.abs(Math.sin(time * 10)) * 10;
  ctx.fillStyle = "#e63946";
  ctx.beginPath();
  ctx.arc(state.fly.x, state.fly.y - 52 - bounce, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 34px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("!", state.fly.x, state.fly.y - 40 - bounce);
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.85 - ring * 0.24})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(state.fly.x, state.fly.y, 20 + ring * 17 + Math.sin(time * 8) * 3,
      9 + ring * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawFightSplashes(ctx, state, time) {
  if (state.phase !== "fight") return;
  const fight = state.fight;
  const jumpLift = fight.jumping > 0 ? Math.sin((0.55 - fight.jumping) / 0.55 * Math.PI) * 44 : 0;
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.8 - ring * 0.22})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(fight.x, fight.y + 6, 34 + ring * 22 + Math.sin(time * 7 + ring) * 4,
      13 + ring * 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + time * 2.2;
    const radius = 26 + ((i * 29 + Math.floor(time * 90)) % 44);
    ctx.beginPath();
    ctx.arc(fight.x + Math.cos(angle) * radius, fight.y - 4 - Math.abs(Math.sin(angle)) * (16 + jumpLift * 0.5),
      2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  return jumpLift;
}
