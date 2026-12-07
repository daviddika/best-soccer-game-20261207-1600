// Striker Sunset — the Practice Ground.
//
// Four drills, each with its own scoring. Shooting: ten balls at four
// rings in the goal. Passing: five gates threaded in order. Dribbling:
// eight cones, then stop in the circle. Keeper: ten incoming shots to save.
// Grades are GOLD / SILVER / BRONZE against each drill's gold threshold.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const DRILLS = [
  {
    id: 'shooting',
    name: 'Top Bins',
    blurb: 'Ten balls from the edge of the box. Corners pay 100, inner rings 60, any goal 25.',
    balls: 10,
    gold: 600,
  },
  {
    id: 'passing',
    name: 'Thread the Gates',
    blurb: 'Pass through five gates in order. 50 a gate — three in a row pays double.',
    balls: 5,
    gold: 400,
  },
  {
    id: 'dribbling',
    name: 'Cone Weave',
    blurb: 'Weave all eight cones and stop in the circle. 25 a cone, 200 bonus under 20 seconds.',
    balls: 1,
    gold: 350,
  },
  {
    id: 'keeper',
    name: 'Shot Stopper',
    blurb: 'Ten shots rain in on your goal. 100 a save — stand tall.',
    balls: 10,
    gold: 700,
  },
];

// Storage key for a drill's best score.
export function drillBestKey(id) {
  return `striker-sunset-drill-best-${id}`;
}

function loadBest(id) {
  try {
    if (typeof localStorage === 'undefined') return 0;
    return Number(localStorage.getItem(drillBestKey(id)) || 0);
  } catch {
    return 0;
  }
}

function saveBest(id, score) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(drillBestKey(id), String(score));
  } catch {
    // Storage unavailable (private mode, tests) — best score is session-only.
  }
}

function gradeFor(def, score) {
  if (score >= def.gold) return 'GOLD';
  if (score >= Math.round(def.gold * 0.6)) return 'SILVER';
  return 'BRONZE';
}

function finishDrill(state) {
  state.phase = 'done';
  state.grade = gradeFor(state.def, state.score);
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.def.id, state.score);
  }
  state.log.push(`Finished — ${state.score} points, ${state.grade}. Best: ${state.best}.`);
}

// Factory: a fresh drill state for the given drill id and generator.
export function createDrill(id, rng) {
  const def = DRILLS.find((d) => d.id === id) || DRILLS[0];
  const rand = typeof rng === 'function' ? rng : Math.random;
  const state = {
    def,
    rng: rand,
    phase: 'ready',
    score: 0,
    ballsLeft: def.balls,
    ballsUsed: 0,
    // Shots the keeper has faced (keeper drill); the playtest reads this.
    shotsFaced: 0,
    streak: 0,
    bestStreak: 0,
    time: 0,
    ball: { x: 1000, y: 240, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, flying: false },
    player: { x: 960, y: 240, vx: 0, vy: 0 },
    targets: [],
    gates: [],
    cones: [],
    log: [`${def.name} — ${def.blurb}`],
    grade: null,
    best: loadBest(def.id),
    // Per-drill working fields.
    shotTimer: 0,
    currentShot: null,
    gateIndex: 0,
    coneIndex: 0,
  };

  if (def.id === 'shooting') {
    // Four rings inside the right-hand goal mouth (184–296).
    state.targets = [
      { x: 1204, y: 196, r: 22, points: 100, label: 'top corner' },
      { x: 1204, y: 284, r: 22, points: 100, label: 'bottom corner' },
      { x: 1198, y: 224, r: 26, points: 60, label: 'inner ring' },
      { x: 1198, y: 256, r: 26, points: 60, label: 'inner ring' },
    ];
    state.ball.x = 1000;
    state.ball.y = 240;
    state.player.x = 960;
    state.player.y = 240;
  } else if (def.id === 'passing') {
    const ys = [150, 330, 190, 300, 240];
    state.gates = ys.map((y, i) => ({
      x: 400 + i * 160,
      y,
      half: 42,
      index: i,
    }));
    state.player.x = 200;
    state.player.y = 240;
    state.ball.x = 220;
    state.ball.y = 240;
  } else if (def.id === 'dribbling') {
    state.cones = Array.from({ length: 8 }, (_, i) => ({
      x: 320 + i * 100,
      y: i % 2 === 0 ? 170 : 310,
      hit: false,
    }));
    state.player.x = 160;
    state.player.y = 240;
    state.ball.x = 180;
    state.ball.y = 240;
  } else if (def.id === 'keeper') {
    state.player.x = 90;
    state.player.y = 240;
    state.ball.x = 900;
    state.ball.y = 240;
    state.shotTimer = 0.8;
  }
  return state;
}

// Begin a drill that was just created.
export function startDrill(state) {
  state.phase = 'active';
  state.time = 0;
  state.log.push('Drill started.');
  return state;
}

// Put the ball back at its start spot for the next attempt.
export function resetDrillBall(state) {
  const b = state.ball;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  b.flying = false;
  if (state.def.id === 'shooting') {
    b.x = 1000;
    b.y = 240;
  } else if (state.def.id === 'passing') {
    b.x = state.player.x + 20;
    b.y = state.player.y;
  } else if (state.def.id === 'dribbling') {
    b.x = state.player.x + 20;
    b.y = state.player.y;
  } else {
    b.x = 900;
    b.y = 240;
  }
  return state;
}

// Shooting drill: strike the ball at an angle with a power from 0 to 1.
// Higher power flies truer; low power sprays. Scores the ring hit, or 25
// for any ball inside the mouth, and consumes one ball.
export function shootDrill(state, angle, power) {
  if (state.phase !== 'active' || state.def.id !== 'shooting') return state;
  if (state.ballsLeft <= 0) return state;
  const p = clamp(typeof power === 'number' ? power : 0.7, 0, 1);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  state.ballsUsed += 1;
  state.ballsLeft -= 1;
  if (dx <= 0.05) {
    state.streak = 0;
    state.log.push('Shot went backwards — no score.');
  } else {
    const goalX = 1208;
    const t = (goalX - state.ball.x) / dx;
    const spread = (state.rng() * 2 - 1) * (26 + (1 - p) * 46);
    const landY = state.ball.y + dy * t + spread;
    let scored = 0;
    let what = 'wide of the goal';
    if (landY >= 184 && landY <= 296) {
      let ring = null;
      for (const target of state.targets) {
        if (Math.hypot(goalX - target.x, landY - target.y) <= target.r) {
          ring = target;
          break;
        }
      }
      if (ring) {
        scored = ring.points;
        what = `hit the ${ring.label} — ${ring.points} points`;
      } else {
        scored = 25;
        what = 'on target — 25 points';
      }
    }
    if (scored > 0) {
      state.score += scored;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
    } else {
      state.streak = 0;
    }
    state.log.push(`Shot ${state.ballsUsed}: ${what}.`);
  }
  if (state.ballsLeft <= 0) {
    finishDrill(state);
  } else {
    resetDrillBall(state);
  }
  return state;
}

// Passing drill: thread the next gate. Success needs the player lined up
// with the gate; a streak of three or more pays double (100).
export function passDrill(state) {
  if (state.phase !== 'active' || state.def.id !== 'passing') return state;
  if (state.ballsLeft <= 0 || state.gateIndex >= state.gates.length) return state;
  const gate = state.gates[state.gateIndex];
  state.ballsUsed += 1;
  state.ballsLeft -= 1;
  const linedUp = Math.abs(state.player.y - gate.y) <= gate.half;
  if (linedUp) {
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const points = state.streak >= 3 ? 100 : 50;
    state.score += points;
    state.log.push(`Gate ${state.gateIndex + 1} threaded — ${points} points.`);
    state.gateIndex += 1;
  } else {
    state.streak = 0;
    state.log.push(`Gate ${state.gateIndex + 1} missed — get level with the flags.`);
  }
  if (state.gateIndex >= state.gates.length || state.ballsLeft <= 0) {
    finishDrill(state);
  } else {
    resetDrillBall(state);
  }
  return state;
}

// Per-frame drill update: clock, dribbling cone checks, keeper shots.
// Weather is a string id ('Clear', 'Rain', 'Night') or an object with one.
export function updateDrill(state, dt, weather) {
  if (!state || state.phase !== 'active') return state;
  state.time += dt;
  const w = typeof weather === 'string' ? weather : weather?.id || weather?.name || 'Clear';

  if (state.def.id === 'dribbling') {
    const cone = state.cones[state.coneIndex];
    if (cone && Math.hypot(state.player.x - cone.x, state.player.y - cone.y) < 30) {
      cone.hit = true;
      state.coneIndex += 1;
      state.score += 25;
      state.log.push(`Cone ${state.coneIndex} of 8 cleared — 25 points.`);
    }
    const inCircle = Math.hypot(state.player.x - 1100, state.player.y - 240) < 42;
    if (state.coneIndex >= state.cones.length && inCircle) {
      if (state.time < 20) {
        state.score += 200;
        state.log.push(`Finished in ${state.time.toFixed(1)}s — 200 speed bonus.`);
      } else {
        state.log.push(`Finished in ${state.time.toFixed(1)}s — no speed bonus.`);
      }
      finishDrill(state);
    }
    // Keep the ball glued to the dribbler's feet.
    state.ball.x = state.player.x + 18;
    state.ball.y = state.player.y;
    return state;
  }

  if (state.def.id === 'keeper') {
    if (!state.currentShot) {
      state.shotTimer -= dt;
      if (state.shotTimer <= 0 && state.ballsLeft > 0) {
        const targetY = 196 + state.rng() * 88;
        const speed = (w.toLowerCase() === 'rain' ? 430 : 480) + state.rng() * 90;
        const startY = 240 + (state.rng() * 2 - 1) * 60;
        state.currentShot = { targetY, startY, speed, t: 0, flight: (900 - 96) / speed };
        state.ball.x = 900;
        state.ball.y = startY;
        state.ball.flying = true;
      }
    } else {
      const shot = state.currentShot;
      shot.t += dt;
      const k = Math.min(1, shot.t / shot.flight);
      // Fly straight at the target so the ball always arrives on the spot
      // the keeper had to cover — no easing drift off the line.
      state.ball.x = 900 + (96 - 900) * k;
      state.ball.y = shot.startY + (shot.targetY - shot.startY) * k;
      if (k >= 1) {
        state.ballsUsed += 1;
        state.shotsFaced = (state.shotsFaced || 0) + 1;
        state.ballsLeft -= 1;
        const saved = Math.abs(state.player.y - shot.targetY) <= 44;
        if (saved) {
          state.score += 100;
          state.streak += 1;
          state.bestStreak = Math.max(state.bestStreak, state.streak);
          state.log.push(`Save ${state.ballsUsed} — 100 points.`);
        } else {
          state.streak = 0;
          state.log.push(`Shot ${state.ballsUsed} beat you — no score.`);
        }
        state.currentShot = null;
        state.shotTimer = 0.7;
        state.ball.flying = false;
        if (state.ballsLeft <= 0) finishDrill(state);
      }
    }
    return state;
  }

  // Shooting / passing drills: nothing per-frame beyond the clock.
  return state;
}
