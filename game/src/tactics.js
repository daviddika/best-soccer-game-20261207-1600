// Striker Sunset — tactics: mentalities, pressing, subs and team talks.
// A tactics object is small state plus a log; cyclers move through the
// options and record each change so the newspaper can quote the manager.

export const MENTALITIES = [
  { id: "defend", label: "Defend Deep", pressLine: 0.3, pushUp: -40, risk: 0.3 },
  { id: "balanced", label: "Balanced", pressLine: 0.5, pushUp: 0, risk: 0.55 },
  { id: "attack", label: "All Out Attack", pressLine: 0.72, pushUp: 55, risk: 0.9 },
];

export const PRESSING_STYLES = [
  { id: "stand", label: "Stand Off", chase: 1, stamina: 0.7 },
  { id: "press", label: "Press", chase: 2, stamina: 1.0 },
  { id: "gegen", label: "Gegenpress", chase: 3, stamina: 1.35 },
];
// Friendlier aliases for importers that use different names.
export const PRESSING = PRESSING_STYLES;
export const MENTALITY_LIST = MENTALITIES;

export function createTactics() {
  return {
    mentality: "balanced",
    pressing: "press",
    subsMade: 0,
    maxSubs: 3,
    autoSubs: true,
    log: [],
  };
}
export const makeTactics = createTactics;

export function getMentality(tactics) {
  return MENTALITIES.find((m) => m.id === tactics.mentality) || MENTALITIES[1];
}
export const currentMentality = getMentality;

export function getPressing(tactics) {
  return PRESSING_STYLES.find((p) => p.id === tactics.pressing) || PRESSING_STYLES[1];
}
export const currentPressing = getPressing;

export function cycleMentality(tactics) {
  const idx = MENTALITIES.findIndex((m) => m.id === tactics.mentality);
  const next = MENTALITIES[(idx + 1) % MENTALITIES.length];
  tactics.mentality = next.id;
  tactics.log.push(`Mentality switched to ${next.label}.`);
  return next;
}

export function cyclePressing(tactics) {
  const idx = PRESSING_STYLES.findIndex((p) => p.id === tactics.pressing);
  const next = PRESSING_STYLES[(idx + 1) % PRESSING_STYLES.length];
  tactics.pressing = next.id;
  tactics.log.push(`Pressing switched to ${next.label}.`);
  return next;
}

export function getPushUp(tactics) {
  return getMentality(tactics).pushUp;
}
export function getPressLine(tactics) {
  return getMentality(tactics).pressLine;
}
export function getRisk(tactics) {
  return getMentality(tactics).risk;
}
export const riskAppetite = getRisk;
export const pushUpPixels = getPushUp;
export const pressLineFraction = getPressLine;

// Tired legs: at a stoppage, any home outfield player under 25 stamina is
// restored to 55 and counted as a substitution, up to the max subs.
export function tiredLegs(tactics, homePlayers) {
  let made = 0;
  for (const p of homePlayers) {
    if (tactics.subsMade >= tactics.maxSubs) break;
    if (p.pos === "GK") continue;
    if (p.stamina < 25) {
      p.stamina = 55;
      tactics.subsMade += 1;
      made += 1;
      tactics.log.push(`Fresh legs on for ${p.name} — stamina restored to 55.`);
    }
  }
  return made;
}
export const applyTiredLegs = tiredLegs;
export const makeSubs = tiredLegs;

export function tacticsSummary(tactics) {
  return `${getMentality(tactics).label} · ${getPressing(tactics).label} · Subs ${tactics.subsMade}/${tactics.maxSubs}`;
}
export const summary = tacticsSummary;

export function teamTalk(homeTeam, awayTeam, weather) {
  const lines = [];
  lines.push(`Boss's talk: ${homeTeam.name} play their ${homeTeam.style} game today.`);
  lines.push(`${awayTeam.name} come in ${awayTeam.style} — expect them to lean into it.`);
  if (weather?.id === "rain") {
    lines.push("Rainy night out there: keep it simple, first touch counts double.");
  } else if (weather?.id === "dusk") {
    lines.push("Under the floodlights now — the sunset crowd is loud, use it.");
  } else {
    lines.push("Clear day, firm pitch — pass it crisp and run beyond them.");
  }
  lines.push("Win your duels, protect Marlo's goal, and the goals will come.");
  lines.push("If it is level late on, trust the plan — do not chase the game alone.");
  return lines;
}

export function tacticsVerdict(tactics, result, goalsFor, goalsAgainst) {
  const m = getMentality(tactics).label;
  if (result === "win") {
    return `${m} worked a treat — ${goalsFor}-${goalsAgainst}, three points in the bag.`;
  }
  if (result === "draw") {
    return `${m} held firm for a ${goalsFor}-${goalsAgainst} draw — a point, but more was there.`;
  }
  return `${m} left us exposed in a ${goalsFor}-${goalsAgainst} defeat — time to rethink the plan.`;
}
export const verdict = tacticsVerdict;
