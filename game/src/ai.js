// Striker Sunset — teammate and opponent intelligence.
//
// Pure helpers (formation spots, pass picking, keeper positioning) plus the
// per-frame AI updater that drives every non-controlled player, the away
// side's passing / shooting / tackling, and keeper dives.

import { PITCH } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function goalDirection(team) {
  return team === 'home' ? 1 : -1;
}

// Where a player should stand: their formation spot (homeX / homeY as
// fractions of the pitch) sliding toward the ball. Forwards chase the ball
// hardest, defenders hold their shape, keepers barely move off their line.
export function formationSpot(player, ball, pitch) {
  const p = pitch || PITCH;
  const bx = ball && typeof ball.x === 'number' ? ball.x : p.cx;
  const by = ball && typeof ball.y === 'number' ? ball.y : p.cy;
  const baseX = p.left + player.homeX * (p.right - p.left);
  const baseY = p.top + player.homeY * (p.bottom - p.top);
  const pull =
    player.pos === 'FW' ? 0.45 : player.pos === 'MF' ? 0.35 : player.pos === 'DF' ? 0.22 : 0.06;
  return {
    x: clamp(baseX + (bx - baseX) * pull, p.left + 10, p.right - 10),
    y: clamp(baseY + (by - baseY) * pull, p.top + 10, p.bottom - 10),
  };
}

// Best teammate to pass to: furthest ahead toward the opponents' goal,
// open (far from the nearest opponent), not too far away, with a little
// randomness so the same pass is not picked every time.
export function pickPassTarget(carrier, players, rng) {
  const dir = goalDirection(carrier.team);
  const mates = players.filter((p) => p.team === carrier.team && p !== carrier && p.pos !== 'GK');
  if (mates.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const forward = (mate.x - carrier.x) * dir;
    const dist = Math.hypot(mate.x - carrier.x, mate.y - carrier.y) || 1;
    let nearestFoe = Infinity;
    for (const other of players) {
      if (other.team === carrier.team) continue;
      nearestFoe = Math.min(nearestFoe, Math.hypot(other.x - mate.x, other.y - mate.y));
    }
    const openness = Math.min(nearestFoe, 220) / 220;
    const score = forward * 1.4 + openness * 160 - dist * 0.25 + (rng ? rng() * 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Where the keeper should stand: on the goal line, shading toward the
// ball's height so the near post is covered.
export function keeperPosition(keeper, ball, pitch) {
  const p = pitch || PITCH;
  const goalX = keeper.team === 'home' ? p.left + 8 : p.right - 8;
  const by = ball && typeof ball.y === 'number' ? ball.y : p.cy;
  const y = clamp(p.cy + (by - p.cy) * 0.55, p.goalTop + 12, p.goalBottom - 12);
  return { x: goalX, y };
}

function moveToward(player, tx, ty, dt, mult = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = player.speed * mult * dt;
  const nx = dx / d;
  const ny = dy / d;
  if (d <= step) {
    player.x = tx;
    player.y = ty;
    player.vx = 0;
    player.vy = 0;
  } else {
    player.x += nx * step;
    player.y += ny * step;
    player.vx = nx * player.speed * mult;
    player.vy = ny * player.speed * mult;
  }
  player.facing = Math.atan2(dy, dx);
  if (mult > 1) {
    player.stamina = Math.max(0, (player.stamina ?? 100) - 9 * dt);
    player.sprinting = true;
  } else {
    player.stamina = Math.min(100, (player.stamina ?? 100) + 6 * dt);
    player.sprinting = false;
  }
}

function launchBall(match, from, tx, ty, speed, opts = {}) {
  const ball = match.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = opts.lift || 0;
  ball.spin = opts.spin || 0;
  ball.owner = null;
  from.hasBall = false;
  ball.lastTouch = from;
  ball.shot = !!opts.shot;
  ball.flying = !!opts.shot;
  ball.intended = { x: tx, y: ty };
  ball.saved = false;
  ball.scored = false;
}

function nearestOpponentTo(player, players, team) {
  let best = null;
  let bestD = Infinity;
  for (const other of players) {
    if (other.team === team) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  }
  return { player: best, dist: bestD };
}

// Per-frame AI. match.controlled (set by the app) is the human-driven home
// player and is left alone; everyone else is driven here.
export function updateAI(match, dt) {
  const pitch = match.pitch || PITCH;
  const ball = match.ball;
  const rng = match.rng || Math.random;
  const controlled = match.controlled || null;
  const players = match.players || [...(match.homePlayers || []), ...(match.awayPlayers || [])];

  for (const p of players) {
    p.kickCooldown = Math.max(0, (p.kickCooldown || 0) - dt);
    p.tackleCooldown = Math.max(0, (p.tackleCooldown || 0) - dt);
    if (p.dive > 0) p.dive = Math.max(0, p.dive - dt);
  }

  // Loose-ball pickup: a slow ball next to a player is collected.
  if (!ball.owner) {
    const speed = Math.hypot(ball.vx || 0, ball.vy || 0);
    if (speed < 60) {
      let best = null;
      let bestD = 24;
      for (const p of players) {
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) {
        ball.owner = best;
        ball.lastTouch = best;
        best.hasBall = true;
        ball.vx = 0;
        ball.vy = 0;
        ball.flying = false;
        ball.shot = false;
      }
    }
  }

  for (const p of players) {
    if (p === controlled) continue;
    const isKeeper = p.pos === 'GK';

    if (isKeeper) {
      // Dive at a live shot heading for this keeper's goal.
      const goalX = p.team === 'home' ? pitch.left : pitch.right;
      const headingHere =
        ball.shot && ball.flying && Math.sign(ball.vx || 0) === (p.team === 'home' ? -1 : 1);
      if (headingHere && Math.abs(ball.x - goalX) < 300 && (p.dive || 0) <= 0) {
        p.dive = 0.45;
        p.diveDir = (ball.intended?.y ?? ball.y) >= p.y ? 1 : -1;
      }
      if ((p.dive || 0) > 0) {
        p.y = clamp(p.y + p.diveDir * 420 * dt, pitch.goalTop + 6, pitch.goalBottom - 6);
        p.x = goalX + (p.team === 'home' ? 8 : -8);
      } else {
        const spot = keeperPosition(p, ball, pitch);
        moveToward(p, spot.x, spot.y, dt, 0.9);
      }
      continue;
    }

    if (ball.owner === p) {
      // On the ball: away players shoot when close, pass when pressed.
      const dir = goalDirection(p.team);
      const goalX = dir === 1 ? pitch.right : pitch.left;
      const distGoal = Math.abs(goalX - p.x);
      const press = nearestOpponentTo(p, players, p.team);
      if (p.team === 'away') {
        if (distGoal < 330 && (p.kickCooldown || 0) <= 0) {
          const aimY = pitch.goalTop + 24 + rng() * (pitch.goalBottom - pitch.goalTop - 48);
          launchBall(match, p, goalX, aimY, 540 + rng() * 140, { shot: true, lift: 40 });
          p.kickCooldown = 1.2;
          match.stats.shotsAway = (match.stats.shotsAway || 0) + 1;
        } else if ((press.dist < 70 || rng() < 0.02) && (p.kickCooldown || 0) <= 0) {
          const target = pickPassTarget(p, players, rng);
          if (target) {
            launchBall(match, p, target.x, target.y, 400, { lift: 10 });
            p.kickCooldown = 0.9;
            match.stats.passesAway = (match.stats.passesAway || 0) + 1;
          }
        }
        // Dribble upfield while holding the ball.
        moveToward(p, p.x + dir * 60, p.y, dt, 0.55);
      } else {
        // A home teammate somehow has the ball (kickoff, loose ball):
        // lay it off quickly to the best runner.
        const target = pickPassTarget(p, players, rng);
        if (target && (p.kickCooldown || 0) <= 0) {
          launchBall(match, p, target.x, target.y, 380, { lift: 10 });
          p.kickCooldown = 1;
          match.stats.passesHome = (match.stats.passesHome || 0) + 1;
        }
      }
      continue;
    }

    // Off the ball.
    if (p.team === 'away' && ball.owner && ball.owner.team === 'home') {
      // Press: the two nearest away players chase the carrier.
      const distToBall = Math.hypot(p.x - ball.x, p.y - ball.y);
      const away = players.filter((q) => q.team === 'away' && q.pos !== 'GK');
      const sorted = [...away].sort(
        (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
      );
      if (sorted[0] === p || sorted[1] === p) {
        const sprint = distToBall > 90 && (p.stamina ?? 100) > 25;
        moveToward(p, ball.x, ball.y, dt, sprint ? 1.35 : 1);
        // Tackle when right on the carrier.
        if (distToBall < 26 && (p.tackleCooldown || 0) <= 0 && rng() < dt * 1.4) {
          const carrier = ball.owner;
          ball.owner = p;
          ball.lastTouch = p;
          p.hasBall = true;
          carrier.hasBall = false;
          ball.vx = 0;
          ball.vy = 0;
          p.tackleCooldown = 1;
          match.stats.tacklesAway = (match.stats.tacklesAway || 0) + 1;
        }
        continue;
      }
    }
    const spot = formationSpot(p, ball, pitch);
    moveToward(p, spot.x, spot.y, dt, 0.95);
  }
}
