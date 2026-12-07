// ai.js — what every player who is not user-controlled does. Teammates
// hold their shape, make runs and chase when defending; opponents press,
// pass and shoot; keepers guard their line and dive at shots.

import { PITCH } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { PLAYER_RADIUS, kickBall, movePlayer, nearestPlayer } from './physics.js';

export function formationSpot(player, ball, attackingRight) {
  // A formation spot slides with the ball: the shape pushes up the pitch
  // when attacking and drops when defending.
  const fx = (player.homeX - 0.5) * (PITCH.right - PITCH.left);
  const fy = (player.homeY - 0.5) * (PITCH.bottom - PITCH.top);
  const ballShift = (ball.x - PITCH.centerX) / (PITCH.right - PITCH.left);
  const shift = attackingRight ? ballShift * 130 : -ballShift * 130;
  const cx = PITCH.centerX + fx + shift;
  const cy = PITCH.centerY + fy + (ball.y - PITCH.centerY) * 0.18;
  return { x: clamp(cx, PITCH.left, PITCH.right), y: clamp(cy, PITCH.top, PITCH.bottom) };
}

function guidePlayer(p, tx, ty, dt, speedScale, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.85;
    p.vy *= 0.85;
    return;
  }
  const ease = (speedScale || 1) * (d < 26 ? d / 26 : 1);
  movePlayer(p, dx, dy, dt, sprint && d > 90);
  // Ease off when close so players do not orbit their spot.
  if (ease < 1) {
    p.vx *= ease;
    p.vy *= ease;
  }
}

export function updateKeeper(keeper, ball, dt, difficulty, upgrades) {
  // Keepers shuffle along their line, tracking the ball's angle, and dive
  // when a fast ball is heading at the goal.
  const goalX = keeper.team === 'home' ? PITCH.left + 4 : PITCH.right - 4;
  const lineY = clamp(
    PITCH.centerY + (ball.y - PITCH.centerY) * 0.42,
    PITCH.goalTop + 12,
    PITCH.goalBottom - 12,
  );
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const headingAtGoal =
    ball.owner === null &&
    ballSpeed > 260 &&
    ((keeper.team === 'home' && ball.vx < -40 && ball.x < PITCH.centerX) ||
      (keeper.team === 'away' && ball.vx > 40 && ball.x > PITCH.centerX));
  if (headingAtGoal && keeper.dive <= 0) {
    // Reaction time shrinks with keeper skill; a dive may still miss.
    const skill = difficulty.keeperSkill + (keeper.upgrades.wall || 0) * 0.05;
    keeper.dive = 0.55;
    keeper.diveDir = ball.y > keeper.y ? 1 : -1;
    keeper.diveSkill = skill;
  }
  if (keeper.dive > 0) {
    const diveSpeed = 300 + (keeper.upgrades.wall || 0) * 30;
    keeper.y = clamp(keeper.y + keeper.diveDir * diveSpeed * dt, PITCH.goalTop - 4, PITCH.goalBottom + 4);
    keeper.x = goalX + (keeper.team === 'home' ? -4 : 4);
    return;
  }
  const dx = goalX - keeper.x;
  const dy = lineY - keeper.y;
  movePlayer(keeper, dx, dy, dt, false);
}

export function updateOutfieldAI(p, state, dt) {
  const { ball, players, difficulty, rng } = state;
  const myTeam = p.team;
  const carrier = players.find((q) => q.hasBall);
  const weHaveIt = carrier && carrier.team === myTeam;
  const oppGoalX = myTeam === 'home' ? PITCH.right : PITCH.left;
  const attackingRight = myTeam === 'home';

  // --- defending: the nearest two press the carrier, the rest drop back.
  if (carrier && !weHaveIt) {
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    const rank = players
      .filter((q) => q.team === myTeam && q.pos !== 'GK')
      .map((q) => ({ q, d: dist(q.x, q.y, carrier.x, carrier.y) }))
      .sort((a, b) => a.d - b.d)
      .findIndex((e) => e.q === p);
    if (rank === 0 || rank === 1) {
      // Press: run at the carrier, slightly ahead of the ball's path.
      const lead = 0.12;
      const tx = carrier.x + carrier.vx * lead;
      const ty = carrier.y + carrier.vy * lead;
      guidePlayer(p, tx, ty, dt, difficulty.aiSpeed, true);
      // Tackle: a lunging steal when close and the dice agree.
      if (d < PLAYER_RADIUS + 14 && p.tackleCooldown <= 0 && rng.chance(difficulty.tackle * dt * 2.4)) {
        p.tackleCooldown = 1.1;
        state.events.push({ type: 'tackle', x: p.x, y: p.y, t: 0 });
        if (rng.chance(0.55)) {
          state.stealBall(p, carrier);
        }
      }
      return;
    }
    const spot = formationSpot(p, ball, attackingRight);
    guidePlayer(p, spot.x, spot.y, dt, difficulty.aiSpeed * 0.9, false);
    return;
  }

  // --- we have the ball: support runs, and the carrier dribbles or passes.
  if (weHaveIt) {
    if (carrier === p) {
      aiCarrier(p, state, dt);
      return;
    }
    // Off the ball: push up into space, ahead of the carrier.
    const spot = formationSpot(p, ball, attackingRight);
    const forward = attackingRight ? 46 : -46;
    const tx = clamp(spot.x + forward, PITCH.left, PITCH.right);
    const ty = clamp(spot.y + (rng.chance(0.002) ? rng.range(-30, 30) : 0), PITCH.top, PITCH.bottom);
    guidePlayer(p, tx, ty, dt, difficulty.aiSpeed * 0.95, false);
    return;
  }

  // --- loose ball: the nearest player on each side chases it.
  const rank = players
    .filter((q) => q.team === myTeam && q.pos !== 'GK')
    .map((q) => ({ q, d: dist(q.x, q.y, ball.x, ball.y) }))
    .sort((a, b) => a.d - b.d)
    .findIndex((e) => e.q === p);
  if (rank === 0) {
    guidePlayer(p, ball.x, ball.y, dt, difficulty.aiSpeed, true);
  } else {
    const spot = formationSpot(p, ball, attackingRight);
    guidePlayer(p, spot.x, spot.y, dt, difficulty.aiSpeed * 0.9, false);
  }
}

function aiCarrier(p, state, dt) {
  const { ball, players, difficulty, rng } = state;
  const oppGoalX = p.team === 'home' ? PITCH.right : PITCH.left;
  const oppGoalY = PITCH.centerY;
  const goalDist = dist(p.x, p.y, oppGoalX, oppGoalY);
  const nearestDef = players
    .filter((q) => q.team !== p.team && q.pos !== 'GK')
    .reduce((best, q) => {
      const d = dist(p.x, p.y, q.x, q.y);
      return d < best.d ? { q, d } : best;
    }, { q: null, d: Infinity });

  // Shoot when close and the angle is open.
  if (goalDist < 260 && p.kickCooldown <= 0 && rng.chance(difficulty.aiReact * dt * 1.6)) {
    const aimY = oppGoalY + rng.range(-46, 46) + (rng.chance(difficulty.passError) ? rng.range(-30, 30) : 0);
    const power = 430 + rng.range(0, 140) + (p.upgrades.strike || 0) * 30;
    const ang = angleTo(p.x, p.y, oppGoalX, aimY);
    state.shoot(p, ang, power, rng.range(60, 170));
    return;
  }

  // Pass when pressed or when a teammate is clearly better placed.
  const mate = bestPassTarget(p, players, rng);
  const pressured = nearestDef.d < 46;
  if (mate && p.kickCooldown <= 0 && (pressured ? rng.chance(difficulty.aiReact * dt * 2.2) : rng.chance(dt * 0.25))) {
    state.passBall(p, mate);
    return;
  }

  // Otherwise dribble toward goal, veering away from the nearest defender.
  let tx = oppGoalX;
  let ty = oppGoalY + (p.y < PITCH.centerY ? 40 : -40);
  if (nearestDef.q && nearestDef.d < 70) {
    const away = angleTo(nearestDef.q.x, nearestDef.q.y, p.x, p.y);
    tx = p.x + Math.cos(away) * 60 + (oppGoalX > p.x ? 60 : -60);
    ty = p.y + Math.sin(away) * 60;
  }
  guidePlayer(p, tx, ty, dt, difficulty.aiSpeed * 0.92, nearestDef.d > 120);
}

export function bestPassTarget(carrier, players, rng) {
  // The teammate furthest upfield who is not tightly marked.
  const mates = players.filter((q) => q.team === carrier.team && q !== carrier && q.pos !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = carrier.team === 'home' ? m.x - carrier.x : carrier.x - m.x;
    const mark = players
      .filter((q) => q.team !== carrier.team && q.pos !== 'GK')
      .reduce((min, q) => Math.min(min, dist(m.x, m.y, q.x, q.y)), Infinity);
    const score = forward * 1.4 + mark - dist(carrier.x, carrier.y, m.x, m.y) * 0.35 + rng.range(0, 18);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function shootoutKeeperDive(keeper, targetY, rng, difficulty) {
  // The keeper guesses a side; better keepers guess right more often.
  const skill = difficulty.keeperSkill;
  const guess = rng.chance(skill)
    ? targetY
    : PITCH.centerY + rng.sign() * rng.range(30, 70);
  keeper.dive = 0.6;
  keeper.diveDir = guess > keeper.y ? 1 : -1;
  keeper.diveTarget = guess;
  return guess;
}

export function pickControlled(players, team, ball) {
  // The user controls the teammate nearest the ball (outfield only).
  const outfield = players.filter((p) => p.team === team && p.pos !== 'GK');
  const carrier = outfield.find((p) => p.hasBall);
  if (carrier) return carrier;
  return nearestPlayer(outfield, ball.x, ball.y);
}
