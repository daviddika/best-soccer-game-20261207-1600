// render.js — one job: draw everything. The pitch and its markings, the two
// goals with nets, the stands and a reacting crowd, the players in readable
// kits, the ball, the scoreboard and clock, menus, overlays, weather and the
// goal celebration. All art is drawn in code; there are no image assets.

import { PITCH, CROWD_CHANTS } from './config.js';
import { clamp } from './random.js';

// Where the stands sit: a strip above the top touchline and one below.
const TOP_STAND_Y = 8;
const TOP_STAND_H = 62;
const LOW_STAND_Y = 420;
const LOW_STAND_H = 52;

// A rounded rectangle path, ready to fill or stroke.
function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A dark translucent panel with a soft edge, used behind HUD text.
function panel(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill || 'rgba(8,18,32,0.88)';
  rounded(ctx, x, y, w, h, r || 8);
  ctx.fill();
}

function centreText(ctx, text, x, y, font, colour) {
  ctx.fillStyle = colour;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawPitch(ctx, state, time) {
  const weather = state.weather || { id: 'clear' };
  // Dusk and rain darken the world; the floodlights bring it back.
  if (weather.id === 'dusk') {
    ctx.fillStyle = '#0e1a2e';
  } else if (weather.id === 'rain') {
    ctx.fillStyle = '#101c26';
  } else {
    ctx.fillStyle = '#123f22';
  }
  ctx.fillRect(0, 0, 1280, 480);

  paintStands(ctx, state, time);
  paintGrass(ctx, state, time);
  paintLines(ctx);
  paintGoals(ctx, state, time);
  if (weather.id === 'rain') paintRain(ctx, state, time);
  if (weather.id === 'dusk') paintFloodlights(ctx, time);
}

function paintStands(ctx, state, time) {
  // Two stands: rows of seats with a crowd of coloured dots.
  const crowd = state.crowd || { excitement: 0, wave: -1 };
  const dots = ['#e8e8e8', '#ffd23f', '#ff6b6b', '#4ecdc4', '#f7b731', '#a55eea', '#fd9644'];
  for (const [y0, h] of [[TOP_STAND_Y, TOP_STAND_H], [LOW_STAND_Y, LOW_STAND_H]]) {
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + h);
    grad.addColorStop(0, '#2b3a55');
    grad.addColorStop(1, '#1a2438');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, 1280, h);
    // Seat rows.
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = y0 + 8; y < y0 + h - 4; y += 12) ctx.fillRect(0, y, 1280, 2);
    // Crowd dots: a cheap deterministic scatter, bobbing with excitement.
    // A Mexican wave rolls across when one is running.
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 86; c++) {
        const seed = (r * 131 + c * 17) % 100;
        if (seed < 14) continue; // empty seat
        const x = 8 + c * 14.8 + ((r % 2) * 7);
        const y = y0 + 10 + r * 13;
        const wave = crowd.wave >= 0 ? Math.sin((x / 1280) * Math.PI * 4 - crowd.wave * 6) : 0;
        const bob = Math.sin(time * 2.2 + c * 0.7 + r) * crowd.excitement * 2.2 + wave * 6;
        ctx.fillStyle = dots[seed % dots.length];
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(x, y + bob, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  // Sponsor boards sit just outside the touchlines.
  paintBoards(ctx);
}

function paintBoards(ctx) {
  const ads = [
    ['HARBOR LIGHTS CUP', '#f5f0e1', '#0b3d5c'],
    ['PORTSIDE FISH CO.', '#0b3d5c', '#ffd23f'],
    ['SALT BAY TOURS', '#ffffff', '#d63a1d'],
    ['WINDHAVEN AIR', '#0b3d5c', '#8fd0ff'],
    ['MEADOWLARK DAIRY', '#2e9e4f', '#ffffff'],
    ['FROSTVALE SKI', '#0d4d7a', '#bfe9ff'],
  ];
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 6; i++) {
    const x = 8 + i * 213;
    const [text, bg, fg] = ads[i];
    ctx.fillStyle = bg;
    ctx.fillRect(x, 72, 205, 12);
    ctx.fillStyle = fg;
    ctx.fillText(text, x + 102, 78.5);
    ctx.fillStyle = bg;
    ctx.fillRect(x, 396, 205, 12);
    ctx.fillStyle = fg;
    ctx.fillText(text, x + 102, 402.5);
  }
}

function paintGrass(ctx, state, time) {
  const weather = state.weather || { id: 'clear' };
  const tones = weather.id === 'rain' ? ['#2c6b34', '#265e2d'] : ['#3a9e4d', '#338a43'];
  // Mowing stripes across the pitch.
  const stripes = 12;
  const w = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = tones[i % 2];
    ctx.fillRect(PITCH.left + i * w, PITCH.top, w + 1, PITCH.bottom - PITCH.top);
  }
  // A soft light falloff toward the edges.
  const g = ctx.createRadialGradient(640, 240, 120, 640, 240, 700);
  g.addColorStop(0, 'rgba(255,255,255,0.05)');
  g.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
}

function paintLines(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;
  // Boundary.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes and arcs, both ends.
  for (const side of [1, -1]) {
    const gx = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 118), PITCH.top + 62, 118, PITCH.bottom - PITCH.top - 124);
    ctx.strokeRect(Math.min(gx, gx + dir * 46), PITCH.centerY - 66, 46, 132);
    // Penalty spot and arc.
    const px = gx + dir * 88;
    ctx.beginPath();
    ctx.arc(px, PITCH.centerY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const a0 = side === 1 ? -0.93 : Math.PI - 0.93;
    const a1 = side === 1 ? 0.93 : Math.PI + 0.93;
    ctx.arc(px, PITCH.centerY, 52, a0, a1, side === -1);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function paintGoals(ctx, state, time) {
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.left : PITCH.right;
    const depth = side === 'left' ? -PITCH.goalDepth : PITCH.goalDepth;
    // Net: translucent white mesh behind the goal line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + depth), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let y = PITCH.goalTop + 8; y < PITCH.goalBottom; y += 12) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + depth, y);
      ctx.stroke();
    }
    for (let x = 4; x < PITCH.goalDepth; x += 8) {
      ctx.beginPath();
      ctx.moveTo(gx + (side === 'left' ? -x : x), PITCH.goalTop);
      ctx.lineTo(gx + (side === 'left' ? -x : x), PITCH.goalBottom);
      ctx.stroke();
    }
    // Posts and crossbar: chunky white frame.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.goalTop);
    ctx.lineTo(gx, PITCH.goalBottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.goalTop);
    ctx.lineTo(gx + depth, PITCH.goalTop);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.goalBottom);
    ctx.lineTo(gx + depth, PITCH.goalBottom);
    ctx.stroke();
  }
}

function paintRain(ctx, state, time) {
  ctx.strokeStyle = 'rgba(180,210,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173 + time * 420) % 1300) - 10;
    const y = ((i * 97 + time * 640) % 500) - 10;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 12);
  }
  ctx.stroke();
}

function paintFloodlights(ctx, time) {
  // Four corner light cones wash the pitch in warm light.
  for (const [x, y] of [[40, 20], [1240, 20], [40, 460], [1240, 460]]) {
    const g = ctx.createRadialGradient(x, y, 10, x, y, 420);
    g.addColorStop(0, 'rgba(255,240,190,0.20)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, 480);
  }
  // Floodlight towers in the corners.
  for (const [x, y] of [[24, 8], [1256, 8], [24, 472], [1256, 472]]) {
    ctx.fillStyle = '#1a2438';
    ctx.fillRect(x - 8, y - 6, 16, 10);
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(x - 6 + (i % 2) * 7, y - 4 + Math.floor(i / 2) * 4, 4, 3);
    }
  }
}

// ------------------------------------------------------------ ball & players --

export function drawBall(ctx, ball, time) {
  // Shadow on the grass, then the ball itself, lifted by its height.
  const shadowScale = clamp(1 - ball.z / 220, 0.55, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 7 * shadowScale, 3 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#f8f8f8';
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Classic pentagon patches, rotated by spin so the ball reads at speed.
  const rot = (ball.spin || 0) + time * 0.6;
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(bx + Math.cos(rot) * 2.5, by + Math.sin(rot) * 2.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - Math.cos(rot + 1.2) * 4, by - Math.sin(rot + 1.2) * 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail when the ball is flying.
  const speed = Math.hypot(ball.vx || 0, ball.vy || 0);
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - (ball.vx / speed) * 22, by - (ball.vy / speed) * 22);
    ctx.stroke();
  }
}

export function drawPlayer(ctx, p, isControlled, time, teamDef) {
  const kit = p.team === 'home' ? teamDef.home : teamDef.away;
  const trim = p.team === 'home' ? teamDef.homeTrim : teamDef.awayTrim;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 9, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Control ring + stamina bar under the controlled player.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    const w = 30;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - w / 2, p.y + 16, w, 4);
    ctx.fillStyle = p.stamina > 30 ? '#37d67a' : '#ff5a5a';
    ctx.fillRect(p.x - w / 2, p.y + 16, w * clamp(p.stamina / 100, 0, 1), 4);
  }
  // Keeper dive: lean the body sideways.
  const lean = p.dive > 0 ? p.diveDir * 0.5 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(lean);
  // Body: kit-coloured disc with trim ring and number.
  ctx.fillStyle = kit;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = trim;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 0.5);
  // Facing tick so direction reads at a glance.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(Math.cos(p.facing) * 11, Math.sin(p.facing) * 11);
  ctx.lineTo(Math.cos(p.facing) * 15, Math.sin(p.facing) * 15);
  ctx.stroke();
  ctx.restore();
  // Ball-carrier marker.
  if (p.hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13.5, time * 3, time * 3 + Math.PI * 1.5);
    ctx.stroke();
  }
}

// ------------------------------------------------------------ HUD + text --

export function drawScoreboard(ctx, match, shootout, mode, time) {
  // Top-centre scoreboard: kits, short names, score, clock, half / round.
  const home = match ? match.homeTeam : shootout.homeTeam;
  const away = match ? match.awayTeam : shootout.awayTeam;
  const scoreH = match ? match.scoreHome : shootout.goalsHome;
  const scoreA = match ? match.scoreAway : shootout.goalsAway;
  const clock = match ? clockTextOf(match) : `R${shootout.round}`;
  const sub = match
    ? match.phase === 'halftime' ? 'HALF-TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF'
    : 'SHOOTOUT';
  const w = 420;
  const x = 640 - w / 2;
  const y = 6;
  panel(ctx, x, y, w, 44, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Kit chips.
  ctx.fillStyle = home.home;
  rounded(ctx, x + 10, y + 12, 22, 20, 4);
  ctx.fill();
  ctx.fillStyle = away.home;
  rounded(ctx, x + w - 32, y + 12, 22, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(home.short, x + 62, y + 23);
  ctx.fillText(away.short, x + w - 62, y + 23);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${scoreH}  –  ${scoreA}`, 640, y + 22);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(clock, 640, y + 40);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText(sub, x + 8, y + 40);
  ctx.textAlign = 'right';
  ctx.fillText(mode === 'tournament' ? 'HARBOR LIGHTS CUP' : 'FRIENDLY', x + w - 8, y + 40);
  ctx.textAlign = 'center';
}

export function clockTextOf(match) {
  const total = matchMinuteOf(match);
  const m = Math.floor(total);
  const s = Math.floor((total - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function matchMinuteOf(match) {
  const base = match.half === 1 ? 0 : 45;
  return base + (match.clock / 90) * 45;
}

export function drawCommentary(ctx, lines, time) {
  // Bottom ticker: the latest commentary line, fading in.
  if (!lines || !lines.length) return;
  const line = lines[0];
  panel(ctx, 180, 448, 920, 26, 6, 'rgba(8,18,32,0.82)');
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🎙', 192, 461);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  const label = line.min !== undefined ? `${String(line.min).padStart(2, '0')}'  ` : '';
  ctx.fillText(label + line.text, 214, 461);
  ctx.textAlign = 'center';
}

export function drawGoalBanner(ctx, match, time) {
  // Big GOAL! flash with the scorer's name, over the celebration.
  const scale = 1 + Math.sin(time * 6) * 0.03;
  ctx.save();
  ctx.translate(640, 200);
  ctx.scale(scale, scale);
  panel(ctx, -260, -52, 520, 104, 14, 'rgba(8,18,32,0.72)');
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  centreText(ctx, 'GOAL!', 0, -12, 'bold 54px system-ui, sans-serif', '#ffd23f');
  const scorer = match.lastScorerName || '';
  centreText(
    ctx,
    `${scorer}  •  ${match.homeTeam.short} ${match.scoreHome} – ${match.scoreAway} ${match.awayTeam.short}`,
    0, 28, 'bold 18px system-ui, sans-serif', '#ffffff',
  );
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

export function drawShotPower(ctx, power) {
  if (power <= 0) return;
  const w = 200;
  const x = 640 - w / 2;
  const y = 428;
  panel(ctx, x - 6, y - 6, w + 12, 20, 6, 'rgba(8,18,32,0.85)');
  ctx.fillStyle = power > 0.75 ? '#ff5a5a' : power > 0.45 ? '#ffd23f' : '#37d67a';
  ctx.fillRect(x, y, w * clamp(power, 0, 1), 8);
  centreText(ctx, 'SHOT POWER', 640, y - 12, 'bold 11px system-ui, sans-serif', '#fff');
}

export function drawAimTarget(ctx, x, y, time) {
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2.5;
  const r = 12 + Math.sin(time * 6) * 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r - 6, y);
  ctx.lineTo(x - r + 2, y);
  ctx.moveTo(x + r - 2, y);
  ctx.lineTo(x + r + 6, y);
  ctx.moveTo(x, y - r - 6);
  ctx.lineTo(x, y - r + 2);
  ctx.moveTo(x, y + r - 2);
  ctx.lineTo(x, y + r + 6);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  // Keep the label on the canvas when the aim is tight to the goal.
  ctx.fillText('AIM — CLICK OR SPACE TO SHOOT', clamp(x, 220, 1060), y - r - 16);
}

// --------------------------------------------------------------- screens --

export function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(6,12,24,${alpha})`;
  ctx.fillRect(0, 0, 1280, 480);
}

export function drawTitle(ctx, state, time) {
  dimScreen(ctx, 0.62);
  // Title block.
  centreText(ctx, 'H A R B O R   L I G H T S   C U P', 640, 74, 'bold 15px system-ui, sans-serif', '#ffd23f');
  centreText(ctx, 'STRIKER SUNSET', 640, 128, 'bold 58px system-ui, sans-serif', '#ffffff');
  centreText(ctx, 'A complete soccer game — full matches, shootouts, a cup to win, and a practice ground.', 640, 162, 'bold 22px system-ui, sans-serif', '#8fd0ff');
  centreText(ctx, 'Move with WASD / arrows · X pass · SPACE shoot · SHIFT sprint · click to pass', 640, 190, '14px system-ui, sans-serif', 'rgba(255,255,255,0.85)');
  centreText(ctx, 'Mouse works everywhere — menus, aiming, passing. M mute · H help · P pause.', 640, 212, '14px system-ui, sans-serif', 'rgba(255,255,255,0.85)');
  // Mode buttons are drawn by the caller (they need hit rects); here the tip.
  const tip = state.tip || '';
  centreText(ctx, tip, 640, 452, 'italic 14px system-ui, sans-serif', '#ffd23f');
}

export function drawButton(ctx, rect, label, sub, hovered, selected) {
  ctx.fillStyle = selected ? '#ffd23f' : hovered ? '#2e5f8f' : 'rgba(20,44,74,0.92)';
  rounded(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = selected ? '#12233a' : '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 9 : 0));
  if (sub) {
    ctx.fillStyle = selected ? '#33475e' : 'rgba(255,255,255,0.7)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 13);
  }
}

export function drawFullTime(ctx, match, coins, time) {
  dimScreen(ctx, 0.66);
  const win = match.scoreHome > match.scoreAway;
  const draw = match.scoreHome === match.scoreAway;
  centreText(ctx, win ? 'FULL TIME — YOU WIN!' : draw ? 'FULL TIME — DRAW' : 'FULL TIME — DEFEAT', 640, 96, 'bold 44px system-ui, sans-serif', '#ffd23f');
  centreText(ctx, `${match.homeTeam.name}  ${match.scoreHome} – ${match.scoreAway}  ${match.awayTeam.name}`, 640, 148, 'bold 30px system-ui, sans-serif', '#ffffff');
  const total = match.stats.possessionHome + match.stats.possessionAway;
  const poss = total > 0 ? Math.round((match.stats.possessionHome / total) * 100) : 50;
  const rows = [
    `Shots: ${match.stats.shotsHome} – ${match.stats.shotsAway}`,
    `Passes: ${match.stats.passesHome} – ${match.stats.passesAway}`,
    `Saves: ${match.stats.savesHome} – ${match.stats.savesAway}   •   Tackles: ${match.stats.tacklesHome} – ${match.stats.tacklesAway}`,
    `Possession: ${poss}% – ${100 - poss}%`,
  ];
  ctx.font = '16px system-ui, sans-serif';
  rows.forEach((r, i) => centreText(ctx, r, 640, 196 + i * 26, '16px system-ui, sans-serif', 'rgba(255,255,255,0.9)'));
  centreText(ctx, `Coins earned this match: ${coins}  •  Total coins: ${match.coins}`, 640, 316, 'bold 18px system-ui, sans-serif', '#ffd23f');
  centreText(ctx, 'Press ENTER or click Continue — win the semi-final to reach the final.', 640, 352, '15px system-ui, sans-serif', 'rgba(255,255,255,0.85)');
}

export function drawHelp(ctx) {
  dimScreen(ctx, 0.78);
  centreText(ctx, 'HOW TO PLAY', 640, 52, 'bold 30px system-ui, sans-serif', '#ffd23f');
  const lines = [
    'Move: Arrow keys or WASD. You control the teammate nearest the ball (ringed in gold).',
    'Pass: X, or click anywhere on the pitch to pass toward that spot.',
    'Shoot: SPACE — tap for a placed shot, hold to charge power. Steer with your movement keys.',
    'Through ball: C sends a pass into space ahead of a teammate.',
    'Sprint: hold SHIFT. It drains stamina — the green bar under your player.',
    'Tackle: run into the carrier, or press Z to lunge for the ball.',
    'Switch player: TAB cycles control to the next teammate.',
    'Tactics: N cycles mentality (Defend / Balanced / Attack), B cycles pressing.',
    'Tired legs: players under 25 stamina are rested at the next stoppage.',
    'Penalty shootout: move the gold aim with mouse or arrows, click or SPACE to shoot.',
    'Practice ground: shooting, passing and dribbling drills with medals to earn.',
    'Tournament: win matches to earn coins, then buy upgrades between rounds.',
    'Pause: P or ESC. Mute: M. This help: H. Any key or click closes this panel.',
  ];
  lines.forEach((l, i) => centreText(ctx, l, 640, 92 + i * 30, '15px system-ui, sans-serif', '#ffffff'));
  centreText(ctx, 'Original game — all art, sound and names were made for Harbor Lights Cup.', 640, 430, '14px system-ui, sans-serif', '#8fd0ff');
}

export function drawPause(ctx) {
  dimScreen(ctx, 0.6);
  centreText(ctx, 'PAUSED', 640, 210, 'bold 40px system-ui, sans-serif', '#ffffff');
  centreText(ctx, 'P or ESC to resume · H for help · M to mute', 640, 250, '16px system-ui, sans-serif', 'rgba(255,255,255,0.85)');
}

export function drawShootoutHUD(ctx, s, time) {
  // Kick tally: five dots per side under the scoreboard. It sits below the
  // sponsor boards (which end at y=84), not on top of them.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${s.homeTeam.short}  ${'●'.repeat(s.goalsHome)}${'○'.repeat(Math.max(0, s.kicksHome - s.goalsHome))}    ${s.awayTeam.short}  ${'●'.repeat(s.goalsAway)}${'○'.repeat(Math.max(0, s.kicksAway - s.goalsAway))}`, 640, 98);
  const who = s.turn === 'home' ? s.homeTeam.name : s.awayTeam.name;
  centreText(
    ctx,
    s.finished ? (s.winner === 'home' ? 'YOU WIN THE SHOOTOUT!' : 'SHOOTOUT LOST') : `${who} to kick — round ${s.round} of 5`,
    640, 122, 'bold 16px system-ui, sans-serif', '#ffd23f',
  );
  if (s.lastOutcome) {
    centreText(ctx, s.log[0] || '', 640, 144, '15px system-ui, sans-serif', '#ffffff');
  }
  if (s.phase === 'aim' && !s.finished) {
    drawAimTarget(ctx, s.aimX, s.aimY, time);
  }
}

export function drawTournament(ctx, t, time) {
  dimScreen(ctx, 0.72);
  centreText(ctx, 'HARBOR LIGHTS CUP', 640, 60, 'bold 34px system-ui, sans-serif', '#ffd23f');
  centreText(ctx, 'Four clubs, one cup. Win the semi-final, then the final, and lift it.', 640, 90, '15px system-ui, sans-serif', '#ffffff');
  // Bracket: two semis on the left, the final on the right.
  const box = (x, y, w, title, a, b) => {
    panel(ctx, x, y, w, 92, 10, 'rgba(20,44,74,0.92)');
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    centreText(ctx, title, x + w / 2, y + 20, 'bold 13px system-ui, sans-serif', '#8fd0ff');
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(a, x + 16, y + 48);
    ctx.fillText(b, x + 16, y + 74);
    ctx.textAlign = 'center';
  };
  const semi = (m) => {
    const hn = m.home === 'harbor' ? 'Harbor FC ★' : m.home;
    const an = m.away === 'harbor' ? 'Harbor FC ★' : m.away;
    const hs = m.done ? String(m.homeScore) : '–';
    const as = m.done ? String(m.awayScore) : '–';
    return [`${hn}`, `${an}`, hs, as];
  };
  const s1 = semi(t.semis[0]);
  const s2 = semi(t.semis[1]);
  box(90, 130, 380, 'SEMI-FINAL 1', `${s1[0]}   ${s1[2]}`, `${s1[1]}   ${s1[3]}`);
  box(90, 250, 380, 'SEMI-FINAL 2', `${s2[0]}   ${s2[2]}`, `${s2[1]}   ${s2[3]}`);
  if (t.final) {
    const f = t.final;
    box(810, 190, 380, 'THE FINAL', `${f.home}   ${f.done ? f.homeScore : '–'}`, `${f.away}   ${f.done ? f.awayScore : '–'}`);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('The final is set once the semis are played.', 1000, 240);
  }
  centreText(
    ctx,
    `Your coins: ${t.coins}   •   Upgrades: boots ${t.upgrades.boots}/3 · strike ${t.upgrades.strike}/3 · lungs ${t.upgrades.lungs}/3 · wall ${t.upgrades.wall}/3 · vision ${t.upgrades.vision}/3`,
    640, 392, 'bold 17px system-ui, sans-serif', '#ffd23f',
  );
  centreText(ctx, 'Click a match to play it — or press ENTER to play your next match.', 640, 424, '15px system-ui, sans-serif', 'rgba(255,255,255,0.85)');
}

export function drawShop(ctx, t, time, hoverIndex) {
  dimScreen(ctx, 0.78);
  centreText(ctx, 'BETWEEN ROUNDS — SPEND YOUR COINS', 640, 52, 'bold 30px system-ui, sans-serif', '#ffd23f');
  centreText(ctx, `You hold ${t.coins} coins. Upgrades stay with you for the rest of the cup.`, 640, 82, '16px system-ui, sans-serif', '#ffffff');
  return t;
}

export function drawChampion(ctx, t, time) {
  dimScreen(ctx, 0.6);
  centreText(ctx, '🏆  CHAMPIONS!', 640, 130, 'bold 46px system-ui, sans-serif', '#ffd23f');
  centreText(ctx, 'Harbor FC lift the Harbor Lights Cup!', 640, 180, 'bold 24px system-ui, sans-serif', '#ffffff');
  centreText(ctx, 'The crowd is singing, the confetti is falling, and the cup is yours.', 640, 216, '17px system-ui, sans-serif', 'rgba(255,255,255,0.9)');
  centreText(ctx, `Matches won: ${t.played}   •   Coins banked: ${t.coins}`, 640, 248, '17px system-ui, sans-serif', 'rgba(255,255,255,0.9)');
  centreText(ctx, 'Press ENTER or click Continue to play again — the cup stays on the shelf.', 640, 300, '15px system-ui, sans-serif', '#8fd0ff');
}

export function drawCrowdChant(ctx, chant, time) {
  panel(ctx, 940, 424, 320, 30, 8, 'rgba(8,18,32,0.8)');
  centreText(ctx, `♪ ${chant}`, 1100, 443, 'bold 13px system-ui, sans-serif', '#ffd23f');
}

export { CROWD_CHANTS };

// ------------------------------------------------- extra pitch dressing --

export function drawCornerFlags(ctx, time) {
  // Four corner flags, waving gently.
  for (const [x, y, dir] of [
    [PITCH.left, PITCH.top, 1],
    [PITCH.right, PITCH.top, -1],
    [PITCH.left, PITCH.bottom, 1],
    [PITCH.right, PITCH.bottom, -1],
  ]) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 18);
    ctx.stroke();
    const wave = Math.sin(time * 3 + x) * 3;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x + dir * 14, y - 14 + wave);
    ctx.lineTo(x, y - 10);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawPitchWear(ctx, state) {
  // Boot marks and worn patches near the goals and the centre spot — the
  // pitch remembers the game that has been played on it.
  const marks = state.wear || [];
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  for (const m of marks) {
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, m.r, m.r * 0.4, m.rot, 0, Math.PI * 2);
    ctx.fill();
  }
  // Worn goalmouths.
  ctx.fillStyle = 'rgba(120,90,40,0.18)';
  ctx.beginPath();
  ctx.ellipse(PITCH.left + 40, PITCH.centerY, 46, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(PITCH.right - 40, PITCH.centerY, 46, 30, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFireworks(ctx, particles, time) {
  // Celebration rockets over the stands for cup wins.
  for (const fw of particles) {
    const a = clamp(fw.life / fw.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = fw.color;
    ctx.beginPath();
    ctx.arc(fw.x, fw.y, fw.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = fw.color;
    ctx.globalAlpha = a * 0.5;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fw.x, fw.y);
    ctx.lineTo(fw.x - fw.vx * 0.08, fw.y - fw.vy * 0.08);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawStandFlags(ctx, time, excitement) {
  // Big flags waving in the home end when the crowd is up.
  if (excitement < 0.5) return;
  const flags = [
    { x: 180, y: 20, c: '#1d7fd6' },
    { x: 640, y: 16, c: '#ffd23f' },
    { x: 1100, y: 20, c: '#d63a1d' },
  ];
  for (const f of flags) {
    const wave = Math.sin(time * 4 + f.x) * 4 * excitement;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.quadraticCurveTo(f.x + 22, f.y + wave, f.x + 44, f.y);
    ctx.lineTo(f.x + 44, f.y + 16);
    ctx.quadraticCurveTo(f.x + 22, f.y + 16 + wave, f.x, f.y + 16);
    ctx.closePath();
    ctx.fill();
  }
}

// ------------------------------------------------------------ drill scene --

export function drawDrill(ctx, drill, time) {
  const d = drill;
  const left = d.def.id === 'keeper' ? d.shotsLeft : d.ballsLeft;
  const leftLabel = d.def.id === 'keeper' ? 'Shots left' : 'Balls left';
  centreText(ctx, `${d.def.name}  •  Score ${d.score}  •  ${leftLabel} ${left}`, 640, 66, 'bold 20px system-ui, sans-serif', 'rgba(255,255,255,0.9)');
  centreText(ctx, d.log[0] || '', 640, 90, '14px system-ui, sans-serif', 'rgba(255,255,255,0.8)');

  if (d.def.id === 'shooting') {
    for (const t of d.targets) {
      ctx.strokeStyle = t.hit ? '#37d67a' : '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      if (!t.hit) {
        ctx.fillStyle = '#ffd23f';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillText(`+${t.points}`, t.x - 14, t.y);
      }
    }
  }
  if (d.def.id === 'passing') {
    d.gates.forEach((g, i) => {
      const next = d.gates.find((gg) => !gg.passed);
      const isNext = next === g;
      ctx.strokeStyle = g.passed ? '#37d67a' : isNext ? '#ffd23f' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = isNext ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - g.w / 2);
      ctx.lineTo(g.x, g.y + g.w / 2);
      ctx.stroke();
      ctx.fillStyle = g.passed ? '#37d67a' : '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(String(i + 1), g.x, g.y - g.w / 2 - 10);
    });
  }
  if (d.def.id === 'dribbling') {
    for (const c of d.cones) {
      ctx.fillStyle = c.passed ? '#37d67a' : '#ff7a3c';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 12);
      ctx.lineTo(c.x + 8, c.y + 8);
      ctx.lineTo(c.x - 8, c.y + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(d.finish.x, d.finish.y, d.finish.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('FINISH', d.finish.x, d.finish.y - d.finish.r - 8);
  }
  if (d.phase === 'done') {
    ctx.fillStyle = 'rgba(6,12,24,0.72)';
    ctx.fillRect(0, 0, 1280, 480);
    centreText(ctx, `DRILL COMPLETE — ${d.grade}`, 640, 200, 'bold 44px system-ui, sans-serif', '#ffd23f');
    centreText(ctx, `Score ${d.score}  •  Best streak ${d.bestStreak}  •  Time ${d.time.toFixed(1)}s`, 640, 244, '20px system-ui, sans-serif', '#ffffff');
    centreText(ctx, 'ENTER — try again   •   ESC — back to the title', 640, 282, '16px system-ui, sans-serif', 'rgba(255,255,255,0.85)');
  }
}
