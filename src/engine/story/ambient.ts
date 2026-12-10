// League ambience: the world keeps moving around the agent. Hot players, streaks,
// coaching changes, deadline trades, rumors and GM firings all show up in the news,
// and some of them create openings (a new GM resets relations, a trade moves a client).

import { AMBIENT, COACH_FIRST, COACH_LAST, MORALE } from '../config/story';
import { createGM } from '../gen/world';
import { tradePlayer } from '../league/trades';
import { addInbox, addNews } from '../messages';
import { fullName } from '../players/ratings';
import { clamp, type Rng } from '../rng';
import { clubName } from '../sim/playoffs';
import { sortedStandings } from '../sim/standings';
import type { GameState, Id, Player } from '../types';

function seasonPoints(p: Player, season: number): number {
  let s = 0;
  for (let i = p.stats.length - 1; i >= 0; i--) {
    const l = p.stats[i];
    if (l.season !== season) break;
    if (l.level === 'main' && l.skater) s += l.skater.g + l.skater.a;
  }
  return s;
}

/** Update the per-player points snapshot; returns this week's points per player. */
export function updatePoints(state: GameState): Record<Id, number> {
  const season = state.date.season;
  const prev = state.story.pts;
  const next: Record<Id, number> = {};
  const deltas: Record<Id, number> = {};
  const track = (p: Player) => {
    if (p.pos === 'G' || p.id in next) return;
    const now = seasonPoints(p, season);
    const before = prev[p.id] ?? 0;
    next[p.id] = now;
    deltas[p.id] = now >= before ? now - before : now;
  };
  for (const cid of state.clubOrder) for (const id of state.clubs[cid].roster) track(state.players[id]);
  for (const id of state.agencies[state.playerAgencyId].clients) if (state.players[id]) track(state.players[id]);
  state.story.pts = next;
  return deltas;
}

export function playerOfTheWeek(state: GameState, deltas: Record<Id, number>): void {
  let best: Id | null = null;
  let bestPts = AMBIENT.playerOfWeekMinPoints - 1;
  for (const id in deltas) {
    if (deltas[id] > bestPts) {
      bestPts = deltas[id];
      best = id;
    }
  }
  if (!best) return;
  const p = state.players[best];
  addNews(state, 'news.playerOfWeek', { name: fullName(p), points: bestPts, club: p.clubId ? clubName(state, p.clubId) : '' }, { playerId: p.id, clubId: p.clubId ?? undefined });
  if (p.agencyId === state.playerAgencyId) {
    p.morale = clamp(p.morale + 6, 0, 100);
    addInbox(state, 'client', 'inbox.playerOfWeek.title', 'inbox.playerOfWeek.body', { name: fullName(p), points: bestPts }, { playerId: p.id });
  }
}

/** Track win / loss streaks from this week's games and report the notable ones. */
export function updateStreaks(state: GameState, rng: Rng): void {
  const week = state.date.week;
  const st = state.story.streaks;
  const touched = new Set<Id>();
  for (const g of state.league.schedule) {
    if (g.week !== week || !g.played) continue;
    const homeWon = g.homeGoals > g.awayGoals;
    for (const [id, won] of [
      [g.home, homeWon],
      [g.away, !homeWon],
    ] as [Id, boolean][]) {
      const cur = st[id] ?? 0;
      st[id] = won ? (cur > 0 ? cur + 1 : 1) : cur < 0 ? cur - 1 : -1;
      touched.add(id);
    }
  }
  for (const id of touched) {
    const s = st[id];
    if (s > 0 && (AMBIENT.streakNewsAt as readonly number[]).includes(s)) addNews(state, 'news.winStreak', { club: clubName(state, id), count: s }, { clubId: id });
    if (s === -AMBIENT.losingStreakCoachFired) {
      if (rng.chance(AMBIENT.coachFiredChance)) {
        const coach = `${rng.pick(COACH_FIRST)} ${rng.pick(COACH_LAST)}`;
        addNews(state, 'news.coachFired', { club: clubName(state, id), coach }, { clubId: id });
      } else {
        addNews(state, 'news.loseStreak', { club: clubName(state, id), count: -s }, { clubId: id });
      }
    }
  }
}

/** Morale drifts toward a baseline; team form and farm stints push it around. */
export function moraleWeek(state: GameState): void {
  const st = state.story.streaks;
  for (const id in state.players) {
    const p = state.players[id];
    const d = MORALE.baseline - p.morale;
    let m = p.morale + Math.sign(d) * Math.min(Math.abs(d), MORALE.driftPerWeek);
    if (p.clubId) {
      const s = st[p.clubId] ?? 0;
      if (p.level === 'main') m += s >= 3 ? 1 : s <= -4 ? -1 : 0;
      else if (p.level === 'farm' && p.ovr >= MORALE.farmPenaltyOvr) m -= 1.5;
    }
    p.morale = clamp(m, 0, 100);
  }
}

/** Contenders load up at the deadline: veterans from rebuilding clubs. */
export function deadlineTrades(state: GameState, rng: Rng): void {
  const n = rng.int(AMBIENT.deadlineTrades[0], AMBIENT.deadlineTrades[1]);
  const sellers = state.clubOrder.filter((id) => state.clubs[id].strategy === 'rebuild');
  for (let i = 0; i < n && sellers.length; i++) {
    const club = state.clubs[rng.pick(sellers)];
    const vets = club.roster
      .map((id) => state.players[id])
      .filter((p) => p.age >= 28 && p.ovr >= 72 && !p.injury && p.agencyId !== state.playerAgencyId && p.contract?.ntc !== 'full');
    if (!vets.length) continue;
    const vet = rng.pick(vets);
    const res = tradePlayer(state, rng, vet, {
      targets: (c) => c.strategy === 'contender',
      respectNtc: true,
      // Rebuilders want youth back.
      score: (b) => b.age * 2 - b.potential / 3,
    });
    if (!res) continue;
    addNews(state, 'news.trade', { name: fullName(vet), from: clubName(state, res.from.id), to: clubName(state, res.to.id), back: fullName(res.back) }, { playerId: vet.id, clubId: res.to.id });
    const yours = res.back.agencyId === state.playerAgencyId ? res.back : null;
    if (yours) addInbox(state, 'client', 'inbox.traded.title', 'inbox.traded.body', { name: fullName(yours), club: clubName(state, res.from.id) }, { playerId: yours.id });
  }
}

export function tradeRumor(state: GameState, rng: Rng): void {
  if (!rng.chance(AMBIENT.rumorChancePerWeek)) return;
  const sellers = state.clubOrder.filter((id) => state.clubs[id].strategy !== 'contender');
  const club = state.clubs[rng.pick(sellers)];
  const stars = club.roster.map((id) => state.players[id]).filter((p) => p.ovr >= 74 && p.age >= 26);
  if (!stars.length) return;
  const p = rng.pick(stars);
  const buyer = state.clubs[rng.pick(state.clubOrder.filter((id) => state.clubs[id].strategy === 'contender'))];
  addNews(state, 'news.rumor', { name: fullName(p), club: clubName(state, club.id), buyer: clubName(state, buyer.id) }, { playerId: p.id, clubId: club.id });
}

/** After the season some GMs at the bottom of the standings lose their jobs. */
export function gmFirings(state: GameState, rng: Rng): void {
  const bottom = sortedStandings(state).slice(-AMBIENT.gmFiredBottom);
  const agencyId = state.playerAgencyId;
  for (const row of bottom) {
    const club = state.clubs[row.clubId];
    const old = state.gms[club.gmId];
    const chance = AMBIENT.gmFiredChance * (1.4 - old.traits.patience / 100);
    if (!rng.chance(chance)) continue;
    const gm = createGM(state, rng, club.id);
    club.gmId = gm.id;
    delete state.gms[old.id];
    const params = { club: clubName(state, club.id), old: `${old.firstName} ${old.lastName}`, gm: `${gm.firstName} ${gm.lastName}` };
    addNews(state, 'news.gmFired', params, { clubId: club.id });
    const rel = old.relations[agencyId] ?? 0;
    const hasClient = state.agencies[agencyId].clients.some((id) => state.players[id]?.clubId === club.id);
    if (hasClient || Math.abs(rel) >= 15) addInbox(state, 'league', 'inbox.gmFired.title', 'inbox.gmFired.body', params, { clubId: club.id });
  }
}
