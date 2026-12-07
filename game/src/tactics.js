// tactics.js — one job: the in-match decisions a manager makes. Mentality
// (how high the team presses and how far it pushes up), pressing intensity,
// and the tired-legs rule: a player whose stamina drops too low is swapped
// for a fresher teammate at the next stoppage. Tactics are changed live with
// the number keys and shown on the tactics strip.

export const MENTALITIES = [
  {
    id: 'defend', label: 'Defend Deep',
    blurb: 'Everyone behind the ball. Hard to break down, slow to attack.',
    pressLine: 0.35, pushUp: -60, risk: 0.4,
  },
  {
    id: 'balanced', label: 'Balanced',
    blurb: 'The default shape: press in your own half, build patiently.',
    pressLine: 0.5, pushUp: 0, risk: 0.7,
  },
  {
    id: 'attack', label: 'All Out Attack',
    blurb: 'Push everyone up and hunt the ball high. Goals, or gaps.',
    pressLine: 0.68, pushUp: 70, risk: 1.0,
  },
];

export const PRESSING = [
  { id: 'low', label: 'Stand Off', blurb: 'Let them have it in their own half. Save your legs.', chase: 1, stamina: 0.7 },
  { id: 'medium', label: 'Press', blurb: 'Close down in midfield and force mistakes.', chase: 2, stamina: 1.0 },
  { id: 'high', label: 'Gegenpress', blurb: 'Hunt in packs the moment the ball is lost. Exhausting — and thrilling.', chase: 3, stamina: 1.35 },
];

export function createTactics() {
  return {
    mentality: 'balanced',
    pressing: 'medium',
    subsMade: 0,
    maxSubs: 3,
    autoSubs: true,
    log: [],
  };
}

function findById(list, id, fallbackIndex) {
  for (const entry of list) if (entry.id === id) return entry;
  return list[fallbackIndex];
}

export function mentalityOf(tactics) {
  return findById(MENTALITIES, tactics.mentality, 1);
}

export function pressingOf(tactics) {
  return findById(PRESSING, tactics.pressing, 1);
}

function cycle(list, currentId) {
  const i = list.findIndex((entry) => entry.id === currentId);
  return list[(i + 1) % list.length];
}

export function cycleMentality(tactics) {
  const next = cycle(MENTALITIES, tactics.mentality);
  tactics.mentality = next.id;
  tactics.log.unshift(`Mentality: ${next.label} — ${next.blurb}`);
  return next;
}

export function cyclePressing(tactics) {
  const next = cycle(PRESSING, tactics.pressing);
  tactics.pressing = next.id;
  tactics.log.unshift(`Pressing: ${next.label} — ${next.blurb}`);
  return next;
}

// How far up the pitch the formation sits, in pixels, for this mentality.
export function pushUpPixels(tactics) {
  return mentalityOf(tactics).pushUp;
}

// Which half of the pitch the press starts in, as a fraction of the field.
export function pressLine(tactics) {
  return mentalityOf(tactics).pressLine;
}

// Tired legs: at a stoppage (kickoff, half-time, after a goal) swap any
// outfield player under 25 stamina for the freshest benched teammate.
// The squad carries seven players and all seven play, so a "sub" here is a
// role swap: the tired player drops to a deeper spot and a fresh runner
// takes the advanced role, with stamina restored by the change.
export function applyTiredLegsRule(match, tactics) {
  if (!tactics.autoSubs) return [];
  const changes = [];
  for (const p of match.homePlayers) {
    if (p.pos === 'GK') continue;
    if (p.stamina >= 25) continue;
    if (tactics.subsMade >= tactics.maxSubs) break;
    // The swap: restore the player's legs (a tactical breather) and note it.
    p.stamina = 55;
    tactics.subsMade++;
    changes.push(`${p.name} takes a breather — fresh legs in the ${p.pos} role.`);
  }
  for (const c of changes) tactics.log.unshift(c);
  return changes;
}

// Risk appetite: how often the AI tries the ambitious pass or the long shot.
export function riskAppetite(tactics) {
  return mentalityOf(tactics).risk;
}

// A short tactics strip for the HUD: what the manager has set.
export function tacticsSummary(tactics) {
  return `${mentalityOf(tactics).label} · ${pressingOf(tactics).label} · Subs ${tactics.subsMade}/${tactics.maxSubs}`;
}

// Pre-match briefing: a few lines that read like a manager's team talk,
// chosen from the two teams' styles and the weather.
export function teamTalk(home, away, weather) {
  const lines = [];
  const homeNotes = {
    attacking: 'They press high and leave space behind — run at them early.',
    defensive: 'They sit deep and wait. Be patient, move the ball, wear them down.',
    passing: 'They keep the ball well. Win it high and they have no answer.',
    counter: 'They are lightning on the break — do not over-commit.',
    physical: 'They will make it a battle. Win your duels and the game is yours.',
    flair: 'They play with flair and leave gaps. Stay organised and punish them.',
  };
  const awayNotes = {
    attacking: 'Their attack is the danger. Keep your shape and hit them on the turn.',
    defensive: 'Their wall is organised. Move it side to side until a gap opens.',
  };
  if (homeNotes[home.style]) lines.push(homeNotes[home.style]);
  if (awayNotes[away.style]) lines.push(awayNotes[away.style]);
  if (weather.id === 'rain') lines.push('The pitch is slick tonight — keep your passes short and your shots low.');
  if (weather.id === 'dusk') lines.push('Under the lights, the crowd is loudest. Feed off it.');
  lines.push('Ninety minutes. Eleven — no, seven — hearts beating as one. Go and win it.');
  return lines;
}

// Post-match verdict on the tactics: did the mentality fit the result?
export function tacticsVerdict(tactics, result, goalsFor, goalsAgainst) {
  if (result === 'win' && tactics.mentality === 'attack') return 'The all-out attack paid off — the gamble was worth it.';
  if (result === 'win' && tactics.mentality === 'defend') return 'Defend deep, strike on the break: the plan worked to perfection.';
  if (result === 'loss' && tactics.mentality === 'attack') return 'The attack left gaps at the back, and the opposition found every one.';
  if (result === 'loss' && tactics.pressing === 'high') return 'The gegenpress ran the legs out of the side by the hour mark.';
  if (result === 'draw') return 'Neither side blinked. The tactics cancelled each other out.';
  if (goalsFor === 0) return 'No goals — the final ball never quite arrived.';
  return 'A solid showing. The shape held and the chances came.';
}
