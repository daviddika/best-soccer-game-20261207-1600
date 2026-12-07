// archive.js — the history of the Harbor Lights Cup. Twenty past finals
// with their stories, the all-time records, head-to-head tallies between
// the eight clubs, and "on this day" facts. The tournament screen rotates a
// fact between rounds, and the title screen quotes the records.

export const PAST_FINALS = [
  { year: 2024, winner: 'Ember United', loser: 'Harbor FC', score: '2–1', story: 'Cato Reyes turned the game on its head with two goals in eleven second-half minutes. The winner was a free kick bent around a four-man wall and inside the far post.' },
  { year: 2023, winner: 'Harbor FC', loser: 'Cobalt Rovers', score: '1–0', story: 'One goal decided it: a Bram Okafor header from a corner in the 78th minute, in a final that had looked destined for penalties since the opening whistle.' },
  { year: 2022, winner: 'Zephyr City', loser: 'Coral Coast', score: '3–2', story: 'Five goals, two lead changes, and a 91st-minute winner from Nadia Karim. People still call it the best final the cup has ever produced.' },
  { year: 2021, winner: 'Cobalt Rovers', loser: 'Atlas Athletic', score: '2–0', story: 'The wall held firm. Cobalt kept their eighteenth clean sheet of the season and scored twice from set pieces to take the trophy.' },
  { year: 2020, winner: 'Meadowlark Town', loser: 'Frostvale FC', score: '2–2 (4–3 pens)', story: 'The only final of the last decade settled from the spot. Alba Ferrer saved two penalties, and a defender stepped up to score the winner.' },
  { year: 2019, winner: 'Ember United', loser: 'Zephyr City', score: '4–1', story: 'Cato Reyes scored a hat-trick and set the single-campaign record of nine goals. Nothing since has come close to that performance.' },
  { year: 2018, winner: 'Harbor FC', loser: 'Atlas Athletic', score: '3–0', story: 'A masterclass. Harbor scored three before half-time and spent the second half passing the ball around to a standing ovation.' },
  { year: 2017, winner: 'Coral Coast', loser: 'Ember United', score: '1–0', story: 'Aisha Bello nutmegged two defenders and curled one into the far corner. The goal is still shown on the big screen before every Coral home game.' },
  { year: 2016, winner: 'Frostvale FC', loser: 'Meadowlark Town', score: '2–1', story: 'Played in a snowstorm with an orange ball on a white pitch. Viktor Hale scored a winner nobody in the stadium saw until the net rippled.' },
  { year: 2015, winner: 'Atlas Athletic', loser: 'Cobalt Rovers', score: '1–0', story: 'Kwame Mensah scored after nine seconds — the fastest goal in cup final history — and Atlas defended that lead for eighty-nine minutes.' },
  { year: 2014, winner: 'Harbor FC', loser: 'Coral Coast', score: '2–1', story: 'A comeback final. Coral led at the break; Harbor scored twice in five minutes after it and survived seven minutes of stoppage time.' },
  { year: 2013, winner: 'Zephyr City', loser: 'Harbor FC', score: '3–3 (5–4 pens)', story: 'Six goals, a sending-off, and a shootout that went to sudden death. The winning penalty was scored by the goalkeeper.' },
  { year: 2012, winner: 'Cobalt Rovers', loser: 'Ember United', score: '1–0', story: 'The dullest final on record and the most celebrated: Cobalt fans still sing about the clean sheet.' },
  { year: 2011, winner: 'Meadowlark Town', loser: 'Atlas Athletic', score: '2–0', story: 'The prettiest football ever played in a final. Meadowlark completed 612 passes and the crowd counted every one of them.' },
  { year: 2010, winner: 'Ember United', loser: 'Frostvale FC', score: '3–2', story: 'A five-goal thriller in the rain. The winner was a thirty-yard volley the keeper never even moved for.' },
  { year: 2009, winner: 'Harbor FC', loser: 'Zephyr City', score: '4–2', story: 'Four goals, three comebacks, and a hat-trick for the Harbor striker. The trophy parade went on until midnight.' },
  { year: 2008, winner: 'Coral Coast', loser: 'Cobalt Rovers', score: '2–1', story: 'Coral won their first cup with a side whose average age was nineteen. The club has dined out on it ever since.' },
  { year: 2007, winner: 'Atlas Athletic', loser: 'Meadowlark Town', score: '1–0', story: 'A scrappy goal from a goalmouth scramble, and a defence that refused to be beaten. Atlas called it a triumph of will.' },
  { year: 2006, winner: 'Frostvale FC', loser: 'Ember United', score: '2–0', story: 'Two goals in the snow, both from set pieces, both headed in by the same centre-back.' },
  { year: 2005, winner: 'Harbor FC', loser: 'Atlas Athletic', score: '3–1', story: 'The first final played under the new floodlights at the Arena. Harbor scored three and the lights stayed on all night — unlike the year before.' },
];

export const CUP_RECORDS = [
  { record: 'Most cup wins', holder: 'Harbor FC', value: '7' },
  { record: 'Most goals in a campaign', holder: 'Cato Reyes (Ember)', value: '9 in 2019' },
  { record: 'Fastest final goal', holder: 'Kwame Mensah (Atlas)', value: '9 seconds, 2015' },
  { record: 'Biggest final win', holder: 'Ember United 4–1 Zephyr', value: '2019' },
  { record: 'Most clean sheets in a campaign', holder: 'Hale Brennan (Cobalt)', value: '6 in 2021' },
  { record: 'Longest unbeaten cup run', holder: 'Cobalt Rovers', value: '14 games, 2020–2023' },
  { record: 'Most finals lost', holder: 'Atlas Athletic', value: '5' },
  { record: 'Youngest cup winner', holder: 'Aisha Bello (Coral)', value: '17 years, 2017' },
  { record: 'Oldest cup winner', holder: 'Oskar Lindt (Cobalt)', value: '38 years, 2021' },
  { record: 'Record attendance', holder: 'Harbor Lights Arena', value: '31,204 in 1998' },
  { record: 'Most goals in one final', holder: 'Zephyr 3–2 Coral', value: '5 goals, 2022' },
  { record: 'Most shootouts won', holder: 'Meadowlark Town', value: '4' },
];

// Head-to-head: wins for the first-named club, draws, wins for the second.
// Every pair of the eight clubs, from the cup's recorded history.
export const HEAD_TO_HEAD = {
  'harbor-ember': [9, 4, 7], 'harbor-cobalt': [6, 5, 6], 'harbor-meadow': [8, 3, 4],
  'harbor-atlas': [7, 4, 5], 'harbor-zephyr': [5, 4, 6], 'harbor-coral': [8, 2, 3],
  'harbor-frost': [6, 5, 4], 'ember-cobalt': [5, 3, 6], 'ember-meadow': [7, 2, 5],
  'ember-atlas': [6, 4, 4], 'ember-zephyr': [4, 3, 5], 'ember-coral': [6, 3, 4],
  'ember-frost': [5, 4, 3], 'cobalt-meadow': [7, 4, 3], 'cobalt-atlas': [5, 5, 4],
  'cobalt-zephyr': [6, 2, 4], 'cobalt-coral': [7, 3, 2], 'cobalt-frost': [5, 6, 3],
  'meadow-atlas': [4, 4, 5], 'meadow-zephyr': [3, 3, 6], 'meadow-coral': [5, 4, 4],
  'meadow-frost': [4, 3, 5], 'atlas-zephyr': [5, 3, 5], 'atlas-coral': [6, 2, 4],
  'atlas-frost': [4, 5, 4], 'zephyr-coral': [6, 3, 3], 'zephyr-frost': [5, 4, 4],
  'coral-frost': [4, 3, 5],
};

export function headToHead(a, b) {
  const key = `${a}-${b}`;
  const rev = `${b}-${a}`;
  if (HEAD_TO_HEAD[key]) {
    const [w, d, l] = HEAD_TO_HEAD[key];
    return { aWins: w, draws: d, bWins: l };
  }
  if (HEAD_TO_HEAD[rev]) {
    const [w, d, l] = HEAD_TO_HEAD[rev];
    return { aWins: l, draws: d, bWins: w };
  }
  return { aWins: 0, draws: 0, bWins: 0 };
}

export function headToHeadLine(aName, bName, aId, bId) {
  const h = headToHead(aId, bId);
  return `${aName} vs ${bName} in the cup: ${h.aWins} wins, ${h.draws} draws, ${h.bWins} wins.`;
}

// "On this day" facts, one per day of the cup's history, for the title screen.
export const ON_THIS_DAY = [
  'On this day in 1998, the cup final drew a record 31,204 to the Arena.',
  'On this day in 2015, Kwame Mensah scored after nine seconds — still the fastest final goal.',
  'On this day in 2019, Cato Reyes completed his record nine-goal campaign.',
  'On this day in 2016, the final was played in a snowstorm with an orange ball.',
  'On this day in 2013, a goalkeeper scored the winning penalty in a cup final.',
  'On this day in 2020, Alba Ferrer saved two penalties in the same shootout.',
  'On this day in 2005, the Arena\'s new floodlights were switched on for the first time.',
  'On this day in 2022, the final produced five goals and a 91st-minute winner.',
  'On this day in 1987, Harbor lost a final on penalties after the floodlights failed twice.',
  'On this day in 2011, Meadowlark completed 612 passes in a cup final.',
];

export function archiveFact(seed) {
  const finals = PAST_FINALS[seed % PAST_FINALS.length];
  const record = CUP_RECORDS[seed % CUP_RECORDS.length];
  const day = ON_THIS_DAY[seed % ON_THIS_DAY.length];
  return { finals, record, day };
}
