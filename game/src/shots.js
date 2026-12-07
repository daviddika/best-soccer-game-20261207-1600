// shots.js — put the game into four photogenic, deterministic states for
// the screenshots. Each state is a real game state (a live match, a
// shootout, a celebration) driven by the game's own code — never a mock
// drawing. The screenshot tool loads ?shot=<name>&seed=1 and waits for
// window.__shotReady.

import { PITCH } from './config.js';
import { createMatchState, createShootout } from './match.js';
import { difficultyById, weatherById } from './config.js';

// Staged states, keyed by the ?shot= value in the URL.
export function stageShot(app, name) {
  const seed = 1;
  const difficulty = difficultyById('pro');
  const weather = weatherById('clear');
  if (name === 'kickoff') {
    // 1-kickoff.jpg — the cover: kickoff, both teams in formation, 0–0, 00:00.
    app.startMatch({
      homeId: 'harbor', awayId: 'ember', formation: '2-3-1',
      difficulty, weather, mode: 'match', seed,
    });
    app.state.screen = 'match';
    app.state.match.phase = 'kickoff';
    app.state.match.phaseTimer = 5;
    app.state.match.clock = 0;
    app.state.match.half = 1;
    app.state.match.log = [{ min: 0, text: 'And we are underway at the Harbor Lights Arena!' }];
    app.state.controlled = app.state.match.homePlayers[6];
    return true;
  }
  if (name === 'play') {
    // 2-play.jpg — mid-match: 1–0, minute 34, ball loose in midfield.
    app.startMatch({
      homeId: 'harbor', awayId: 'ember', formation: '2-3-1',
      difficulty, weather, mode: 'match', seed,
    });
    const m = app.state.match;
    m.phase = 'play';
    m.clock = 68; // minute 34 of the first half
    m.half = 1;
    m.scoreHome = 1;
    m.scoreAway = 0;
    m.lastScorerName = 'Bram Okafor';
    m.log = [
      { min: 34, text: 'Neat one-touch football down the flank.' },
      { min: 31, text: 'GOAL! Bram Okafor finds the net and the crowd erupts!' },
    ];
    // Ball at the feet of the controlled striker, midfield battle around him.
    const ball = m.ball;
    m.homePlayers.forEach((p) => { p.hasBall = false; });
    m.awayPlayers.forEach((p) => { p.hasBall = false; });
    m.homePlayers[6].x = 745; m.homePlayers[6].y = 225;
    m.homePlayers[6].hasBall = true;
    ball.owner = m.homePlayers[6];
    ball.x = 760;
    ball.y = 210;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = 'home';
    // Spread the teams around a real midfield moment.
    m.homePlayers[4].x = 640; m.homePlayers[4].y = 300;
    m.homePlayers[5].x = 820; m.homePlayers[5].y = 170;
    m.awayPlayers[4].x = 800; m.awayPlayers[4].y = 240;
    m.awayPlayers[5].x = 700; m.awayPlayers[5].y = 150;
    app.state.screen = 'match';
    app.state.controlled = m.homePlayers[6];
    app.state.crowd.excitement = 0.5;
    return true;
  }
  if (name === 'penalty') {
    // 3-penalty.jpg — shootout, round 3, aim on the goal, keeper set.
    const s = createShootout({ homeId: 'harbor', awayId: 'ember', difficulty, weather, seed });
    s.round = 3;
    s.kicksHome = 2;
    s.kicksAway = 2;
    s.goalsHome = 2;
    s.goalsAway = 1;
    s.turn = 'home';
    s.aimX = PITCH.right - 14;
    s.aimY = 214;
    s.log = ['GOAL! Bram Okafor scores.', 'Saved! The keeper guesses right.'];
    app.state.screen = 'shootout';
    app.state.shootout = s;
    app.state.match = null;
    app.state.crowd.excitement = 0.7;
    return true;
  }
  if (name === 'goal') {
    // 4-goal.jpg — goal celebration: 2–1, minute 67, confetti, GOAL! banner.
    app.startMatch({
      homeId: 'harbor', awayId: 'ember', formation: '2-3-1',
      difficulty, weather: weatherById('dusk'), mode: 'match', seed,
    });
    const m = app.state.match;
    m.phase = 'goal';
    m.phaseTimer = 2.4;
    m.clock = 44; // minute 67 of the second half
    m.half = 2;
    m.scoreHome = 2;
    m.scoreAway = 1;
    m.lastScorer = 'home';
    m.lastScorerName = 'Sana Whitfield';
    m.log = [
      { min: 67, text: 'GOAL! Sana Whitfield finds the net and the crowd erupts!' },
      { min: 61, text: 'A sweeping pass switches the play.' },
    ];
    m.ball.x = PITCH.right - 30;
    m.ball.y = PITCH.centerY;
    m.ball.owner = null;
    m.homePlayers.forEach((p) => { p.hasBall = false; });
    m.awayPlayers.forEach((p) => { p.hasBall = false; });
    m.homePlayers[6].x = 1080; m.homePlayers[6].y = 240;
    m.homePlayers[5].x = 1000; m.homePlayers[5].y = 300;
    m.homePlayers[4].x = 980; m.homePlayers[4].y = 180;
    app.state.screen = 'match';
    app.state.controlled = m.homePlayers[6];
    app.state.crowd.excitement = 1;
    app.state.crowd.wave = 0.5;
    app.spawnCelebration(1120, 240);
    return true;
  }
  return false;
}

export const SHOT_NAMES = ['kickoff', 'play', 'penalty', 'goal'];
