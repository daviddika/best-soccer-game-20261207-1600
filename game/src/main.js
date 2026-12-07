// Striker Sunset — orchestrator.
//
// Owns the app state, the title and settings screens, the match loop
// (input, controlled player, passing, shooting, tackling, switching,
// pausing), the shootout flow, the tournament flow, drill select and drill
// play, the shop, the help and pause overlays, the full-time report screen
// and the frame loop. It draws through the render module and plays sounds
// through the audio module. The app object is exposed as window.__game
// and the input object as window.__input.

import * as configMod from './config.js';
import * as randomMod from './random.js';
import * as physicsMod from './physics.js';
import * as matchMod from './match.js';
import * as tacticsMod from './tactics.js';
import * as renderMod from './render.js';
import * as audioMod from './audio.js';
import * as inputMod from './input.js';
import { updateAI, pickPassTarget } from './ai.js';
import { DRILLS, createDrill, startDrill, shootDrill, passDrill, updateDrill } from './drills.js';
import { PAST_FINALS, HEAD_TO_HEAD } from './archive.js';
import { buildReport } from './report.js';
import { PLAYER_LORE } from './lore.js';
import { stageShot, SHOT_NAMES } from './shots.js';

// ---------------------------------------------------------------------------
// Shared config and cross-module fallbacks. The named exports below are the
// shared-design contract; the fallbacks only cover naming differences so a
// missing optional piece degrades loudly and clearly instead of silently.
// ---------------------------------------------------------------------------

const PITCH = configMod.PITCH;
const CLUBS = configMod.CLUBS || configMod.TEAMS || configMod.SQUADS || [];
const DIFFICULTIES = configMod.DIFFICULTIES || [
  { id: 'amateur', name: 'Amateur' },
  { id: 'pro', name: 'Pro' },
  { id: 'legend', name: 'Legend' },
];
const FORMATIONS = (() => {
  // The config lists formations as an object keyed by id (with a
  // FORMATION_NAMES list); normalise to an [{id, name}] array so idOf()
  // and the settings cycler work on it.
  const f = configMod.FORMATIONS;
  if (Array.isArray(f)) return f;
  if (f && typeof f === 'object') {
    const names = configMod.FORMATION_NAMES || Object.keys(f);
    return names.map((id) => ({ id, name: id }));
  }
  return [
    { id: '2-3-1', name: '2-3-1' },
    { id: '3-2-1', name: '3-2-1' },
    { id: '2-2-2', name: '2-2-2' },
    { id: '1-3-2', name: '1-3-2' },
  ];
})();
const WEATHERS = configMod.WEATHERS || configMod.WEATHER || configMod.WEATHER_VARIANTS || configMod.WEATHER_TYPES || [
  { id: 'day', name: 'Day' },
  { id: 'sunset', name: 'Sunset' },
  { id: 'night', name: 'Night' },
];

const createRng = (() => {
  const base =
    randomMod.createRng ||
    randomMod.makeRng ||
    randomMod.mulberry32 ||
    ((seed) => {
      let s = (seed >>> 0) || 1;
      return () => {
        s |= 0;
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    });
  // The random module returns an object {next, range, ...}; the match code
  // calls rng.next() while the AI and drills call rng() directly, so return
  // a callable function that also carries the object's methods.
  return (seed) => {
    const r = base(seed);
    if (typeof r === 'function') {
      if (!r.next) r.next = r;
      return r;
    }
    const fn = (...args) => r.next(...args);
    fn.next = r.next.bind(r);
    if (typeof r.range === 'function') fn.range = r.range.bind(r);
    if (typeof r.int === 'function') fn.int = r.int.bind(r);
    if (typeof r.pick === 'function') fn.pick = r.pick.bind(r);
    fn.random = fn.next;
    fn.seed = r.seed;
    return fn;
  };
})();

const updateBall =
  physicsMod.updateBall ||
  physicsMod.stepBall ||
  ((ball, dt) => {
    ball.x += (ball.vx || 0) * dt;
    ball.y += (ball.vy || 0) * dt;
    ball.z = Math.max(0, (ball.z || 0) + (ball.vz || 0) * dt - 240 * dt * dt);
    const damp = Math.max(0, 1 - 1.6 * dt);
    ball.vx = (ball.vx || 0) * damp;
    ball.vy = (ball.vy || 0) * damp;
  });

const createMatch = matchMod.createMatch;
const updateMatch = matchMod.updateMatch;
const render = renderMod.render || renderMod.draw;

// The audio module exports a `sound` object (goalCheer, kick, whistle,
// save, click, coin, ...) rather than playSound/setMuted/initAudio, so
// adapt the event names to its method names. Audio stays best-effort.
const SOUND_MAP = { goal: 'goalCheer', tackle: 'thud' };
function callSound(name, ...args) {
  const s = audioMod.sound || audioMod.default;
  if (!s) return;
  const fn = SOUND_MAP[name] || name;
  if (typeof s[fn] === 'function') {
    try {
      s[fn](...args);
    } catch {
      // Audio is best-effort; never break the game loop.
    }
  }
}
const playSound = audioMod.playSound || ((name, ...args) => callSound(name, ...args));
const setMuted =
  audioMod.setMuted ||
  ((m) => {
    const s = audioMod.sound || audioMod.default;
    if (s && typeof s.setMuted === 'function') {
      try {
        s.setMuted(m);
      } catch {
        // Best-effort.
      }
    }
  });
const initAudio =
  audioMod.initAudio ||
  (() => {
    const s = audioMod.sound || audioMod.default;
    if (s && typeof s.unlock === 'function') {
      try {
        s.unlock();
      } catch {
        // Best-effort.
      }
    }
  });

const MENTALITIES = tacticsMod.MENTALITIES || ['Defensive', 'Balanced', 'Attacking'];
const PRESSING = tacticsMod.PRESSING || tacticsMod.PRESSING_LEVELS || ['Low', 'Medium', 'High'];

// Formation spots (fractions of the pitch) used only if the tactics module
// does not provide its own applyFormation.
const FORMATION_SPOTS = {
  '2-3-1': {
    GK: [[0.05, 0.5]],
    DF: [[0.25, 0.28], [0.25, 0.72]],
    MF: [[0.5, 0.22], [0.5, 0.5], [0.5, 0.78]],
    FW: [[0.78, 0.5]],
  },
  '3-2-1': {
    GK: [[0.05, 0.5]],
    DF: [[0.24, 0.2], [0.24, 0.5], [0.24, 0.8]],
    MF: [[0.52, 0.3], [0.52, 0.7]],
    FW: [[0.78, 0.5]],
  },
  '2-2-2': {
    GK: [[0.05, 0.5]],
    DF: [[0.25, 0.3], [0.25, 0.7]],
    MF: [[0.5, 0.35], [0.5, 0.65]],
    FW: [[0.76, 0.3], [0.76, 0.7]],
  },
  '1-3-2': {
    GK: [[0.05, 0.5]],
    DF: [[0.26, 0.5]],
    MF: [[0.48, 0.22], [0.48, 0.5], [0.48, 0.78]],
    FW: [[0.76, 0.32], [0.76, 0.68]],
  },
};

function applyFormationFallback(players, formationId) {
  const table = FORMATION_SPOTS[formationId] || FORMATION_SPOTS['2-3-1'];
  const seen = {};
  for (const p of players || []) {
    const list = table[p.pos] || [[0.5, 0.5]];
    const n = seen[p.pos] || 0;
    seen[p.pos] = n + 1;
    const spot = list[Math.min(n, list.length - 1)];
    // Mirror the spot for the away side, like the match module does.
    const fx = p.team === 'away' ? 1 - spot[0] : spot[0];
    p.homeX = fx;
    p.homeY = spot[1];
    // Place the player on the spot at once (not only homeX/homeY), so the
    // formation shows immediately instead of after the next kickoff reset.
    p.x = PITCH.left + fx * (PITCH.right - PITCH.left);
    p.y = PITCH.top + spot[1] * (PITCH.bottom - PITCH.top);
  }
  return players;
}

const applyFormation = tacticsMod.applyFormation || applyFormationFallback;

// Minimal keyboard + mouse input, used only if the input module does not
// provide createInput.
function localCreateInput(canvas) {
  const input = { keys: new Set(), mouse: { x: 0, y: 0, down: false } };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      input.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => input.keys.delete(e.code));
    window.addEventListener('blur', () => input.keys.clear());
  }
  if (canvas && canvas.addEventListener) {
    const track = (e) => {
      const r = canvas.getBoundingClientRect();
      input.mouse.x = (e.clientX - r.left) * (canvas.width / Math.max(1, r.width));
      input.mouse.y = (e.clientY - r.top) * (canvas.height / Math.max(1, r.height));
    };
    canvas.addEventListener('mousemove', track);
    canvas.addEventListener('mousedown', (e) => {
      track(e);
      input.mouse.down = true;
    });
    canvas.addEventListener('mouseup', () => {
      input.mouse.down = false;
    });
  }
  return input;
}

const createInput = inputMod.createInput || localCreateInput;

// ---------------------------------------------------------------------------
// Small helpers.
// ---------------------------------------------------------------------------

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hit = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const idOf = (entry) => (typeof entry === 'string' ? entry : entry.id || entry.name);
const labelOf = (entry) => (typeof entry === 'string' ? entry : entry.name || entry.id);

// Clock text: a half lasts 90 clock seconds and shows as 45 minutes.
export function clockText(match) {
  if (!match) return '00:00';
  const mins = (match.half - 1) * 45 + Math.floor((match.clock || 0) / 2);
  const secs = Math.floor(((match.clock || 0) % 2) * 30);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Screen layout. The title buttons live on the left; the first one, Full
// Match, covers the point (320, 276). Render reads these rects from app.ui.
// ---------------------------------------------------------------------------

// Title buttons match the rects the render module draws (buttonRow):
// y 240 + i*54, so a click on a drawn button always lands on its action.
export const TITLE_BUTTONS = [
  { id: 'match', label: 'Full Match', x: 160, y: 240, w: 320, h: 44 },
  { id: 'shootout', label: 'Penalty Shootout', x: 160, y: 294, w: 320, h: 44 },
  { id: 'tournament', label: 'Harbor Lights Cup', x: 160, y: 348, w: 320, h: 44 },
  { id: 'drill', label: 'Practice Ground', x: 160, y: 402, w: 320, h: 44 },
];

export const SETTING_ROWS = [
  { key: 'difficulty', label: 'Difficulty', y: 240 },
  { key: 'formation', label: 'Formation', y: 292 },
  { key: 'weather', label: 'Weather / Time', y: 344 },
];

// Shop stock comes from the config (canonical costs: boots 30, strike 40,
// lungs 25, wall 35, vision 30); the fallback only covers a missing config.
export const SHOP_ITEMS = (() => {
  const list = configMod.UPGRADES || configMod.UPGRADE_LIST;
  if (Array.isArray(list) && list.length > 0) {
    return list.map((u) => ({ id: u.id, name: u.name, desc: u.desc || u.description || '', cost: u.cost }));
  }
  return [
    { id: 'boots', name: 'Swift Boots', desc: 'Faster running for the whole side', cost: 30 },
    { id: 'strike', name: 'Strike Training', desc: 'Harder, truer shots', cost: 40 },
    { id: 'lungs', name: 'Lungs', desc: 'Stamina that lasts the full 90', cost: 25 },
    { id: 'wall', name: 'Wall Drills', desc: 'Tackles that stick', cost: 35 },
    { id: 'vision', name: 'Vision', desc: 'Passes that split the defence', cost: 30 },
  ];
})();

const FULLTIME_BUTTONS = [
  { id: 'again', label: 'Play Again', x: 440, y: 412, w: 200, h: 44 },
  { id: 'title', label: 'Back to Title', x: 660, y: 412, w: 200, h: 44 },
];

const PAUSE_BUTTONS = [
  { id: 'resume', label: 'Resume', x: 490, y: 340, w: 300, h: 44 },
  { id: 'quit', label: 'Quit to Title', x: 490, y: 400, w: 300, h: 44 },
];

const CONTINUE_BUTTON = { id: 'final', label: 'Continue to the Final', x: 490, y: 420, w: 300, h: 44 };
const TITLE_BACK_BUTTON = { id: 'title', label: 'Back to Title', x: 490, y: 430, w: 300, h: 44 };
const DRILL_BACK_BUTTON = { id: 'back', label: 'Back to Practice Ground', x: 440, y: 400, w: 400, h: 44 };

// Drill cards and shop rows match the rects the render module draws:
// drill buttons at x 440, y 150 + i*62, 400x50; shop rows at x 400,
// y 130 + i*58, 480x46.
const drillCardRect = (i) => ({ x: 440, y: 150 + i * 62, w: 400, h: 50 });
const shopRowRect = (i) => ({ x: 400, y: 120 + i * 52, w: 480, h: 44 });

// ---------------------------------------------------------------------------
// App factory.
// ---------------------------------------------------------------------------

export function createApp(canvas) {
  if (!PITCH) throw new Error('Striker Sunset: config.js must export PITCH.');
  if (!createMatch || !updateMatch) {
    throw new Error('Striker Sunset: match.js must export createMatch and updateMatch.');
  }
  if (!render) throw new Error('Striker Sunset: render.js must export render (or draw).');

  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);

  const state = {
    screen: 'title',
    match: null,
    shootout: null,
    tournament: null,
    drill: null,
    report: null,
    controlled: null,
    charging: false,
    chargeTime: 0,
    chargePower: 0,
    settings: {
      difficulty: idOf(DIFFICULTIES[1] || DIFFICULTIES[0]),
      formation: idOf(FORMATIONS[0]),
      weather: idOf(
        WEATHERS.find((w) => idOf(w) === 'dusk') ||
          WEATHERS.find((w) => idOf(w) === 'sunset') ||
          WEATHERS[1] ||
          WEATHERS[0],
      ),
      mode: 'match',
    },
    time: 0,
  };

  const app = {
    state,
    input,
    canvas,
    ctx,
    PITCH,
    clubs: CLUBS,
    paused: false,
    helpOpen: false,
    muted: false,
    mentalityIndex: 1,
    pressingIndex: 1,
    prevKeys: new Set(),
    justPressed: new Set(),
    prevMouseDown: false,
    clicked: null,
    goalSounded: false,
    fullTimeHandled: false,
    lastBallOwner: null,
    lore: PLAYER_LORE,
    archive: { finals: PAST_FINALS, headToHead: HEAD_TO_HEAD },
    ui: {
      titleButtons: TITLE_BUTTONS,
      settingRows: SETTING_ROWS,
      drillCards: DRILLS.map((d, i) => ({ ...drillCardRect(i), id: d.id, name: d.name, blurb: d.blurb })),
      shopItems: SHOP_ITEMS,
      shopRowRects: SHOP_ITEMS.map((item, i) => ({ ...shopRowRect(i), id: item.id })),
      continueButton: CONTINUE_BUTTON,
      titleBackButton: TITLE_BACK_BUTTON,
      drillBackButton: DRILL_BACK_BUTTON,
      fulltimeButtons: FULLTIME_BUTTONS,
      pauseButtons: PAUSE_BUTTONS,
    },
    startMatch,
    startShootout,
    startTournament,
    startDrill: startDrillById,
    clockText: () => clockText(state.match),
    findClub,
    cycleSetting,
    boot,
    step,
  };

  const key = (code) => input.keys.has(code);
  const pressed = (code) => app.justPressed.has(code);

  function findClub(code) {
    // Clubs carry id/short/name (no `code` field), so match any of them.
    const club = CLUBS.find(
      (c) => c.code === code || c.short === code || c.id === code || c.name === code,
    );
    if (!club) throw new Error(`Striker Sunset: unknown club ${code}.`);
    return club;
  }

  function cycleSetting(keyName, dir) {
    const lists = { difficulty: DIFFICULTIES, formation: FORMATIONS, weather: WEATHERS };
    const list = lists[keyName];
    if (!list || list.length === 0) return;
    let idx = list.findIndex((e) => idOf(e) === state.settings[keyName]);
    if (idx < 0) idx = 0;
    idx = (idx + dir + list.length) % list.length;
    state.settings[keyName] = idOf(list[idx]);
    playSound('click');
  }

  function pickControlled(match) {
    const cands = (match.homePlayers || []).filter((p) => p.pos !== 'GK');
    const pool = cands.length > 0 ? cands : match.homePlayers || [];
    if (pool.length === 0) return null;
    return [...pool].sort(
      (a, b) =>
        Math.hypot(a.x - match.ball.x, a.y - match.ball.y) -
        Math.hypot(b.x - match.ball.x, b.y - match.ball.y),
    )[0];
  }

  // --- Match ---------------------------------------------------------------

  function startMatch(options = {}) {
    const home = findClub(options.homeCode || 'HAR');
    const away = findClub(options.awayCode || 'EMB');
    const seed = options.seed ?? ((Date.now() % 2147483647) || 7);
    const rng = createRng(seed);
    // createMatch takes positional args (home, away, difficulty, weather,
    // tactics, rng, upgrades, formation) — not an options object.
    const match = createMatch(
      home,
      away,
      state.settings.difficulty,
      state.settings.weather,
      undefined,
      rng,
      options.upgrades,
      state.settings.formation,
    );
    match.rng = rng;
    match.pitch = PITCH;
    // A standalone match clears any finished tournament; tournament
    // matches pass their tournament object back in through options.
    state.tournament = options.tournament || null;
    applyFormation(match.homePlayers, state.settings.formation);
    applyFormation(match.awayPlayers, state.settings.formation);
    if (options.upgrades) {
      for (const p of match.homePlayers || []) p.upgrades = { ...options.upgrades };
    }
    // Mentality/pressing are id strings in the tactics module (getMentality
    // matches by id), so store the ids, not the objects.
    if (!match.tactics) match.tactics = tacticsMod.createTactics ? tacticsMod.createTactics() : {};
    match.tactics.mentality = (MENTALITIES[app.mentalityIndex] || {}).id || 'balanced';
    match.tactics.pressing = (PRESSING[app.pressingIndex] || {}).id || 'press';
    state.match = match;
    state.shootout = null;
    state.report = null;
    state.controlled = pickControlled(match);
    match.controlled = state.controlled;
    state.screen = 'match';
    app.paused = false;
    app.helpOpen = false;
    app.fullTimeHandled = false;
    app.goalSounded = false;
    playSound('whistle');
    return match;
  }

  function launchBall(match, from, tx, ty, speed, opts = {}) {
    const ball = match.ball;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * speed;
    ball.vy = (dy / d) * speed;
    ball.vz = opts.lift || 0;
    ball.owner = null;
    from.hasBall = false;
    ball.lastTouch = from;
    ball.shot = !!opts.shot;
    ball.flying = !!opts.shot;
    ball.intended = { x: tx, y: ty };
    ball.saved = false;
    ball.scored = false;
  }

  function doPass(point) {
    const m = state.match;
    const c = state.controlled;
    if (!m || !c || m.ball.owner !== c) return;
    let target = null;
    if (point) target = { x: point.x, y: point.y };
    else target = pickPassTarget(c, m.players, m.rng);
    if (!target) return;
    launchBall(m, c, target.x, target.y, 420, { lift: 12 });
    m.stats.passesHome = (m.stats.passesHome || 0) + 1;
    playSound('kick');
  }

  function doThroughBall() {
    const m = state.match;
    const c = state.controlled;
    if (!m || !c || m.ball.owner !== c) return;
    const runners = (m.homePlayers || []).filter((p) => p !== c && p.pos !== 'GK');
    if (runners.length === 0) return;
    const mate = [...runners].sort((a, b) => b.x - a.x)[0];
    launchBall(m, c, mate.x + 70, mate.y, 460, { lift: 12 });
    m.stats.passesHome = (m.stats.passesHome || 0) + 1;
    playSound('kick');
  }

  function releaseShot() {
    const m = state.match;
    const c = state.controlled;
    // Cancel the charge instead of shooting if the ball was lost mid-charge.
    if (!m || !c || m.ball.owner !== c) {
      state.charging = false;
      state.chargeTime = 0;
      state.chargePower = 0;
      return;
    }
    const power = 0.35 + state.chargePower * 0.65;
    let aimY = PITCH.cy;
    const mx = input.mouse.x;
    const my = input.mouse.y;
    if (mx >= PITCH.left && mx <= PITCH.right && my >= PITCH.top && my <= PITCH.bottom) {
      aimY = clamp(my, PITCH.goalTop + 10, PITCH.goalBottom - 10);
    }
    launchBall(m, c, PITCH.right, aimY, 520 + power * 520, { shot: true, lift: 50 * power });
    m.stats.shotsHome = (m.stats.shotsHome || 0) + 1;
    playSound('kick');
    state.charging = false;
    state.chargeTime = 0;
    state.chargePower = 0;
  }

  function doTackle() {
    const m = state.match;
    const c = state.controlled;
    if (!m || !c || (c.tackleCooldown || 0) > 0) return;
    const owner = m.ball.owner;
    if (!owner || owner.team !== 'away') return;
    if (Math.hypot(owner.x - c.x, owner.y - c.y) > 30) return;
    c.tackleCooldown = 0.9;
    const rng = m.rng || Math.random;
    if (rng() < 0.55) {
      m.ball.owner = c;
      c.hasBall = true;
      owner.hasBall = false;
      m.ball.vx = 0;
      m.ball.vy = 0;
      m.stats.tacklesHome = (m.stats.tacklesHome || 0) + 1;
      playSound('tackle');
    }
  }

  function switchPlayer() {
    const m = state.match;
    if (!m) return;
    const cands = (m.homePlayers || []).filter((p) => p.pos !== 'GK' && p !== state.controlled);
    if (cands.length === 0) return;
    cands.sort(
      (a, b) =>
        Math.hypot(a.x - m.ball.x, a.y - m.ball.y) - Math.hypot(b.x - m.ball.x, b.y - m.ball.y),
    );
    state.controlled = cands[0];
    m.controlled = cands[0];
    playSound('click');
  }

  function cycleMentality() {
    app.mentalityIndex = (app.mentalityIndex + 1) % MENTALITIES.length;
    if (state.match) {
      state.match.tactics = state.match.tactics || {};
      state.match.tactics.mentality = (MENTALITIES[app.mentalityIndex] || {}).id || 'balanced';
    }
    playSound('click');
  }

  function cyclePressing() {
    app.pressingIndex = (app.pressingIndex + 1) % PRESSING.length;
    if (state.match) {
      state.match.tactics = state.match.tactics || {};
      state.match.tactics.pressing = (PRESSING[app.pressingIndex] || {}).id || 'press';
    }
    playSound('click');
  }

  function driveControlled(dt) {
    const m = state.match;
    const c = state.controlled;
    if (!m || !c || m.phase !== 'play') return;
    const ix =
      (key('KeyD') || key('ArrowRight') ? 1 : 0) - (key('KeyA') || key('ArrowLeft') ? 1 : 0);
    const iy =
      (key('KeyS') || key('ArrowDown') ? 1 : 0) - (key('KeyW') || key('ArrowUp') ? 1 : 0);
    const sprint = key('ShiftLeft') || key('ShiftRight');
    const moving = ix !== 0 || iy !== 0;
    const speed = c.speed * (sprint && (c.stamina ?? 100) > 5 ? 1.45 : 1);
    if (moving) {
      const len = Math.hypot(ix, iy) || 1;
      c.x = clamp(c.x + (ix / len) * speed * dt, PITCH.left + 8, PITCH.right - 8);
      c.y = clamp(c.y + (iy / len) * speed * dt, PITCH.top + 8, PITCH.bottom - 8);
      c.facing = Math.atan2(iy / len, ix / len);
      c.vx = (ix / len) * speed;
      c.vy = (iy / len) * speed;
      c.sprinting = sprint;
      c.stamina = clamp((c.stamina ?? 100) - (sprint ? 10 * dt : 0) + 4 * dt, 0, 100);
    } else {
      c.vx = 0;
      c.vy = 0;
      c.sprinting = false;
      c.stamina = clamp((c.stamina ?? 100) + 6 * dt, 0, 100);
    }
    // The ball rides at the carrier's feet.
    if (m.ball.owner === c) {
      m.ball.x = c.x + Math.cos(c.facing || 0) * 14;
      m.ball.y = c.y + Math.sin(c.facing || 0) * 14;
      m.ball.z = 0;
    }
    // Hold SPACE to charge a shot, release to shoot.
    if (key('Space') && m.ball.owner === c && !state.charging) {
      state.charging = true;
      state.chargeTime = 0;
    }
    if (state.charging) {
      state.chargeTime += dt;
      state.chargePower = Math.min(1, state.chargeTime / 0.8);
      if (!key('Space')) releaseShot();
    }
    // Tackled mid-charge: drop the charge so it cannot fire later.
    if (state.charging && m.ball.owner !== c) {
      state.charging = false;
      state.chargeTime = 0;
      state.chargePower = 0;
    }
    if (pressed('KeyX')) doPass(null);
    if (pressed('KeyC')) doThroughBall();
    if (pressed('KeyZ')) doTackle();
    if (pressed('Tab')) switchPlayer();
    if (pressed('KeyN')) cycleMentality();
    if (pressed('KeyB')) cyclePressing();
  }

  function updateMatchFrame(dt) {
    const m = state.match;
    if (!m) return;
    if (m.phase === 'fulltime') {
      onFullTime();
      return;
    }
    if (app.paused) return;
    if (m.phase === 'play') driveControlled(dt);
    updateAI(m, dt);
    updateMatch(m, dt);
    // Auto-switch control to a home teammate who gains the ball, so the
    // player always drives the carrier (pass receiver included). Only on a
    // possession change, so a deliberate TAB switch is respected until the
    // ball changes hands again.
    const owner = m.ball && m.ball.owner;
    if (owner && owner !== app.lastBallOwner) {
      app.lastBallOwner = owner;
      if (owner.team === 'home' && owner.pos !== 'GK') {
        state.controlled = owner;
        m.controlled = owner;
      }
    } else if (!owner) {
      app.lastBallOwner = null;
    }
    if (m.phase === 'goal' && !app.goalSounded) {
      playSound('goal');
      app.goalSounded = true;
    }
    if (m.phase !== 'goal') app.goalSounded = false;
    if (m.phase === 'fulltime') onFullTime();
  }

  function onFullTime() {
    const m = state.match;
    if (!m || app.fullTimeHandled) return;
    app.fullTimeHandled = true;
    playSound('whistle');
    const report = buildReport(m);
    if (state.tournament) {
      state.tournament.lastReport = report;
      state.tournament.lastResult = { home: m.scoreHome, away: m.scoreAway };
      advanceTournament(m);
    } else {
      state.report = report;
      state.screen = 'fulltime';
    }
  }

  // --- Tournament ------------------------------------------------------------

  // The cup opens on the bracket screen; the semi-final starts when the
  // player presses ENTER or clicks the bracket (playNextCupMatch).
  function startTournament() {
    const rng = createRng((Date.now() % 2147483647) || 7);
    const t = {
      semis: [
        { home: 'HAR', away: 'COB' },
        { home: 'MEA', away: 'ATL' },
      ],
      semi2Winner: rng() < 0.5 ? 'MEA' : 'ATL',
      final: null,
      stage: 'semi',
      champion: null,
      coins: 0,
      upgrades: { boots: 0, strike: 0, lungs: 0, wall: 0, vision: 0 },
      lastResult: null,
      lastReport: null,
      semi1Result: null,
      finalResult: null,
    };
    state.tournament = t;
    app.fullTimeHandled = false;
    state.screen = 'tournament';
    return t;
  }

  function playNextCupMatch() {
    const t = state.tournament;
    if (!t) return;
    if (t.stage === 'semi') {
      app.fullTimeHandled = false;
      startMatch({ awayCode: 'COB', upgrades: t.upgrades, tournament: t });
    } else if (t.stage === 'final') {
      app.fullTimeHandled = false;
      startMatch({
        awayCode: (t.final && t.final.away) || t.semi2Winner,
        upgrades: t.upgrades,
        tournament: t,
      });
    }
  }

  function advanceTournament(m) {
    const t = state.tournament;
    const won = (m.scoreHome || 0) > (m.scoreAway || 0);
    t.coins += (m.scoreHome || 0) * 10 + (won ? 50 : 0);
    if (t.stage === 'semi') {
      t.semi1Result = `${m.scoreHome || 0}-${m.scoreAway || 0}`;
      t.stage = won ? 'shop' : 'eliminated';
    } else if (t.stage === 'final') {
      t.finalResult = `${m.scoreHome || 0}-${m.scoreAway || 0}`;
      if (won) {
        t.stage = 'champion';
        t.champion = 'Harbor FC';
        t.coins += 100;
      } else {
        t.stage = 'eliminated';
      }
    }
    state.screen = 'tournament';
  }

  function buyUpgrade(id) {
    const t = state.tournament;
    if (!t || t.stage !== 'shop') return;
    const item = SHOP_ITEMS.find((i) => i.id === id);
    if (!item) return;
    if (t.coins < item.cost || (t.upgrades[id] || 0) >= 3) return;
    t.coins -= item.cost;
    t.upgrades[id] = (t.upgrades[id] || 0) + 1;
    playSound('coin');
  }

  function continueToFinal() {
    const t = state.tournament;
    if (!t || t.stage !== 'shop') return;
    t.stage = 'final';
    t.final = { home: 'HAR', away: t.semi2Winner };
    app.fullTimeHandled = false;
    startMatch({ awayCode: t.semi2Winner, upgrades: t.upgrades, tournament: t });
  }

  // --- Shootout --------------------------------------------------------------

  function kickerNameFor(side, kicks) {
    const club = side === 'home' ? findClub('HAR') : state.shootout?.awayTeam;
    const pool = (club?.squad || club?.players || []).filter((p) => p.pos !== 'GK');
    if (pool.length === 0) return side === 'home' ? 'Bram Okafor' : 'Cato Reyes';
    return pool[kicks % pool.length].name;
  }

  function resetShootoutBall(so) {
    so.ball.x = 880;
    so.ball.y = 240;
    so.ball.z = 0;
    so.ball.vx = 0;
    so.ball.vy = 0;
    so.ball.vz = 0;
    so.ball.shot = false;
    so.ball.flying = false;
    so.ball.saved = false;
    so.ball.scored = false;
  }

  function startShootout(options = {}) {
    const home = findClub('HAR');
    const away = findClub(options.awayCode || 'EMB');
    const seed = options.seed ?? ((Date.now() % 2147483647) || 7);
    const rng = createRng(seed);
    const so = {
      homeTeam: home,
      awayTeam: away,
      ball: {
        x: 880, y: 240, z: 0, vx: 0, vy: 0, vz: 0, spin: 0,
        lastTouch: null, owner: null, restTimer: 0,
        shot: false, intended: null, flying: false, saved: false, scored: false,
      },
      round: 1,
      turn: 'home',
      kicksHome: 0,
      kicksAway: 0,
      goalsHome: 0,
      goalsAway: 0,
      phase: 'aim',
      finished: false,
      winner: null,
      kickerName: '',
      keeperY: PITCH.cy,
      keeperDive: 0,
      keeperDiveDir: 0,
      aimX: PITCH.right,
      aimY: PITCH.cy,
      lastOutcome: null,
      log: ['Shootout — Harbor shoot first.'],
      rng,
      aiTimer: 0,
      flightT: 0,
    };
    state.shootout = so;
    state.match = null;
    state.screen = 'shootout';
    so.kickerName = kickerNameFor('home', 0);
    playSound('whistle');
    return so;
  }

  function takeKick(side, aimX, aimY) {
    const so = state.shootout;
    if (!so || so.phase !== 'aim') return;
    const rng = so.rng || Math.random;
    so.keeperDiveDir = rng() < 0.2 ? 0 : rng() < 0.5 ? -1 : 1;
    so.keeperDive = 0.45;
    const keeperFinalY = clamp(
      PITCH.cy + so.keeperDiveDir * 74,
      PITCH.goalTop + 6,
      PITCH.goalBottom - 6,
    );
    so.keeperY = keeperFinalY;
    const inMouth = aimY >= PITCH.goalTop && aimY <= PITCH.goalBottom;
    let outcome;
    if (!inMouth) outcome = 'miss';
    else if (Math.abs(aimY - keeperFinalY) <= 34) outcome = 'save';
    else outcome = 'goal';
    if (side === 'home') {
      so.kicksHome += 1;
      if (outcome === 'goal') so.goalsHome += 1;
    } else {
      so.kicksAway += 1;
      if (outcome === 'goal') so.goalsAway += 1;
    }
    so.lastOutcome = outcome;
    so.log.push(
      `${side === 'home' ? 'Harbor' : so.awayTeam.name} — ${
        outcome === 'goal' ? 'GOAL' : outcome === 'save' ? 'saved' : 'missed'
      } (${so.goalsHome}-${so.goalsAway}).`,
    );
    so.ball.x = 880;
    so.ball.y = 240;
    so.ball.z = 0;
    const dx = aimX - so.ball.x;
    const dy = aimY - so.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    so.ball.vx = (dx / d) * 620;
    so.ball.vy = (dy / d) * 620;
    so.ball.vz = 30;
    so.ball.shot = true;
    so.ball.flying = true;
    so.ball.intended = { x: aimX, y: aimY };
    so.ball.scored = outcome === 'goal';
    so.ball.saved = outcome === 'save';
    so.phase = 'flight';
    so.flightT = 0;
    playSound(outcome === 'goal' ? 'goal' : outcome === 'save' ? 'save' : 'kick');
    // Decided after a completed pair of kicks, from round 5 on.
    if (side === 'away' && so.kicksHome === so.kicksAway && so.kicksHome >= 5) {
      if (so.goalsHome !== so.goalsAway) {
        so.finished = true;
        so.winner = so.goalsHome > so.goalsAway ? so.homeTeam.name : so.awayTeam.name;
        so.log.push(`${so.winner} win the shootout ${so.goalsHome}-${so.goalsAway}.`);
      }
    }
  }

  function updateShootoutFrame(dt) {
    const so = state.shootout;
    if (!so) return;
    if (so.phase === 'aim') {
      if (input.mouse.x >= PITCH.left && input.mouse.x <= PITCH.right + 40) {
        so.aimX = clamp(input.mouse.x, 1150, PITCH.right);
        so.aimY = clamp(input.mouse.y, 170, 310);
      }
      if (key('ArrowLeft')) so.aimX = clamp(so.aimX - 160 * dt, 1150, PITCH.right);
      if (key('ArrowRight')) so.aimX = clamp(so.aimX + 160 * dt, 1150, PITCH.right);
      if (key('ArrowUp')) so.aimY = clamp(so.aimY - 160 * dt, 170, 310);
      if (key('ArrowDown')) so.aimY = clamp(so.aimY + 160 * dt, 170, 310);
      so.keeperY = PITCH.cy + Math.sin(state.time * 1.5) * 24;
      if (so.turn === 'away') {
        so.aiTimer += dt;
        if (so.aiTimer > 0.9) {
          so.aiTimer = 0;
          takeKick('away', 1180 + (so.rng() * 36 || 0), 190 + (so.rng() * 100 || 0));
        }
      } else if (app.clicked || pressed('Space')) {
        takeKick('home', so.aimX, so.aimY);
      }
    } else if (so.phase === 'flight') {
      so.flightT += dt;
      updateBall(so.ball, dt, PITCH);
      if (so.flightT > 0.7) {
        so.flightT = 0;
        so.ball.flying = false;
        if (so.finished) {
          so.phase = 'done';
          playSound('whistle');
        } else {
          so.phase = 'aim';
          if (so.turn === 'home') {
            so.turn = 'away';
            so.kickerName = kickerNameFor('away', so.kicksAway);
          } else {
            so.turn = 'home';
            so.round += 1;
            so.kickerName = kickerNameFor('home', so.kicksHome);
          }
          resetShootoutBall(so);
        }
      }
    } else if (so.phase === 'done') {
      if (app.clicked || pressed('Enter')) {
        state.shootout = null;
        state.screen = 'title';
      }
    }
  }

  // --- Drills ----------------------------------------------------------------

  function startDrillById(id) {
    const rng = createRng((Date.now() % 2147483647) || 7);
    const drill = createDrill(id, rng);
    startDrill(drill);
    state.drill = drill;
    state.screen = 'drill';
    return drill;
  }

  function updateDrillFrame(dt) {
    const d = state.drill;
    if (!d || d.phase !== 'active') return;
    const ix =
      (key('KeyD') || key('ArrowRight') ? 1 : 0) - (key('KeyA') || key('ArrowLeft') ? 1 : 0);
    const iy =
      (key('KeyS') || key('ArrowDown') ? 1 : 0) - (key('KeyW') || key('ArrowUp') ? 1 : 0);
    const speed = 280;
    d.player.x = clamp(d.player.x + ix * speed * dt, 60, 1220);
    d.player.y = clamp(d.player.y + iy * speed * dt, 80, 400);
    if (pressed('Space') || app.clicked) {
      if (d.def.id === 'shooting') {
        let angle;
        if (
          input.mouse.x > PITCH.left &&
          input.mouse.x < PITCH.right + 60 &&
          input.mouse.y > PITCH.top &&
          input.mouse.y < PITCH.bottom
        ) {
          angle = Math.atan2(input.mouse.y - d.ball.y, Math.max(100, input.mouse.x) - d.ball.x);
        } else {
          angle = Math.atan2(196 + d.rng() * 88 - d.ball.y, 1216 - d.ball.x);
        }
        shootDrill(d, angle, 0.8);
        playSound('kick');
      }
    }
    if (pressed('KeyX') && d.def.id === 'passing') {
      passDrill(d);
      playSound('kick');
    }
    const wasActive = d.phase === 'active';
    updateDrill(d, dt, state.settings.weather);
    if (wasActive && d.phase === 'done') playSound('whistle');
  }

  // --- Click routing -----------------------------------------------------------

  function routeClick(x, y) {
    if (app.helpOpen) {
      app.helpOpen = false;
      return;
    }
    if (state.screen === 'title') {
      for (const b of TITLE_BUTTONS) {
        if (hit(x, y, b)) {
          playSound('click');
          if (b.id === 'match') startMatch();
          else if (b.id === 'shootout') startShootout();
          else if (b.id === 'tournament') startTournament();
          else if (b.id === 'drill') {
            state.drill = null;
            state.screen = 'drill';
          }
          return;
        }
      }
      for (const row of SETTING_ROWS) {
        if (hit(x, y, { x: 760, y: row.y + 4, w: 36, h: 36 })) {
          cycleSetting(row.key, -1);
          return;
        }
        if (hit(x, y, { x: 1060, y: row.y + 4, w: 36, h: 36 })) {
          cycleSetting(row.key, 1);
          return;
        }
      }
      return;
    }
    if (state.screen === 'match') {
      if (app.paused) {
        for (const b of PAUSE_BUTTONS) {
          if (hit(x, y, b)) {
            if (b.id === 'resume') app.paused = false;
            else {
              state.match = null;
              state.screen = 'title';
              app.paused = false;
            }
            playSound('click');
            return;
          }
        }
        return;
      }
      const m = state.match;
      if (m && m.phase === 'play' && m.ball.owner === state.controlled) {
        doPass({ x, y });
      }
      return;
    }
    if (state.screen === 'tournament') {
      const t = state.tournament;
      if (!t) return;
      if (t.stage === 'semi' || t.stage === 'final') {
        playNextCupMatch();
        return;
      }
      if (t.stage === 'shop') {
        for (let i = 0; i < SHOP_ITEMS.length; i++) {
          if (hit(x, y, shopRowRect(i))) {
            buyUpgrade(SHOP_ITEMS[i].id);
            return;
          }
        }
        if (hit(x, y, CONTINUE_BUTTON)) {
          continueToFinal();
          return;
        }
      } else if (t.stage === 'champion' || t.stage === 'eliminated') {
        if (hit(x, y, TITLE_BACK_BUTTON)) {
          state.tournament = null;
          state.screen = 'title';
          playSound('click');
        }
      }
      return;
    }
    if (state.screen === 'drill') {
      const d = state.drill;
      if (!d) {
        for (let i = 0; i < DRILLS.length; i++) {
          if (hit(x, y, drillCardRect(i))) {
            playSound('click');
            startDrillById(DRILLS[i].id);
            return;
          }
        }
      } else if (d.phase === 'done') {
        if (hit(x, y, DRILL_BACK_BUTTON)) {
          state.drill = null;
          playSound('click');
        }
      }
      return;
    }
    if (state.screen === 'fulltime') {
      for (const b of FULLTIME_BUTTONS) {
        if (hit(x, y, b)) {
          playSound('click');
          if (b.id === 'again') startMatch();
          else {
            state.report = null;
            state.screen = 'title';
          }
          return;
        }
      }
    }
  }

  // --- Frame loop --------------------------------------------------------------

  let last = 0;
  let rafId = 0;

  function step(dt) {
    state.time += dt;
    // Prefer the input module's latched `pressed` set (populated on keydown,
    // cleared by endFrame) so a quick tap between frames is not missed;
    // fall back to diffing the held keys for inputs without the latch.
    app.justPressed =
      input.pressed instanceof Set
        ? new Set(input.pressed)
        : new Set([...input.keys].filter((k) => !app.prevKeys.has(k)));
    // Use the input module's latched click (set on mousedown, cleared by
    // endFrame) so a fast click between frames is not missed; fall back to
    // the down-edge for inputs without the latch.
    const clickedNow =
      typeof input.consumeClick === 'function'
        ? input.consumeClick()
        : input.mouse.down && !app.prevMouseDown;
    if (clickedNow) {
      app.clicked = { x: input.mouse.x, y: input.mouse.y };
    }
    if (pressed('KeyM')) {
      app.muted = !app.muted;
      setMuted(app.muted);
    }
    if (pressed('KeyH') && state.screen !== 'title') app.helpOpen = !app.helpOpen;
    if (pressed('Escape')) {
      if (app.helpOpen) app.helpOpen = false;
      else if (state.screen === 'match') app.paused = !app.paused;
      else if (
        state.screen === 'tournament' &&
        state.tournament &&
        (state.tournament.stage === 'semi' || state.tournament.stage === 'final')
      ) {
        state.tournament = null;
        state.screen = 'title';
      }
    }
    if (pressed('KeyP') && state.screen === 'match' && !app.helpOpen) {
      app.paused = !app.paused;
    }
    if (state.screen === 'title') {
      if (pressed('Enter') || pressed('Digit1')) startMatch();
      else if (pressed('Digit2')) startShootout();
      else if (pressed('Digit3')) startTournament();
      else if (pressed('Digit4')) {
        state.drill = null;
        state.screen = 'drill';
      }
    }
    if (state.screen === 'fulltime' && pressed('Enter')) startMatch();
    if (state.screen === 'tournament' && pressed('Enter')) playNextCupMatch();
    if (app.clicked) routeClick(app.clicked.x, app.clicked.y);
    if (!app.paused && !app.helpOpen) {
      if (state.screen === 'match') updateMatchFrame(dt);
      else if (state.screen === 'shootout') updateShootoutFrame(dt);
      else if (state.screen === 'drill') updateDrillFrame(dt);
    }
    if (render) render(ctx, app);
    app.prevKeys = new Set(input.keys);
    app.prevMouseDown = input.mouse.down;
    app.clicked = null;
    // Clear the input module's per-frame latches (click / pressed keys).
    if (typeof input.endFrame === 'function') input.endFrame();
  }

  function frame(t) {
    const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000 || 0.016));
    last = t;
    step(dt);
    rafId = requestAnimationFrame(frame);
  }

  function boot() {
    try {
      initAudio();
    } catch {
      // Audio unlocks on the first user gesture; not fatal.
    }
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const shot = params.get('shot');
      const seed = Number(params.get('seed') || 1);
      if (shot && SHOT_NAMES.includes(shot)) stageShot(app, shot, seed);
    }
    if (typeof requestAnimationFrame !== 'undefined') {
      rafId = requestAnimationFrame(frame);
    }
  }

  app.step = step;
  app.boot = boot;

  return app;
}

// ---------------------------------------------------------------------------
// Auto-boot in the browser. Guarded so importing this module in Node (tests)
// has no side effects.
// ---------------------------------------------------------------------------

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const start = () => {
    const canvas = document.getElementById('game') || document.querySelector('canvas');
    if (!canvas) return;
    const app = createApp(canvas);
    window.__game = app;
    window.__input = app.input;
    app.boot();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
}
