// All canvas drawing for Striker Sunset. Everything is drawn in code:
// striped pitch, goals, kits, scoreboard, ticker, banners, screens.
// No external images, fonts or network references.

export const PITCH = {
  width: 1280, height: 480,
  left: 64, right: 1216, top: 84, bottom: 396,
  goalTop: 184, goalBottom: 296, goalDepth: 26,
  centerX: 640, centerY: 240,
  // Aliases the wiring may use.
  goalMouthTop: 184, goalMouthBottom: 296,
  cx: 640, cy: 240,
};

export const CHANTS = [
  "HAR-BOR! HAR-BOR! HAR-BOR!",
  "Sunset boys, sunset boys!",
  "One more goal at the harbor!",
  "Ember, Ember, light it up!",
  "Ole, ole, ole, ole!",
  "Harbor lights are shining bright!",
  "Defend the dock, attack the tide!",
  "Who scores tonight? Harbor FC!",
];

export const CROWD_CHANTS = CHANTS;
export const chants = CHANTS;

export const SPONSORS = [
  "HARBOUR ALE", "SUNSET FERRY", "TIDE & CO", "LANTERN HOTEL",
  "PIER 9 PIZZA", "GULL WINGS AIR", "ANCHOR BANK", "DOCKLINE SPORT",
];

export function hitRect(px, py, rect) {
  let x = px; let y = py; let r = rect;
  if (px && typeof px === "object") { r = px; x = py; y = rect; }
  if (!r) return false;
  const rx = r.x ?? r.left ?? 0;
  const ry = r.y ?? r.top ?? 0;
  const rw = r.w ?? r.width ?? 0;
  const rh = r.h ?? r.height ?? 0;
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
}

export function buttonRow(index, opts = {}) {
  const i = Number(index) || 0;
  const w = opts.w ?? opts.width ?? 320;
  const h = opts.h ?? opts.height ?? 44;
  const x = opts.x ?? 160;
  const y0 = opts.y0 ?? opts.y ?? 240;
  const gap = opts.gap ?? 52;
  return { x, y: y0 + i * gap, w, h };
}
export function titleButtonRect(index, opts) { return buttonRow(index, opts); }
export function layoutButtons(count, opts = {}) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(buttonRow(i, opts));
  return out;
}

export function formatClock(seconds, opts = {}) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(r).padStart(2, "0");
  return opts.withSeconds === false ? mm : mm + ":" + ss;
}
export const clockText = formatClock;
export const formatTime = formatClock;

function rr(ctx, x, y, w, h, r = 8) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size = 16, color = "#fff", align = "center", weight = "bold", font = "Arial") {
  ctx.fillStyle = color;
  ctx.font = weight + " " + size + "px " + font + ", sans-serif";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(String(str), x, y);
}

function codeOf(team, fallback) {
  if (!team) return fallback || "???";
  if (typeof team === "string") return team.slice(0, 3).toUpperCase();
  return (team.code || team.short || team.shortCode || team.name || fallback || "???").slice(0, 3).toUpperCase();
}

function kitOf(team, fallback) {
  // Prefer the hex kitColor: `kit` can be a colour NAME ('amber', 'ice')
  // which is not a valid CSS colour.
  if (team && typeof team === "object") return team.kitColor || team.kit || team.color || team.colour || fallback;
  return fallback;
}

export function drawPitch(ctx, opts = {}) {
  const P = PITCH;
  ctx.fillStyle = "#0e2a18";
  ctx.fillRect(0, 0, P.width, P.height);
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#2a9e44" : "#238a39";
    ctx.fillRect(P.left + (i * (P.right - P.left)) / 10, P.top, (P.right - P.left) / 10, P.bottom - P.top);
  }
  // Stands above and below the pitch.
  ctx.fillStyle = "#1c2b4a";
  ctx.fillRect(0, 0, P.width, P.top - 26);
  ctx.fillStyle = "#16233d";
  ctx.fillRect(0, P.bottom + 26, P.width, P.height - P.bottom - 26);
  // Crowd dots in the stands.
  for (let i = 0; i < 420; i++) {
    const x = (i * 97) % P.width;
    const y = 8 + ((i * 53) % 44);
    const cols = ["#f2c14e", "#e74c3c", "#ecf0f1", "#3498db", "#f39c12"];
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(x, y, 3, 3);
    const y2 = P.bottom + 34 + ((i * 41) % 40);
    ctx.fillRect((x + 37) % P.width, y2, 3, 3);
  }
  // Touchlines and markings.
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 3;
  ctx.strokeRect(P.left, P.top, P.right - P.left, P.bottom - P.top);
  ctx.beginPath();
  ctx.moveTo(P.centerX, P.top); ctx.lineTo(P.centerX, P.bottom);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(P.centerX, P.centerY, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(P.centerX, P.centerY, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(P.left, 150, 150, 180);
  ctx.strokeRect(P.right - 150, 150, 150, 180);
  ctx.strokeRect(P.left, 204, 56, 72);
  ctx.strokeRect(P.right - 56, 204, 56, 72);
  ctx.beginPath(); ctx.arc(P.left + 108, P.centerY, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(P.right - 108, P.centerY, 3, 0, Math.PI * 2); ctx.fill();
  drawSponsors(ctx);
  drawGoal(ctx, "left");
  drawGoal(ctx, "right");
}

export function drawSponsors(ctx) {
  const P = PITCH;
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const x = P.left + i * ((P.right - P.left) / 8);
    const w = (P.right - P.left) / 8 - 6;
    ctx.fillStyle = i % 2 === 0 ? "#f7f3e8" : "#ffe08a";
    ctx.fillRect(x + 3, P.top - 24, w, 18);
    ctx.fillStyle = "#12324f";
    ctx.font = "bold 11px Arial, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(SPONSORS[i], x + 3 + w / 2, P.top - 15);
    ctx.fillStyle = i % 2 === 0 ? "#ffe08a" : "#f7f3e8";
    ctx.fillRect(x + 3, P.bottom + 6, w, 18);
    ctx.fillStyle = "#12324f";
    ctx.fillText(SPONSORS[(i + 3) % SPONSORS.length], x + 3 + w / 2, P.bottom + 15);
  }
  ctx.restore();
}

export function drawGoal(ctx, side) {
  const P = PITCH;
  const gx = side === "left" ? P.left - P.goalDepth : P.right;
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(gx, P.goalTop, P.goalDepth, P.goalBottom - P.goalTop);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 4;
  ctx.strokeRect(gx, P.goalTop, P.goalDepth, P.goalBottom - P.goalTop);
  // Net mesh.
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1;
  for (let y = P.goalTop + 12; y < P.goalBottom; y += 12) {
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + P.goalDepth, y); ctx.stroke();
  }
  for (let x = gx + 8; x < gx + P.goalDepth; x += 8) {
    ctx.beginPath(); ctx.moveTo(x, P.goalTop); ctx.lineTo(x, P.goalBottom); ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = "#fff";
  ctx.fillRect(side === "left" ? P.left - 3 : P.right - 3, P.goalTop - 4, 6, 8);
  ctx.fillRect(side === "left" ? P.left - 3 : P.right - 3, P.goalBottom - 4, 6, 8);
}

export function drawScoreboard(ctx, match, shootout, mode, time) {
  const m = match || {};
  const homeCode = codeOf(m.homeTeam || m.home || { code: "HAR" }, "HAR");
  const awayCode = codeOf(m.awayTeam || m.away || { code: "EMB" }, "EMB");
  const homeScore = m.homeScore ?? m.scoreHome ?? m.homeGoals ?? 0;
  const awayScore = m.awayScore ?? m.scoreAway ?? m.awayGoals ?? 0;
  let clock = "00:00";
  let sub = "";
  if (shootout) {
    const round = shootout.round ?? shootout.currentRound ?? 1;
    const kicks = shootout.kicks ?? shootout.taken ?? 0;
    clock = "R" + round + "/5";
    sub = "Penalty Shootout" + (mode ? " · " + mode : "");
    if (typeof kicks === "number") sub += " · kicks " + kicks;
  } else {
    const secs = time ?? m.clock ?? m.time ?? m.seconds ?? m.elapsed ?? 0;
    clock = formatClock(secs);
    const half = m.half ?? (m.minute != null && m.minute >= 45 ? 2 : 1);
    sub = (half === 2 ? "2nd Half" : "1st Half") + (mode ? " · " + mode : "");
    if (m.extraTime) sub += " · ET";
  }
  const cx = PITCH.centerX;
  ctx.save();
  ctx.fillStyle = "rgba(8,18,32,0.92)";
  rr(ctx, cx - 190, 6, 380, 46, 10); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
  // Kit chips — placed inside the panel, clear of the clock at the right edge.
  ctx.fillStyle = kitOf(m.homeTeam || m.home, "#2b6cff");
  rr(ctx, cx - 178, 16, 22, 26, 5); ctx.fill();
  ctx.fillStyle = kitOf(m.awayTeam || m.away, "#e23b3b");
  rr(ctx, cx + 156, 16, 22, 26, 5); ctx.fill();
  text(ctx, homeCode, cx - 118, 29, 20, "#fff", "center", "bold");
  text(ctx, homeScore + " - " + awayScore, cx, 29, 24, "#ffd166", "center", "bold");
  text(ctx, awayCode, cx + 118, 29, 20, "#fff", "center", "bold");
  // Clock sits just right of the panel, on the dark stand background, so
  // it can never collide with the away kit chip or the away code.
  text(ctx, clock, cx + 202, 29, 15, "#ffd166", "left", "bold");
  // The sub-line sits just below the panel, crossing the light sponsor
  // boards: back it with a dark pill so it stays readable there.
  ctx.font = "bold 13px Arial, sans-serif";
  const subW = ctx.measureText(sub).width + 24;
  ctx.fillStyle = "rgba(8,18,32,0.92)";
  rr(ctx, cx - subW / 2, 53, subW, 18, 9);
  ctx.fill();
  text(ctx, sub, cx, 62, 13, "#e8eef7", "center", "bold");
  ctx.restore();
}
export const renderScoreboard = drawScoreboard;

export function drawCommentary(ctx, line, opts = {}) {
  const msg = line || opts.text || "Welcome to Harbor Lights — kick-off under the sunset.";
  ctx.save();
  ctx.fillStyle = "rgba(8,18,32,0.92)";
  ctx.fillRect(0, PITCH.height - 34, PITCH.width, 34);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(0, PITCH.height - 36, PITCH.width, 2);
  text(ctx, "🎙 " + msg, 16, PITCH.height - 17, 15, "#fff", "left", "bold");
  ctx.restore();
}
export const renderCommentary = drawCommentary;

export function drawGoalBanner(ctx, scorer, homeScore, awayScore, opts = {}) {
  const name = scorer || opts.scorer || "Harbor FC";
  ctx.save();
  ctx.fillStyle = "rgba(255,209,102,0.96)";
  rr(ctx, 340, 150, 600, 110, 16); ctx.fill();
  ctx.strokeStyle = "#12324f"; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, "GOAL!", 640, 185, 44, "#12324f", "center", "bold");
  text(ctx, name + " scores!", 640, 222, 20, "#12324f", "center", "bold");
  text(ctx, homeScore + " - " + awayScore, 640, 248, 18, "#12324f", "center", "bold");
  ctx.restore();
}
export const renderGoalBanner = drawGoalBanner;

export function drawParticles(ctx, particles) {
  if (!particles || !particles.length) return;
  ctx.save();
  for (const p of particles) {
    const life = p.life != null && p.maxLife ? p.life / p.maxLife : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, life));
    ctx.fillStyle = p.color || "#ffd166";
    ctx.beginPath();
    ctx.arc(p.x || 0, p.y || 0, p.size || p.r || 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPowerMeter(ctx, power, opts = {}) {
  const p = Math.max(0, Math.min(1, power ?? 0));
  const x = opts.x ?? 540; const y = opts.y ?? 420; const w = opts.w ?? 200; const h = opts.h ?? 18;
  ctx.save();
  ctx.fillStyle = "rgba(8,18,32,0.9)";
  rr(ctx, x - 6, y - 20, w + 12, h + 30, 8); ctx.fill();
  text(ctx, "SHOT POWER", x + w / 2, y - 9, 11, "#ffd166", "center", "bold");
  ctx.fillStyle = "#22314a";
  rr(ctx, x, y, w, h, 6); ctx.fill();
  const col = p < 0.5 ? "#2ecc71" : p < 0.8 ? "#f2c14e" : "#e74c3c";
  ctx.fillStyle = col;
  if (p > 0.01) { rr(ctx, x, y, Math.max(8, w * p), h, 6); ctx.fill(); }
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 6); ctx.stroke();
  ctx.restore();
}
export const drawShotPower = drawPowerMeter;
export const drawShotPowerMeter = drawPowerMeter;

export function drawShootoutHUD(ctx, shootout, opts = {}) {
  const s = shootout || {};
  const homeKicks = s.homeKicks || s.home || [];
  const awayKicks = s.awayKicks || s.away || [];
  const kicker = s.kickerName || s.kicker || s.currentKicker || "Harbor FC";
  const round = s.round ?? s.currentRound ?? 1;
  const last = s.lastOutcome || s.lastResult || s.outcome || "";
  const lastLabel =
    last === "goal" ? "GOAL!" : last === "save" ? "Saved!" : last === "miss" ? "Missed!" : String(last);
  // Tally sits BELOW the sponsor boards, which end at y 84: put it at y 98.
  ctx.save();
  ctx.fillStyle = "rgba(8,18,32,0.92)";
  rr(ctx, 380, 90, 520, 62, 10); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, "HAR", 400, 112, 14, "#fff", "left", "bold");
  for (let i = 0; i < 5; i++) {
    const v = homeKicks[i];
    ctx.fillStyle = v === true || v === "goal" ? "#2ecc71" : v === false || v === "miss" ? "#e74c3c" : "#33415c";
    ctx.beginPath(); ctx.arc(450 + i * 26, 112, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke();
  }
  text(ctx, "EMB", 590, 112, 14, "#fff", "left", "bold");
  for (let i = 0; i < 5; i++) {
    const v = awayKicks[i];
    ctx.fillStyle = v === true || v === "goal" ? "#2ecc71" : v === false || v === "miss" ? "#e74c3c" : "#33415c";
    ctx.beginPath(); ctx.arc(640 + i * 26, 112, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke();
  }
  text(ctx, kicker + " to kick — Round " + round + " of 5", 640, 134, 14, "#ffd166", "center", "bold");
  if (last) text(ctx, lastLabel, 640, 162, 13, "#e8eef7", "center", "bold");
  ctx.restore();
}
export const renderShootoutHUD = drawShootoutHUD;
export const drawShootoutHud = drawShootoutHUD;

export function drawTournament(ctx, cup, opts = {}) {
  const c = cup || {};
  const coins = c.coins ?? c.money ?? 0;
  const teams = c.teams || ["Harbor FC", "Ember United", "Tide Rovers", "Lantern City"];
  const semi = c.semifinals || c.semis || [];
  const final = c.final || null;
  ctx.save();
  ctx.fillStyle = "rgba(8,18,32,0.94)";
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  text(ctx, "🏆 HARBOR LIGHTS CUP", 640, 44, 30, "#ffd166", "center", "bold");
  text(ctx, "Coins: " + coins + "  ·  Spend coins on upgrades in the shop (press S)", 640, 76, 15, "#e8eef7", "center", "bold");
  const boxes = [
    { x: 120, y: 130, label: "Semi-final 1" }, { x: 120, y: 250, label: "Semi-final 2" },
    { x: 820, y: 190, label: "Final" },
  ];
  boxes.forEach((b, i) => {
    ctx.fillStyle = "#16233d";
    rr(ctx, b.x, b.y, 340, 78, 10); ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
    const pair = i < 2 ? [teams[i * 2], teams[i * 2 + 1]] : [final ? final.home || "Winner SF1" : "Winner SF1", final ? final.away || "Winner SF2" : "Winner SF2"];
    const score = semi[i] || "";
    text(ctx, b.label, b.x + 170, b.y + 16, 13, "#9fb4cc", "center", "bold");
    text(ctx, pair[0] + "  vs  " + pair[1], b.x + 170, b.y + 40, 16, "#fff", "center", "bold");
    if (score) text(ctx, String(score), b.x + 170, b.y + 62, 14, "#ffd166", "center", "bold");
  });
  // Connector lines.
  ctx.strokeStyle = "rgba(255,209,102,0.7)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(460, 169); ctx.lineTo(820, 229); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(460, 289); ctx.lineTo(820, 229); ctx.stroke();
  // The footer is hidden when the caller passes { footer: false } (the
  // champion/eliminated screens draw their own outcome + button instead).
  if (opts.footer !== false) {
    text(ctx, opts.footer || "Press ENTER to play the next cup match · ESC back to title", 640, 420, 15, "#b9c6d8", "center", "bold");
  }
  ctx.restore();
}
export const renderTournament = drawTournament;

export function drawPause(ctx, opts = {}) {
  ctx.save();
  ctx.fillStyle = "rgba(5,10,20,0.72)";
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.fillStyle = "#0b1220";
  rr(ctx, 440, 160, 400, 160, 14); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "PAUSED", 640, 200, 34, "#ffd166", "center", "bold");
  text(ctx, "P / ESC — resume", 640, 245, 16, "#fff", "center", "bold");
  text(ctx, "H — help · M — mute · click below to resume or quit", 640, 275, 14, "#b9c6d8", "center", "bold");
  ctx.restore();
}
export const renderPause = drawPause;

export function drawHelp(ctx, opts = {}) {
  const lines = [
    "WASD / Arrows — move", "X — pass    C — through ball",
    "SPACE — hold to charge, release to shoot", "SHIFT — sprint    Z — tackle",
    "TAB — switch player    N — mentality    B — pressing",
    "Mouse — click the pitch to pass there", "P / ESC — pause    H — help    M — mute",
  ];
  ctx.save();
  ctx.fillStyle = "rgba(5,10,20,0.88)";
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.fillStyle = "#0b1220";
  rr(ctx, 380, 70, 520, 340, 14); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "HOW TO PLAY", 640, 105, 28, "#ffd166", "center", "bold");
  lines.forEach((l, i) => text(ctx, l, 640, 145 + i * 30, 16, "#fff", "center", "bold"));
  text(ctx, "Press H or ESC to close", 640, 385, 14, "#b9c6d8", "center", "bold");
  ctx.restore();
}
export const renderHelp = drawHelp;

export function drawPlayer(ctx, p, opts = {}) {
  if (!p) return;
  const isHome = p.team === "home";
  const kit = isHome ? "#2b6cff" : "#e23b3b";
  const trim = isHome ? "#bcd6ff" : "#ffc9c9";
  const x = p.x ?? 0; const y = p.y ?? 0;
  const controlled = opts.controlled || p.controlled || false;
  const r = p.pos === "GK" ? 15 : 13;
  ctx.save();
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(x, y + r + 4, r, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Keeper dive lean.
  let dx = x; let dy = y;
  if (p.dive && p.dive > 0) {
    const dir = p.diveDir || 1;
    dx = x + dir * 14 * (p.dive / 20);
    dy = y - 4;
  }
  if (controlled) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(dx, dy, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.moveTo(dx, dy - r - 16); ctx.lineTo(dx - 7, dy - r - 26); ctx.lineTo(dx + 7, dy - r - 26); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = kit;
  ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = trim; ctx.lineWidth = 2; ctx.stroke();
  // Facing tick.
  const fa = p.facing || 0;
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx + Math.cos(fa) * (r + 4), dy + Math.sin(fa) * (r + 4)); ctx.stroke();
  text(ctx, String(p.num ?? ""), dx, dy + 1, 12, "#fff", "center", "bold");
  // Stamina bar under the player.
  const st = Math.max(0, Math.min(100, p.stamina ?? 100));
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(dx - 13, dy + r + 7, 26, 4);
  ctx.fillStyle = st > 50 ? "#2ecc71" : st > 25 ? "#f2c14e" : "#e74c3c";
  ctx.fillRect(dx - 13, dy + r + 7, 26 * (st / 100), 4);
  if (p.hasBall) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(dx, dy, r + 3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
export const renderPlayer = drawPlayer;

export function drawBall(ctx, ball, opts = {}) {
  if (!ball) return;
  const z = ball.z || 0;
  const x = ball.x ?? 0; const y = (ball.y ?? 0) - z;
  const shadowScale = Math.max(0.3, 1 - z / 160);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(ball.x ?? 0, ball.y ?? 0, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#12324f"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = "#12324f";
  ctx.beginPath(); ctx.arc(x - 2, y - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 3, y + 2, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
export const renderBall = drawBall;

export function drawAim(ctx, aim, opts = {}) {
  const x = aim?.x ?? opts.x ?? 640;
  const y = aim?.y ?? opts.y ?? 240;
  ctx.save();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 24, y); ctx.lineTo(x - 8, y);
  ctx.moveTo(x + 8, y); ctx.lineTo(x + 24, y);
  ctx.moveTo(x, y - 24); ctx.lineTo(x, y - 8);
  ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 24);
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
export const drawAimTarget = drawAim;
export const renderAim = drawAim;

export function drawCornerFlag(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 30); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x + 16, y - 25); ctx.lineTo(x, y - 20); ctx.closePath(); ctx.fill();
  ctx.restore();
}
export function drawStandFlag(ctx, x, y, color = "#ffd166") {
  ctx.save();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 22); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x + 13, y - 17); ctx.lineTo(x, y - 12); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawCrowdChant(ctx, chant, opts = {}) {
  const line = chant || CHANTS[0];
  ctx.save();
  ctx.fillStyle = "rgba(8,18,32,0.88)";
  rr(ctx, 980, 396, 284, 34, 8); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, "♪ " + line, 1122, 414, 13, "#ffd166", "center", "bold");
  ctx.restore();
}
export const renderCrowdChant = drawCrowdChant;

export function drawTitle(ctx, state, opts = {}) {
  const s = state || {};
  const hover = s.hover ?? opts.hover ?? -1;
  const modes = s.modes || ["Full Match", "Penalty Shootout", "Harbor Lights Cup", "Practice Ground"];
  const difficulty = s.difficulty || opts.difficulty || "Normal";
  const formation = s.formation || opts.formation || "3-3-1";
  const weather = s.weather || opts.weather || "Sunset";
  ctx.save();
  // Sunset sky and sea behind the title.
  const sky = ctx.createLinearGradient(0, 0, 0, PITCH.height);
  sky.addColorStop(0, "#2b1a4d"); sky.addColorStop(0.55, "#c65a3c"); sky.addColorStop(1, "#f2a65a");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(1020, 120, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,209,102,0.25)";
  ctx.beginPath(); ctx.arc(1020, 120, 72, 0, Math.PI * 2); ctx.fill();
  // Pitch strip at the bottom.
  ctx.fillStyle = "#238a39"; ctx.fillRect(0, 400, PITCH.width, 80);
  ctx.fillStyle = "#2a9e44";
  for (let i = 0; i < 8; i++) ctx.fillRect(i * 160, 400, 80, 80);
  ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 400); ctx.lineTo(PITCH.width, 400); ctx.stroke();
  text(ctx, "STRIKER SUNSET", 320, 92, 58, "#fff", "left", "bold");
  text(ctx, "Harbor Lights Soccer  ·  Harbor FC vs Ember United", 320, 140, 18, "#ffe08a", "left", "bold");
  text(ctx, "7-a-side under the sunset. Win the Harbor Lights Cup!", 320, 168, 15, "#fff", "left", "bold");
  // Mode buttons — first button covers (320, 276) via buttonRow(0).
  modes.forEach((label, i) => {
    const r = buttonRow(i);
    const isHover = hover === i;
    ctx.fillStyle = isHover ? "#ffd166" : "rgba(11,18,32,0.92)";
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = isHover ? "#12324f" : "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, (i + 1) + ".  " + label, r.x + r.w / 2, r.y + r.h / 2 + 1, 18, isHover ? "#12324f" : "#fff", "center", "bold");
  });
  // Settings rows on the right.
  const rows = [
    ["Difficulty", difficulty, "1 / 2 / 3"],
    ["Formation", formation, "F cycles"],
    ["Weather", weather, "W cycles"],
  ];
  rows.forEach((row, i) => {
    const y = 240 + i * 52;
    ctx.fillStyle = "rgba(11,18,32,0.85)";
    rr(ctx, 560, y, 420, 44, 10); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, row[0] + ":  " + row[1], 580, y + 23, 16, "#fff", "left", "bold");
    text(ctx, row[2], 960, y + 23, 12, "#9fb4cc", "right", "bold");
  });
  text(ctx, "Click a mode or press 1–4 · H for help · M mute", 320, 452, 14, "#fff", "left", "bold");
  text(ctx, "Harbor FC  ·  Est. 1987  ·  Sunset Stadium", 1020, 452, 13, "#ffe08a", "right", "bold");
  ctx.restore();
  return modes.map((_, i) => buttonRow(i));
}
export const drawTitleScreen = drawTitle;
export const renderTitle = drawTitle;

export function drawDrills(ctx, drill, opts = {}) {
  const d = drill || {};
  const name = d.name || d.title || "Practice Ground";
  const desc = d.description || d.desc || "Pick a drill and sharpen your finishing.";
  const drills = d.drills || ["Free Kicks", "Dribbling Slalom", "One-Touch Passing", "Keeper Reflexes"];
  const selected = d.selected ?? opts.selected ?? 0;
  const best = d.best ?? d.score ?? null;
  ctx.save();
  ctx.fillStyle = "#0e2a18"; ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawPitch(ctx);
  ctx.fillStyle = "rgba(8,18,32,0.9)";
  rr(ctx, 340, 30, 600, 90, 12); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, "PRACTICE GROUND", 640, 58, 28, "#ffd166", "center", "bold");
  text(ctx, name + " — " + desc, 640, 92, 15, "#fff", "center", "bold");
  drills.forEach((label, i) => {
    const y = 150 + i * 62;
    const sel = i === selected;
    ctx.fillStyle = sel ? "#ffd166" : "rgba(11,18,32,0.92)";
    rr(ctx, 440, y, 400, 50, 10); ctx.fill();
    ctx.strokeStyle = sel ? "#12324f" : "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, (i + 1) + ".  " + label, 640, y + 26, 17, sel ? "#12324f" : "#fff", "center", "bold");
  });
  if (best != null) text(ctx, "Best: " + best, 640, 420, 15, "#ffd166", "center", "bold");
  text(ctx, "Arrow keys + ENTER to pick a drill · ESC back to title", 640, 448, 14, "#e8eef7", "center", "bold");
  ctx.restore();
}
export const drawDrillScreen = drawDrills;
export const renderDrills = drawDrills;

export function drawShop(ctx, shop, opts = {}) {
  const s = shop || {};
  const coins = s.coins ?? 0;
  const items = s.items || [
    { name: "Boots", key: "boots", cost: 30, desc: "+speed" },
    { name: "Strike", key: "strike", cost: 40, desc: "+shot power" },
    { name: "Lungs", key: "lungs", cost: 30, desc: "+stamina" },
    { name: "Wall", key: "wall", cost: 35, desc: "+tackling" },
    { name: "Vision", key: "vision", cost: 35, desc: "+passing" },
  ];
  const selected = s.selected ?? opts.selected ?? 0;
  ctx.save();
  ctx.fillStyle = "rgba(5,10,20,0.92)";
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  text(ctx, "🛒 HARBOR SHOP", 640, 60, 30, "#ffd166", "center", "bold");
  text(ctx, "Coins: " + coins + "  ·  Upgrades carry into cup matches", 640, 92, 15, "#fff", "center", "bold");
  items.forEach((it, i) => {
    const y = 120 + i * 52;
    const sel = i === selected;
    const owned = (s.upgrades && s.upgrades[it.key]) || 0;
    ctx.fillStyle = sel ? "#ffd166" : "#16233d";
    rr(ctx, 400, y, 480, 44, 10); ctx.fill();
    ctx.strokeStyle = sel ? "#12324f" : "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
    const col = sel ? "#12324f" : "#fff";
    text(ctx, it.name + "  " + it.desc, 420, y + 23, 16, col, "left", "bold");
    text(ctx, "Lv " + owned + "  ·  " + it.cost + " coins", 860, y + 23, 15, col, "right", "bold");
  });
  text(ctx, "Click an upgrade to buy it · Continue below to reach the final", 640, 400, 15, "#b9c6d8", "center", "bold");
  ctx.restore();
}
export const renderShop = drawShop;

export function drawFullTime(ctx, result, opts = {}) {
  const r = result || {};
  const homeCode = codeOf(r.homeTeam || r.home || { code: "HAR" }, "HAR");
  const awayCode = codeOf(r.awayTeam || r.away || { code: "EMB" }, "EMB");
  const homeScore = r.homeScore ?? r.scoreHome ?? 0;
  const awayScore = r.awayScore ?? r.scoreAway ?? 0;
  const headline = r.headline || r.report || "Harbor FC hold the sunset crowd spellbound.";
  const motm = r.motm || r.manOfTheMatch || r.mom || "No. 9 — Harbor FC";
  const outcome = homeScore > awayScore ? "HARBOUR WIN!" : homeScore < awayScore ? "EMBER WIN" : "DRAW";
  ctx.save();
  ctx.fillStyle = "rgba(5,10,20,0.9)";
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.fillStyle = "#0b1220";
  rr(ctx, 340, 80, 600, 320, 16); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "FULL TIME", 640, 120, 32, "#ffd166", "center", "bold");
  text(ctx, homeCode + "  " + homeScore + " - " + awayScore + "  " + awayCode, 640, 170, 30, "#fff", "center", "bold");
  text(ctx, outcome, 640, 210, 22, "#2ecc71", "center", "bold");
  text(ctx, "📰 " + headline, 640, 255, 16, "#fff", "center", "bold");
  text(ctx, "⭐ Man of the Match: " + motm, 640, 295, 16, "#ffd166", "center", "bold");
  text(ctx, "ENTER — play again · click a button below for the title", 640, 350, 15, "#b9c6d8", "center", "bold");
  ctx.restore();
}
export const renderFullTime = drawFullTime;
export const drawFulltime = drawFullTime;

// Convenience: draw a whole match frame (pitch + players + ball + HUD).
export function drawMatch(ctx, state) {
  const s = state || {};
  drawPitch(ctx);
  const players = s.players || [];
  for (const p of players) drawPlayer(ctx, p, { controlled: p === s.controlled || p.controlled });
  if (s.ball) drawBall(ctx, s.ball);
  drawScoreboard(ctx, s.match || s, s.shootout || null, s.mode || "", s.clock ?? s.time ?? 0);
  if (s.commentary) drawCommentary(ctx, s.commentary);
  if (s.chant) drawCrowdChant(ctx, s.chant);
  if (s.power != null) drawPowerMeter(ctx, s.power);
  if (s.particles) drawParticles(ctx, s.particles);
}
export const renderMatch = drawMatch;

// ---------------------------------------------------------------------------
// Top-level frame renderer: the orchestrator calls render(ctx, app) once per
// frame. It adapts the app state to the draw* helpers above — the scoreboard
// clock wants match-minute seconds, shootout kicks are count fields, the
// tournament bracket needs club names, and the drill/shop/full-time screens
// need their buttons drawn where the orchestrator expects the clicks.
// ---------------------------------------------------------------------------

function matchClockSeconds(m) {
  const clock = m.clock || 0;
  const mins = (m.half - 1) * 45 + Math.floor(clock / 2);
  const secs = Math.floor((clock % 2) * 30);
  return mins * 60 + secs;
}

function lastLogText(m) {
  const log = m && m.log;
  if (!Array.isArray(log) || log.length === 0) return null;
  const last = log[log.length - 1];
  return typeof last === "string" ? last : last.text || null;
}

function kicksArray(kicks, goals) {
  const out = [];
  for (let i = 0; i < (kicks || 0); i++) out.push(i < (goals || 0));
  return out;
}

function clubName(app, code) {
  const clubs = (app && app.clubs) || [];
  const c = clubs.find(
    (x) => x.short === code || x.id === code || x.code === code || x.name === code,
  );
  return c ? c.name : code;
}

function capFirst(s) {
  return s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : s;
}

function drawButton(ctx, rect, label, selected) {
  if (!rect) return;
  ctx.save();
  ctx.fillStyle = selected ? "#ffd166" : "rgba(11,18,32,0.92)";
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 17, selected ? "#12324f" : "#fff", "center", "bold");
  ctx.restore();
}

function drawBannerLine(ctx, line, y, color) {
  ctx.save();
  ctx.fillStyle = "rgba(8,18,32,0.92)";
  rr(ctx, 340, y - 24, 600, 48, 10);
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, line, 640, y + 5, 20, color || "#ffd166", "center", "bold");
  ctx.restore();
}

export function render(ctx, app) {
  const state = (app && app.state) || {};
  const screen = state.screen || "title";
  const settings = state.settings || {};

  if (screen === "title") {
    drawTitle(ctx, {
      hover: -1,
      modes: ["Full Match", "Penalty Shootout", "Harbor Lights Cup", "Practice Ground"],
      difficulty: capFirst(settings.difficulty) || "Pro",
      formation: settings.formation || "2-3-1",
      weather: capFirst(settings.weather) || "Floodlit Dusk",
    });
  } else if (screen === "match") {
    const m = state.match;
    if (m) {
      drawMatch(ctx, {
        players: m.players || [...(m.homePlayers || []), ...(m.awayPlayers || [])],
        controlled: state.controlled,
        ball: m.ball,
        match: m,
        clock: matchClockSeconds(m),
        commentary: lastLogText(m),
        chant: CHANTS[Math.floor((state.time || 0) / 8) % CHANTS.length],
        power: state.charging ? state.chargePower : null,
        particles: null,
      });
      if (m.phase === "goal") {
        drawGoalBanner(ctx, m.lastScorerName || "Harbor FC", m.scoreHome || 0, m.scoreAway || 0);
      }
    }
  } else if (screen === "shootout") {
    const so = state.shootout;
    if (so) {
      drawPitch(ctx);
      drawGoal(ctx, "right");
      // Keeper on the line, kicker behind the ball.
      drawPlayer(ctx, {
        team: "away", pos: "GK", num: 1,
        x: PITCH.right - 10, y: so.keeperY ?? PITCH.cy,
        dive: so.keeperDive || 0, diveDir: so.keeperDiveDir || 0, stamina: 100,
      });
      drawPlayer(ctx, { team: "home", pos: "FW", num: 9, x: 840, y: 240, stamina: 100 });
      drawBall(ctx, so.ball);
      drawScoreboard(
        ctx,
        { homeTeam: so.homeTeam, awayTeam: so.awayTeam, homeScore: so.goalsHome || 0, awayScore: so.goalsAway || 0 },
        { round: so.round || 1, kicks: (so.kicksHome || 0) + (so.kicksAway || 0) },
        "",
        0,
      );
      drawShootoutHUD(ctx, {
        ...so,
        homeKicks: kicksArray(so.kicksHome, so.goalsHome),
        awayKicks: kicksArray(so.kicksAway, so.goalsAway),
      });
      if (so.phase === "aim") drawAim(ctx, { x: so.aimX ?? PITCH.right, y: so.aimY ?? PITCH.cy });
      if (so.finished && so.winner) drawBannerLine(ctx, so.winner + " win the shootout!", 210, "#2ecc71");
    }
  } else if (screen === "tournament") {
    const t = state.tournament;
    if (t) {
      if (t.stage === "shop") {
        drawShop(ctx, {
          coins: t.coins || 0,
          items: ((app.ui && app.ui.shopItems) || []).map((it) => ({ ...it, key: it.id })),
          selected: 0,
          upgrades: t.upgrades || {},
        });
        drawButton(ctx, app.ui && app.ui.continueButton, "Continue to the Final");
      } else {
        const teams = (t.semis || []).flatMap((s) => [clubName(app, s.home), clubName(app, s.away)]);
        const finalPair = t.final
          ? { home: clubName(app, t.final.home), away: clubName(app, t.final.away) }
          : null;
        drawTournament(
          ctx,
          {
            coins: t.coins || 0,
            teams: teams.length === 4 ? teams : undefined,
            semis: [t.semi1Result || "", ""],
            final: finalPair,
          },
          { footer: t.stage === "champion" || t.stage === "eliminated" ? false : undefined },
        );
        if (t.stage === "champion") {
          drawBannerLine(ctx, "CHAMPIONS! Harbor FC lift the Harbor Lights Cup!", 350, "#2ecc71");
          if (t.finalResult) {
            ctx.save();
            text(ctx, "Final: Harbor FC " + t.finalResult, 640, 405, 16, "#fff", "center", "bold");
            ctx.restore();
          }
          drawButton(ctx, app.ui && app.ui.titleBackButton, "Back to Title");
        } else if (t.stage === "eliminated") {
          drawBannerLine(ctx, "Eliminated — Harbor FC are out of the cup.", 350, "#e74c3c");
          drawButton(ctx, app.ui && app.ui.titleBackButton, "Back to Title");
        }
      }
    }
  } else if (screen === "drill") {
    const d = state.drill;
    if (!d) {
      drawDrills(ctx, {
        name: "Practice Ground",
        description: "Pick a drill and sharpen your finishing.",
        drills: ((app.ui && app.ui.drillCards) || []).map((c) => c.name),
        selected: 0,
        best: null,
      });
    } else {
      drawPitch(ctx);
      for (const tg of d.targets || []) {
        ctx.save();
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tg.x, tg.y, tg.r || 22, 0, Math.PI * 2);
        ctx.stroke();
        text(ctx, String(tg.points || ""), tg.x, tg.y + 1, 13, "#ffd166", "center", "bold");
        ctx.restore();
      }
      for (const g of d.gates || []) {
        ctx.save();
        ctx.strokeStyle = "#2ecc71";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - (g.half || 42));
        ctx.lineTo(g.x, g.y + (g.half || 42));
        ctx.stroke();
        ctx.restore();
      }
      for (const cone of d.cones || []) {
        ctx.save();
        ctx.fillStyle = cone.hit ? "#2ecc71" : "#f2a65a";
        ctx.beginPath();
        ctx.moveTo(cone.x, cone.y - 10);
        ctx.lineTo(cone.x + 9, cone.y + 8);
        ctx.lineTo(cone.x - 9, cone.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawPlayer(ctx, { team: "home", pos: "FW", num: 9, x: d.player.x, y: d.player.y, stamina: 100 });
      drawBall(ctx, d.ball);
      // Drill HUD: name, score, balls left.
      ctx.save();
      ctx.fillStyle = "rgba(8,18,32,0.92)";
      rr(ctx, 340, 6, 600, 46, 10);
      ctx.fill();
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2;
      ctx.stroke();
      const def = d.def || {};
      text(ctx, (def.name || "Drill") + "  ·  Score " + (d.score || 0) + "  ·  Balls " + (d.ballsLeft ?? 0), 640, 29, 17, "#fff", "center", "bold");
      ctx.restore();
      const logLine = Array.isArray(d.log) && d.log.length ? d.log[d.log.length - 1] : null;
      if (logLine) drawCommentary(ctx, logLine);
      if (d.phase === "done") {
        drawBannerLine(ctx, "Drill complete — " + (d.grade || "") + "  ·  Score " + (d.score || 0), 210, "#ffd166");
        drawButton(ctx, app.ui && app.ui.drillBackButton, "Back to Practice Ground");
      }
    }
  } else if (screen === "fulltime") {
    const m = state.match;
    const r = state.report || {};
    drawFullTime(ctx, {
      homeTeam: m && m.homeTeam,
      awayTeam: m && m.awayTeam,
      homeScore: (m && m.scoreHome) || 0,
      awayScore: (m && m.scoreAway) || 0,
      headline: r.headline || "",
      motm: (r.manOfTheMatch && r.manOfTheMatch.name) || "",
    });
    const buttons = (app.ui && app.ui.fulltimeButtons) || [];
    drawButton(ctx, buttons[0], "Play Again");
    drawButton(ctx, buttons[1], "Back to Title");
  }

  if (app.paused && screen === "match") {
    drawPause(ctx);
    const buttons = (app.ui && app.ui.pauseButtons) || [];
    drawButton(ctx, buttons[0], "Resume");
    drawButton(ctx, buttons[1], "Quit to Title");
  }
  if (app.helpOpen) drawHelp(ctx);
}
export const draw = render;
