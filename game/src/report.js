// report.js — turn a finished match into the story of the game. A
// newspaper-style report (headline, opener, key moments, verdict), a
// man-of-the-match pick from the stats, and the per-player form record that
// carries across the tournament: goals, assists, form arrows and ratings.

import { HEADLINES, REPORT_OPENERS, REPORT_CLOSERS, manOfTheMatchVerdict } from './lore.js';
import { clamp } from './random.js';

export function pickHeadline(result, home, scorer) {
  const pool = HEADLINES[result] || HEADLINES.draw;
  const line = pool[Math.floor(Math.random() * pool.length)];
  return line
    .replaceAll('{home}', home.name)
    .replaceAll('{scorer}', scorer || 'The skipper');
}

export function buildReport(match, tactics) {
  const result = match.result || (match.scoreHome > match.scoreAway ? 'win' : match.scoreHome === match.scoreAway ? 'draw' : 'loss');
  const scorer = match.lastScorerName || match.homeTeam.squad[6].name;
  const headline = pickHeadline(result, match.homeTeam, scorer)
    .replaceAll('{away}', match.awayTeam.name);
  const opener = REPORT_OPENERS[Math.floor(Math.random() * REPORT_OPENERS.length)]
    .replaceAll('{home}', match.homeTeam.name)
    .replaceAll('{away}', match.awayTeam.name);
  const closer = REPORT_CLOSERS[Math.floor(Math.random() * REPORT_CLOSERS.length)];
  const totalPoss = match.stats.possessionHome + match.stats.possessionAway;
  const poss = totalPoss > 0 ? Math.round((match.stats.possessionHome / totalPoss) * 100) : 50;
  const moments = [];
  if (match.scoreHome + match.scoreAway === 0) {
    moments.push('No goals, but no shortage of incident: both keepers were called into action and both defences stood firm.');
  }
  if (match.scoreHome > 0) moments.push(`${match.homeTeam.short} found the net ${match.scoreHome} time${match.scoreHome > 1 ? 's' : ''}, and each goal lifted the Arena a little higher.`);
  if (match.stats.shotsHome >= 6) moments.push('The home attack peppered the goal — the shot count tells its own story.');
  if (match.stats.savesAway >= 3) moments.push(`${match.awayTeam.name}'s keeper kept the scoreline respectable with a string of fine saves.`);
  if (match.stats.tacklesHome >= 5) moments.push('The midfield battle was ferocious: tackles flew in from both sides and neither gave an inch.');
  if (poss >= 60) moments.push(`Possession belonged to ${match.homeTeam.short} (${poss}%), who moved the ball like they owned the pitch.`);
  if (poss <= 40) moments.push(`${match.awayTeam.short} bossed the ball (${100 - poss}%), but possession without goals is just passing practice.`);
  if (match.scoreHome === match.scoreAway && match.scoreHome >= 2) moments.push('A thriller that swung both ways — the crowd got their money\'s worth and then some.');
  const motm = manOfTheMatch(match);
  return {
    headline,
    opener,
    moments,
    closer,
    motm,
    poss,
    result,
  };
}

export function manOfTheMatch(match) {
  // The home player with the best blend of goals, shots and passes.
  const scorer = match.players.find((p) => p.team === 'home' && p.name === match.lastScorerName);
  const candidate = scorer || match.homePlayers[6];
  const goals = match.scoreHome;
  const shots = match.stats.shotsHome;
  const passes = match.stats.passesHome;
  return {
    name: candidate.name,
    pos: candidate.pos,
    num: candidate.num,
    verdict: manOfTheMatchVerdict(shots, passes, goals),
  };
}

// ------------------------------------------------------------ player form --
// Form travels with a player across the tournament: a goal lifts it, a quiet
// game lowers it, and it nudges the player's effective speed in matches.

export function createFormBook(players) {
  const book = {};
  for (const p of players) {
    book[p.name] = { goals: 0, assists: 0, games: 0, form: 0, rating: p.rating };
  }
  return book;
}

export function recordPlayerGame(book, match) {
  for (const p of match.homePlayers) {
    const entry = book[p.name];
    if (!entry) continue;
    entry.games++;
    if (p.name === match.lastScorerName) {
      entry.goals++;
      entry.form = clamp(entry.form + 2, -5, 5);
    } else if (match.stats.passesHome > 15) {
      entry.form = clamp(entry.form + 0.5, -5, 5);
    }
    if (match.result === 'loss') entry.form = clamp(entry.form - 1, -5, 5);
  }
  return book;
}

export function formArrow(form) {
  if (form >= 3) return '↑↑';
  if (form >= 1) return '↑';
  if (form <= -3) return '↓↓';
  if (form <= -1) return '↓';
  return '→';
}

export function formBonus(form) {
  // Each form point is worth 1% speed, capped at ±5%.
  return 1 + clamp(form, -5, 5) * 0.01;
}

// A one-line season summary for the tournament screen.
export function seasonSummary(book, teamName) {
  const entries = Object.values(book);
  const goals = entries.reduce((s, e) => s + e.goals, 0);
  const games = entries.reduce((s, e) => s + e.games, 0);
  const top = entries.slice().sort((a, b) => b.goals - a.goals)[0];
  const topName = Object.keys(book).find((k) => book[k] === top);
  return {
    goals,
    games,
    topScorer: topName || '—',
    topGoals: top ? top.goals : 0,
    line: `${teamName}: ${goals} goals in ${games} games. Top scorer: ${topName || '—'} (${top ? top.goals : 0}).`,
  };
}
