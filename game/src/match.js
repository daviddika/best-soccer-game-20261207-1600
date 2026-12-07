// match.js — one job: the state of a match and of the tournament around it.
// Clock, score, halves, goals, cards, stats, coins, upgrades, the shootout
// state machine and the four-team bracket. No drawing, no input, no sound.

import { PITCH, MATCH, COIN_REWARDS, FORMATIONS, UPGRADES, teamById } from './config.js';
import { makeRng, clamp, fill } from './random.js';
import { createBall, createPlayer, dribbleBall, updateBall, checkGoal, kickBall } from './physics.js';
import { formBonus } from './report.js';

// ------------------------------------------------------------ match setup --

// Turn a formation spot (fractions) into pitch pixels for one side. The
// home side attacks to the right; the away side mirrors the shape.
function spotPixels(formation, i, attackRight) {
  const spot = formation[i];
  const fx = attackRight ? spot.x : 1 - spot.x;
  return {
    x: PITCH.left + fx * (PITCH.right - PITCH.left),
    y: PITCH.top + spot.y * (PITCH.bottom - PITCH.top),
  };
}

function buildSide(state, team, teamDef, attackRight) {
  const list = [];
  const formation = FORMATIONS[state.formation];
  const fallbackUpgrades = { boots: 0, strike: 0, lungs: 0, wall: 0, vision: 0 };
  for (let i = 0; i < 7; i++) {
    const p = createPlayer(
      team, teamDef.squad[i], spotPixels(formation, i, attackRight), i,
      team === 'home' ? state.upgrades : fallbackUpgrades,
    );
    list.push(p);
    state.players.push(p);
  }
  return list;
}

export function createMatchState(opts) {
  const rng = makeRng(opts.seed || 7);
  const homeTeam = teamById(opts.homeId || 'harbor');
  const awayTeam = teamById(opts.awayId || 'ember');
  const upgrades = opts.upgrades || { boots: 0, strike: 0, lungs: 0, wall: 0, vision: 0 };

  const state = {
    rng,
    players: [],
    homePlayers: null,
    awayPlayers: null,
    homeTeam,
    awayTeam,
    formation: opts.formation || '2-3-1',
    difficulty: opts.difficulty,
    weather: opts.weather,
    upgrades,
    ball: createBall(),
    phase: 'kickoff', // kickoff | play | goal | halftime | fulltime
    half: 1,
    clock: 0, // real seconds elapsed in this half
    phaseTimer: MATCH.kickoffCountdown,
    scoreHome: 0,
    scoreAway: 0,
    events: [], // transient pitch events for the renderer (tackles, saves)
    log: [], // commentary lines with match minutes
    stats: {
      shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0,
      savesHome: 0, savesAway: 0, tacklesHome: 0, tacklesAway: 0,
      possessionHome: 0, possessionAway: 0,
    },
    cards: [],
    coins: opts.coins || 0,
    coinsEarned: 0,
    lastScorer: null,
    lastShooter: null,
    kickoffTeam: 'home',
    mode: opts.mode || 'match', // match | tournament | shootout
    tournament: opts.tournament || null,
    onEvent: opts.onEvent || (() => {}),
    onGoal: opts.onGoal || (() => {}),
    onFullTime: opts.onFullTime || (() => {}),
    onWhistle: opts.onWhistle || (() => {}),
    finished: false,
    result: null,
  };

  state.homePlayers = buildSide(state, 'home', homeTeam, true);
  state.awayPlayers = buildSide(state, 'away', awayTeam, false);

  // Form travels with the home side: a player in form runs a little faster.
  if (opts.formBook) {
    for (const p of state.homePlayers) {
      const entry = opts.formBook[p.name];
      if (entry) p.speed *= formBonus(entry.form);
    }
  }

  resetKickoff(state, 'home');
  return state;
}

// ------------------------------------------------------------------- clock --

export function matchMinute(state) {
  // Map real seconds onto 45 minutes per half.
  const base = state.half === 1 ? 0 : MATCH.halfMinutes;
  return base + (state.clock / MATCH.halfSeconds) * MATCH.halfMinutes;
}

export function clockText(state) {
  const total = matchMinute(state);
  const m = Math.floor(total);
  const s = Math.floor((total - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- kick-off --

function placeSide(list, formationName, attackRight) {
  for (let i = 0; i < list.length; i++) {
    const spot = spotPixels(FORMATIONS[formationName], i, attackRight);
    list[i].x = spot.x;
    list[i].y = spot.y;
    list[i].vx = 0;
    list[i].vy = 0;
    list[i].hasBall = false;
    list[i].dive = 0;
    list[i].stamina = Math.min(100, list[i].stamina + 12);
  }
}

export function resetKickoff(state, team) {
  placeSide(state.homePlayers, state.formation, true);
  placeSide(state.awayPlayers, state.formation, false);
  const kicker = team === 'home' ? state.homePlayers[6] : state.awayPlayers[6];
  kicker.x = PITCH.centerX + (team === 'home' ? -16 : 16);
  kicker.y = PITCH.centerY;
  state.ball = createBall();
  state.ball.owner = kicker;
  kicker.hasBall = true;
  state.kickoffTeam = team;
  state.phase = 'kickoff';
  state.phaseTimer = MATCH.kickoffCountdown;
}

// -------------------------------------------------------------- commentary --

function pushLog(state, text) {
  state.log.unshift({ min: Math.floor(matchMinute(state)), text });
  if (state.log.length > 6) state.log.pop();
}

export function comment(state, template, vars) {
  const line = fill(template, {
    home: state.homeTeam.short,
    away: state.awayTeam.short,
    min: Math.floor(matchMinute(state)),
    ...(vars || {}),
  });
  pushLog(state, line);
  return line;
}

export function awardCoins(state, amount, reason) {
  state.coins += amount;
  state.coinsEarned += amount;
  pushLog(state, `+${amount} coins — ${reason}`);
}

// -------------------------------------------------------------------- ball --

function statKey(team, kind) {
  return kind + (team === 'home' ? 'Home' : 'Away');
}

export function passBall(state, from, to) {
  const ball = state.ball;
  if (!from.hasBall) return false;
  from.hasBall = false;
  from.kickCooldown = 0.45;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const d = Math.hypot(dx, dy);
  // Vision upgrades steady the pass; the difficulty's pass error adds wobble.
  const steady = state.upgrades.vision ? 0.5 : 1;
  const wobble = state.rng.range(-1, 1) * 14 * steady * (state.difficulty.passError * 6);
  const speed = clamp(300 + d * 1.15, 300, 560);
  kickBall(ball, from.x, from.y, Math.atan2(dy + wobble, dx), speed, 0);
  ball.lastTouch = from.team;
  ball.intended = to;
  state.stats[statKey(from.team, 'passes')]++;
  state.onEvent('pass', { from, to });
  return true;
}

export function shootBall(state, from, angle, power, lift) {
  const ball = state.ball;
  if (!from.hasBall) return false;
  from.hasBall = false;
  from.kickCooldown = 0.8;
  // Strike upgrades steady the aim; away shooters are a touch wilder.
  const steady = state.upgrades.strike ? 0.6 : 1;
  const wild = from.team === 'away' ? 1.4 : 1;
  const aimErr = state.rng.range(-1, 1) * 26 * steady * wild;
  const goalX = from.team === 'home' ? PITCH.right : PITCH.left;
  const goalDist = Math.max(120, Math.hypot(goalX - from.x, PITCH.centerY - from.y));
  const finalAngle = angle + (aimErr / goalDist) * 0.12;
  kickBall(ball, from.x, from.y, finalAngle, power, lift || 0);
  ball.lastTouch = from.team;
  ball.shot = true;
  state.lastShooter = from;
  state.stats[statKey(from.team, 'shots')]++;
  state.onEvent('shoot', { from, power });
  return true;
}

export function stealBall(state, thief, carrier) {
  carrier.hasBall = false;
  state.ball.owner = null;
  state.ball.vx = state.rng.range(-1, 1) * 90;
  state.ball.vy = state.rng.range(-1, 1) * 90;
  state.ball.x = thief.x;
  state.ball.y = thief.y;
  state.stats[statKey(thief.team, 'tackles')]++;
  state.onEvent('tackle', { thief });
}

export function tryPickup(state) {
  // A loose ball is collected by the first player close enough and low
  // enough (a high ball cannot be trapped on the run).
  const ball = state.ball;
  if (ball.owner || ball.z > 24) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of state.players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d >= 15 || speed >= 620) continue;
    // A pass meant for a teammate is not intercepted by that teammate's
    // own side-mates; anyone else may take it.
    if (ball.intended && ball.intended !== p && ball.intended.team === p.team) continue;
    p.hasBall = true;
    ball.owner = p;
    ball.intended = null;
    ball.shot = false;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    return;
  }
}

// -------------------------------------------------------------- goal logic --

function keeperSaveCheck(state) {
  const ball = state.ball;
  if (ball.owner || !ball.shot) return;
  const keepers = [state.homePlayers[0], state.awayPlayers[0]];
  for (const gk of keepers) {
    const goalX = gk.team === 'home' ? PITCH.left : PITCH.right;
    const nearGoal = Math.abs(ball.x - goalX) < 46;
    const onTarget = ball.y > PITCH.goalTop - 6 && ball.y < PITCH.goalBottom + 6 && ball.z < 26;
    const d = Math.hypot(gk.x - ball.x, gk.y - ball.y);
    if (!nearGoal || !onTarget || d >= 34 || gk.dive <= 0) continue;
    // Parry it away from the goal mouth, with a little lift.
    ball.vx = -ball.vx * 0.45 + (gk.team === 'home' ? 160 : -160);
    ball.vy = (ball.y - gk.y) * 4;
    ball.vz = 120;
    ball.shot = false;
    state.stats[statKey(gk.team, 'saves')]++;
    comment(state, state.rng.pick([
      'What a save! The keeper gets a strong hand to it.',
      'Denied! Brilliant goalkeeping at full stretch.',
      'The keeper reads it perfectly and turns it away.',
    ]));
    state.onEvent('save', { keeper: gk });
    return;
  }
}

function onGoalScored(state, team) {
  const shooter = state.lastShooter && state.lastShooter.team === team ? state.lastShooter : null;
  const fallback = team === 'home' ? state.homeTeam.squad[6].name : state.awayTeam.squad[6].name;
  const scorerName = shooter ? shooter.name : fallback;
  state.lastScorer = team;
  if (team === 'home') state.scoreHome++;
  else state.scoreAway++;
  comment(state, state.rng.pick([
    'GOAL! {player} finds the net and the crowd erupts!',
    'It is in! {player} buries it — what a finish!',
    'Clinical! {player} picks a corner and scores!',
    'A thunderbolt! {player} leaves the keeper with no chance!',
  ]), { player: scorerName });
  state.phase = 'goal';
  state.phaseTimer = MATCH.goalCelebration;
  state.ball.vx = 0;
  state.ball.vy = 0;
  if (team === 'home') awardCoins(state, COIN_REWARDS.goal, `goal by ${scorerName}`);
  state.onGoal(team, scorerName);
}

function endHalfOrMatch(state) {
  if (state.half === 1) {
    state.phase = 'halftime';
    state.phaseTimer = MATCH.halftimePause;
    comment(state, state.rng.pick([
      'The referee blows for half-time. A breather for both sides.',
      'Half-time here, and the second half promises more of the same.',
    ]));
    state.onEvent('halftime', {});
    state.onWhistle('halftime');
    return;
  }
  endMatch(state);
}

// ------------------------------------------------------------------- update --

export function updateMatch(state, dt) {
  if (state.phase === 'fulltime' || state.finished) return;
  const ball = state.ball;

  if (state.phase === 'kickoff') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.phase = 'play';
      state.onWhistle('kickoff');
    }
    return;
  }

  if (state.phase === 'goal') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      if (state.clock >= MATCH.halfSeconds && state.half === 2) endMatch(state);
      else resetKickoff(state, state.lastScorer === 'home' ? 'away' : 'home');
    }
    return;
  }

  if (state.phase === 'halftime') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.half = 2;
      state.clock = 0;
      resetKickoff(state, 'away');
    }
    return;
  }

  // --- phase 'play'
  state.clock += dt;
  const prevX = ball.x;
  if (ball.owner) dribbleBall(ball, ball.owner);
  else updateBall(ball, dt, state.weather);

  // Keeper dive timers decay here: the AI moves the keeper without going
  // through movePlayer while diving, so this is the one place the timer is
  // guaranteed to run down. (Kick/tackle cooldowns decay in movePlayer.)
  for (const p of state.players) {
    if (p.dive > 0) p.dive -= dt;
  }

  keeperSaveCheck(state);

  const goal = checkGoal(ball, prevX);
  if (goal === 'post') {
    state.onEvent('post', {});
    comment(state, 'Off the woodwork! The post rattles and the ball stays out.');
  } else if (goal) {
    onGoalScored(state, goal);
    return;
  }

  // Loose-ball pickup after the ball settles near a player.
  tryPickup(state);

  // Possession tracking (cheap: whoever touched it last).
  if (ball.lastTouch === 'home') state.stats.possessionHome += dt;
  else if (ball.lastTouch === 'away') state.stats.possessionAway += dt;

  // Half / full time.
  if (state.clock >= MATCH.halfSeconds) endHalfOrMatch(state);
}

export function endMatch(state) {
  state.phase = 'fulltime';
  state.finished = true;
  const win = state.scoreHome > state.scoreAway;
  const draw = state.scoreHome === state.scoreAway;
  state.result = win ? 'win' : draw ? 'draw' : 'loss';
  if (state.mode === 'tournament' || state.mode === 'match') {
    if (win) awardCoins(state, COIN_REWARDS.win, 'match won');
    else if (draw) awardCoins(state, COIN_REWARDS.draw, 'draw');
    if (state.scoreAway === 0) awardCoins(state, COIN_REWARDS.cleanSheet, 'clean sheet');
  }
  if (win) comment(state, 'Full time! {home} take the win and the crowd sings their name!');
  else if (draw) comment(state, 'Full time, and it finishes level. Neither side could find a winner.');
  else comment(state, 'Full time — {away} take the spoils tonight.');
  state.onWhistle('fulltime');
  state.onFullTime(state.result);
}

// -------------------------------------------------------------- shootout --

export function createShootout(opts) {
  const rng = makeRng(opts.seed || 11);
  return {
    rng,
    difficulty: opts.difficulty,
    weather: opts.weather,
    homeTeam: teamById(opts.homeId || 'harbor'),
    awayTeam: teamById(opts.awayId || 'ember'),
    round: 1,
    kicksHome: 0,
    kicksAway: 0,
    goalsHome: 0,
    goalsAway: 0,
    turn: 'home', // who kicks now
    phase: 'aim', // aim | flight | result
    aimX: PITCH.right - 8,
    aimY: PITCH.centerY,
    keeperY: PITCH.centerY,
    keeperDive: 0,
    keeperDiveDir: 0,
    ball: { x: PITCH.right - 190, y: PITCH.centerY, z: 0, vx: 0, vy: 0, vz: 0 },
    phaseTimer: 0,
    log: [],
    finished: false,
    winner: null,
    kickerName: '',
    onEvent: opts.onEvent || (() => {}),
  };
}

export function shootoutKick(s, power) {
  if (s.phase !== 'aim' || s.finished) return;
  const kicker = s.turn === 'home' ? s.homeTeam.squad[6].name : s.awayTeam.squad[6].name;
  s.kickerName = kicker;
  const targetY = clamp(s.aimY, PITCH.goalTop + 10, PITCH.goalBottom - 10);
  const skill = s.difficulty.keeperSkill;
  // Keeper guesses: better keepers read the run-up more often.
  const guessRight = s.rng.chance(skill * 0.75);
  const guessY = guessRight ? targetY : PITCH.centerY + s.rng.sign() * s.rng.range(28, 66);
  s.keeperDive = 0.55;
  s.keeperDiveDir = guessY > s.keeperY ? 1 : -1;
  s.keeperTarget = guessY;
  const speed = 520 + power * 260;
  const ang = Math.atan2(targetY - s.ball.y, (PITCH.right + 6) - s.ball.x);
  s.ball.vx = Math.cos(ang) * speed;
  s.ball.vy = Math.sin(ang) * speed;
  s.ball.vz = 40 + power * 90;
  s.phase = 'flight';
  s.phaseTimer = 0.9;
  s.onEvent('shoot', { power });
}

export function updateShootout(s, dt) {
  if (s.finished) return;
  if (s.phase === 'flight') {
    s.ball.x += s.ball.vx * dt;
    s.ball.y += s.ball.vy * dt;
    s.ball.z += s.ball.vz * dt;
    s.ball.vz -= 520 * dt;
    if (s.ball.z < 0) s.ball.z = 0;
    if (s.keeperDive > 0) {
      s.keeperDive -= dt;
      s.keeperY = clamp(s.keeperY + s.keeperDiveDir * 300 * dt, PITCH.goalTop - 6, PITCH.goalBottom + 6);
    }
    s.phaseTimer -= dt;
    if (s.phaseTimer <= 0 || s.ball.x >= PITCH.right + 4) {
      resolveShootoutKick(s);
    }
    return;
  }
  if (s.phase === 'result') {
    s.phaseTimer -= dt;
    if (s.phaseTimer <= 0) nextShootoutTurn(s);
  }
}

function resolveShootoutKick(s) {
  const inMouth = s.ball.y > PITCH.goalTop + 4 && s.ball.y < PITCH.goalBottom - 4;
  const saved = inMouth && Math.abs(s.keeperY - s.ball.y) < 26 && s.ball.z < 24;
  const scored = inMouth && !saved;
  if (s.turn === 'home') {
    s.kicksHome++;
    if (scored) s.goalsHome++;
  } else {
    s.kicksAway++;
    if (scored) s.goalsAway++;
  }
  s.lastOutcome = scored ? 'goal' : saved ? 'save' : 'miss';
  s.log.unshift(scored ? `GOAL! ${s.kickerName} scores.` : saved ? 'Saved! The keeper guesses right.' : 'Wide! The kick misses the target.');
  if (s.log.length > 5) s.log.pop();
  s.onEvent(s.lastOutcome, { turn: s.turn });
  s.phase = 'result';
  s.phaseTimer = 1.6;
}

function nextShootoutTurn(s) {
  // Early decision: with 5 rounds each, a side that cannot be caught loses.
  const remHome = 5 - s.kicksHome;
  const remAway = 5 - s.kicksAway;
  if (s.kicksHome >= 5 && s.kicksAway >= 5) {
    if (s.goalsHome !== s.goalsAway) return finishShootout(s);
    // Sudden death: one kick each until somebody leads.
  } else if (s.kicksHome >= 5 && s.goalsHome > s.goalsAway + remAway) return finishShootout(s);
  else if (s.kicksAway >= 5 && s.goalsAway > s.goalsHome + remHome) return finishShootout(s);
  s.turn = s.turn === 'home' ? 'away' : 'home';
  if (s.turn === 'home') s.round = Math.max(s.kicksHome, s.kicksAway) + 1;
  s.phase = 'aim';
  s.ball = { x: PITCH.right - 190, y: PITCH.centerY, z: 0, vx: 0, vy: 0, vz: 0 };
  s.keeperY = PITCH.centerY;
  s.keeperDive = 0;
  s.aimX = PITCH.right - 8;
  s.aimY = PITCH.centerY;
}

function finishShootout(s) {
  s.finished = true;
  s.winner = s.goalsHome > s.goalsAway ? 'home' : 'away';
  s.log.unshift(s.winner === 'home' ? 'Harbor win the shootout!' : 'The shootout is lost.');
  s.onEvent('shootoutEnd', { winner: s.winner });
}

// ------------------------------------------------------------ tournament --

export function createTournament(homeId) {
  const pool = ['ember', 'cobalt', 'meadow', 'atlas', 'zephyr', 'coral', 'frost']
    .filter((id) => id !== homeId);
  // Fixed bracket order (seeded by the session, not random per load).
  const semis = [
    { home: homeId, away: pool[0], homeScore: null, awayScore: null, done: false },
    { home: pool[1], away: pool[2], homeScore: null, awayScore: null, done: false },
  ];
  return {
    stage: 'semi', // semi | shop | final | champion | out
    semis,
    final: null,
    champion: null,
    coins: 0,
    upgrades: { boots: 0, strike: 0, lungs: 0, wall: 0, vision: 0 },
    played: 0,
  };
}

export function tournamentNextMatch(t) {
  if (t.stage === 'semi') return t.semis[0];
  if (t.stage === 'final' && t.final) return t.final;
  return null;
}

// Simulate a match the player does not take part in, from the two clubs'
// attack and defence numbers, so the other semi always has a winner.
function simulatePaperResult(homeId, awayId) {
  const a = teamById(homeId);
  const b = teamById(awayId);
  const sa = 1 + ((a.attack + a.speed) % 3);
  const sb = 1 + ((b.attack + b.defence) % 3);
  if (sa === sb) return { home: sa + 1, away: sb };
  return { home: sa, away: sb };
}

export function recordTournamentResult(t, matchState) {
  const m = tournamentNextMatch(t);
  if (!m) return;
  m.homeScore = matchState.scoreHome;
  m.awayScore = matchState.scoreAway;
  m.done = true;
  t.played++;
  const homeWon = matchState.scoreHome > matchState.scoreAway;
  const homeId = m.home;
  if (t.stage === 'semi') {
    // The other semi is decided on paper so the final has an opponent.
    const other = t.semis[1];
    if (!other.done) {
      const paper = simulatePaperResult(other.home, other.away);
      other.homeScore = paper.home;
      other.awayScore = paper.away;
      other.done = true;
    }
    if (homeWon) {
      const finalist = other.homeScore > other.awayScore ? other.home : other.away;
      t.final = { home: homeId, away: finalist, homeScore: null, awayScore: null, done: false };
      t.stage = 'shop';
    } else {
      t.stage = 'out';
    }
  } else if (t.stage === 'final') {
    if (homeWon) {
      t.champion = homeId;
      t.stage = 'champion';
    } else {
      t.stage = 'out';
    }
  }
}

export function buyUpgrade(t, id) {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return false;
  if (t.upgrades[id] >= def.max) return false;
  if (t.coins < def.cost) return false;
  t.coins -= def.cost;
  t.upgrades[id]++;
  return true;
}
