// Striker Sunset — the newspaper match report.
//
// Takes a finished match state and returns an all-caps newspaper headline,
// a few body lines, and the man of the match: the highest-rated home scorer,
// or the best-performing home player when nobody scored.

function clubName(team, fallback) {
  if (!team) return fallback;
  return typeof team === 'string' ? team : team.name || fallback;
}

function lastName(full) {
  const parts = String(full || '').trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0] || 'Unknown';
}

// Goal events from the match log, tolerating object or string entries.
function goalEvents(match) {
  const events = [];
  const log = Array.isArray(match.log) ? match.log : [];
  for (const entry of log) {
    if (entry && typeof entry === 'object' && entry.type === 'goal') {
      events.push({
        name: entry.scorer || entry.scorerName || entry.player || '',
        team: entry.team || '',
        minute: entry.minute ?? entry.clock ?? null,
      });
    }
  }
  if (events.length === 0 && match.lastScorerName) {
    events.push({ name: match.lastScorerName, team: 'home', minute: null });
  }
  return events;
}

function minuteText(minute, match) {
  if (typeof minute === 'number') return `${minute}'`;
  return '';
}

export function buildReport(match) {
  const home = clubName(match.homeTeam, 'Harbor FC');
  const away = clubName(match.awayTeam, 'Ember United');
  const hs = match.scoreHome ?? 0;
  const as = match.scoreAway ?? 0;
  const goals = goalEvents(match);
  const homeGoals = goals.filter((g) => g.team === 'home' || !g.team);
  const stats = match.stats || {};

  // Man of the match: highest-rated home scorer; otherwise the best-rated
  // home player (most goals breaks ties).
  const homePlayers = match.homePlayers || [];
  const scorerCounts = {};
  for (const g of homeGoals) {
    if (g.name) scorerCounts[g.name] = (scorerCounts[g.name] || 0) + 1;
  }
  let manOfTheMatch = null;
  const scorers = homePlayers.filter((p) => scorerCounts[p.name]);
  if (scorers.length > 0) {
    scorers.sort(
      (a, b) =>
        scorerCounts[b.name] - scorerCounts[a.name] || (b.rating || 0) - (a.rating || 0),
    );
    manOfTheMatch = scorers[0];
  } else if (homePlayers.length > 0) {
    manOfTheMatch = [...homePlayers].sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
  }

  const scoreLine = `${home.toUpperCase()} ${hs}-${as} ${away.toUpperCase()}`;
  let headline;
  if (hs > as) {
    const hero = manOfTheMatch ? lastName(manOfTheMatch.name).toUpperCase() : 'HARBOR';
    const feat = homeGoals.length >= 2 && scorerCounts[manOfTheMatch?.name] >= 2 ? 'DOUBLE' : 'WINNER';
    headline = `${scoreLine}: ${hero} ${feat} SINKS ${away.toUpperCase()}`;
  } else if (hs === as) {
    headline = `${scoreLine}: HONOURS EVEN AT THE HARBOR`;
  } else {
    headline = `${scoreLine}: ${away.toUpperCase()} STUN HARBOR`;
  }

  const body = [];
  const scorerLine =
    goals.length > 0
      ? `Goals: ${goals
          .map((g) => {
            const min = minuteText(g.minute, match);
            return `${g.name || 'Unknown'}${min ? ` ${min}` : ''}`;
          })
          .join(', ')}.`
      : 'No goals in open play — a goalless stalemate under the harbor lights.';
  body.push(`${home} ${hs}, ${away} ${as}. ${scorerLine}`);
  body.push(
    `Shots ${stats.shotsHome ?? 0}-${stats.shotsAway ?? 0} · Passes ${stats.passesHome ?? 0}-${stats.passesAway ?? 0} · Tackles ${stats.tacklesHome ?? 0}-${stats.tacklesAway ?? 0}.`,
  );
  if (manOfTheMatch) {
    body.push(
      `Man of the match: ${manOfTheMatch.name} (${manOfTheMatch.pos}, rated ${manOfTheMatch.rating ?? '—'}) — the Harbor crowd sang his name long after the whistle.`,
    );
  }
  body.push(
    hs > as
      ? 'Harbor take the points and the harbor lights burn a little brighter tonight.'
      : hs === as
        ? 'Both sides leave with a point, and the cup race stays wide open.'
        : 'Harbor will want this one back — the next home game cannot come soon enough.',
  );

  return { headline, body, manOfTheMatch };
}
