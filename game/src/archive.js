// Striker Sunset — the Harbor Lights Cup archive.
//
// Past finals of the Harbor Lights Cup and the head-to-head records
// between its eight clubs. Shown on the tournament screen.

export const PAST_FINALS = [
  { year: 2025, winner: 'Harbor FC', runnerUp: 'Ember United', score: '2-1' },
  { year: 2024, winner: 'Atlas City', runnerUp: 'Harbor FC', score: '1-0' },
  { year: 2023, winner: 'Harbor FC', runnerUp: 'Cobalt Rovers', score: '3-2' },
  { year: 2022, winner: 'Coral Coast', runnerUp: 'Meadowlark Town', score: '2-0' },
  { year: 2021, winner: 'Ember United', runnerUp: 'Frostvale United', score: '1-1 (4-3 pens)' },
  { year: 2020, winner: 'Zephyr Athletic', runnerUp: 'Harbor FC', score: '2-1' },
  { year: 2019, winner: 'Harbor FC', runnerUp: 'Meadowlark Town', score: '3-1' },
  { year: 2018, winner: 'Cobalt Rovers', runnerUp: 'Atlas City', score: '2-2 (5-4 pens)' },
];

export const HEAD_TO_HEAD = [
  { clubA: 'Harbor FC', clubB: 'Ember United', winsA: 9, draws: 4, winsB: 7 },
  { clubA: 'Harbor FC', clubB: 'Cobalt Rovers', winsA: 11, draws: 3, winsB: 5 },
  { clubA: 'Harbor FC', clubB: 'Meadowlark Town', winsA: 8, draws: 6, winsB: 6 },
  { clubA: 'Harbor FC', clubB: 'Atlas City', winsA: 6, draws: 5, winsB: 8 },
  { clubA: 'Harbor FC', clubB: 'Zephyr Athletic', winsA: 10, draws: 2, winsB: 6 },
  { clubA: 'Harbor FC', clubB: 'Coral Coast', winsA: 7, draws: 5, winsB: 7 },
  { clubA: 'Harbor FC', clubB: 'Frostvale United', winsA: 12, draws: 3, winsB: 4 },
  { clubA: 'Ember United', clubB: 'Atlas City', winsA: 7, draws: 4, winsB: 7 },
  { clubA: 'Ember United', clubB: 'Cobalt Rovers', winsA: 8, draws: 5, winsB: 6 },
  { clubA: 'Atlas City', clubB: 'Cobalt Rovers', winsA: 9, draws: 3, winsB: 7 },
  { clubA: 'Coral Coast', clubB: 'Zephyr Athletic', winsA: 6, draws: 6, winsB: 8 },
  { clubA: 'Meadowlark Town', clubB: 'Frostvale United', winsA: 7, draws: 4, winsB: 9 },
];

// Find the head-to-head record for two clubs in either order; the returned
// record is flipped so winsA / winsB always read from `a`'s side.
export function headToHead(a, b) {
  const row = HEAD_TO_HEAD.find(
    (r) => (r.clubA === a && r.clubB === b) || (r.clubA === b && r.clubB === a),
  );
  if (!row) return null;
  if (row.clubA === a) return row;
  return { clubA: a, clubB: b, winsA: row.winsB, draws: row.draws, winsB: row.winsA };
}
