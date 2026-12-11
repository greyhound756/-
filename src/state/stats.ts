// Derived data for the dense "manager" screens: leaders, career lines, awards, records.

import { capHit, contractEndSeason, seasonLabel, type GameState, type GoalieSeasonStats, type Id, type Player, type SeasonStatLine, type SkaterSeasonStats } from '@/engine';
import { t } from '@/i18n';

export const isSkater = (p: { pos: string }) => p.pos !== 'G';

/** Display name for any player id, including retired ones. */
export function playerName(game: GameState, id: Id | null | undefined): string {
  if (!id) return '—';
  const p = game.players[id];
  if (p) return `${p.firstName} ${p.lastName}`;
  return game.archive.find((a) => a.id === id)?.name ?? '—';
}

export const clubCity = (game: GameState, id: Id | null | undefined): string => (id && game.clubs[id] ? game.clubs[id].city : '—');

/** Team label of a stat line (club id for main league, display name otherwise). */
export function lineTeam(game: GameState, l: SeasonStatLine): string {
  const c = game.clubs[l.team];
  return c ? c.abbr : l.team.replace(/ \(farm\)$/, '');
}

export const levelShort = (lvl: string): string => t(`level.short.${lvl}`);

// ---------------------------------------------------------------------------
// Season numbers
// ---------------------------------------------------------------------------

export interface SkaterRow {
  p: Player;
  gp: number;
  g: number;
  a: number;
  pts: number;
  pm: number;
  pim: number;
  shots: number;
}

export interface GoalieRow {
  p: Player;
  gp: number;
  w: number;
  l: number;
  otl: number;
  sv: number;
  gaa: number;
  so: number;
}

function mainLines(p: Player, season: number, playoffs = false): SeasonStatLine[] {
  return p.stats.filter((l) => l.season === season && l.level === 'main' && (!playoffs || l.playoffs));
}

export function skaterSeason(p: Player, season: number, playoffs = false): SkaterRow {
  const r: SkaterRow = { p, gp: 0, g: 0, a: 0, pts: 0, pm: 0, pim: 0, shots: 0 };
  for (const l of mainLines(p, season, playoffs)) {
    const s = (playoffs ? l.playoffs : l.skater) as SkaterSeasonStats | undefined;
    if (!s) continue;
    r.gp += s.gp;
    r.g += s.g;
    r.a += s.a;
    r.pm += s.pm;
    r.pim += s.pim;
    r.shots += s.shots;
  }
  r.pts = r.g + r.a;
  return r;
}

export function goalieRow(p: Player, g: GoalieSeasonStats | undefined): GoalieRow {
  const s = g ?? { gp: 0, w: 0, l: 0, otl: 0, sa: 0, ga: 0, so: 0 };
  return {
    p,
    gp: s.gp,
    w: s.w,
    l: s.l,
    otl: s.otl,
    sv: s.sa ? (s.sa - s.ga) / s.sa : 0,
    // Roughly 60 minutes per appearance.
    gaa: s.gp ? s.ga / s.gp : 0,
    so: s.so,
  };
}

export function goalieSeason(p: Player, season: number, playoffs = false): GoalieRow {
  const sum: GoalieSeasonStats = { gp: 0, w: 0, l: 0, otl: 0, sa: 0, ga: 0, so: 0 };
  for (const l of mainLines(p, season, playoffs)) {
    const s = (playoffs ? l.playoffs : l.goalie) as GoalieSeasonStats | undefined;
    if (!s) continue;
    for (const k of Object.keys(sum) as (keyof GoalieSeasonStats)[]) sum[k] += s[k] ?? 0;
  }
  return goalieRow(p, sum);
}

const mainPlayers = (game: GameState) => Object.values(game.players).filter((p) => p.level === 'main' || p.stats.some((l) => l.level === 'main' && l.season === game.date.season));

export function skaterLeaders(game: GameState, season: number): SkaterRow[] {
  return mainPlayers(game)
    .filter(isSkater)
    .map((p) => skaterSeason(p, season))
    .filter((r) => r.gp > 0);
}

/** Goalies with at least `minGp` games. */
export function goalieLeaders(game: GameState, season: number, minGp: number): GoalieRow[] {
  return mainPlayers(game)
    .filter((p) => p.pos === 'G')
    .map((p) => goalieSeason(p, season))
    .filter((r) => r.gp >= minGp);
}

// ---------------------------------------------------------------------------
// Career
// ---------------------------------------------------------------------------

export interface CareerLine {
  key: string;
  season: string;
  team: string;
  level: string;
  playoffs: boolean;
  gp: number;
  /** Skater: g, a, pts, pm, pim. Goalie: w, l, sv, gaa, so. */
  c: (number | string)[];
}

export function careerLines(game: GameState, p: Player): CareerLine[] {
  const out: CareerLine[] = [];
  p.stats.forEach((l, i) => {
    const base = { season: seasonLabel(l.season), team: lineTeam(game, l), level: levelShort(l.level) };
    const push = (s: SkaterSeasonStats | GoalieSeasonStats | undefined, playoffs: boolean) => {
      if (!s || !s.gp) return;
      if ('w' in s) {
        const g = goalieRow(p, s);
        out.push({ key: `${i}${playoffs ? 'p' : ''}`, ...base, playoffs, gp: g.gp, c: [g.w, g.l, fmtSv(g.sv), g.gaa.toFixed(2), g.so] });
      } else {
        out.push({ key: `${i}${playoffs ? 'p' : ''}`, ...base, playoffs, gp: s.gp, c: [s.g, s.a, s.g + s.a, signedNum(s.pm), s.pim] });
      }
    };
    push(l.skater ?? l.goalie, false);
    push(l.playoffs, true);
  });
  return out.reverse();
}

export interface CareerTotals {
  gp: number;
  g: number;
  a: number;
  w: number;
  so: number;
  seasons: number;
  poGp: number;
  poPts: number;
}

export function careerTotals(p: Player): CareerTotals {
  const r: CareerTotals = { gp: 0, g: 0, a: 0, w: 0, so: 0, seasons: 0, poGp: 0, poPts: 0 };
  const seasons = new Set<number>();
  for (const l of p.stats) {
    if (l.level !== 'main') continue;
    seasons.add(l.season);
    if (l.skater) {
      r.gp += l.skater.gp;
      r.g += l.skater.g;
      r.a += l.skater.a;
    }
    if (l.goalie) {
      r.gp += l.goalie.gp;
      r.w += l.goalie.w;
      r.so += l.goalie.so;
    }
    if (l.playoffs) {
      r.poGp += l.playoffs.gp;
      if ('g' in l.playoffs) r.poPts += l.playoffs.g + l.playoffs.a;
    }
  }
  r.seasons = seasons.size;
  return r;
}

export const fmtSv = (sv: number): string => (sv ? sv.toFixed(3).replace(/^0/, '') : '—');
export const signedNum = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

// ---------------------------------------------------------------------------
// Awards and records
// ---------------------------------------------------------------------------

const AWARD_FIELDS = [
  ['mvpId', 'award.mvp'],
  ['topScorerId', 'award.topScorer'],
  ['bestGoalieId', 'award.bestGoalie'],
  ['rookieId', 'award.rookie'],
] as const;

export function playerAwards(game: GameState, id: Id): { season: number; label: string }[] {
  const out: { season: number; label: string }[] = [];
  for (const h of game.history) {
    for (const [f, k] of AWARD_FIELDS) if (h[f] === id) out.push({ season: h.season, label: t(k) });
    const p = game.players[id];
    const champ = h.championId && p?.stats.some((l) => l.season === h.season && l.level === 'main' && l.team === h.championId && l.playoffs);
    if (champ) out.push({ season: h.season, label: t('history.champion') });
  }
  return out.reverse();
}

export interface CareerRecord {
  id: Id;
  name: string;
  value: number;
  active: boolean;
  yours: boolean;
}

/** Career leaders over active and retired players. */
export function careerRecords(game: GameState, stat: 'pts' | 'g' | 'a' | 'gp'): CareerRecord[] {
  const out: CareerRecord[] = [];
  for (const p of Object.values(game.players)) {
    const c = careerTotals(p);
    if (!c.gp) continue;
    const v = stat === 'pts' ? c.g + c.a : stat === 'gp' ? c.gp : c[stat];
    out.push({ id: p.id, name: `${p.firstName} ${p.lastName}`, value: v, active: true, yours: p.agencyId === game.playerAgencyId });
  }
  for (const r of game.archive) {
    const v = stat === 'pts' ? r.g + r.a : r[stat];
    out.push({ id: r.id, name: r.name, value: v, active: false, yours: r.agencyId === game.playerAgencyId });
  }
  return out.sort((a, b) => b.value - a.value).slice(0, 25);
}

export interface SeasonRecord {
  key: string;
  id: Id;
  name: string;
  season: number;
  value: number;
}

/** Best single seasons by active players (retired players keep only career totals). */
export function seasonRecords(game: GameState, stat: 'pts' | 'g' | 'w'): SeasonRecord[] {
  const out: SeasonRecord[] = [];
  for (const p of Object.values(game.players)) {
    const seasons = new Set(p.stats.filter((l) => l.level === 'main').map((l) => l.season));
    for (const s of seasons) {
      let v = 0;
      if (stat === 'w') {
        if (p.pos !== 'G') continue;
        v = goalieSeason(p, s).w;
      } else {
        if (p.pos === 'G') continue;
        const r = skaterSeason(p, s);
        v = stat === 'pts' ? r.pts : r.g;
      }
      if (v > 0) out.push({ key: `${p.id}-${s}`, id: p.id, name: `${p.firstName} ${p.lastName}`, season: s, value: v });
    }
  }
  return out.sort((a, b) => b.value - a.value).slice(0, 25);
}

// ---------------------------------------------------------------------------
// Contracts
// ---------------------------------------------------------------------------

export function contractCells(game: GameState, p: Player): { hit: number; exp: string; years: number } {
  if (!p.contract) return { hit: 0, exp: '—', years: 0 };
  const end = contractEndSeason(p.contract);
  return { hit: capHit(p.contract), exp: seasonLabel(end), years: end - game.date.season + 1 };
}

/** Color for a GM relationship value. */
export const relationTint = (colors: { positive: string; negative: string }, v: number): string | undefined =>
  v >= 10 ? colors.positive : v <= -10 ? colors.negative : undefined;
