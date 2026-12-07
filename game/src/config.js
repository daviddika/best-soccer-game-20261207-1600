// config.js — one job: every tunable number and every line of text the
// game needs, in one place. All clubs, players and stadiums are invented
// for this game; none of them belong to a real team.

// The canvas is 1280x480. The stands eat the top and bottom strips, so the
// playable pitch is the inset rectangle below.
export const PITCH = {
  width: 1280,
  height: 480,
  left: 64,
  right: 1216,
  top: 84,
  bottom: 396,
  goalTop: 184,
  goalBottom: 296,
  goalDepth: 26,
  centerX: 640,
  centerY: 240,
};

// A half lasts 90 real seconds on screen and stands for 45 match minutes.
export const MATCH = {
  halfSeconds: 90,
  halfMinutes: 45,
  kickoffCountdown: 1.2,
  goalCelebration: 3.0,
  halftimePause: 4.0,
  shootoutRounds: 5,
};

// ------------------------------------------------------------------ teams --
// Eight invented clubs for the Harbor Lights Cup. Squad rows are
// [name, position, shirt number, rating]; the helper below turns them into
// player records. Each club has a home and an away kit, a playing style
// that nudges its AI, and a seven-player squad: a keeper plus six outfield.

function squad(rows) {
  return rows.map(([name, pos, num, rating]) => ({ name, pos, num, rating }));
}

function club(id, name, short, city, home, homeTrim, away, awayTrim, style, attack, defence, speed, motto, rows) {
  return {
    id, name, short, city,
    home, homeTrim, away, awayTrim,
    style, attack, defence, speed, motto,
    squad: squad(rows),
  };
}

export const TEAMS = [
  club('harbor', 'Harbor FC', 'HAR', 'Portside',
    '#1d7fd6', '#ffffff', '#f2f2f2', '#1d7fd6',
    'balanced', 72, 70, 71, 'The tide never stops.', [
      ['Marlo Vane', 'GK', 1, 74],
      ['Tomas Rill', 'DF', 4, 71],
      ['Juno Pike', 'DF', 3, 70],
      ['Kessa Marlowe', 'MF', 8, 73],
      ['Idris Cole', 'MF', 6, 72],
      ['Sana Whitfield', 'MF', 10, 76],
      ['Bram Okafor', 'FW', 9, 78],
    ]),
  club('ember', 'Ember United', 'EMB', 'Ashford',
    '#d63a1d', '#ffd23f', '#232323', '#ffd23f',
    'attacking', 78, 64, 74, 'Burn bright, finish brighter.', [
      ['Rurik Ash', 'GK', 1, 70],
      ['Dario Flint', 'DF', 2, 66],
      ['Mira Solano', 'DF', 5, 68],
      ['Petra Kovac', 'MF', 7, 74],
      ['Leif Anders', 'MF', 8, 72],
      ['Noor Haddad', 'MF', 11, 77],
      ['Cato Reyes', 'FW', 9, 80],
    ]),
  club('cobalt', 'Cobalt Rovers', 'COB', 'Northgate',
    '#232a8f', '#8fd0ff', '#8fd0ff', '#232a8f',
    'defensive', 66, 79, 68, 'A wall with boots on.', [
      ['Hale Brennan', 'GK', 1, 78],
      ['Oskar Lindt', 'DF', 4, 76],
      ['Femi Adeyemi', 'DF', 3, 75],
      ['Greta Voss', 'MF', 6, 70],
      ['Silas Grant', 'MF', 8, 71],
      ['Yuki Tanaka', 'MF', 10, 73],
      ['Dmitri Volkov', 'FW', 9, 72],
    ]),
  club('meadow', 'Meadowlark Town', 'MEA', 'Larkfield',
    '#2e9e4f', '#ffffff', '#fff3c4', '#2e9e4f',
    'passing', 71, 69, 73, 'Keep it on the grass.', [
      ['Alba Ferrer', 'GK', 1, 72],
      ['Nils Berger', 'DF', 2, 69],
      ['Rosa Delgado', 'DF', 5, 70],
      ['Theo Marchetti', 'MF', 6, 74],
      ['Ines Duarte', 'MF', 8, 75],
      ['Felix Bauer', 'MF', 7, 71],
      ['Omar Farouk', 'FW', 9, 76],
    ]),
  club('atlas', 'Atlas Athletic', 'ATL', 'Stonebridge',
    '#f2a900', '#1a1a1a', '#1a1a1a', '#f2a900',
    'physical', 73, 72, 66, 'Carry the game.', [
      ['Boris Kane', 'GK', 1, 73],
      ['Vera Novak', 'DF', 3, 73],
      ['Marcus Hale', 'DF', 4, 72],
      ['Zara Ahmed', 'MF', 6, 72],
      ['Pavel Orlov', 'MF', 8, 70],
      ['Lena Fischer', 'MF', 10, 74],
      ['Kwame Mensah', 'FW', 9, 77],
    ]),
  club('zephyr', 'Zephyr City', 'ZEP', 'Windhaven',
    '#7b2fbe', '#e0b3ff', '#e0b3ff', '#7b2fbe',
    'counter', 70, 68, 80, 'Gone before you blink.', [
      ['Iris Chen', 'GK', 1, 71],
      ['Hugo Weiss', 'DF', 2, 67],
      ['Amara Diallo', 'DF', 5, 69],
      ['Ravi Patel', 'MF', 6, 73],
      ['Sofia Rossi', 'MF', 8, 74],
      ['Elias Ford', 'MF', 11, 75],
      ['Nadia Karim', 'FW', 9, 78],
    ]),
  club('coral', 'Coral Coast', 'COR', 'Salt Bay',
    '#ff7a9e', '#0b3d5c', '#0b3d5c', '#ff7a9e',
    'flair', 76, 65, 75, 'Play it beautiful.', [
      ['Mateo Luna', 'GK', 1, 69],
      ['Chloe Dubois', 'DF', 3, 67],
      ['Anders Holm', 'DF', 4, 68],
      ['Priya Nair', 'MF', 7, 75],
      ['Jonas Beck', 'MF', 8, 73],
      ['Aisha Bello', 'MF', 10, 76],
      ['Lucas Meyer', 'FW', 9, 79],
    ]),
  club('frost', 'Frostvale FC', 'FRO', 'Snowline',
    '#bfe9ff', '#0d4d7a', '#0d4d7a', '#bfe9ff',
    'disciplined', 69, 74, 69, 'Cold heads, warm feet.', [
      ['Erik Sorensen', 'GK', 1, 75],
      ['Hanna Larsen', 'DF', 2, 74],
      ['Owen Clarke', 'DF', 5, 72],
      ['Marta Silva', 'MF', 6, 71],
      ['Tariq Aziz', 'MF', 8, 72],
      ['Elsa Berg', 'MF', 7, 73],
      ['Viktor Hale', 'FW', 9, 75],
    ]),
];

export function teamById(id) {
  for (const t of TEAMS) if (t.id === id) return t;
  return TEAMS[0];
}

// ------------------------------------------------------------- formations --
// Spots are fractions of the pitch (0..1 across, 0..1 down) for the team
// attacking to the right; the other side mirrors them. Index 0 is the
// keeper. Seven-a-side shapes: keeper plus six outfield players.

export const FORMATIONS = {
  '2-3-1': [
    { x: 0.05, y: 0.50 },
    { x: 0.26, y: 0.28 }, { x: 0.26, y: 0.72 },
    { x: 0.46, y: 0.22 }, { x: 0.44, y: 0.50 }, { x: 0.46, y: 0.78 },
    { x: 0.70, y: 0.50 },
  ],
  '3-2-1': [
    { x: 0.05, y: 0.50 },
    { x: 0.24, y: 0.20 }, { x: 0.22, y: 0.50 }, { x: 0.24, y: 0.80 },
    { x: 0.46, y: 0.32 }, { x: 0.46, y: 0.68 },
    { x: 0.70, y: 0.50 },
  ],
  '2-2-2': [
    { x: 0.05, y: 0.50 },
    { x: 0.26, y: 0.30 }, { x: 0.26, y: 0.70 },
    { x: 0.47, y: 0.30 }, { x: 0.47, y: 0.70 },
    { x: 0.70, y: 0.30 }, { x: 0.70, y: 0.70 },
  ],
  '1-3-2': [
    { x: 0.05, y: 0.50 },
    { x: 0.24, y: 0.50 },
    { x: 0.44, y: 0.20 }, { x: 0.42, y: 0.50 }, { x: 0.44, y: 0.80 },
    { x: 0.70, y: 0.32 }, { x: 0.70, y: 0.68 },
  ],
};

export const FORMATION_NAMES = Object.keys(FORMATIONS);

// ------------------------------------------------------------- difficulty --

export const DIFFICULTIES = [
  {
    id: 'amateur', label: 'Amateur',
    blurb: 'A gentle first kickabout. The other side presses softly and its keeper naps a little.',
    aiSpeed: 0.82, aiReact: 0.55, keeperSkill: 0.45, passError: 0.16, tackle: 0.45,
  },
  {
    id: 'pro', label: 'Pro',
    blurb: 'A proper contest. Quick pressing, clever runs, a keeper who reads the game.',
    aiSpeed: 0.97, aiReact: 0.8, keeperSkill: 0.65, passError: 0.09, tackle: 0.65,
  },
  {
    id: 'world', label: 'World Class',
    blurb: 'No mercy. The opposition hunts in packs and punishes every loose touch.',
    aiSpeed: 1.08, aiReact: 1.0, keeperSkill: 0.82, passError: 0.05, tackle: 0.85,
  },
];

export function difficultyById(id) {
  for (const d of DIFFICULTIES) if (d.id === id) return d;
  return DIFFICULTIES[1];
}

// ---------------------------------------------------------------- weather --

export const WEATHER = [
  { id: 'clear', label: 'Clear Day', blurb: 'Sunshine on the stripes. The ball zips along the grass.', friction: 0.985, bounce: 0.55 },
  { id: 'rain', label: 'Rainy Night', blurb: 'A slick pitch under the lights. Passes skid and shots stay low.', friction: 0.992, bounce: 0.42 },
  { id: 'dusk', label: 'Floodlit Dusk', blurb: 'Golden hour under the floodlights. The crowd is loudest at dusk.', friction: 0.985, bounce: 0.55 },
];

export function weatherById(id) {
  for (const w of WEATHER) if (w.id === id) return w;
  return WEATHER[0];
}

// -------------------------------------------------------------- upgrades --
// Tournament shop: coins are earned for goals and wins, spent between rounds.

export const UPGRADES = [
  { id: 'boots', name: 'Swift Boots', cost: 30, max: 3, blurb: '+6% sprint speed per level. Your wingers will feel it first.' },
  { id: 'strike', name: 'Striker Instinct', cost: 40, max: 3, blurb: '+8% shot power and +5% accuracy per level.' },
  { id: 'lungs', name: 'Iron Lungs', cost: 25, max: 3, blurb: 'Stamina drains 20% slower and refills 20% faster per level.' },
  { id: 'wall', name: 'The Wall', cost: 35, max: 3, blurb: 'Your keeper dives further and reacts sooner per level.' },
  { id: 'vision', name: 'Playmaker Vision', cost: 30, max: 3, blurb: 'Passes fly straighter and teammates make smarter runs per level.' },
];

export const COIN_REWARDS = { goal: 10, win: 50, draw: 20, cleanSheet: 25, shootoutWin: 40 };

// ------------------------------------------------------------ commentary --
// The commentator's lines. {home} / {away} are the short names, {player} a
// scorer, {min} the match minute. Kept in pools so no two matches sound alike.

export const COMMENTARY = {
  kickoff: [
    'And we are underway at the Harbor Lights Arena!',
    'The referee blows the whistle — {home} against {away} is on!',
    'A full house tonight, and the ball is rolling.',
    'Both sides look up for this one. Kick-off!',
  ],
  goal: [
    'GOAL! {player} finds the net and the crowd erupts!',
    'It is in! {player} buries it — what a finish!',
    'GOAL for {home}! The net ripples and the stands are bouncing!',
    'Clinical! {player} picks a corner and scores!',
    'The crowd is on its feet — {player} has scored!',
    'A thunderbolt! {player} leaves the keeper with no chance!',
  ],
  save: [
    'What a save! The keeper gets a strong hand to it.',
    'Denied! Brilliant goalkeeping at full stretch.',
    'The keeper reads it perfectly and turns it away.',
    'So close — but the keeper says no!',
  ],
  miss: [
    'Just wide! Inches away from the opener.',
    'Over the bar — the striker will want that one back.',
    'It flashes across the face of goal and away.',
    'A big chance goes begging!',
  ],
  tackle: [
    'A crunching tackle wins it back cleanly.',
    'Strong challenge — the ball is loose again.',
    'Perfectly timed slide, and the move breaks down.',
  ],
  pass: [
    'Neat one-touch football down the flank.',
    'A sweeping pass switches the play.',
    'Patient build-up as they probe for an opening.',
  ],
  halftime: [
    'The referee blows for half-time. A breather for both sides.',
    'Half-time here, and the second half promises more of the same.',
  ],
  fulltimeWin: [
    'Full time! {home} take the win and the crowd sings their name!',
    'It is over — a famous win for {home}!',
  ],
  fulltimeDraw: [
    'Full time, and it finishes level. Neither side could find a winner.',
    'Honours even at the final whistle.',
  ],
  fulltimeLoss: [
    'Full time — {away} take the spoils tonight.',
    'The whistle goes and {home} are beaten. A night to forget.',
  ],
  shootout: [
    'Penalties! Five kicks each, and the pressure is on.',
    'It all comes down to this. Nerves of steel required.',
  ],
  crowd: [
    'The crowd is in full voice behind the home side.',
    'A Mexican wave rolls around the stands!',
    'You can hear every chant from here — the noise is tremendous.',
    'The away end is bouncing, flags waving.',
  ],
};

export const CROWD_CHANTS = [
  'HAR-BOR! HAR-BOR!',
  'Olé, olé, olé!',
  'We are the champions of the bay!',
  'Sing for the Harbor, sing for the town!',
  'One more goal, one more goal!',
];

// -------------------------------------------------------------- help text --

export const HELP_LINES = [
  'Move: Arrow keys or WASD — your nearest player to the ball is yours.',
  'Pass: X or click anywhere on the pitch to pass toward it.',
  'Shoot: SPACE — tap for a placed shot, hold to charge power. Aim with your movement keys.',
  'Sprint: hold SHIFT — drains stamina (the green bar under your player).',
  'Tackle: run into the ball carrier, or press Z to lunge.',
  'Through ball: C — a pass into space ahead of a teammate.',
  'Switch player: TAB cycles to the next teammate.',
  'Pause: P or ESC. Mute: M. Help: H.',
  'Penalty shootout: move the aim with the mouse or arrow keys, click or SPACE to shoot.',
  'Win matches to earn coins, then spend them on upgrades between rounds.',
];

export const MENU_TIPS = [
  'Tip: sprinting drains stamina — save it for the break.',
  'Tip: a charged shot is powerful but slower to release.',
  'Tip: click the pitch to pass exactly where you point.',
  'Tip: your keeper dives further with The Wall upgrade.',
  'Tip: rainy pitches make the ball skid — keep passes short.',
  'Tip: through balls (C) beat a high defensive line.',
  'Tip: win the tournament to lift the Harbor Lights Cup.',
];

export const TOURNAMENT_BLURB =
  'Four clubs, one cup. Win the semi-final, then the final, and lift the Harbor Lights Cup. ' +
  'Goals and wins earn coins — spend them on upgrades between rounds.';

// Names for generated crowd fans and match officials (flavour only).
export const OFFICIALS = [
  'Referee: Dana Whitlock',
  'Assistant: Piotr Zielinski',
  'Fourth official: Mara Ellison',
];

export const STADIUMS = [
  { name: 'Harbor Lights Arena', city: 'Portside', capacity: '28,400' },
  { name: 'The Saltworks', city: 'Salt Bay', capacity: '19,200' },
  { name: 'Windhaven Bowl', city: 'Windhaven', capacity: '24,750' },
  { name: 'Northgate Fortress', city: 'Northgate', capacity: '31,000' },
];

// ------------------------------------------- extra commentary and flavour --
// A second shelf of lines so long matches never repeat themselves. The
// commentator draws from these pools by situation: weather, derby tension,
// late goals, saves, and the crowd finding its voice.

export const EXTRA_COMMENTARY = {
  lateGoal: [
    'Late drama! The Arena erupts as the ball hits the net!',
    'In the dying minutes — a goal that changes everything!',
    'The clock was the enemy, and they have beaten it!',
    'You can hear the roar from the harbour itself!',
  ],
  equaliser: [
    'Level again! This game refuses to sit still!',
    'The equaliser! And the momentum swings once more!',
    'Back on terms — what a response that is!',
  ],
  firstGoal: [
    'The deadlock is broken! The first goal of the game!',
    'There it is — the opener, and the crowd finds its voice!',
  ],
  woodwork: [
    'Off the woodwork! The post is still shaking!',
    'Inches from a goal — the frame saves the keeper!',
    'That one had goal written all over it until the post intervened!',
  ],
  dribble: [
    'He twists, he turns — the defender is left for dead!',
    'A mazy run! The crowd is on its feet!',
    'Past one, past two — this is wonderful to watch!',
  ],
  longShot: [
    'From distance! The keeper saw it late!',
    'He fancies it from range — and why not!',
    'A speculative effort that had the crowd gasping!',
  ],
  rain: [
    'The rain is coming down in sheets now, and the ball is skidding everywhere.',
    'A wet ball is a lively ball — the keepers are earning their money tonight.',
    'Puddles forming on the pitch, but the football flows on.',
  ],
  dusk: [
    'The floodlights hum and the shadows stretch long across the stripes.',
    'Golden hour at the Arena — the perfect setting for a cup tie.',
  ],
  crowdLoud: [
    'The home end is in full voice — you can barely hear yourself think.',
    'A wall of noise rolls down from the stands!',
    'The twelfth player is doing its job tonight.',
  ],
  comeback: [
    'From behind to in front — what a turnaround!',
    'They were down, they were out, and now they lead!',
  ],
  penaltySave: [
    'Saved! The keeper goes the right way and the Arena erupts!',
    'What a stop! The penalty is parried away!',
  ],
  penaltyGoal: [
    'Cool as you like — sent the keeper the wrong way!',
    'Dispatched! No doubt about that one!',
  ],
  halftimeTalk: [
    'The managers will have plenty to say at the break.',
    'Both sides head for the tunnel with the game in the balance.',
  ],
  finalWhistle: [
    'There goes the final whistle, and the Arena rises as one!',
    'It is all over! The players sink to their knees — or leap into the air!',
  ],
};

export const WEATHER_LINES = {
  clear: 'A perfect afternoon for football — the stripes are fresh and the ball is true.',
  rain: 'Rain on the roof, rain on the pitch, and a ball that will do unexpected things.',
  dusk: 'The lights are on, the sky is gold, and the cup is waiting for a winner.',
};

export const DERBY_LINES = [
  'Derby day at the Arena — the form book goes straight out of the window.',
  'These two do not like each other, and the first tackle will tell you everything.',
  'The crowd arrived early for this one. The noise started before kick-off.',
];

// Goal descriptions by where the shot came from.
export function goalDescription(scorer, minute, fromDistance) {
  if (fromDistance > 260) return `${scorer} scores from distance in the ${minute}th minute — an absolute rocket!`;
  if (minute >= 80) return `${scorer} scores late in the ${minute}th minute — the Arena erupts!`;
  if (minute <= 10) return `An early goal! ${scorer} strikes in the ${minute}th minute!`;
  return `${scorer} finds the net in the ${minute}th minute!`;
}

// Chants the crowd cycles through when the home side is winning.
export const WINNING_CHANTS = [
  'We are winning, we are winning, sing it loud and sing it long!',
  'Top of the league and top of the cup, Harbor never gives it up!',
  'One nil, two nil, three nil — count them up, the goals are free!',
];
