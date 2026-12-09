import type { GameState, Id, StandingRow } from '../types';

export function emptyStandings(clubIds: Id[]): Record<Id, StandingRow> {
  const out: Record<Id, StandingRow> = {};
  for (const id of clubIds) out[id] = { clubId: id, gp: 0, w: 0, l: 0, otl: 0, gf: 0, ga: 0, pts: 0 };
  return out;
}

export function recordResult(
  rows: Record<Id, StandingRow>,
  home: Id,
  away: Id,
  hg: number,
  ag: number,
  decidedIn: 'REG' | 'OT' | 'SO',
): void {
  const h = rows[home];
  const a = rows[away];
  h.gp++;
  a.gp++;
  h.gf += hg;
  h.ga += ag;
  a.gf += ag;
  a.ga += hg;
  const [win, loss] = hg > ag ? [h, a] : [a, h];
  win.w++;
  win.pts += 2;
  if (decidedIn === 'REG') loss.l++;
  else {
    loss.otl++;
    loss.pts++;
  }
}

export function compareRows(a: StandingRow, b: StandingRow): number {
  return b.pts - a.pts || a.gp - b.gp || b.w - a.w || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || (a.clubId < b.clubId ? -1 : 1);
}

/** Standings sorted, optionally filtered by conference. */
export function sortedStandings(state: GameState, conference?: 0 | 1): StandingRow[] {
  const rows = Object.values(state.league.standings).filter(
    (r) => conference == null || state.clubs[r.clubId].conference === conference,
  );
  return rows.sort(compareRows);
}

export function pointsPct(r: StandingRow): number {
  return r.gp ? r.pts / (r.gp * 2) : 0;
}
