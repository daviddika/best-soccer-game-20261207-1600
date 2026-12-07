// Striker Sunset — physics: players, the ball, kicks and goals.
// Pure movement and collision rules; no rendering, no input handling.
// Time steps are in seconds and the engine ticks at 60 frames a second.

import { PITCH } from "./config.js";
import { clamp, dist, angleTo } from "./random.js";

export const PLAYER_RADIUS = 11;
export const BALL_RADIUS = 6;

export function createBall(x, y) {
  return {
    x: x !== undefined ? x : PITCH.centreX,
    y: y !== undefined ? y : PITCH.centreY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    lastTouch: null,
    owner: null,
    restTimer: 0,
    shot: false,
    intended: null,
    flying: false,
    saved: false,
    scored: false,
  };
}
export const makeBall = createBall;

export function createPlayer(team, entry, spot, index, upgrades) {
  const up = upgrades || {};
  const base = 150 + (entry.rating - 66) * 4;
  const player = {
    team,
    index,
    name: entry.name,
    pos: entry.pos,
    num: entry.num,
    rating: entry.rating,
    homeX: spot.x,
    homeY: spot.y,
    x: spot.px !== undefined ? spot.px : spot.x,
    y: spot.py !== undefined ? spot.py : spot.y,
    vx: 0,
    vy: 0,
    speed: base,
    stamina: 100,
    sprinting: false,
    facing: team === "home" ? 0 : Math.PI,
    kickCooldown: 0,
    tackleCooldown: 0,
    hasBall: false,
    dive: 0,
    diveDir: 0,
    upgrades: {
      boots: up.boots || 0,
      strike: up.strike || 0,
      lungs: up.lungs || 0,
      wall: up.wall || 0,
      vision: up.vision || 0,
    },
  };
  return player;
}
export const makePlayer = createPlayer;

// Current top speed in pixels per second. Boots add 6% per level, sprinting
// multiplies by 1.45, and tired legs (stamina under 30) fade the pace away.
export function getPlayerSpeed(player) {
  let speed = player.speed * (1 + 0.06 * (player.upgrades?.boots || 0));
  if (player.sprinting) speed *= 1.45;
  if (player.stamina < 30) speed *= 0.55 + 0.45 * (player.stamina / 30);
  return speed;
}
export const playerSpeed = getPlayerSpeed;
export const currentSpeed = getPlayerSpeed;

export function tickCooldowns(player, dt) {
  if (player.kickCooldown > 0) player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  if (player.tackleCooldown > 0) player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  if (player.dive > 0) player.dive = Math.max(0, player.dive - dt);
}

// Move a player along a direction vector (dx, dy need not be normalised).
// Clamps inside the pitch, drains stamina while sprinting, restores it
// while jogging, and ticks the cooldowns down.
export function movePlayer(player, dx, dy, dt, sprinting) {
  const len = Math.sqrt(dx * dx + dy * dy);
  player.sprinting = !!sprinting && len > 0.01;
  if (len > 0.01) {
    const speed = getPlayerSpeed(player);
    const nx = dx / len;
    const ny = dy / len;
    player.x += nx * speed * dt;
    player.y += ny * speed * dt;
    player.vx = nx * speed;
    player.vy = ny * speed;
    player.facing = Math.atan2(ny, nx);
  } else {
    player.vx = 0;
    player.vy = 0;
  }
  const lungs = player.upgrades?.lungs || 0;
  if (player.sprinting) {
    const drain = 9 * (1 - 0.2 * lungs) * dt;
    player.stamina = clamp(player.stamina - drain, 0, 100);
  } else {
    const refill = 6 * (1 + 0.2 * lungs) * dt;
    player.stamina = clamp(player.stamina + refill, 0, 100);
  }
  player.x = clamp(player.x, PITCH.left, PITCH.right);
  player.y = clamp(player.y, PITCH.top, PITCH.bottom);
  tickCooldowns(player, dt);
  return player;
}

// Push overlapping players apart so bodies never stack on one spot.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = PLAYER_RADIUS * 2;
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  return players;
}

// The ball sticks a little ahead of its owner and inherits most of the
// owner's velocity, so dribbling feels attached rather than glued.
export function dribbleBall(ball, owner, dt) {
  if (!owner) return ball;
  const ahead = PLAYER_RADIUS + BALL_RADIUS + 2;
  ball.x = owner.x + Math.cos(owner.facing) * ahead;
  ball.y = owner.y + Math.sin(owner.facing) * ahead;
  ball.z = 0;
  ball.vx = owner.vx * 0.9;
  ball.vy = owner.vy * 0.9;
  ball.vz = 0;
  ball.owner = owner;
  ball.restTimer = 0;
  return ball;
}
export const dribble = dribbleBall;

// Advance the ball one step: friction slows it, gravity pulls height down
// with a bounce off the grass, and the touchlines plus the walls behind the
// goals bounce it back. A still ball counts up its rest timer.
export function updateBall(ball, dt, weather) {
  const friction = weather?.friction ?? 0.985;
  const bounce = weather?.bounce ?? 0.55;
  if (ball.owner) return ball;
  const stepFriction = Math.pow(friction, dt * 60);
  ball.vx *= stepFriction;
  ball.vy *= stepFriction;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 900 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (Math.abs(ball.vz) > 60) {
      ball.vz = -ball.vz * bounce;
    } else {
      ball.vz = 0;
    }
  }
  ball.x += ball.spin * dt * 12;
  // Touchlines (top and bottom) bounce the ball back into play.
  // The goal mouth is open on the left/right, so only y is clamped here.
  if (ball.y < PITCH.top + BALL_RADIUS) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.8;
  }
  if (ball.y > PITCH.bottom - BALL_RADIUS) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.8;
  }
  // Walls behind the goals, outside the mouth, bounce the ball back too.
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  if (!inMouth) {
    if (ball.x < PITCH.left + BALL_RADIUS) {
      ball.x = PITCH.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.8;
    }
    if (ball.x > PITCH.right - BALL_RADIUS) {
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.8;
    }
  }
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed < 8 && ball.z === 0) {
    ball.restTimer += dt;
    ball.vx = 0;
    ball.vy = 0;
  } else {
    ball.restTimer = 0;
  }
  return ball;
}

// Goal check. Returns "home" when the ball crossed the away goal line
// inside the mouth below the bar, "away" for the other end, "post" on a
// post hit, or null when nothing happened.
export function checkGoal(ball, prevX) {
  const barHeight = 60;
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  const nearPost =
    Math.abs(ball.y - PITCH.goalTop) < BALL_RADIUS + 2 ||
    Math.abs(ball.y - PITCH.goalBottom) < BALL_RADIUS + 2;
  if (prevX <= PITCH.right && ball.x > PITCH.right + 4) {
    if (inMouth && ball.z < barHeight) return "home";
    if (nearPost) return "post";
  }
  if (prevX >= PITCH.left && ball.x < PITCH.left - 4) {
    if (inMouth && ball.z < barHeight) return "away";
    if (nearPost) return "post";
  }
  return null;
}
export const goalCheck = checkGoal;

// Kick the ball from a start point along an angle with power and lift.
// Clears the owner and marks the ball as flying.
export function kickBall(ball, fromX, fromY, angle, power, lift) {
  ball.owner = null;
  ball.x = fromX;
  ball.y = fromY;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift || 0;
  ball.flying = true;
  ball.restTimer = 0;
  return ball;
}
export const kick = kickBall;

export function findNearestPlayer(players, x, y, team) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (team && p.team !== team) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}
export const nearestPlayer = findNearestPlayer;

export function findBallCarrier(players) {
  return players.find((p) => p.hasBall) || null;
}
export const ballCarrier = findBallCarrier;
export const findCarrier = findBallCarrier;

export { angleTo };
