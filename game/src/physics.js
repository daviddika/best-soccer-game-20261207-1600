// physics.js — one job: how things move. Ball flight with height (z) for
// chips and rising shots, friction that changes with the weather, goal-post
// bounces, player movement with stamina, and the goal-line checks.

import { PITCH } from './config.js';
import { clamp, dist } from './random.js';

export const PLAYER_RADIUS = 11;
export const BALL_RADIUS = 6;

// How far the ball may travel past a goal line before the wall behind the
// goal sends it back; how fast a resting ball has to be to count as moving.
const WALL_SLOW = 0.6;
const REST_SPEED = 4;

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0, // height above the grass, for chips and rising shots
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    lastTouch: null, // 'home' | 'away'
    owner: null, // player object dribbling it, or null when loose
    restTimer: 0,
  };
}

// spot is the player's formation position in pitch pixels. homeX/homeY keep
// the same spot as fractions of the pitch (0..1) — the AI's formation code
// reads them that way to slide the team shape with the ball.
export function createPlayer(team, squadEntry, spot, index, upgrades) {
  const fracX = (spot.x - PITCH.left) / (PITCH.right - PITCH.left);
  const fracY = (spot.y - PITCH.top) / (PITCH.bottom - PITCH.top);
  const baseSpeed = 118 + squadEntry.rating * 0.55;
  return {
    team, // 'home' | 'away'
    index,
    name: squadEntry.name,
    pos: squadEntry.pos,
    num: squadEntry.num,
    rating: squadEntry.rating,
    homeX: fracX,
    homeY: fracY,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    speed: baseSpeed,
    stamina: 100,
    sprinting: false,
    facing: team === 'home' ? 0 : Math.PI,
    kickCooldown: 0,
    tackleCooldown: 0,
    hasBall: false,
    dive: 0, // keeper dive animation timer
    diveDir: 0,
    upgrades: upgrades || { boots: 0, strike: 0, lungs: 0, wall: 0, vision: 0 },
  };
}

export function playerSpeed(p) {
  let s = p.speed;
  if (p.upgrades.boots) s *= 1 + 0.06 * p.upgrades.boots;
  // Tired legs are slow legs: below 30 stamina the player fades.
  if (p.stamina < 30) s *= 0.75 + (p.stamina / 30) * 0.25;
  if (p.sprinting) s *= 1.45;
  return s;
}

export function movePlayer(p, dx, dy, dt, sprint) {
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    p.sprinting = false;
    return;
  }
  p.sprinting = !!sprint && p.stamina > 2;
  const s = playerSpeed(p);
  p.vx = (dx / len) * s;
  p.vy = (dy / len) * s;
  p.x = clamp(p.x + p.vx * dt, PITCH.left - 14, PITCH.right + 14);
  p.y = clamp(p.y + p.vy * dt, PITCH.top - 6, PITCH.bottom + 6);
  p.facing = Math.atan2(dy, dx);
  // Stamina: sprinting drains, jogging restores a little.
  const lungs = p.upgrades.lungs || 0;
  const drain = 20 * (1 - 0.2 * lungs);
  const regen = 9 * (1 + 0.2 * lungs);
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - drain * dt);
  else p.stamina = Math.min(100, p.stamina + regen * dt);
  tickCooldowns(p, dt);
}

export function tickCooldowns(p, dt) {
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
  if (p.dive > 0) p.dive -= dt;
}

export function separatePlayers(players) {
  // Cheap pairwise push-apart so players never stand inside each other.
  const min = PLAYER_RADIUS * 2 - 2;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Ball dribble: when a player owns the ball it sticks a little ahead of them.
export function dribbleBall(ball, owner) {
  const ahead = 13;
  ball.x = owner.x + Math.cos(owner.facing) * ahead;
  ball.y = owner.y + Math.sin(owner.facing) * ahead;
  ball.z = 0;
  ball.vx = owner.vx * 0.9;
  ball.vy = owner.vy * 0.9;
  ball.owner = owner;
  ball.lastTouch = owner.team;
}

export function updateBall(ball, dt, weather) {
  if (ball.owner) return;
  const friction = Math.pow(weather.friction, dt * 60);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= friction;
  ball.vy *= friction;
  ball.spin *= friction;
  // Height: gravity pulls the ball back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = -ball.vz * weather.bounce;
      if (Math.abs(ball.vz) < 40) ball.vz = 0;
      ball.vx *= 0.92;
      ball.vy *= 0.92;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < REST_SPEED) {
    ball.vx = 0;
    ball.vy = 0;
    ball.restTimer += dt;
  } else {
    ball.restTimer = 0;
  }
  // Touchlines and the wall behind each goal: the ball bounces back in play
  // (no throw-ins in this arcade cut — the game never stalls).
  if (ball.y < PITCH.top) {
    ball.y = PITCH.top;
    ball.vy = Math.abs(ball.vy) * WALL_SLOW;
  }
  if (ball.y > PITCH.bottom) {
    ball.y = PITCH.bottom;
    ball.vy = -Math.abs(ball.vy) * WALL_SLOW;
  }
  if (ball.x < PITCH.left - PITCH.goalDepth) {
    ball.x = PITCH.left - PITCH.goalDepth;
    ball.vx = Math.abs(ball.vx) * WALL_SLOW;
  }
  if (ball.x > PITCH.right + PITCH.goalDepth) {
    ball.x = PITCH.right + PITCH.goalDepth;
    ball.vx = -Math.abs(ball.vx) * WALL_SLOW;
  }
}

function postBounce(ball, px, py) {
  ball.vx = -ball.vx * 0.7;
  ball.vy = -ball.vy * 0.7 + (ball.y < py ? -60 : 60);
  ball.x = px + (ball.x < px ? -8 : 8);
}

// Returns 'home' when the ball crossed the away goal line (home scored),
// 'away' for the other end, 'post' on a post hit, or null.
export function checkGoal(ball, prevX) {
  const inMouth = ball.y > PITCH.goalTop + 2 && ball.y < PITCH.goalBottom - 2;
  if (ball.z > 26) return null; // over the bar
  // Home attacks to the right: crossing the right line is a home goal.
  // Away attacks to the left: crossing the left line is an away goal.
  if (prevX <= PITCH.right && ball.x > PITCH.right && inMouth) return 'home';
  if (prevX >= PITCH.left && ball.x < PITCH.left && inMouth) return 'away';
  // Posts: the ball clips the frame and bounces away.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 60) {
    for (const px of [PITCH.left, PITCH.right]) {
      for (const py of [PITCH.goalTop, PITCH.goalBottom]) {
        if (dist(ball.x, ball.y, px, py) < BALL_RADIUS + 3) {
          postBounce(ball, px, py);
          return 'post';
        }
      }
    }
  }
  return null;
}

export function kickBall(ball, fromX, fromY, angle, power, lift) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift || 0;
  ball.x = fromX + Math.cos(angle) * 14;
  ball.y = fromY + Math.sin(angle) * 14;
  ball.restTimer = 0;
}

export function nearestPlayer(players, x, y, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (team && p.team !== team) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function ballCarrier(players) {
  for (const p of players) if (p.hasBall) return p;
  return null;
}
