// Striker Sunset — lore for all 56 players.
//
// Built from the squads in config: one short bio line per player, drawn
// from the player's club, position and rating band. No names are hardcoded
// here — the list follows whatever squads config defines.

import * as config from './config.js';

// The team list may live under any of these names, as an array or as a
// map keyed by club code; each club's players may sit under players,
// squad or roster. Normalise all of those into one list of clubs.
const rawList = config.CLUBS || config.TEAMS || config.SQUADS || config.LEAGUE || [];
const CLUB_LIST = Array.isArray(rawList) ? rawList : Object.values(rawList || {});

function playersOf(club) {
  if (Array.isArray(club.players)) return club.players;
  if (Array.isArray(club.squad)) return club.squad;
  if (Array.isArray(club.roster)) return club.roster;
  return [];
}

function clubNameOf(club) {
  return club.name || club.club || club.title || '';
}

const POS_WORD = {
  GK: 'the last line',
  DF: 'a defensive rock',
  MF: 'the midfield engine',
  FW: 'the front-line finisher',
};

const POS_TRAIT = {
  GK: 'commands the box and talks the back line through every attack',
  DF: 'reads the game a step early and never shirks a tackle',
  MF: 'keeps the harbor ticking with every touch',
  FW: 'lives for the big moment in front of goal',
};

function ratingBand(rating) {
  const r = typeof rating === 'number' ? rating : 70;
  if (r >= 84) return 'one of the brightest stars in the Harbor Lights League';
  if (r >= 76) return 'a key figure in the side';
  if (r >= 68) return 'a reliable performer week in, week out';
  return 'a hungry prospect fighting for a starting shirt';
}

function bioFor(club, player) {
  const role = POS_WORD[player.pos] || 'a squad player';
  const trait = POS_TRAIT[player.pos] || 'does the hard work every week';
  const shirt = player.num ? `wears ${player.num}` : 'wears the shirt';
  return (
    `${player.name} ${shirt} for ${club.name} as ${role} — ` +
    `${trait}, ${ratingBand(player.rating)}.`
  );
}

export const PLAYER_LORE = CLUB_LIST.flatMap((club) =>
  playersOf(club).map((player) => ({
    player: player.name,
    club: clubNameOf(club),
    code: club.code || '',
    pos: player.pos,
    num: player.num,
    rating: player.rating,
    bio: bioFor({ name: clubNameOf(club), code: club.code || '' }, player),
  })),
);
