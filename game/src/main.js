// main.js — the wiring. The game loop, the screens (title, match,
// shootout, tournament, shop, full time, champion, help, pause, drill
// select and drill), player control (keyboard + mouse), particles, crowd
// reactions and the staged screenshot states. The rules live in match.js,
// the drawing in render.js, the brains in ai.js.

import { PITCH, TEAMS, FORMATION_NAMES, DIFFICULTIES, WEATHER, HELP_LINES, MENU_TIPS, UPGRADES, teamById, difficultyById, weatherById } from './config.js';
import { makeRng, clamp } from './random.js';
import { createAudio } from './audio.js';
import { createInput, hitRect, buttonRow } from './input.js';
import { createMatchState, createShootout, shootoutKick, updateShootout, updateMatch, passBall, shootBall, stealBall, clockText, comment, createTournament, tournamentNextMatch, recordTournamentResult, buyUpgrade } from './match.js';
import { bestPassTarget, pickControlled, updateKeeper, updateOutfieldAI } from './ai.js';
import { dribbleBall, movePlayer, nearestPlayer, PLAYER_RADIUS } from './physics.js';
import { createDrill, drillStart, drillShoot, drillPass, updateDrill, DRILLS } from './drills.js';
import { createTactics, cycleMentality, cyclePressing, applyTiredLegsRule, tacticsSummary, teamTalk, tacticsVerdict } from './tactics.js';
import { buildReport, createFormBook, recordPlayerGame, seasonSummary } from './report.js';
import { PLAYER_BIOS, CLUB_HISTORIES, CUP_STORY } from './lore.js';
import { headToHeadLine, ON_THIS_DAY } from './archive.js';
import * as R from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const audio = createAudio();
const input = createInput(canvas);

const app = {
  state: {
    screen: 'title', // title | match | shootout | tournament | shop | fulltime | champion | help | pause | drillSelect | drill
    prevScreen: 'title',
    match: null,
    shootout: null,
    tournament: null,
    drill: null,
    drillId: 'shooting',
    tactics: null,
    formBook: null,
    report: null,
    controlled: null,
    crowd: { excitement: 0, wave: -1 },
    wear: [],
    particles: [],
    chant: null,
    chantTimer: 0,
    tip: MENU_TIPS[0],
    chargePower: 0,
    charging: false,
    chargeTime: 0,
    lungeTimer: 0,
    anthemPlayed: false,
  },
  settings: {
    homeId: 'harbor',
    awayId: 'ember',
    formation: '2-3-1',
    difficulty: 'pro',
    weather: 'clear',
    mode: 'match',
  },
  time: 0,
  frame: 0,
  shotReady: false,
};

// ------------------------------------------------------------ app methods --

app.startMatch = function startMatch(opts) {
  const difficulty = difficultyById(opts.difficulty || app.settings.difficulty);
  const weather = weatherById(opts.weather || app.settings.weather);
  const t = app.state.tournament;
  const coins = t ? t.coins : 0;
  const upgrades = t ? t.upgrades : { boots: 0, strike: 0, lungs: 0, wall: 0, vision: 0 };
  app.state.tactics = createTactics();
  if (!app.state.formBook) {
    const home = teamById(opts.homeId || app.settings.homeId);
    app.state.formBook = createFormBook(home.squad);
  }
  const m = createMatchState({
    homeId: opts.homeId || app.settings.homeId,
    awayId: opts.awayId || app.settings.awayId,
    formation: opts.formation || app.settings.formation,
    difficulty,
    weather,
    mode: opts.mode || 'match',
    seed: opts.seed || Math.floor(Math.random() * 100000),
    coins,
    upgrades,
    formBook: app.state.formBook,
    tournament: t,
    onEvent: (type, data) => app.onMatchEvent(type, data),
    onGoal: (team, scorer) => app.onGoal(team, scorer),
    onFullTime: (result) => app.onFullTime(result),
    onWhistle: (kind) => {
      if (kind === 'kickoff' || kind === 'fulltime') audio.whistle(kind === 'fulltime');
      if (kind === 'halftime') audio.halftimeJingle();
    },
  });
  app.state.match = m;
  app.state.shootout = null;
  app.state.screen = 'match';
  app.state.controlled = m.homePlayers[6];
  app.state.crowd.excitement = 0.3;
  comment(m, m.rng.pick([
    'And we are underway at the Harbor Lights Arena!',
    'The referee blows the whistle — {home} against {away} is on!',
    'A full house tonight, and the ball is rolling.',
  ]));
  return m;
};

app.startShootout = function startShootout(opts) {
  const s = createShootout({
    homeId: opts.homeId || app.settings.homeId,
    awayId: opts.awayId || app.settings.awayId,
    difficulty: difficultyById(opts.difficulty || app.settings.difficulty),
    weather: weatherById(opts.weather || app.settings.weather),
    seed: opts.seed || Math.floor(Math.random() * 100000),
    onEvent: (type, data) => app.onShootoutEvent(type, data),
  });
  app.state.shootout = s;
  app.state.match = null;
  app.state.screen = 'shootout';
  app.state.crowd.excitement = 0.5;
  s.log.unshift('Penalties! Five kicks each, and the pressure is on.');
  return s;
};

app.startTournament = function startTournament() {
  const t = createTournament(app.settings.homeId);
  app.state.tournament = t;
  app.state.screen = 'tournament';
  return t;
};

app.onMatchEvent = function onMatchEvent(type, data) {
  if (type === 'pass') audio.pass();
  if (type === 'shoot') audio.kick(data.power / 600);
  if (type === 'tackle') {
    audio.kick(0.3);
    const m = app.state.match;
    if (m) comment(m, m.rng.pick(['A crunching tackle wins it back cleanly.', 'Strong challenge — the ball is loose again.']));
  }
  if (type === 'post') audio.post();
  if (type === 'save') audio.save();
  if (type === 'halftime') app.state.crowd.excitement = 0.25;
};

app.onGoal = function onGoal(team, scorer) {
  const m = app.state.match;
  audio.goalCheer();
  app.state.crowd.excitement = 1;
  app.state.crowd.wave = 0;
  const gx = team === 'home' ? PITCH.right - 40 : PITCH.left + 40;
  app.spawnCelebration(gx, PITCH.centerY);
  // The pitch remembers: boot marks where the goal was scored.
  for (let i = 0; i < 6; i++) {
    app.state.wear.push({
      x: gx + (Math.random() - 0.5) * 120,
      y: PITCH.centerY + (Math.random() - 0.5) * 90,
      r: 4 + Math.random() * 7,
      rot: Math.random() * Math.PI,
    });
  }
  if (m) m.lastScorerName = scorer;
  app.state.chant = 'GOAL! ' + (team === 'home' ? m.homeTeam.name : m.awayTeam.name);
  app.state.chantTimer = 3;
};

app.onShootoutEvent = function onShootoutEvent(type) {
  if (type === 'shoot') audio.kick(0.8);
  if (type === 'goal') {
    audio.goalCheer();
    app.state.crowd.excitement = 1;
    app.state.crowd.wave = 0;
    app.spawnCelebration(PITCH.right - 60, PITCH.centerY);
  }
  if (type === 'save') audio.save();
  if (type === 'miss') audio.denied();
  if (type === 'shootoutEnd') {
    const s = app.state.shootout;
    if (s && s.winner === 'home') audio.coin();
  }
};

app.onFullTime = function onFullTime(result) {
  const m = app.state.match;
  const t = app.state.tournament;
  // The story of the game: a newspaper report and the man of the match.
  app.state.report = buildReport(m, app.state.tactics);
  if (app.state.formBook) recordPlayerGame(app.state.formBook, m);
  // Tired legs are dealt with at the next kickoff, not at full time.
  if (t && m) {
    t.coins = m.coins;
    recordTournamentResult(t, m);
    if (t.stage === 'shop') app.state.screen = 'shop';
    else if (t.stage === 'champion') {
      app.state.screen = 'champion';
      if (!app.state.anthemPlayed) {
        app.state.anthemPlayed = true;
        audio.anthem();
      }
    }
    else if (t.stage === 'out') app.state.screen = 'fulltime';
    else app.state.screen = 'fulltime';
  } else {
    app.state.screen = 'fulltime';
  }
};

app.startDrill = function startDrill(id) {
  const rng = makeRng(Math.floor(Math.random() * 100000));
  const d = createDrill(id, rng);
  app.state.drill = d;
  app.state.drillId = id;
  app.state.screen = 'drill';
  drillStart(d);
  return d;
};

app.spawnCelebration = function spawnCelebration(x, y) {
  const colors = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7b731', '#a55eea', '#ffffff', '#37d67a'];
  const rng = makeRng(Math.floor(Math.random() * 100000));
  for (let i = 0; i < 140; i++) {
    app.state.particles.push({
      x: x + rng.range(-40, 40),
      y: y + rng.range(-40, 40),
      vx: rng.range(-160, 160),
      vy: rng.range(-260, -40),
      size: rng.range(3, 7),
      color: colors[Math.floor(rng.range(0, colors.length))],
      life: rng.range(2.2, 3.4),
      maxLife: 3.4,
    });
  }
};

// ------------------------------------------------------------- menu data --

function titleButtons() {
  return buttonRow(640, 248, ['Full Match', 'Penalty Shootout', 'Tournament', 'Practice'], 200, 56, 14);
}

function settingRows() {
  // Clickable rows under the mode buttons: difficulty / weather / formation.
  const d = difficultyById(app.settings.difficulty);
  const w = weatherById(app.settings.weather);
  return [
    { x: 290, y: 330, w: 220, h: 44, label: `Difficulty: ${d.label}`, key: 'difficulty' },
    { x: 530, y: 330, w: 220, h: 44, label: `Weather: ${w.label}`, key: 'weather' },
    { x: 770, y: 330, w: 220, h: 44, label: `Formation: ${app.settings.formation}`, key: 'formation' },
  ];
}

function cycleSetting(key) {
  if (key === 'difficulty') {
    const i = DIFFICULTIES.findIndex((d) => d.id === app.settings.difficulty);
    app.settings.difficulty = DIFFICULTIES[(i + 1) % DIFFICULTIES.length].id;
  } else if (key === 'weather') {
    const i = WEATHER.findIndex((w) => w.id === app.settings.weather);
    app.settings.weather = WEATHER[(i + 1) % WEATHER.length].id;
  } else if (key === 'formation') {
    const i = FORMATION_NAMES.indexOf(app.settings.formation);
    app.settings.formation = FORMATION_NAMES[(i + 1) % FORMATION_NAMES.length];
  }
  audio.click();
}

// ------------------------------------------------------------ match input --

function controlledPlayer() {
  const m = app.state.match;
  if (!m) return null;
  // The ball carrier is always yours: after a pass, control snaps to the
  // receiver instead of staying with the passer.
  const carrier = m.homePlayers.find((p) => p.hasBall);
  if (carrier) return carrier;
  if (app.state.controlled && app.state.controlled.team === 'home' && app.state.controlled.pos !== 'GK') {
    return app.state.controlled;
  }
  return pickControlled(m.players, 'home', m.ball);
}

function passTowardPoint(m, from, tx, ty) {
  // Click-to-pass: the teammate nearest the clicked point receives the ball;
  // if nobody is near, the ball is played into space at that spot.
  const mates = m.homePlayers.filter((p) => p !== from && p.pos !== 'GK');
  let best = null;
  let bestD = Infinity;
  for (const p of mates) {
    const d = Math.hypot(p.x - tx, p.y - ty);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && bestD < 170) {
    passBall(m, from, best);
  } else {
    from.hasBall = false;
    from.kickCooldown = 0.4;
    const ang = Math.atan2(ty - from.y, tx - from.x);
    const d = Math.hypot(tx - from.x, ty - from.y);
    const ball = m.ball;
    ball.owner = null;
    const speed = clamp(300 + d * 1.1, 300, 540);
    ball.vx = Math.cos(ang) * speed;
    ball.vy = Math.sin(ang) * speed;
    ball.vz = 0;
    ball.x = from.x + Math.cos(ang) * 14;
    ball.y = from.y + Math.sin(ang) * 14;
    ball.lastTouch = 'home';
    m.stats.passesHome++;
    audio.pass();
  }
}

function updateMatchInput(dt) {
  const m = app.state.match;
  if (!m || m.phase !== 'play') return;
  const p = controlledPlayer();
  if (!p) return;
  app.state.controlled = p;
  const mv = input.moveVector();
  const sprint = input.sprintHeld();
  const speedScale = app.state.charging ? 0.45 : 1;
  if (mv.active) {
    movePlayer(p, mv.dx, mv.dy, dt, sprint);
    if (speedScale < 1) {
      p.vx *= speedScale;
      p.vy *= speedScale;
    }
    if (p.hasBall) dribbleBall(m.ball, p);
  } else {
    p.vx *= 0.85;
    p.vy *= 0.85;
    if (p.hasBall) dribbleBall(m.ball, p);
  }

  // Tactics: N cycles mentality, B cycles pressing.
  if (input.wasPressed('n') && app.state.tactics) {
    const mt = cycleMentality(app.state.tactics);
    comment(m, `Mentality: ${mt.label} — ${mt.blurb}`);
    audio.tick();
  }
  if (input.wasPressed('b') && app.state.tactics) {
    const pr = cyclePressing(app.state.tactics);
    comment(m, `Pressing: ${pr.label} — ${pr.blurb}`);
    audio.tick();
  }

  // Tackle lunge.
  if (input.wasPressed('z') && !p.hasBall && p.tackleCooldown <= 0) {
    p.tackleCooldown = 1.2;
    const carrier = m.players.find((q) => q.hasBall && q.team !== 'home');
    if (carrier && Math.hypot(carrier.x - p.x, carrier.y - p.y) < 46) {
      stealBall(m, p, carrier);
      audio.kick(0.4);
    } else {
      // A lunge that misses still moves you forward.
      const ang = p.facing;
      p.x = clamp(p.x + Math.cos(ang) * 26, PITCH.left - 14, PITCH.right + 14);
      p.y = clamp(p.y + Math.sin(ang) * 26, PITCH.top - 6, PITCH.bottom + 6);
    }
  }

  // Switch control.
  if (input.wasPressed('Tab')) {
    const outfield = m.homePlayers.filter((q) => q.pos !== 'GK');
    const i = outfield.indexOf(p);
    app.state.controlled = outfield[(i + 1) % outfield.length];
    audio.click();
  }

  if (p.hasBall) {
    // Pass: X to the best teammate ahead, C for a through ball, click to aim.
    if (input.wasPressed('x')) {
      const target = bestPassTarget(p, m.players, m.rng);
      if (target) passBall(m, p, target);
    }
    if (input.wasPressed('c')) {
      const target = bestPassTarget(p, m.players, m.rng);
      if (target) {
        const fwd = p.team === 'home' ? 70 : -70;
        const tx = clamp(target.x + fwd, PITCH.left, PITCH.right);
        const ty = clamp(target.y, PITCH.top, PITCH.bottom);
        p.hasBall = false;
        p.kickCooldown = 0.4;
        const ball = m.ball;
        ball.owner = null;
        const ang = Math.atan2(ty - p.y, tx - p.x);
        const d = Math.hypot(tx - p.x, ty - p.y);
        ball.vx = Math.cos(ang) * clamp(340 + d, 340, 560);
        ball.vy = Math.sin(ang) * clamp(340 + d, 340, 560);
        ball.x = p.x + Math.cos(ang) * 14;
        ball.y = p.y + Math.sin(ang) * 14;
        ball.lastTouch = 'home';
        ball.intended = target;
        m.stats.passesHome++;
        audio.pass();
      }
    }
    // Shoot: hold SPACE to charge, release to shoot toward the goal.
    if (input.held(' ')) {
      if (!app.state.charging) {
        app.state.charging = true;
        app.state.chargeTime = 0;
      }
      app.state.chargeTime += dt;
      app.state.chargePower = clamp(app.state.chargeTime / 0.9, 0.15, 1);
    } else if (app.state.charging) {
      const power = app.state.chargePower;
      app.state.charging = false;
      app.state.chargePower = 0;
      const goalX = PITCH.right;
      const aimY = PITCH.centerY + (mv.dy || 0) * 70 + (input.mouse.y - PITCH.centerY) * 0.12;
      const ang = Math.atan2(clamp(aimY, PITCH.goalTop + 8, PITCH.goalBottom - 8) - p.y, goalX - p.x);
      shootBall(m, p, ang, 380 + power * 320, 40 + power * 160);
    }
    // Click-to-pass on the pitch.
    const click = input.consumeClick();
    if (click && click.y > 84 && click.y < 396) {
      passTowardPoint(m, p, click.x, click.y);
    }
  } else {
    // Without the ball, a click still does something: call for it.
    const click = input.consumeClick();
    if (click) {
      // Clicking near the ball carrier switches control to the chaser.
      const near = nearestPlayer(m.homePlayers, click.x, click.y);
      if (near && near.pos !== 'GK') app.state.controlled = near;
    }
    if (input.wasPressed(' ')) {
      // A first-time shot attempt without the ball does nothing — safe.
    }
  }
}

// ------------------------------------------------------------- AI update --

function updateAI(dt) {
  const m = app.state.match;
  if (!m) return;
  const controlled = controlledPlayer();
  for (const p of m.players) {
    if (p.pos === 'GK') {
      updateKeeper(p, m.ball, dt, m.difficulty, m.upgrades);
      continue;
    }
    if (p === controlled) continue;
    // The user's team also needs brains: teammates run, press and pass.
    updateOutfieldAI(p, {
      ball: m.ball,
      players: m.players,
      difficulty: p.team === 'away' ? m.difficulty : {
        aiSpeed: 0.95, aiReact: 0.75, keeperSkill: m.difficulty.keeperSkill,
        passError: 0.08, tackle: 0.6,
      },
      rng: m.rng,
      events: m.events,
      stealBall: (thief, carrier) => stealBall(m, thief, carrier),
      passBall: (from, to) => passBall(m, from, to),
      shoot: (from, ang, power, lift) => shootBall(m, from, ang, power, lift),
    }, dt);
    if (p.hasBall) dribbleBall(m.ball, p);
  }
}

// ---------------------------------------------------------- shootout input --

function updateShootoutInput(dt) {
  const s = app.state.shootout;
  if (!s || s.finished) return;
  if (s.phase === 'aim') {
    // The away side kicks by itself after a short pause.
    if (s.turn === 'away') {
      if (s.aiTimer === undefined) s.aiTimer = 0.9;
      s.aiTimer -= dt;
      if (s.aiTimer <= 0) {
        s.aiTimer = undefined;
        s.aimY = PITCH.centerY + s.rng.range(-52, 52);
        s.aimX = PITCH.right - 10;
        shootoutKick(s, 0.5 + s.rng.range(0, 0.4));
      }
      return;
    }
    // Aim follows the mouse; arrow keys nudge it too.
    const mx = input.mouse.x;
    const my = input.mouse.y;
    if (mx > PITCH.right - 120 && my > PITCH.goalTop - 30 && my < PITCH.goalBottom + 30) {
      s.aimX = clamp(mx, PITCH.right - 30, PITCH.right - 4);
      s.aimY = clamp(my, PITCH.goalTop + 8, PITCH.goalBottom - 8);
    }
    if (input.held('ArrowUp')) s.aimY = clamp(s.aimY - 260 * dt, PITCH.goalTop + 8, PITCH.goalBottom - 8);
    if (input.held('ArrowDown')) s.aimY = clamp(s.aimY + 260 * dt, PITCH.goalTop + 8, PITCH.goalBottom - 8);
    if (input.held('ArrowLeft')) s.aimX = clamp(s.aimX - 120 * dt, PITCH.right - 30, PITCH.right - 4);
    if (input.held('ArrowRight')) s.aimX = clamp(s.aimX + 120 * dt, PITCH.right - 30, PITCH.right - 4);
    // Charge with SPACE, release to shoot; a click shoots at once.
    if (input.held(' ')) {
      if (!app.state.charging) {
        app.state.charging = true;
        app.state.chargeTime = 0;
      }
      app.state.chargeTime += dt;
      app.state.chargePower = clamp(app.state.chargeTime / 0.8, 0.3, 1);
    } else if (app.state.charging) {
      const power = app.state.chargePower;
      app.state.charging = false;
      app.state.chargePower = 0;
      shootoutKick(s, power);
    }
    const click = input.consumeClick();
    if (click && s.phase === 'aim') shootoutKick(s, 0.7);
    return;
  }
  if (s.phase === 'flight' || s.phase === 'result') {
    updateShootout(s, dt);
  }
}

// ---------------------------------------------------------------- update --

function update(dt) {
  app.time += dt;
  app.frame++;
  const st = app.state;
  // Crowd excitement decays; the wave travels and fades.
  st.crowd.excitement = Math.max(0, st.crowd.excitement - dt * 0.12);
  if (st.crowd.wave >= 0) {
    st.crowd.wave += dt * 0.55;
    if (st.crowd.wave > 2.2) st.crowd.wave = -1;
  }
  if (st.chantTimer > 0) {
    st.chantTimer -= dt;
    if (st.chantTimer <= 0) st.chant = null;
  }
  // Particles: confetti falls and fades.
  for (const pt of st.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 320 * dt;
    pt.life -= dt;
  }
  st.particles = st.particles.filter((pt) => pt.life > 0);

  // Global keys.
  if (input.wasPressed('m')) {
    audio.setMuted(!audio.muted);
  }
  if (input.wasPressed('h')) {
    if (st.screen === 'help') st.screen = st.prevScreen;
    else {
      st.prevScreen = st.screen;
      st.screen = 'help';
    }
    // Swallow the very keypress that opened the panel, or the help branch
    // below would close it again on the same frame.
    input.consumeAnyKey();
    audio.click();
  }
  if (st.screen === 'help') {
    if (input.consumeAnyKey() || input.consumeClick()) st.screen = st.prevScreen;
    return;
  }
  if (input.wasPressed('p') || input.wasPressed('Escape')) {
    if (st.screen === 'match' || st.screen === 'shootout') {
      st.prevScreen = st.screen;
      st.screen = 'pause';
    } else if (st.screen === 'pause') {
      st.screen = st.prevScreen;
    }
    audio.click();
  }
  if (st.screen === 'pause') {
    if (input.wasPressed('Enter')) st.screen = st.prevScreen;
    return;
  }

  if (st.screen === 'title') {
    updateTitle();
    return;
  }
  if (st.screen === 'drillSelect') {
    updateDrillSelect();
    return;
  }
  if (st.screen === 'drill') {
    updateDrillScreen(dt);
    return;
  }
  if (st.screen === 'tournament') {
    updateTournament();
    return;
  }
  if (st.screen === 'shop') {
    updateShop();
    return;
  }
  if (st.screen === 'fulltime') {
    if (input.wasPressed('Enter') || input.consumeClick()) {
      st.screen = 'title';
      st.match = null;
    }
    return;
  }
  if (st.screen === 'champion') {
    if (input.wasPressed('Enter') || input.consumeClick()) {
      st.screen = 'title';
      st.match = null;
      st.tournament = null;
    }
    return;
  }
  if (st.screen === 'match') {
    const m = st.match;
    if (!m) return;
    if (m.phase === 'play') {
      updateMatchInput(dt);
      updateAI(dt);
    }
    const prevPhase = m.phase;
    updateMatch(m, dt);
    // Tired legs are dealt with at stoppages: after a goal and at half-time.
    if (prevPhase === 'goal' && m.phase === 'kickoff' && st.tactics) {
      applyTiredLegsRule(m, st.tactics);
    }
    if (prevPhase === 'play' && m.phase === 'halftime' && st.tactics) {
      applyTiredLegsRule(m, st.tactics);
    }
    if (input.wasPressed('Enter') && m.phase === 'fulltime') st.screen = 'fulltime';
    return;
  }
  if (st.screen === 'shootout') {
    const s = st.shootout;
    if (!s) return;
    updateShootoutInput(dt);
    if (s.finished && (input.wasPressed('Enter') || input.consumeClick())) {
      st.screen = 'title';
      st.shootout = null;
    }
  }
}

function updateTitle() {
  const st = app.state;
  const click = input.consumeClick();
  const mx = input.mouse.x;
  const my = input.mouse.y;
  const buttons = titleButtons();
  if (click) {
    audio.unlock();
    for (let i = 0; i < buttons.length; i++) {
      if (hitRect(click.x, click.y, buttons[i])) {
        audio.click();
        if (i === 0) app.startMatch({ mode: 'match' });
        else if (i === 1) app.startShootout({});
        else if (i === 2) app.startTournament();
        else app.state.screen = 'drillSelect';
        return;
      }
    }
    for (const row of settingRows()) {
      if (hitRect(click.x, click.y, row)) {
        cycleSetting(row.key);
        return;
      }
    }
  }
  if (input.wasPressed('Enter')) {
    audio.unlock();
    app.startMatch({ mode: 'match' });
  }
  if (input.wasPressed('1')) app.startMatch({ mode: 'match' });
  if (input.wasPressed('2')) app.startShootout({});
  if (input.wasPressed('3')) app.startTournament();
  if (input.wasPressed('4')) app.state.screen = 'drillSelect';
  // Rotate the tip line every few seconds.
  if (app.frame % 360 === 0) {
    st.tip = MENU_TIPS[Math.floor(app.frame / 360) % MENU_TIPS.length];
  }
}

function updateTournament() {
  const t = app.state.tournament;
  if (!t) return;
  const click = input.consumeClick();
  const playNext = () => {
    const m = tournamentNextMatch(t);
    if (!m) return;
    app.startMatch({
      homeId: m.home, awayId: m.away, mode: 'tournament',
    });
  };
  if (click || input.wasPressed('Enter')) {
    audio.unlock();
    audio.click();
    playNext();
  }
}

function updateDrillSelect() {
  const click = input.consumeClick();
  if (input.wasPressed('Escape')) {
    app.state.screen = 'title';
    return;
  }
  if (!click) return;
  for (let i = 0; i < DRILLS.length; i++) {
    const rect = { x: 340, y: 140 + i * 64, w: 600, h: 56 };
    if (hitRect(click.x, click.y, rect)) {
      audio.unlock();
      audio.click();
      app.startDrill(DRILLS[i].id);
      return;
    }
  }
  const back = { x: 540, y: 414, w: 200, h: 48 };
  if (hitRect(click.x, click.y, back)) app.state.screen = 'title';
}

function updateDrillScreen(dt) {
  const d = app.state.drill;
  if (!d) {
    app.state.screen = 'title';
    return;
  }
  if (input.wasPressed('Escape')) {
    app.state.screen = 'title';
    app.state.drill = null;
    return;
  }
  if (d.phase === 'done') {
    if (input.wasPressed('Enter')) {
      app.startDrill(app.state.drillId);
    }
    return;
  }
  const p = d.player;
  // Goalkeeper drill: you are the keeper — shuffle on the line, dive on SPACE.
  if (d.def.id === 'keeper') {
    const mv = input.moveVector();
    if (mv.active) {
      movePlayer(p, mv.dx, mv.dy, dt, false);
      p.x = clamp(p.x, PITCH.right - 70, PITCH.right - 4);
    }
    if (p.dive > 0) {
      p.dive -= dt;
      p.y = clamp(p.y + p.diveDir * 340 * dt, PITCH.goalTop - 8, PITCH.goalBottom + 8);
    }
    if (input.wasPressed(' ') && p.dive <= 0) {
      p.dive = 0.45;
      p.diveDir = d.ball.y >= p.y ? 1 : -1;
      audio.kick(0.3);
    }
    updateDrill(d, dt, weatherById(app.settings.weather));
    return;
  }
  const mv = input.moveVector();
  if (mv.active) {
    movePlayer(p, mv.dx, mv.dy, dt, input.sprintHeld());
    if (p.hasBall) dribbleBall(d.ball, p);
  } else {
    p.vx *= 0.85;
    p.vy *= 0.85;
    if (p.hasBall) dribbleBall(d.ball, p);
  }
  if (p.hasBall) {
    if (input.held(' ')) {
      if (!app.state.charging) {
        app.state.charging = true;
        app.state.chargeTime = 0;
      }
      app.state.chargeTime += dt;
      app.state.chargePower = clamp(app.state.chargeTime / 0.9, 0.15, 1);
    } else if (app.state.charging) {
      const power = app.state.chargePower;
      app.state.charging = false;
      app.state.chargePower = 0;
      const goalX = PITCH.right;
      const aimY = PITCH.centerY + (mv.dy || 0) * 70;
      const ang = Math.atan2(clamp(aimY, PITCH.goalTop + 8, PITCH.goalBottom - 8) - p.y, goalX - p.x);
      if (d.def.id === 'shooting') drillShoot(d, ang, 380 + power * 320);
      else drillPass(d, ang, 300 + power * 260);
      audio.kick(power);
    }
    const click = input.consumeClick();
    if (click) {
      const ang = Math.atan2(click.y - p.y, click.x - p.x);
      if (d.def.id === 'shooting') drillShoot(d, ang, 520);
      else drillPass(d, ang, 420);
      audio.kick(0.6);
    }
  }
  updateDrill(d, dt, weatherById(app.settings.weather));
}

function updateShop() {
  const t = app.state.tournament;
  if (!t) return;
  const click = input.consumeClick();
  if (input.wasPressed('Enter')) {
    // Continue to the final.
    t.stage = 'final';
    app.state.screen = 'tournament';
    return;
  }
  if (!click) return;
  // Shop buttons: five upgrade rows + a Continue button.
  for (let i = 0; i < UPGRADES.length; i++) {
    const rect = { x: 340, y: 108 + i * 52, w: 600, h: 44 };
    if (hitRect(click.x, click.y, rect)) {
      if (buyUpgrade(t, UPGRADES[i].id)) audio.coin();
      else audio.denied();
      return;
    }
  }
  const cont = { x: 540, y: 388, w: 200, h: 48 };
  if (hitRect(click.x, click.y, cont)) {
    audio.click();
    t.stage = 'final';
    app.state.screen = 'tournament';
  }
}

// ---------------------------------------------------------------- render --

function render() {
  const st = app.state;
  ctx.clearRect(0, 0, 1280, 480);
  const weather = st.match ? st.match.weather : st.shootout ? st.shootout.weather : weatherById(app.settings.weather);
  const view = { weather, crowd: st.crowd };

  if (st.screen === 'title') {
    // Title over a live pitch backdrop (kickoff formation, no play).
    R.drawPitch(ctx, view, app.time);
    R.drawTitle(ctx, st, app.time);
    const buttons = titleButtons();
    const mx = input.mouse.x;
    const my = input.mouse.y;
    buttons.forEach((b, i) => {
      const subs = ['90 minutes, two halves, glory', 'Five kicks each — nerve test', 'Four clubs, one cup', 'Shooting, passing, dribbling'];
      R.drawButton(ctx, b, b.label, subs[i], hitRect(mx, my, b), false);
    });
    for (const row of settingRows()) {
      R.drawButton(ctx, row, row.label, null, hitRect(mx, my, row), false);
    }
    // Team line-up preview under the settings.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const home = teamById(app.settings.homeId);
    const away = teamById(app.settings.awayId);
    ctx.fillText(`${home.name}  vs  ${away.name}   •   ${home.motto}`, 640, 404);
    ctx.fillStyle = '#8fd0ff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(headToHeadLine(home.name, away.name, home.id, away.id), 640, 426);
    return;
  }

  if (st.screen === 'drillSelect') {
    R.drawPitch(ctx, view, app.time);
    R.dimScreen(ctx, 0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('THE PRACTICE GROUND', 640, 80);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Sharpen the skills the match needs. Move with WASD / arrows, SPACE or click to shoot and pass.', 640, 110);
    DRILLS.forEach((d, i) => {
      const rect = { x: 340, y: 140 + i * 64, w: 600, h: 56 };
      R.drawButton(ctx, rect, d.name, d.blurb, hitRect(input.mouse.x, input.mouse.y, rect), false);
    });
    R.drawButton(ctx, { x: 540, y: 414, w: 200, h: 48 }, 'Back to Title', null, hitRect(input.mouse.x, input.mouse.y, { x: 540, y: 414, w: 200, h: 48 }), false);
    return;
  }

  if (st.screen === 'drill') {
    const d = st.drill;
    if (!d) return;
    R.drawPitch(ctx, view, app.time);
    R.drawCornerFlags(ctx, app.time);
    if (d.def.id === 'keeper' && d.shooter) {
      const shooter = {
        x: d.shooter.x, y: d.shooter.y, team: 'away', num: 9, facing: 0,
        stamina: 100, hasBall: false, dive: 0, diveDir: 0, pos: 'FW', name: 'Shooter',
      };
      R.drawPlayer(ctx, shooter, false, app.time, teamById(app.settings.awayId));
    }
    R.drawPlayer(ctx, d.player, true, app.time, teamById(app.settings.homeId));
    R.drawBall(ctx, d.ball, app.time);
    R.drawDrill(ctx, d, app.time);
    if (app.state.charging) R.drawShotPower(ctx, app.state.chargePower);
    return;
  }

  if (st.screen === 'tournament') {
    R.drawPitch(ctx, view, app.time);
    R.drawTournament(ctx, st.tournament, app.time);
    return;
  }

  if (st.screen === 'shop') {
    R.drawPitch(ctx, view, app.time);
    R.drawShop(ctx, st.tournament, app.time, -1);
    const t = st.tournament;
    UPGRADES.forEach((u, i) => {
      const rect = { x: 340, y: 108 + i * 52, w: 600, h: 44 };
      const lvl = t.upgrades[u.id];
      const afford = t.coins >= u.cost && lvl < u.max;
      const label = `${u.name}  •  ${lvl}/${u.max}  •  ${u.cost} coins`;
      R.drawButton(ctx, rect, label, u.blurb, hitRect(input.mouse.x, input.mouse.y, rect), false);
      if (!afford) {
        ctx.fillStyle = 'rgba(6,12,24,0.35)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
    });
    R.drawButton(ctx, { x: 540, y: 388, w: 200, h: 48 }, 'Continue to the Final', null, hitRect(input.mouse.x, input.mouse.y, { x: 540, y: 388, w: 200, h: 48 }), false);
    return;
  }

  if (st.screen === 'champion') {
    R.drawPitch(ctx, view, app.time);
    R.drawChampion(ctx, st.tournament, app.time);
    R.drawParticles(ctx, st.particles);
    return;
  }

  if (st.screen === 'shootout') {
    const s = st.shootout;
    R.drawPitch(ctx, { weather: s.weather, crowd: st.crowd }, app.time);
    drawShootoutScene(ctx, s);
    R.drawScoreboard(ctx, null, s, 'shootout', app.time);
    R.drawShootoutHUD(ctx, s, app.time);
    R.drawCommentary(ctx, s.log.map((text) => ({ text })), app.time);
    if (app.state.charging) R.drawShotPower(ctx, app.state.chargePower);
    R.drawParticles(ctx, st.particles);
    return;
  }

  if (st.screen === 'match' || st.screen === 'fulltime' || st.screen === 'pause') {
    const m = st.match;
    if (!m) return;
    R.drawPitch(ctx, { weather: m.weather, crowd: st.crowd }, app.time);
    R.drawCornerFlags(ctx, app.time);
    R.drawPitchWear(ctx, { wear: st.wear });
    R.drawStandFlags(ctx, app.time, st.crowd.excitement);
    // Players: away first so the home side draws on top.
    const controlled = controlledPlayer();
    for (const p of m.awayPlayers) R.drawPlayer(ctx, p, false, app.time, m.awayTeam);
    for (const p of m.homePlayers) R.drawPlayer(ctx, p, p === controlled, app.time, m.homeTeam);
    R.drawBall(ctx, m.ball, app.time);
    R.drawScoreboard(ctx, m, null, app.state.tournament ? 'tournament' : 'match', app.time);
    R.drawCommentary(ctx, m.log, app.time);
    // Tactics strip, top-left under the stands.
    if (st.tactics) {
      ctx.fillStyle = 'rgba(8,18,32,0.75)';
      ctx.fillRect(8, 8, 250, 22);
      ctx.fillStyle = '#8fd0ff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tacticsSummary(st.tactics) + '  (N/B)', 14, 19);
      ctx.textAlign = 'center';
    }
    if (m.phase === 'goal') R.drawGoalBanner(ctx, m, app.time);
    if (m.phase === 'kickoff') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.half === 1 ? 'KICK-OFF' : 'SECOND HALF', 640, 122);
    }
    if (m.phase === 'halftime') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HALF-TIME', 640, 122);
    }
    if (app.state.charging) R.drawShotPower(ctx, app.state.chargePower);
    if (st.chant) R.drawCrowdChant(ctx, st.chant, app.time);
    R.drawParticles(ctx, st.particles);
    if (st.screen === 'fulltime') {
      R.drawFullTime(ctx, m, m.coinsEarned, app.time);
      // The newspaper report under the stats.
      const rep = st.report;
      if (rep) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd23f';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.fillText(rep.headline, 640, 386);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '14px system-ui, sans-serif';
        ctx.fillText(`Man of the match: ${rep.motm.name} (${rep.motm.pos}) — ${rep.motm.verdict}`, 640, 410);
        ctx.fillStyle = '#8fd0ff';
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillText(tacticsVerdict(st.tactics || { mentality: 'balanced', pressing: 'medium', subsMade: 0 }, m.result, m.scoreHome, m.scoreAway), 640, 432);
      }
    }
    if (st.screen === 'pause') R.drawPause(ctx);
    return;
  }

  if (st.screen === 'help') {
    // Help draws over the previous screen's backdrop.
    R.drawPitch(ctx, view, app.time);
    R.drawHelp(ctx);
  }
}

function drawShootoutScene(ctx, s) {
  // The goal on the right, keeper on the line, ball on the spot, kicker.
  const home = s.homeTeam;
  const kicker = { x: s.ball.x - 46, y: s.ball.y + 26, team: s.turn, num: 9, facing: 0, stamina: 100, hasBall: false, dive: 0, diveDir: 0, pos: 'FW', name: s.kickerName };
  // Keeper: drawn as a player with a dive lean.
  const keeper = {
    x: PITCH.right - 8, y: s.keeperY, team: s.turn === 'home' ? 'away' : 'home',
    num: 1, facing: Math.PI, stamina: 100, hasBall: false,
    dive: s.keeperDive, diveDir: s.keeperDiveDir, pos: 'GK',
  };
  const keeperTeam = s.turn === 'home' ? s.awayTeam : s.homeTeam;
  // The rest of both teams watch from the centre circle, as they do.
  const watchers = [
    { x: 600, y: 180, team: 'home', num: 4 }, { x: 640, y: 300, team: 'home', num: 8 },
    { x: 680, y: 200, team: 'home', num: 10 }, { x: 600, y: 300, team: 'away', num: 5 },
    { x: 660, y: 170, team: 'away', num: 7 }, { x: 700, y: 300, team: 'away', num: 11 },
  ];
  for (const w of watchers) {
    R.drawPlayer(ctx, {
      x: w.x, y: w.y, team: w.team, num: w.num, facing: 0, stamina: 100,
      hasBall: false, dive: 0, diveDir: 0, pos: 'MF',
    }, false, app.time, w.team === 'home' ? home : s.awayTeam);
  }
  R.drawPlayer(ctx, keeper, false, app.time, keeperTeam);
  R.drawPlayer(ctx, kicker, true, app.time, s.turn === 'home' ? home : s.awayTeam);
  R.drawBall(ctx, s.ball, app.time);
  // The penalty spot.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(PITCH.right - 190, PITCH.centerY, 3, 0, Math.PI * 2);
  ctx.fill();
}

// ------------------------------------------------------------------ loop --

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  input.endFrame();
  if (!app.shotReady && app.state.screen !== 'title') {
    app.shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------- screenshot staging --

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed') || '0');
if (shot) {
  // Stage first, then start the loop: the shot state must exist on frame one.
  stageShot(app, shot);
  app.shotReady = false;
  window.__shotReady = false;
  // Give the staged state one rendered frame, then signal readiness.
  setTimeout(() => {
    window.__shotReady = true;
  }, 600);
}

window.__game = app;
window.__input = input;
requestAnimationFrame(frame);
