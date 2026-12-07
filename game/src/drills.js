// drills.js — the practice ground. Four drills that train the skills the
// match needs, each with its own scoring and a best-score note kept for the
// session. Shooting (hit the rings in the goal), passing (thread the ball
// through the gates in order), dribbling (weave the cones and finish in the
// circle), and goalkeeping (you are the keeper, and ten shots are coming).

import { PITCH } from './config.js';
import { clamp, dist } from './random.js';
import { createBall, kickBall, dribbleBall } from './physics.js';

export const DRILLS = [
  {
    id: 'shooting',
    name: 'Shooting Drill',
    blurb: 'Ten balls, one goal, four targets. Hit a ring for up to 100 points, score anywhere for 25. Beat 600 to earn gold.',
    balls: 10,
    gold: 600,
  },
  {
    id: 'passing',
    name: 'Passing Drill',
    blurb: 'Thread passes through five gates in order. Each gate is 50 points; a streak of three in a row doubles the next one.',
    balls: 12,
    gold: 400,
  },
  {
    id: 'dribbling',
    name: 'Dribbling Drill',
    blurb: 'Weave the ball through eight cones and stop it in the circle. Every cone is 25 points; finish under 20 seconds for a 200 bonus.',
    balls: 1,
    gold: 350,
  },
  {
    id: 'keeper',
    name: 'Goalkeeper Drill',
    blurb: 'You are the keeper. Ten shots come at your goal from every angle — shuffle on the line, dive with SPACE, and keep them out. Each save is 100 points.',
    balls: 10,
    gold: 700,
  },
];

function freshPlayer() {
  return {
    x: 620, y: 300, vx: 0, vy: 0, facing: 0, stamina: 100,
    hasBall: true, team: 'home', pos: 'FW', num: 9, name: 'Bram Okafor',
    speed: 150, sprinting: false, kickCooldown: 0, tackleCooldown: 0, dive: 0, diveDir: 0,
    upgrades: { boots: 0, strike: 0, lungs: 0, wall: 0, vision: 0 },
  };
}

export function createDrill(id, rng) {
  const def = DRILLS.find((d) => d.id === id) || DRILLS[0];
  const state = {
    def,
    rng,
    phase: 'ready', // ready | active | done
    score: 0,
    ballsLeft: def.balls,
    ballsUsed: 0,
    streak: 0,
    bestStreak: 0,
    time: 0,
    ball: createBall(),
    player: freshPlayer(),
    targets: [],
    gates: [],
    cones: [],
    log: [],
    grade: null,
    best: 0,
  };
  if (id === 'shooting') layOutShooting(state);
  if (id === 'passing') layOutPassing(state);
  if (id === 'dribbling') layOutDribbling(state);
  if (id === 'keeper') layOutKeeper(state);
  return state;
}

function layOutKeeper(state) {
  // You guard the right-hand goal; the shots arrive from the left.
  state.shotsLeft = 10;
  state.shotsFaced = 0;
  state.shotTimer = 1.4;
  state.shooter = { x: 900, y: 240 };
  state.player.x = PITCH.right - 8;
  state.player.y = PITCH.centerY;
  state.player.pos = 'GK';
  state.player.num = 1;
  state.player.name = 'Marlo Vane';
  state.player.hasBall = false;
  state.player.facing = Math.PI;
  state.ball.x = 900;
  state.ball.y = 240;
  state.ball.owner = null;
  state.log.unshift('Ten shots are coming. Guard the goal — dive with SPACE.');
}

function layOutShooting(state) {
  // Four rings inside the right-hand goal: the corners pay best.
  state.targets = [
    { x: PITCH.right - 6, y: PITCH.goalTop + 16, r: 16, hit: false, points: 100 },
    { x: PITCH.right - 6, y: PITCH.goalBottom - 16, r: 16, hit: false, points: 100 },
    { x: PITCH.right - 6, y: PITCH.goalTop + 56, r: 14, hit: false, points: 60 },
    { x: PITCH.right - 6, y: PITCH.goalBottom - 56, r: 14, hit: false, points: 60 },
  ];
  state.ball.x = 950;
  state.ball.y = 240;
  state.ball.owner = state.player;
  state.player.x = 936;
  state.player.y = 240;
  state.player.facing = 0;
  state.log.unshift('Ten balls. Aim for the gold rings in the corners.');
}

function layOutPassing(state) {
  // Five gates across the pitch; each has a centre line and a width.
  state.gates = [
    { x: 420, y: 160, w: 70, passed: false },
    { x: 560, y: 320, w: 70, passed: false },
    { x: 700, y: 150, w: 70, passed: false },
    { x: 840, y: 300, w: 70, passed: false },
    { x: 980, y: 200, w: 70, passed: false },
  ];
  state.ball.x = 300;
  state.ball.y = 240;
  state.ball.owner = state.player;
  state.player.x = 286;
  state.player.y = 240;
  state.player.facing = 0;
  state.log.unshift('Pass through each gate in order. The next gate glows gold.');
}

function layOutDribbling(state) {
  // A slalom of eight cones from the halfway line to the penalty spot.
  state.cones = [];
  for (let i = 0; i < 8; i++) {
    state.cones.push({
      x: 700 + i * 52,
      y: 240 + (i % 2 === 0 ? -52 : 52),
      passed: false,
      r: 10,
    });
  }
  state.finish = { x: 1130, y: 240, r: 34 };
  state.ball.x = 620;
  state.ball.y = 240;
  state.ball.owner = state.player;
  state.player.x = 606;
  state.player.y = 240;
  state.player.facing = 0;
  state.log.unshift('Weave through all eight cones, then stop the ball in the gold circle.');
}

export function drillStart(state) {
  state.phase = 'active';
  state.time = 0;
}

export function drillShoot(state, angle, power) {
  if (state.phase !== 'active' || state.def.id !== 'shooting') return false;
  const p = state.player;
  if (!p.hasBall) return false;
  p.hasBall = false;
  p.kickCooldown = 0.6;
  kickBall(state.ball, p.x, p.y, angle, power, 60);
  state.ball.lastTouch = 'home';
  state.ballsUsed++;
  state.ballsLeft--;
  return true;
}

export function drillPass(state, angle, power) {
  if (state.phase !== 'active') return false;
  const p = state.player;
  if (!p.hasBall) return false;
  p.hasBall = false;
  p.kickCooldown = 0.5;
  kickBall(state.ball, p.x, p.y, angle, power, 0);
  state.ball.lastTouch = 'home';
  if (state.def.id === 'passing') state.ballsUsed++;
  return true;
}

export function drillResetBall(state) {
  // Next ball: back to the spot, ready for another attempt.
  const p = state.player;
  state.ball = createBall();
  if (state.def.id === 'shooting') {
    state.ball.x = 950 + state.rng.range(-40, 40);
    state.ball.y = 240 + state.rng.range(-50, 50);
    p.x = state.ball.x - 14;
    p.y = state.ball.y;
    p.facing = 0;
    state.ball.owner = p;
    p.hasBall = true;
  } else if (state.def.id === 'passing') {
    state.ball.x = 300;
    state.ball.y = 240;
    p.x = 286;
    p.y = 240;
    p.facing = 0;
    state.ball.owner = p;
    p.hasBall = true;
  }
}

export function updateDrill(state, dt, weather) {
  if (state.phase !== 'active') return;
  state.time += dt;
  const ball = state.ball;
  const p = state.player;
  if (ball.owner) {
    dribbleBall(ball, p);
  } else {
    // The drill ball has no match around it, so it moves on its own here.
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const friction = Math.pow(weather.friction, dt * 60);
    ball.vx *= friction;
    ball.vy *= friction;
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 520 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    if (ball.y < PITCH.top) { ball.y = PITCH.top; ball.vy = Math.abs(ball.vy) * 0.5; }
    if (ball.y > PITCH.bottom) { ball.y = PITCH.bottom; ball.vy = -Math.abs(ball.vy) * 0.5; }
    if (ball.x < PITCH.left) { ball.x = PITCH.left; ball.vx = Math.abs(ball.vx) * 0.5; }
    if (ball.x > PITCH.right + 10) { ball.x = PITCH.right + 10; ball.vx = -Math.abs(ball.vx) * 0.5; }
  }

  if (state.def.id === 'shooting') scoreShooting(state, dt);
  if (state.def.id === 'passing') scorePassing(state, dt);
  if (state.def.id === 'dribbling') scoreDribbling(state, dt);
  if (state.def.id === 'keeper') scoreKeeper(state, dt);

  // Ball at rest after an attempt: score it and load the next ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (!ball.owner && speed < 6 && state.def.id !== 'dribbling' && state.def.id !== 'keeper') {
    if (state.ballsLeft > 0) {
      drillResetBall(state);
    } else if (state.phase === 'active') {
      finishDrill(state);
    }
  }
}

function scoreShooting(state, dt) {
  const ball = state.ball;
  if (ball.owner) return;
  // A ring counts when the ball crosses the goal line inside it.
  for (const t of state.targets) {
    if (!t.hit && ball.x >= PITCH.right - 4 && dist(ball.x, ball.y, t.x, t.y) < t.r + 8 && ball.z < 26) {
      t.hit = true;
      state.score += t.points;
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.log.unshift(`Ring hit! +${t.points} points.`);
      ball.vx = -Math.abs(ball.vx) * 0.3;
      ball.vy = 0;
      return;
    }
  }
  // A goal that misses every ring is still worth 25.
  if (!ball.owner && ball.x >= PITCH.right - 2 && ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom && ball.z < 26 && !ball.scored) {
    ball.scored = true;
    state.score += 25;
    state.streak = 0;
    state.log.unshift('In the net — +25 points.');
    ball.vx = -Math.abs(ball.vx) * 0.3;
  }
}

function scorePassing(state, dt) {
  const ball = state.ball;
  if (ball.owner) return;
  const next = state.gates.find((g) => !g.passed);
  if (!next) {
    finishDrill(state);
    return;
  }
  // A gate counts when the ball crosses its line inside its width.
  if (Math.abs(ball.x - next.x) < 10 && Math.abs(ball.y - next.y) < next.w / 2) {
    next.passed = true;
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const bonus = state.streak >= 3 ? 100 : 50;
    state.score += bonus;
    state.log.unshift(`Gate ${state.gates.indexOf(next) + 1} threaded! +${bonus} points.`);
    // The player jogs onto the ball's line for the next pass.
    state.player.x = clamp(ball.x - 14, PITCH.left, PITCH.right);
    state.player.y = clamp(ball.y, PITCH.top, PITCH.bottom);
    state.player.facing = 0;
    ball.owner = state.player;
    state.player.hasBall = true;
    ball.vx = 0;
    ball.vy = 0;
  }
  // A ball that rolls dead without a gate costs the streak.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 6) {
    state.streak = 0;
    if (state.ballsLeft > 0) {
      state.ballsLeft--;
      drillResetBall(state);
    } else {
      finishDrill(state);
    }
  }
}

function scoreDribbling(state, dt) {
  const ball = state.ball;
  const p = state.player;
  if (!ball.owner) {
    // Losing the ball walks you back to it.
    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.owner = p;
      p.hasBall = true;
      ball.vx = 0;
      ball.vy = 0;
    }
    return;
  }
  for (const c of state.cones) {
    if (!c.passed && dist(p.x, p.y, c.x, c.y) < 26) {
      c.passed = true;
      state.score += 25;
      state.log.unshift(`Cone ${state.cones.indexOf(c) + 1} beaten — +25 points.`);
    }
  }
  if (state.cones.every((c) => c.passed) && dist(p.x, p.y, state.finish.x, state.finish.y) < state.finish.r) {
    if (state.time < 20) {
      state.score += 200;
      state.log.unshift('Finished under 20 seconds — +200 bonus!');
    } else {
      state.log.unshift('Finished! The cones are all beaten.');
    }
    finishDrill(state);
  }
}

function scoreKeeper(state, dt) {
  const ball = state.ball;
  const keeper = state.player;
  if (state.shotsLeft <= 0 && state.shotsFaced >= 10) {
    if (Math.hypot(ball.vx, ball.vy) < 6 || ball.x > PITCH.right) finishDrill(state);
    return;
  }
  // Waiting for the next shot to be struck.
  if (!ball.flying) {
    state.shotTimer -= dt;
    if (state.shotTimer > 0) return;
    state.shotTimer = 1.6;
    state.shotsLeft--;
    state.shotsFaced++;
    state.shooter = {
      x: 760 + state.rng.range(0, 240),
      y: 120 + state.rng.range(0, 240),
    };
    const targetY = PITCH.goalTop + 12 + state.rng.range(0, PITCH.goalBottom - PITCH.goalTop - 24);
    const ang = Math.atan2(targetY - state.shooter.y, PITCH.right - state.shooter.x);
    const speed = 480 + state.rng.range(0, 160);
    ball.x = state.shooter.x;
    ball.y = state.shooter.y;
    ball.z = 0;
    ball.vx = Math.cos(ang) * speed;
    ball.vy = Math.sin(ang) * speed;
    ball.vz = 30 + state.rng.range(0, 60);
    ball.flying = true;
    ball.saved = false;
    state.log.unshift(`Shot ${state.shotsFaced} of 10 — incoming!`);
    return;
  }
  // A save: the keeper gets a hand to it near the goal.
  const nearGoal = ball.x > PITCH.right - 70;
  if (nearGoal && !ball.saved && dist(keeper.x, keeper.y, ball.x, ball.y) < 30 && ball.z < 26) {
    ball.saved = true;
    ball.flying = false;
    ball.vx = -Math.abs(ball.vx) * 0.5;
    ball.vy = (ball.y - keeper.y) * 5;
    ball.vz = 140;
    state.score += 100;
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.log.unshift(`Saved! +100 points. Streak: ${state.streak}.`);
    return;
  }
  // A goal: the ball crosses the line inside the mouth.
  if (ball.x >= PITCH.right - 2 && ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom && ball.z < 26) {
    ball.flying = false;
    ball.vx = 0;
    ball.vy = 0;
    state.streak = 0;
    state.log.unshift('Conceded. Watch the corners — and your positioning.');
    if (state.shotsLeft <= 0) finishDrill(state);
    return;
  }
  // A shot that misses the goal entirely still counts as dealt with.
  if (ball.x >= PITCH.right + 4 || ball.y < PITCH.top - 10 || ball.y > PITCH.bottom + 10) {
    ball.flying = false;
    ball.vx = 0;
    ball.vy = 0;
    state.log.unshift('Wide! That one missed on its own.');
    if (state.shotsLeft <= 0) finishDrill(state);
  }
}

function finishDrill(state) {
  state.phase = 'done';
  const gold = state.def.gold;
  state.grade = state.score >= gold ? 'GOLD' : state.score >= gold * 0.6 ? 'SILVER' : 'BRONZE';
  state.best = Math.max(state.best, state.score);
  state.log.unshift(`Drill complete — ${state.score} points, ${state.grade}. Best: ${state.best}.`);
}

export function drillBestKey(id) {
  return `striker-sunset-best-${id}`;
}
