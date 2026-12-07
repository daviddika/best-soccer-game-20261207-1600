// Striker Sunset — screenshot staging.
//
// When the page URL carries ?shot=<name>&seed=<n>, stageShot jumps straight
// into that scene so the screenshots are real renders of real play:
//   kickoff — a match at kickoff, 0-0
//   play    — open play, Harbor 1-0 up, partway through the first half
//   penalty — a shootout in round 3, Harbor 2-1 up
//   goal    — the goal celebration, Harbor 2-1 up
// Once the scene is set up, window.__shotReady is flagged after a short
// delay so the screenshot runner knows the frame is drawn.

export const SHOT_NAMES = ['kickoff', 'play', 'penalty', 'goal'];

function flagReady() {
  if (typeof window === 'undefined') return;
  setTimeout(() => {
    window.__shotReady = true;
  }, 350);
}

export function stageShot(app, name, seed) {
  const s = typeof seed === 'number' ? seed : Number(seed) || 1;

  if (name === 'penalty') {
    app.startShootout({ seed: s });
    const so = app.state.shootout;
    so.round = 3;
    so.kicksHome = 2;
    so.kicksAway = 2;
    so.goalsHome = 2;
    so.goalsAway = 1;
    so.turn = 'home';
    so.phase = 'aim';
    so.finished = false;
    so.winner = null;
    so.lastOutcome = 'goal';
    so.log.push('Round 3 — Harbor lead 2-1. The harbor holds its breath.');
  } else if (name === 'play') {
    app.startMatch({ seed: s });
    const m = app.state.match;
    m.scoreHome = 1;
    m.scoreAway = 0;
    m.half = 1;
    m.clock = 47;
    m.phase = 'play';
  } else if (name === 'goal') {
    app.startMatch({ seed: s });
    const m = app.state.match;
    m.scoreHome = 2;
    m.scoreAway = 1;
    m.half = 2;
    m.clock = 30;
    m.phase = 'goal';
    // Hold the celebration for the full banner time; without this the
    // phase timer (left at 0 by the fresh match) expires on the first
    // frame and the kickoff reset runs before the screenshot.
    m.phaseTimer = 2.5;
    m.lastScorer = m.homePlayers?.find((p) => p.pos === 'FW') || null;
    m.lastScorerName = m.lastScorer ? m.lastScorer.name : 'Bram Okafor';
    // Rest the ball in the net so the celebration frame reads as a goal.
    m.ball.owner = null;
    m.ball.x = 1224;
    m.ball.y = 240;
    m.ball.z = 0;
    m.ball.vx = 0;
    m.ball.vy = 0;
    m.ball.scored = true;
    if (Array.isArray(m.log)) {
      m.log.push({ type: 'goal', scorer: m.lastScorerName, team: 'home', minute: 68 });
    }
  } else {
    // kickoff (and the default for an unknown name)
    app.startMatch({ seed: s });
  }

  flagReady();
  return app.state;
}
