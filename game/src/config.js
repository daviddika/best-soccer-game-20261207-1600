// Striker Sunset — shared configuration.
// Every club, formation, difficulty, weather variant, upgrade, chant and
// commentary pool the game needs. All names are invented for this game.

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
  centreX: 640,
  centreY: 240,
  // Aliases: other modules spell the centre cx/cy or centerX/centerY and
  // the goal mouth goalMouthTop/goalMouthBottom. Without these the keeper
  // positioning and shootout aim read undefined and produce NaN.
  cx: 640,
  cy: 240,
  centerX: 640,
  centerY: 240,
  goalMouthTop: 184,
  goalMouthBottom: 296,
};

// A squad entry: { name, pos, num, rating }.
// pos is GK, DF, MF or FW. homeX/homeY live on the formation spot, not here.

export const CLUBS = [
  {
    id: "harbor",
    name: "Harbor FC",
    short: "HAR",
    style: "balanced",
    kit: "blue",
    kitColor: "#2563eb",
    squad: [
      { name: "Marlo Vane", pos: "GK", num: 1, rating: 74 },
      { name: "Tomas Rill", pos: "DF", num: 4, rating: 71 },
      { name: "Juno Pike", pos: "DF", num: 3, rating: 70 },
      { name: "Kessa Marlowe", pos: "MF", num: 8, rating: 73 },
      { name: "Idris Cole", pos: "MF", num: 6, rating: 72 },
      { name: "Sana Whitfield", pos: "MF", num: 10, rating: 76 },
      { name: "Bram Okafor", pos: "FW", num: 9, rating: 78 },
    ],
  },
  {
    id: "ember",
    name: "Ember United",
    short: "EMB",
    style: "attacking",
    kit: "red",
    kitColor: "#dc2626",
    squad: [
      { name: "Rurik Ash", pos: "GK", num: 1, rating: 70 },
      { name: "Dario Flint", pos: "DF", num: 2, rating: 66 },
      { name: "Mira Solano", pos: "DF", num: 5, rating: 68 },
      { name: "Petra Kovac", pos: "MF", num: 7, rating: 74 },
      { name: "Leif Anders", pos: "MF", num: 8, rating: 72 },
      { name: "Noor Haddad", pos: "MF", num: 11, rating: 77 },
      { name: "Cato Reyes", pos: "FW", num: 9, rating: 80 },
    ],
  },
  {
    id: "cobalt",
    name: "Cobalt Rovers",
    short: "COB",
    style: "defensive",
    kit: "navy",
    kitColor: "#1e3a8a",
    squad: [
      { name: "Silas Quill", pos: "GK", num: 1, rating: 73 },
      { name: "Orin Voss", pos: "DF", num: 2, rating: 70 },
      { name: "Hana Drey", pos: "DF", num: 3, rating: 69 },
      { name: "Felix Brand", pos: "DF", num: 4, rating: 71 },
      { name: "Milo Tanner", pos: "MF", num: 6, rating: 68 },
      { name: "Anya Sorel", pos: "MF", num: 8, rating: 72 },
      { name: "Dane Mercer", pos: "FW", num: 9, rating: 75 },
    ],
  },
  {
    id: "meadow",
    name: "Meadowlark Town",
    short: "MEA",
    style: "passing",
    kit: "green",
    kitColor: "#16a34a",
    squad: [
      { name: "Wren Halloway", pos: "GK", num: 1, rating: 71 },
      { name: "Theo Bramble", pos: "DF", num: 2, rating: 68 },
      { name: "Ivy Sloane", pos: "DF", num: 5, rating: 70 },
      { name: "Rowan Kett", pos: "MF", num: 6, rating: 74 },
      { name: "Lark Finch", pos: "MF", num: 8, rating: 75 },
      { name: "Elif Maren", pos: "MF", num: 10, rating: 73 },
      { name: "Jasper Wold", pos: "FW", num: 9, rating: 76 },
    ],
  },
  {
    id: "atlas",
    name: "Atlas City",
    short: "ATL",
    style: "physical",
    kit: "amber",
    kitColor: "#d97706",
    squad: [
      { name: "Bruno Kade", pos: "GK", num: 1, rating: 72 },
      { name: "Gus Harlow", pos: "DF", num: 2, rating: 69 },
      { name: "Rosa Venn", pos: "DF", num: 4, rating: 71 },
      { name: "Magnus Thorne", pos: "MF", num: 5, rating: 73 },
      { name: "Kip Donnelly", pos: "MF", num: 7, rating: 70 },
      { name: "Sable Frost", pos: "MF", num: 8, rating: 74 },
      { name: "Otto Lindqvist", pos: "FW", num: 9, rating: 79 },
    ],
  },
  {
    id: "zephyr",
    name: "Zephyr Athletic",
    short: "ZEP",
    style: "counter",
    kit: "teal",
    kitColor: "#0d9488",
    squad: [
      { name: "Nia Gale", pos: "GK", num: 1, rating: 70 },
      { name: "Cole Ashby", pos: "DF", num: 3, rating: 67 },
      { name: "Faye Lindon", pos: "DF", num: 4, rating: 69 },
      { name: "Hugo Vale", pos: "MF", num: 6, rating: 71 },
      { name: "Tara Swift", pos: "MF", num: 7, rating: 75 },
      { name: "Ezra Moon", pos: "MF", num: 10, rating: 74 },
      { name: "Lena Cross", pos: "FW", num: 9, rating: 77 },
    ],
  },
  {
    id: "coral",
    name: "Coral Coast",
    short: "COR",
    style: "flair",
    kit: "coral",
    kitColor: "#f97316",
    squad: [
      { name: "Marina Solis", pos: "GK", num: 1, rating: 69 },
      { name: "Dune Harper", pos: "DF", num: 2, rating: 67 },
      { name: "Paloma Reyes", pos: "DF", num: 3, rating: 70 },
      { name: "Rio Castellan", pos: "MF", num: 6, rating: 73 },
      { name: "Skye Delgado", pos: "MF", num: 8, rating: 76 },
      { name: "Corin Vale", pos: "MF", num: 10, rating: 72 },
      { name: "Zola Mariner", pos: "FW", num: 9, rating: 78 },
    ],
  },
  {
    id: "frost",
    name: "Frostvale United",
    short: "FRO",
    style: "defensive",
    kit: "ice",
    kitColor: "#7dd3fc",
    squad: [
      { name: "Ivar Snow", pos: "GK", num: 1, rating: 75 },
      { name: "Birgit Hale", pos: "DF", num: 2, rating: 71 },
      { name: "Sven Arlo", pos: "DF", num: 3, rating: 70 },
      { name: "Freya Nott", pos: "DF", num: 5, rating: 69 },
      { name: "Kari Solberg", pos: "MF", num: 6, rating: 72 },
      { name: "Emil Frost", pos: "MF", num: 8, rating: 71 },
      { name: "Aldis Rune", pos: "FW", num: 9, rating: 74 },
    ],
  },
];

// Alias used by several importers.
export const TEAMS = CLUBS;

export function findTeamById(id) {
  return CLUBS.find((c) => c.id === id) || CLUBS[0];
}
export const getTeamById = findTeamById;
export const findClubById = findTeamById;

// Formation spots as pitch fractions: x 0 = own goal line, x 1 = opponent
// goal line; y 0 = top touchline, y 1 = bottom touchline. Index 0 is the
// goalkeeper. The away team mirrors x (1 - x).
export const FORMATIONS = {
  "2-3-1": [
    { x: 0.05, y: 0.5, pos: "GK" },
    { x: 0.22, y: 0.28, pos: "DF" },
    { x: 0.22, y: 0.72, pos: "DF" },
    { x: 0.45, y: 0.22, pos: "MF" },
    { x: 0.45, y: 0.5, pos: "MF" },
    { x: 0.45, y: 0.78, pos: "MF" },
    { x: 0.68, y: 0.5, pos: "FW" },
  ],
  "3-2-1": [
    { x: 0.05, y: 0.5, pos: "GK" },
    { x: 0.22, y: 0.2, pos: "DF" },
    { x: 0.22, y: 0.5, pos: "DF" },
    { x: 0.22, y: 0.8, pos: "DF" },
    { x: 0.46, y: 0.32, pos: "MF" },
    { x: 0.46, y: 0.68, pos: "MF" },
    { x: 0.68, y: 0.5, pos: "FW" },
  ],
  "2-2-2": [
    { x: 0.05, y: 0.5, pos: "GK" },
    { x: 0.22, y: 0.28, pos: "DF" },
    { x: 0.22, y: 0.72, pos: "DF" },
    { x: 0.46, y: 0.3, pos: "MF" },
    { x: 0.46, y: 0.7, pos: "MF" },
    { x: 0.66, y: 0.32, pos: "FW" },
    { x: 0.66, y: 0.68, pos: "FW" },
  ],
  "1-3-2": [
    { x: 0.05, y: 0.5, pos: "GK" },
    { x: 0.24, y: 0.5, pos: "DF" },
    { x: 0.44, y: 0.2, pos: "MF" },
    { x: 0.44, y: 0.5, pos: "MF" },
    { x: 0.44, y: 0.8, pos: "MF" },
    { x: 0.66, y: 0.32, pos: "FW" },
    { x: 0.66, y: 0.68, pos: "FW" },
  ],
};
export const FORMATION_NAMES = Object.keys(FORMATIONS);

export function findFormationByName(name) {
  return FORMATIONS[name] || FORMATIONS["2-3-1"];
}

export const DIFFICULTIES = [
  { id: "amateur", name: "Amateur", passError: 0.6, aiSpeed: 0.88, keeperReaction: 0.75 },
  { id: "pro", name: "Pro", passError: 1.0, aiSpeed: 1.0, keeperReaction: 1.0 },
  { id: "world", name: "World Class", passError: 1.4, aiSpeed: 1.12, keeperReaction: 1.25 },
];

export function findDifficultyById(id) {
  return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[1];
}
export const getDifficultyById = findDifficultyById;

export const WEATHER = [
  { id: "clear", name: "Clear Day", friction: 0.985, bounce: 0.55, label: "Clear Day" },
  { id: "rain", name: "Rainy Night", friction: 0.992, bounce: 0.42, label: "Rainy Night" },
  { id: "dusk", name: "Floodlit Dusk", friction: 0.985, bounce: 0.55, label: "Floodlit Dusk" },
];
export const WEATHER_VARIANTS = WEATHER;

export function findWeatherById(id) {
  return WEATHER.find((w) => w.id === id) || WEATHER[0];
}
export const getWeatherById = findWeatherById;

export const UPGRADES = [
  { id: "boots", name: "Swift Boots", cost: 30, max: 3, desc: "+6% sprint speed per level" },
  { id: "strike", name: "Striker Instinct", cost: 40, max: 3, desc: "+shot power and accuracy per level" },
  { id: "lungs", name: "Iron Lungs", cost: 25, max: 3, desc: "Stamina drains 20% slower and refills 20% faster per level" },
  { id: "wall", name: "The Wall", cost: 35, max: 3, desc: "Keeper dives further and reacts sooner per level" },
  { id: "vision", name: "Playmaker Vision", cost: 30, max: 3, desc: "Passes fly straighter per level" },
];
export const UPGRADE_LIST = UPGRADES;

export function findUpgradeById(id) {
  return UPGRADES.find((u) => u.id === id) || null;
}

export const COIN_REWARDS = { goal: 10, win: 50, draw: 25, tournamentStart: 100 };

export const CHANTS = [
  "Harbor! Harbor! Harbor FC!",
  "Blue tide rising, hear us roar!",
  "Sunset strikers, score once more!",
  "Ole, ole, ole, Harbor!",
  "From the docks to the top of the league!",
  "One more goal beneath the sunset!",
  "Harbor hearts never give in!",
  "Sing for the blue, sing for the bay!",
];

export const COMMENTARY = {
  goal: [
    "GOAL! A thunderbolt into the net!",
    "GOAL! The sunset crowd erupts!",
    "GOAL! Clinical finish, keeper had no chance!",
    "GOAL! That one will be replayed all week!",
    "GOAL! Pure striking instinct!",
  ],
  save: [
    "What a save! The keeper flies across his line!",
    "Brilliant stop! Palms it away at full stretch!",
    "The Wall stands tall — saved!",
    "Incredible reflexes from the goalkeeper!",
    "Denied! The keeper reads it perfectly!",
  ],
  tackle: [
    "A crunching tackle wins it back!",
    "Perfectly timed challenge!",
    "He nicks it away cleanly!",
    "Strong in the tackle — possession turned over!",
  ],
  kickoff: [
    "And we are underway beneath the sunset!",
    "The referee blows the whistle — play begins!",
    "Kickoff! Harbor FC get us started!",
    "The match is on — ninety seconds of sunset football!",
  ],
};

export const HELP_TEXT = [
  "Move: WASD or arrow keys. Sprint: hold Shift.",
  "Pass: click a teammate, or press Space to pass to the nearest one.",
  "Shoot: hold and release the mouse, or press Enter — longer hold, harder shot.",
  "Tackle: press X when close to the ball carrier.",
  "Through ball: press C to slip a runner in behind.",
  "Pause: P. Switch tactics: T cycles mentality, G cycles pressing.",
  "Win matches to earn coins, then spend them on upgrades in the shop.",
];
export const HELP_LINES = HELP_TEXT;
