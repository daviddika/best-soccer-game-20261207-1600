// Striker Sunset — match engine, shootouts and tournaments.
// A match is 7-a-side, two halves of 90 clock seconds each. The clock runs
// in seconds; the display shows 45 minutes per half. Simple AI steers every
// player: chasers hunt the ball, the carrier dribbles upfield, keepers track
// the ball across their line, and everyone else drifts back to shape.

import { PITCH, CLUBS, FORMATIONS, DIFFICULTIES, WEATHER, UPGRADES, findTeamById, findDifficultyById, findWeatherById } from "./config.js";
import { createRng, clamp, dist, angleTo } from "./random.js";
import {
  createBall, createPlayer, getPlayerSpeed, movePlayer, tickCooldowns,
  separatePlayers, dribbleBall, updateBall, checkGoal, kickBall,
  findNearestPlayer, findBallCarrier,
} from "./physics.js";
import { createTactics, getMentality, getPressLine, getPushUp, tiredLegs } from "./tactics.js";

const HALF_LENGTH = 90;
const FULL_LENGTH = 180;

function resolveTeam(team) {
  if (!team) return CLUBS[0];
  if (typeof team === "string") return findTeamById(team);
  return team;
}

function placeSquad(team, side, formationName, upgrades) {
  const spots = FORMATIONS[formationName] || FORMATIONS["2-3-1"];
  return team.squad.map((entry, i) => {
    const spot = spots[i] || spots[0];
    const fx = side === "home" ? spot.x : 1 - spot.x;
    const px = PITCH.left + fx * (PITCH.right - PITCH.left);
    const py = PITCH.top + spot.y * (PITCH.bottom - PITCH.top);
    const player = createPlayer(side, entry, { x: spot.x, y: spot.y, px, py }, i, upgrades);
    player.homeX = fx;
    player.homeY = spot.y;
    return player;
  });
}

function emptyUpgrades() {
  return { boots: 0, strike: 0, lungs: 0, wall: 0, vision: 0 };
}

export function formBonus(teamOrSeed) {
  // A small rating adjustment, -2 to +2, from a team's name or a seed.
  const text = typeof teamOrSeed === "string" ? teamOrSeed : teamOrSeed?.name || "harbor";
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return (hash % 5) - 2;
}

export function createMatch(home, away, difficulty, weather, tactics, rng, upgrades, formation) {
  const homeTeam = resolveTeam(home);
  const awayTeam = resolveTeam(away);
  const diff = difficulty && typeof difficulty === "object" ? difficulty : findDifficultyById(difficulty);
  const wth = weather && typeof weather === "object" ? weather : findWeatherById(weather);
  const ups = { ...emptyUpgrades(), ...(upgrades || {}) };
  const tac = tactics || createTactics();
  const generator = rng || createRng(12345);
  const formationName = formation || "2-3-1";
  const homePlayers = placeSquad(homeTeam, "home", formationName, ups);
  const awayPlayers = placeSquad(awayTeam, "away", formationName, {});
  const ball = createBall();
  const state = {
    homeTeam,
    awayTeam,
    homePlayers,
    awayPlayers,
    players: [...homePlayers, ...awayPlayers],
    ball,
    clock: 0,
    half: 1,
    phase: "kickoff",
    scoreHome: 0,
    scoreAway: 0,
    stats: {
      shotsHome: 0,
      shotsAway: 0,
      passesHome: 0,
      passesAway: 0,
      tacklesHome: 0,
      tacklesAway: 0,
      goalsHome: 0,
      goalsAway: 0,
    },
    coins: 0,
    upgrades: ups,
    difficulty: diff,
    weather: wth,
    tactics: tac,
    rng: generator,
    log: [],
    crowd: 50,
    finished: false,
    lastScorer: null,
    lastScorerName: null,
    lastShooter: null,
    phaseTimer: 0,
    formation: formationName,
    kickoffTeam: "home",
  };
  addComment(state, "kickoff", `${homeTeam.name} vs ${awayTeam.name} — kickoff under the sunset.`);
  return state;
}
export const makeMatch = createMatch;

export function addComment(state, kind, text) {
  const line = text || kind;
  state.log.push({ clock: state.clock, minute: clockText(state), kind: kind || "note", text: line });
  if (state.log.length > 200) state.log.splice(0, state.log.length - 200);
  return line;
}
export const comment = addComment;

export function clockText(state) {
  const total = state.clock || 0;
  const minute = Math.floor(total / 2) + (state.half === 2 ? 45 : 0);
  const second = Math.floor(total % 2) * 30;
  const mm = String(clamp(minute, 0, 90)).padStart(2, "0");
  const ss = String(second).padStart(2, "0");
  return `${mm}:${ss}`;
}
export const formatClock = clockText;

// Kick the ball from the passer toward the receiver, with a wobble from the
// difficulty pass error, softened by the vision upgrade.
export function passBall(state, passer, receiver) {
  if (!passer || !receiver || !passer.hasBall) return false;
  const side = passer.team;
  const err = state.difficulty.passError * (1 - 0.08 * (state.upgrades.vision || 0));
  const angle = angleTo(passer.x, passer.y, receiver.x, receiver.y)
    + (state.rng.next() - 0.5) * 0.24 * err;
  const distance = dist(passer.x, passer.y, receiver.x, receiver.y);
  const power = clamp(distance * 3.2, 220, 640);
  passer.hasBall = false;
  state.ball.owner = null;
  state.ball.intended = receiver;
  state.ball.shot = false;
  kickBall(state.ball, passer.x, passer.y, angle, power, 0);
  state.ball.lastTouch = side;
  state.stats[side === 'home' ? 'passesHome' : 'passesAway'] += 1;
  passer.kickCooldown = 0.35;
  return true;
}
export const pass = passBall;

// Shoot toward the goal the passer attacks, with an aim error that the
// striker upgrade tightens. Marks the ball as a shot and records the shooter.
export function shootBall(state, shooter, power) {
  if (!shooter || !shooter.hasBall) return false;
  const side = shooter.team;
  const goalX = side === "home" ? PITCH.right : PITCH.left;
  const goalY = PITCH.centreY + (state.rng.next() - 0.5) * 70;
  const strike = state.upgrades.strike || 0;
  const aimErr = (state.rng.next() - 0.5) * 0.22 * (1 - 0.15 * strike);
  const angle = angleTo(shooter.x, shooter.y, goalX, goalY) + aimErr;
  const shotPower = (power || 620) * (1 + 0.08 * strike);
  shooter.hasBall = false;
  state.ball.owner = null;
  state.ball.shot = true;
  state.ball.intended = null;
  state.ball.flying = true;
  kickBall(state.ball, shooter.x, shooter.y, angle, shotPower, 40 + state.rng.next() * 60);
  state.ball.lastTouch = side;
  state.ball.saved = false;
  state.stats[side === 'home' ? 'shotsHome' : 'shotsAway'] += 1;
  state.lastShooter = shooter;
  shooter.kickCooldown = 0.5;
  return true;
}
export const shoot = shootBall;

// A tackle frees the ball with a small random scatter and counts the tackle.
export function stealBall(state, tackler, carrier) {
  if (!tackler || !carrier || !carrier.hasBall) return false;
  if (tackler.tackleCooldown > 0) return false;
  if (dist(tackler.x, tackler.y, carrier.x, carrier.y) > 34) return false;
  carrier.hasBall = false;
  state.ball.owner = null;
  state.ball.intended = null;
  state.ball.shot = false;
  const scatter = angleTo(carrier.x, carrier.y, tackler.x, tackler.y)
    + (state.rng.next() - 0.5) * 1.2;
  kickBall(state.ball, carrier.x, carrier.y, scatter, 120 + state.rng.next() * 120, 10);
  state.ball.lastTouch = tackler.team;
  state.stats[tackler.team === 'home' ? 'tacklesHome' : 'tacklesAway'] += 1;
  tackler.tackleCooldown = 1.2;
  tackler.kickCooldown = 0.3;
  addComment(state, "tackle", `${tackler.name} wins it back with a clean tackle.`);
  return true;
}
export const steal = stealBall;
export const tackle = stealBall;

// A loose low ball within 15 pixels of a player moving under 620 px/s is
// trapped — unless it was a pass meant for a same-side teammate who is not
// this player.
export function pickupBall(state, player) {
  const ball = state.ball;
  if (ball.owner || ball.z > 24) return false;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed >= 620) return false;
  if (dist(player.x, player.y, ball.x, ball.y) > 15) return false;
  if (ball.intended && ball.intended !== player && ball.intended.team === player.team) return false;
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.shot = false;
  ball.intended = null;
  player.hasBall = true;
  ball.lastTouch = player.team;
  return true;
}
export const pickup = pickupBall;

function resetKickoff(state, scoringTeam) {
  state.ball = createBall();
  state.ball.lastTouch = scoringTeam === "home" ? "away" : "home";
  for (const p of state.players) {
    p.hasBall = false;
    p.x = PITCH.left + p.homeX * (PITCH.right - PITCH.left);
    p.y = PITCH.top + p.homeY * (PITCH.bottom - PITCH.top);
    p.vx = 0;
    p.vy = 0;
    p.dive = 0;
  }
  const kickoffSide = scoringTeam === "home" ? "away" : "home";
  const taker = state.players.find((p) => p.team === kickoffSide && p.pos === "MF")
    || state.players.find((p) => p.team === kickoffSide);
  if (taker) {
    taker.x = PITCH.centreX - (kickoffSide === "home" ? 24 : -24);
    taker.y = PITCH.centreY;
    taker.hasBall = true;
    state.ball.owner = taker;
    dribbleBall(state.ball, taker, 0);
  }
  state.phase = "kickoff";
  state.phaseTimer = 1.2;
}

function handleGoal(state, scoringTeam) {
  const scorer = state.ball.lastTouch === scoringTeam
    ? findBallCarrier(state.players) : null;
  const shooter = state.lastShooter;
  const name = shooter?.name || scorer?.name || "Unknown";
  if (scoringTeam === "home") {
    state.scoreHome += 1;
    state.stats.goalsHome += 1;
  } else {
    state.scoreAway += 1;
    state.stats.goalsAway += 1;
  }
  state.coins += 10;
  state.lastScorer = shooter || scorer;
  state.lastScorerName = name;
  state.crowd = clamp(state.crowd + 25, 0, 100);
  addComment(state, "goal", `GOAL! ${name} scores for ${scoringTeam === "home" ? state.homeTeam.name : state.awayTeam.name}! ${state.scoreHome}-${state.scoreAway}`);
  state.ball.scored = true;
  state.phase = "goal";
  state.phaseTimer = 2.5;
  state._pendingKickoff = scoringTeam;
}

function aiStep(state, dt) {
  const ball = state.ball;
  const carrier = findBallCarrier(state.players);
  const mentality = getMentality(state.tactics);
  const pushUp = getPushUp(state.tactics);
  const pressLine = getPressLine(state.tactics);
  const aiSpeed = state.difficulty.aiSpeed;

  for (const p of state.players) {
    // The human-driven player is steered by the app (driveControlled), not
    // by the match AI — otherwise the two fight over the same player.
    if (p === state.controlled) continue;
    if (p.pos === "GK") {
      // Keepers shuffle across their line tracking the ball.
      const guardX = p.team === "home"
        ? PITCH.left + 26 : PITCH.right - 26;
      const targetY = clamp(ball.y, PITCH.goalTop + 20, PITCH.goalBottom - 20);
      const dy = targetY - p.y;
      movePlayer(p, guardX - p.x, dy, dt, false);
      p.x = guardX;
      // Dive at a fast incoming shot.
      if (ball.shot && ball.lastTouch !== p.team && !ball.owner) {
        const closing = p.team === "home" ? ball.vx < -260 : ball.vx > 260;
        const nearGoal = p.team === "home"
          ? ball.x < PITCH.left + 220 : ball.x > PITCH.right - 220;
        if (closing && nearGoal && p.dive <= 0 && p.kickCooldown <= 0) {
          const wall = p.team === "home" ? (state.upgrades.wall || 0) : 0;
          const react = state.difficulty.keeperReaction * (1 - 0.12 * wall);
          if (state.rng.next() < 0.55 * react) {
            p.dive = 0.55;
            p.diveDir = ball.y > p.y ? 1 : -1;
            p.y = clamp(p.y + p.diveDir * (60 + 18 * wall), PITCH.goalTop, PITCH.goalBottom);
            if (Math.abs(ball.y - p.y) < 42) {
              ball.saved = true;
              ball.shot = false;
              ball.vx = -ball.vx * 0.35;
              ball.vy = (state.rng.next() - 0.5) * 300;
              ball.vz = 120;
              addComment(state, "save", `${p.name} makes a superb save!`);
            }
          }
        }
      }
      tickCooldowns(p, dt);
      continue;
    }

    const isCarrier = carrier === p;
    const homeBaseX = PITCH.left + p.homeX * (PITCH.right - PITCH.left);
    const homeBaseY = PITCH.top + p.homeY * (PITCH.bottom - PITCH.top);
    let tx = homeBaseX + (p.team === "home" ? pushUp : -pushUp);
    let ty = homeBaseY;
    let sprint = false;

    if (isCarrier) {
      // Carry upfield, then shoot close in or pass when crowded.
      const goalX = p.team === "home" ? PITCH.right : PITCH.left;
      tx = goalX;
      ty = PITCH.centreY + (p.index % 2 === 0 ? -30 : 30);
      sprint = true;
      const goalDist = Math.abs(goalX - p.x);
      if (goalDist < 260 && p.kickCooldown <= 0) {
        shootBall(state, p, 640);
      } else if (goalDist < 420 && state.rng.next() < 0.02) {
        const mate = state.players
          .filter((q) => q.team === p.team && q !== p && q.pos !== "GK")
          .sort((a, b) => dist(a.x, a.y, goalX, PITCH.centreY) - dist(b.x, b.y, goalX, PITCH.centreY))[0];
        if (mate) passBall(state, p, mate);
      }
    } else if (!carrier) {
      // Loose ball: the nearest outfield player on each side chases it.
      const nearest = findNearestPlayer(
        state.players.filter((q) => q.team === p.team && q.pos !== "GK"),
        ball.x, ball.y,
      );
      if (nearest === p) {
        tx = ball.x;
        ty = ball.y;
        sprint = true;
      }
    } else if (carrier.team !== p.team) {
      // Defending: press the carrier once it crosses our press line.
      const carrierX = carrier.x / PITCH.width;
      const shouldPress = p.team === "home" ? carrierX > pressLine : carrierX < 1 - pressLine;
      const nearest = findNearestPlayer(
        state.players.filter((q) => q.team === p.team && q.pos !== "GK"),
        carrier.x, carrier.y,
      );
      if (shouldPress && nearest === p) {
        tx = carrier.x;
        ty = carrier.y;
        sprint = true;
        if (dist(p.x, p.y, carrier.x, carrier.y) < 30) stealBall(state, p, carrier);
      }
    } else {
      // Attacking support: drift into space ahead of the carrier.
      tx = homeBaseX + (p.team === "home" ? 60 : -60);
      ty = homeBaseY;
    }

    const dx = tx - p.x;
    const dy = ty - p.y;
    const step = sprint ? dt * aiSpeed : dt;
    // Away AI speed scales with difficulty; home players run at base pace.
    if (p.team === "away") movePlayer(p, dx, dy, step, sprint);
    else movePlayer(p, dx, dy, dt, sprint);
  }
}

// One frame of match simulation.
export function updateMatch(state, dt) {
  if (state.finished) return state;
  const step = dt || 1 / 60;
  if (state.phase === "kickoff") {
    state.phaseTimer -= step;
    if (state.phaseTimer <= 0) state.phase = "play";
    return state;
  }
  if (state.phase === "goal") {
    state.phaseTimer -= step;
    if (state.phaseTimer <= 0) resetKickoff(state, state._pendingKickoff || "home");
    return state;
  }
  if (state.phase === "halftime") {
    state.phaseTimer -= step;
    if (state.phaseTimer <= 0) {
      state.half = 2;
      // The clock is per-half (0..90 each half), matching clockText, so
      // reset it for the second half.
      state.clock = 0;
      state.phase = "kickoff";
      state.phaseTimer = 1.2;
      resetKickoff(state, "away");
      addComment(state, "kickoff", "Second half underway!");
    }
    return state;
  }
  if (state.phase !== "play") state.phase = "play";

  state.clock += step;
  const prevX = state.ball.x;
  const carrier = findBallCarrier(state.players);
  if (carrier && state.ball.owner === carrier) {
    dribbleBall(state.ball, carrier, step);
  } else {
    updateBall(state.ball, step, state.weather);
  }
  aiStep(state, step);
  separatePlayers(state.players);
  if (!state.ball.owner) {
    for (const p of state.players) {
      if (pickupBall(state, p)) break;
    }
  }
  const goal = checkGoal(state.ball, prevX);
  if (goal === "home" || goal === "away") {
    handleGoal(state, goal);
  } else if (goal === "post") {
    state.ball.vx = -state.ball.vx * 0.5;
    addComment(state, "note", "Off the woodwork! So close!");
  }

  if (state.phase === "play" && state.clock >= HALF_LENGTH && state.half === 1) {
    state.half = 1;
    state.phase = "halftime";
    state.phaseTimer = 3;
    if (state.tactics.autoSubs) tiredLegs(state.tactics, state.homePlayers);
    addComment(state, "note", `Half-time: ${state.homeTeam.short} ${state.scoreHome}-${state.scoreAway} ${state.awayTeam.short}`);
    return state;
  }
  if (state.phase === "play" && state.clock >= HALF_LENGTH && state.half === 2) {
    state.phase = "fulltime";
    state.finished = true;
    state.clock = HALF_LENGTH;
    const result = state.scoreHome > state.scoreAway ? "win"
      : state.scoreHome < state.scoreAway ? "loss" : "draw";
    state.coins += result === "win" ? 50 : result === "draw" ? 25 : 0;
    addComment(state, "note", `Full-time: ${state.homeTeam.short} ${state.scoreHome}-${state.scoreAway} ${state.awayTeam.short}`);
  }
  return state;
}
export const update = updateMatch;
export const tickMatch = updateMatch;

// ---- Penalty shootout: five rounds plus sudden death. ----
export function createShootout(home, away, rng) {
  return {
    homeTeam: resolveTeam(home),
    awayTeam: resolveTeam(away),
    ball: createBall(),
    round: 1,
    turn: "home",
    kicksHome: 0,
    kicksAway: 0,
    goalsHome: 0,
    goalsAway: 0,
    phase: "aim",
    finished: false,
    winner: null,
    kickerName: null,
    keeperY: PITCH.centreY,
    keeperDive: 0,
    keeperDiveDir: 0,
    aimX: PITCH.right,
    aimY: PITCH.centreY,
    lastOutcome: null,
    log: [],
    rng: rng || createRng(777),
  };
}
export const makeShootout = createShootout;

export function shootoutKick(shootout, aimY) {
  if (shootout.finished) return shootout;
  const side = shootout.turn;
  const kicker = (side === "home" ? shootout.homeTeam : shootout.awayTeam)
    .squad.find((s) => s.pos === "FW") || { name: "Striker" };
  shootout.kickerName = kicker.name;
  const targetY = aimY !== undefined ? aimY : PITCH.centreY + (shootout.rng.next() - 0.5) * 90;
  shootout.aimX = side === "home" ? PITCH.right : PITCH.left;
  shootout.aimY = clamp(targetY, PITCH.goalTop + 8, PITCH.goalBottom - 8);
  // Keeper guesses a side; a save needs the dive to land near the aim.
  const diveDir = shootout.rng.next() < 0.5 ? -1 : 1;
  shootout.keeperDiveDir = diveDir;
  shootout.keeperDive = 0.5;
  shootout.keeperY = clamp(
    PITCH.centreY + diveDir * (50 + shootout.rng.next() * 40),
    PITCH.goalTop, PITCH.goalBottom,
  );
  const saved = Math.abs(shootout.keeperY - shootout.aimY) < 34 && shootout.rng.next() < 0.8;
  const scored = !saved;
  if (side === "home") {
    shootout.kicksHome += 1;
    if (scored) shootout.goalsHome += 1;
  } else {
    shootout.kicksAway += 1;
    if (scored) shootout.goalsAway += 1;
  }
  shootout.lastOutcome = scored ? "goal" : "save";
  shootout.log.push(`${kicker.name} (${side}) — ${scored ? "SCORES" : "SAVED"} — ${shootout.goalsHome}-${shootout.goalsAway}`);
  shootout.phase = scored ? "goal" : "save";
  // Decide the winner: after five rounds each, or in sudden death.
  const total = shootout.kicksHome + shootout.kicksAway;
  const inSuddenDeath = shootout.round > 5;
  let winner = null;
  if (shootout.kicksHome === 5 && shootout.kicksAway === 5 && !inSuddenDeath) {
    if (shootout.goalsHome !== shootout.goalsAway) {
      winner = shootout.goalsHome > shootout.goalsAway ? "home" : "away";
    }
  } else if (inSuddenDeath && shootout.kicksHome === shootout.kicksAway && shootout.kicksHome > 5) {
    if (shootout.goalsHome !== shootout.goalsAway) {
      winner = shootout.goalsHome > shootout.goalsAway ? "home" : "away";
    }
  } else if (!inSuddenDeath && shootout.kicksHome >= 3 && shootout.kicksAway >= 3) {
    // Mathematically decided early.
    const homeLeft = 5 - shootout.kicksHome;
    const awayLeft = 5 - shootout.kicksAway;
    if (shootout.goalsHome > shootout.goalsAway + awayLeft) winner = "home";
    if (shootout.goalsAway > shootout.goalsHome + homeLeft) winner = "away";
  }
  if (winner) {
    shootout.finished = true;
    shootout.winner = winner;
    shootout.phase = "finished";
    shootout.log.push(`${winner === "home" ? shootout.homeTeam.name : shootout.awayTeam.name} win the shootout ${shootout.goalsHome}-${shootout.goalsAway}!`);
  } else {
    shootout.turn = side === "home" ? "away" : "home";
    if (shootout.turn === "home") shootout.round += 1;
  }
  return shootout;
}
export const kickShootout = shootoutKick;

export function updateShootout(shootout, dt) {
  if (shootout.keeperDive > 0) {
    shootout.keeperDive = Math.max(0, shootout.keeperDive - (dt || 1 / 60));
  }
  if (!shootout.finished && shootout.phase !== "aim") shootout.phase = "aim";
  return shootout;
}

// ---- Tournament: four clubs, two semi-finals, a shop, then the final. ----
export function createTournament(clubIds, rng) {
  const ids = clubIds && clubIds.length >= 4 ? clubIds.slice(0, 4)
    : ["harbor", "ember", "cobalt", "meadow"];
  const clubs = ids.map((id) => findTeamById(id));
  const generator = rng || createRng(4242);
  return {
    clubs,
    semis: [
      { home: clubs[0], away: clubs[1], homeScore: null, awayScore: null, played: false },
      { home: clubs[2], away: clubs[3], homeScore: null, awayScore: null, played: false },
    ],
    final: { home: null, away: null, homeScore: null, awayScore: null, played: false },
    stage: "semi",
    champion: null,
    coins: 100,
    upgrades: emptyUpgrades(),
    rng: generator,
    log: [`Harbor Lights Cup begins — ${clubs.map((c) => c.name).join(", ")}.`],
  };
}
export const makeTournament = createTournament;

export function nextTournamentMatch(tournament) {
  if (tournament.stage === "semi") {
    return tournament.semis.find((m) => !m.played) || null;
  }
  if (tournament.stage === "final") {
    return tournament.final.played ? null : tournament.final;
  }
  return null;
}
export const advanceTournament = nextTournamentMatch;

function tournamentWinner(match) {
  if (match.homeScore > match.awayScore) return match.home;
  if (match.awayScore > match.homeScore) return match.away;
  return match.home;
}

export function recordTournamentResult(tournament, a, b) {
  // Accepts (tournament, { homeScore, awayScore }) or (tournament, homeScore, awayScore).
  let homeScore;
  let awayScore;
  if (a && typeof a === "object") {
    homeScore = a.homeScore;
    awayScore = a.awayScore;
  } else {
    homeScore = a;
    awayScore = b;
  }
  let match = null;
  if (tournament.stage === "semi") {
    match = tournament.semis.find((m) => !m.played);
  } else if (tournament.stage === "final") {
    match = tournament.final;
  }
  if (!match) return null;
  match.homeScore = homeScore;
  match.awayScore = awayScore;
  match.played = true;
  const harborInvolved = match.home.id === "harbor" || match.away.id === "harbor";
  if (harborInvolved) {
    const harborGoals = match.home.id === "harbor" ? homeScore : awayScore;
    const otherGoals = match.home.id === "harbor" ? awayScore : homeScore;
    tournament.coins += harborGoals * 10;
    if (harborGoals > otherGoals) tournament.coins += 50;
    else if (harborGoals === otherGoals) tournament.coins += 25;
  }
  tournament.log.push(`${match.home.name} ${homeScore}-${awayScore} ${match.away.name}`);
  if (tournament.stage === "semi" && tournament.semis.every((m) => m.played)) {
    tournament.final.home = tournamentWinner(tournament.semis[0]);
    tournament.final.away = tournamentWinner(tournament.semis[1]);
    tournament.stage = "shop";
    tournament.log.push(`Final set: ${tournament.final.home.name} vs ${tournament.final.away.name}. Shop open!`);
  } else if (tournament.stage === "final") {
    tournament.champion = tournamentWinner(match);
    tournament.stage = "champion";
    tournament.log.push(`${tournament.champion.name} lift the Harbor Lights Cup!`);
  }
  return match;
}

// Spend coins on an upgrade. Caps at level 3; returns true on success.
export function buyUpgrade(state, upgradeId) {
  const def = UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return false;
  const upgrades = state.upgrades || emptyUpgrades();
  const current = upgrades[upgradeId] || 0;
  if (current >= (def.max || 3)) return false;
  if ((state.coins || 0) < def.cost) return false;
  state.coins -= def.cost;
  upgrades[upgradeId] = current + 1;
  state.upgrades = upgrades;
  if (state.log) state.log.push({ clock: state.clock || 0, minute: "00:00", kind: "shop", text: `Bought ${def.name} level ${upgrades[upgradeId]} for ${def.cost} coins.` });
  return true;
}
export const purchaseUpgrade = buyUpgrade;
