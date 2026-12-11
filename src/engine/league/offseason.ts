import { CAP } from '../config/economy';
import { agencyStandings } from '../agency/career';
import { COLLEGES } from '../data/clubs';
import { LEAGUE } from '../config/league';
import { MINOR_STATS } from '../config/sim';
import {
  capFor,
  capSpace,
  contractEndSeason,
  isRfa,
  makeAiContract,
  marketValue,
  minSalaryFor,
  nextCap,
} from '../contracts/contracts';
import { createYouthCohort, juniorTeamName } from '../gen/prospects';
import { addInbox, addNews } from '../messages';
import { fullName } from '../players/ratings';
import { removePlayer } from '../players/lifecycle';
import { clamp, Rng } from '../rng';
import { generateSchedule } from '../sim/schedule';
import { championOf, clubName, playoffResult } from '../sim/playoffs';
import { emptyStandings, sortedStandings } from '../sim/standings';
import { statLine } from '../sim/match';
import type { Club, GameState, Id, Player, SeasonSummary, SkaterSeasonStats, GoalieSeasonStats } from '../types';
import { roundTo, removeFrom } from '../util';
import {
  ensureRoster,
  fillFarm,
  groupOf,
  moveToFarm,
  optimizeRoster,
  signPlayer,
  updateClubStrategies,
} from './roster';

import { qualifyClient } from '../negotiation/market';
import { logContract } from '../players/log';
import { qualifyingOffer } from '../negotiation/negotiation';

const isClient = (state: GameState, p: Player) => p.agencyId === state.playerAgencyId;

// ---------------------------------------------------------------------------
// End of regular season
// ---------------------------------------------------------------------------

/** Stat lines for everyone outside the main league (simplified). */
export function generateMinorStats(state: GameState, rng: Rng): void {
  const season = state.date.season;
  for (const id in state.players) {
    const p = state.players[id];
    if (p.level !== 'farm' && p.level !== 'junior' && p.level !== 'college' && p.level !== 'euro') continue;
    const level = p.level;
    const strength = MINOR_STATS.levelStrength[level];
    let gp = Math.round(MINOR_STATS.games[level] * clamp(rng.normal(0.9, 0.1), 0.4, 1));
    if (p.injury) gp = Math.round(gp * 0.6);
    const team = p.minorTeam ?? level;
    const line = statLine(p, season, level, team);
    line.ovr = p.ovr;
    if (p.pos === 'G') {
      const sv = clamp(0.9 + (p.ovr - strength) * 0.002 + rng.normal(0, 0.006), 0.86, 0.945);
      const sa = Math.round(gp * 28);
      const ga = Math.round(sa * (1 - sv));
      const winPct = clamp(0.5 + (p.ovr - strength) * 0.012, 0.2, 0.8);
      const w = Math.round(gp * winPct);
      const l = Math.round((gp - w) * 0.8);
      line.goalie = { gp, w, l, otl: gp - w - l, sa, ga, so: Math.round(gp * winPct * 0.08) };
    } else {
      const ppg = clamp(MINOR_STATS.basePpg + (p.ovr - strength) * MINOR_STATS.ppgPerOvr, 0.05, 2.2) * (p.pos === 'D' ? 0.55 : 1);
      const pts = Math.max(0, Math.round(ppg * gp * clamp(rng.normal(1, 0.15), 0.5, 1.5)));
      const gShare = p.pos === 'D' ? 0.25 : 0.45;
      const g = Math.round(pts * gShare);
      line.skater = { gp, g, a: pts - g, pm: Math.round(rng.normal((p.ovr - strength) * 0.3, 6)), pim: rng.int(4, 60), shots: Math.round(g * 8 + gp) };
    }
  }
}

function seasonLine(p: Player, season: number) {
  return p.stats.find((s) => s.season === season && s.level === 'main');
}

function pointsOf(p: Player, season: number): number {
  let pts = 0;
  for (const s of p.stats) if (s.season === season && s.level === 'main' && s.skater) pts += s.skater.g + s.skater.a;
  return pts;
}

/** Regular-season awards (stored in the history row at the end of playoffs). */
export function computeAwards(state: GameState): Omit<SeasonSummary, 'championId' | 'runnerUpId'> {
  const season = state.date.season;
  let top: Player | null = null;
  let topPts = -1;
  let mvp: Player | null = null;
  let mvpScore = -1;
  let rookie: Player | null = null;
  let rookiePts = -1;
  let goalie: Player | null = null;
  let goalieSv = 0;
  for (const id in state.players) {
    const p = state.players[id];
    if (p.level !== 'main') continue;
    if (p.pos === 'G') {
      const l = seasonLine(p, season)?.goalie as GoalieSeasonStats | undefined;
      if (l && l.gp >= 30 && l.sa > 0) {
        const sv = 1 - l.ga / l.sa;
        if (sv > goalieSv) {
          goalieSv = sv;
          goalie = p;
        }
      }
      continue;
    }
    const pts = pointsOf(p, season);
    if (pts > topPts) {
      topPts = pts;
      top = p;
    }
    const score = pts + p.ovr * 0.5;
    if (score > mvpScore) {
      mvpScore = score;
      mvp = p;
    }
    if (p.proSeasons === 0 && pts > rookiePts) {
      rookiePts = pts;
      rookie = p;
    }
  }
  const standings = sortedStandings(state);
  return {
    season,
    presidentsTrophyId: standings[0]?.clubId ?? null,
    topScorerId: top?.id ?? null,
    topScorerPoints: Math.max(0, topPts),
    mvpId: mvp?.id ?? null,
    bestGoalieId: goalie?.id ?? null,
    rookieId: rookie?.id ?? null,
  };
}

export function finishSeasonHistory(state: GameState): void {
  const awards = computeAwards(state);
  const { champion, runnerUp } = championOf(state);
  // Final table snapshot with the playoff round each club reached.
  const reached: Record<string, number> = {};
  for (const s of state.league.playoffs) {
    reached[s.high] = Math.max(reached[s.high] ?? 0, s.round);
    reached[s.low] = Math.max(reached[s.low] ?? 0, s.round);
  }
  if (champion) reached[champion] = 5;
  const table = state.clubOrder.map((id) => {
    const r = state.league.standings[id];
    return { clubId: id, w: r.w, l: r.l, otl: r.otl, pts: r.pts, gf: r.gf, ga: r.ga, po: reached[id] ?? 0 };
  });
  state.history.push({ ...awards, championId: champion, runnerUpId: runnerUp, table });
  if (awards.topScorerId) {
    const p = state.players[awards.topScorerId];
    addNews(state, 'news.topScorer', { name: fullName(p), points: awards.topScorerPoints }, { playerId: p.id });
  }
  // Notify the agent about awards won by clients.
  const awardKeys: [keyof SeasonSummary, string][] = [
    ['mvpId', 'award.mvp'],
    ['topScorerId', 'award.topScorer'],
    ['bestGoalieId', 'award.bestGoalie'],
    ['rookieId', 'award.rookie'],
  ];
  for (const [field, key] of awardKeys) {
    const pid = awards[field as keyof typeof awards] as Id | null;
    if (pid && state.players[pid] && isClient(state, state.players[pid])) {
      addInbox(state, 'client', 'inbox.award.title', 'inbox.award.body', { name: fullName(state.players[pid]), award: key }, { playerId: pid });
    }
  }
}

// ---------------------------------------------------------------------------
// Draft
// ---------------------------------------------------------------------------

export function computeDraftOrder(state: GameState): Id[] {
  const standings = sortedStandings(state).slice().reverse(); // worst first
  return standings
    .map((r) => ({ id: r.clubId, res: playoffResult(state, r.clubId), idx: standings.indexOf(r) }))
    .sort((a, b) => a.res - b.res || a.idx - b.idx)
    .map((x) => x.id);
}

export function isDraftEligible(p: Player): boolean {
  return (
    !p.rightsClubId &&
    !p.contract &&
    !p.draft &&
    (p.level === 'junior' || p.level === 'college' || p.level === 'euro') &&
    p.age >= 18 &&
    p.age <= 20
  );
}

export function runDraft(state: GameState, rng: Rng): void {
  const season = state.date.season;
  const order = computeDraftOrder(state);
  state.league.draftOrder = order;
  const pool = Object.values(state.players).filter(isDraftEligible);
  // Each pick: club evaluates prospects with noise depending on GM analytics.
  const value = (p: Player, noise: number) => p.potential * 0.75 + p.ovr * 0.25 + noise;
  let pickNo = 0;
  for (let round = 1; round <= LEAGUE.draftRounds; round++) {
    for (const clubId of order) {
      pickNo++;
      if (!pool.length) return;
      const gm = state.gms[state.clubs[clubId].gmId];
      const sd = 6 - gm.traits.analytics / 25;
      let bestIdx = 0;
      let bestVal = -Infinity;
      // Only look at a shortlist for speed.
      const shortlist = Math.min(pool.length, 40);
      pool.sort((a, b) => value(b, 0) - value(a, 0));
      for (let i = 0; i < shortlist; i++) {
        const v = value(pool[i], rng.normal(0, sd));
        if (v > bestVal) {
          bestVal = v;
          bestIdx = i;
        }
      }
      const p = pool.splice(bestIdx, 1)[0];
      p.rightsClubId = clubId;
      p.draft = { season, round, pick: pickNo, clubId };
      if (round === 1 && pickNo <= 3) {
        addNews(state, 'news.draftTop', { pick: pickNo, name: fullName(p), club: clubName(state, clubId) }, { playerId: p.id, clubId });
      }
      if (isClient(state, p)) {
        addInbox(state, 'client', 'inbox.drafted.title', 'inbox.drafted.body', { name: fullName(p), club: clubName(state, clubId), round, pick: pickNo }, { playerId: p.id, clubId });
      }
      // NHL-ready prospects sign their entry-level deal right away and join the farm.
      if (p.ovr >= 64) {
        const club = state.clubs[clubId];
        p.contract = makeAiContract(rng, state, p, clubId, season + 1);
        logContract(state, p, 'elc');
        p.clubId = clubId;
        moveToFarm(state, club, p);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Re-signing and free agency
// ---------------------------------------------------------------------------

function expiring(state: GameState, club: Club): Player[] {
  const season = state.date.season;
  return club.roster
    .concat(club.farm)
    .map((id) => state.players[id])
    .filter((p) => p.contract && contractEndSeason(p.contract) === season);
}

/** AI clubs decide which of their expiring players to keep (week 39). */
export function aiReSign(state: GameState, rng: Rng): void {
  const season = state.date.season;
  for (const clubId of state.clubOrder) {
    const club = state.clubs[clubId];
    const list = expiring(state, club).sort((a, b) => b.ovr - a.ovr);
    for (const p of list) {
      // Clients are re-signed only through the agent's negotiation.
      if (isClient(state, p)) continue;
      const rosterIds = club.roster;
      const sameGroup = rosterIds.map((id) => state.players[id]).filter((x) => groupOf(x.pos) === groupOf(p.pos));
      const median = sameGroup.map((x) => x.ovr).sort((a, b) => b - a)[Math.floor(sameGroup.length / 2)] ?? 65;
      let want = p.ovr >= median ? 0.85 : p.ovr >= median - 4 ? 0.5 : 0.15;
      if (p.age >= 34) want *= 0.5;
      if (club.strategy === 'rebuild' && p.age >= 30) want *= 0.5;
      if (isRfa(p)) want = Math.min(1, want + 0.15);
      const playerStays = 0.5 + p.personality.loyalty / 200 - (p.personality.greed - 50) / 400;
      if (!rng.chance(want) || !rng.chance(playerStays)) continue;
      const space = capSpace(state, clubId, season + 1);
      const c = makeAiContract(rng, state, { ...p, contract: null, proSeasons: Math.max(1, p.proSeasons) } as Player, clubId, season + 1);
      if (c.salaries[0] > space && !rosterIds.includes(p.id)) continue;
      if (c.salaries[0] > space + p.contract!.salaries[p.contract!.salaries.length - 1]) continue;
      p.contract = c;
      logContract(state, p, 'reSigned');
      if (isClient(state, p)) {
        addInbox(state, 'contract', 'inbox.reSigned.title', 'inbox.reSigned.body', {
          name: fullName(p),
          club: clubName(state, clubId),
          salary: c.salaries[0],
          years: c.salaries.length,
        }, { playerId: p.id, clubId });
      }
    }
  }
}

/** Contracts ending this season expire (week 40). */
export function expireContracts(state: GameState): void {
  const season = state.date.season;
  for (const clubId of state.clubOrder) {
    const club = state.clubs[clubId];
    for (const p of expiring(state, club)) {
      removeFrom(club.roster, p.id);
      removeFrom(club.farm, p.id);
      const client = isClient(state, p);
      // A club may qualify its client RFAs (keeps the rights; the agent negotiates).
      const qualify = client && isRfa(p) ? qualifyClient(state, club, p) : false;
      if (qualify) p.qualifyingOffer = qualifyingOffer(state, p);
      p.contract = null;
      p.clubId = null;
      p.level = 'fa';
      p.minorTeam = null;
      p.rightsClubId = qualify ? club.id : null;
      state.league.freeAgents.push(p.id);
      if (client) {
        addInbox(state, 'contract', qualify ? 'inbox.qualified.title' : 'inbox.freeAgent.title', qualify ? 'inbox.qualified.body' : 'inbox.freeAgent.body', { name: fullName(p), club: clubName(state, club.id) }, { playerId: p.id });
      }
    }
  }
}

/** AI clubs sign free agents for next season (weeks 40-46). */
export function aiFreeAgency(state: GameState, rng: Rng, maxPerClub: number): void {
  const season = state.date.season + 1;
  const cap = capFor(state, season);
  const min = minSalaryFor(state, season);
  const order = rng.shuffle(state.clubOrder.slice());
  const pool = state.league.freeAgents
    .map((id) => state.players[id])
    .filter((p) => !p.injury || p.injury.weeksLeft < 8)
    .sort((a, b) => b.ovr - a.ovr);
  const asks = pool.map((p) => marketValue(p, cap, min));
  const taken = new Array<boolean>(pool.length).fill(false);
  const NEED = { F: 13, D: 8, G: 2 };
  for (const clubId of order) {
    const club = state.clubs[clubId];
    if (club.roster.length >= LEAGUE.roster.max) continue;
    // Per-club summary computed once, updated after each signing.
    const have = { F: 0, D: 0, G: 0 };
    const worst = { F: 99, D: 99, G: 99 };
    for (const id of club.roster) {
      const x = state.players[id];
      const g = groupOf(x.pos);
      have[g]++;
      if (x.ovr < worst[g]) worst[g] = x.ovr;
    }
    let space = capSpace(state, clubId, season) - min * Math.max(0, 21 - club.roster.length);
    let signed = 0;
    for (let i = 0; i < pool.length && signed < maxPerClub; i++) {
      if (taken[i]) continue;
      const p = pool[i];
      if (isClient(state, p)) continue;
      const g = groupOf(p.pos);
      if (have[g] >= NEED[g] && p.ovr <= worst[g] + 2) continue;
      if (asks[i] > space * CAP.aiTargetUsage) continue;
      // Players care about money first, then contenders and big markets.
      const interest = 0.55 + (club.strategy === 'contender' ? 0.2 : 0) + club.market * 0.15 - (p.personality.greed - 50) / 300;
      if (!rng.chance(interest)) continue;
      signPlayer(state, rng, club, p, true, season);
      taken[i] = true;
      signed++;
      have[g]++;
      space -= p.contract!.salaries[0];
      if (p.ovr >= 78) {
        addNews(state, 'news.faSigning', { name: fullName(p), club: clubName(state, clubId), salary: p.contract!.salaries[0], years: p.contract!.salaries.length }, { playerId: p.id, clubId });
      }
      if (isClient(state, p)) {
        addInbox(state, 'contract', 'inbox.signed.title', 'inbox.signed.body', {
          name: fullName(p),
          club: clubName(state, clubId),
          salary: p.contract!.salaries[0],
          years: p.contract!.salaries.length,
        }, { playerId: p.id, clubId });
      }
      if (club.roster.length >= LEAGUE.roster.max) break;
    }
  }
  // Nobody goes into the summer without a goalie under contract.
  for (const clubId of state.clubOrder) {
    const club = state.clubs[clubId];
    if (!club.roster.some((id) => groupOf(state.players[id].pos) === 'G')) ensureRoster(state, rng, club, season);
  }
}

// ---------------------------------------------------------------------------
// Season rollover
// ---------------------------------------------------------------------------

export function markProSeasons(state: GameState): void {
  const season = state.date.season;
  for (const id in state.players) {
    const p = state.players[id];
    const line = p.stats.find((s) => s.season === season && s.level === 'main');
    const gp = line ? (line.skater as SkaterSeasonStats | undefined)?.gp ?? (line.goalie as GoalieSeasonStats | undefined)?.gp ?? 0 : 0;
    if (gp >= 20 || p.level === 'farm' || (p.level === 'main' && gp > 0)) p.proSeasons++;
  }
}

/** Prospects age out of their pools; drafted ones sign or lose their rights. */
function progressPools(state: GameState, rng: Rng, newSeason: number): void {
  for (const id of Object.keys(state.players)) {
    const p = state.players[id];
    if (p.contract && (p.level === 'junior' || p.level === 'college' || p.level === 'euro')) {
      // Signed prospects report to their club's farm team.
      const club = state.clubs[p.contract.clubId];
      p.clubId = club.id;
      moveToFarm(state, club, p);
      continue;
    }
    if (p.level === 'junior') {
      if (p.age >= 21) graduate(state, rng, p, newSeason);
      else if (p.age === 19 && !p.rightsClubId && rng.chance(0.2)) {
        p.level = 'college';
        p.minorTeam = rng.pick(COLLEGES);
      }
    } else if (p.level === 'college') {
      if (p.age >= 23) graduate(state, rng, p, newSeason);
    } else if (p.level === 'euro' && p.minorTeam && /U(18|20)$/.test(p.minorTeam)) {
      if (p.age >= 20) {
        p.minorTeam = `${p.hometown} HC`;
        if (p.rightsClubId && p.ovr >= 60) graduate(state, rng, p, newSeason);
      } else if (p.age === 19) p.minorTeam = juniorTeamName(rng, p.hometown, 19, 'eu');
    }
  }
}

function graduate(state: GameState, rng: Rng, p: Player, newSeason: number): void {
  if (p.rightsClubId && p.ovr >= 58) {
    const club = state.clubs[p.rightsClubId];
    p.contract = makeAiContract(rng, state, p, club.id, newSeason);
    logContract(state, p, 'elc');
    p.clubId = club.id;
    moveToFarm(state, club, p);
    return;
  }
  p.rightsClubId = null;
  if (p.ovr >= 56) {
    p.level = 'fa';
    p.minorTeam = null;
    state.league.freeAgents.push(p.id);
  } else if (!p.agencyId || p.agencyId !== state.playerAgencyId) {
    removePlayer(state, p, false);
  }
}

/** Trim the free agent pool of players nobody will sign. */
function pruneFreeAgents(state: GameState): void {
  const fas = state.league.freeAgents.map((id) => state.players[id]).sort((a, b) => b.ovr - a.ovr);
  const keep = 120;
  for (let i = keep; i < fas.length; i++) {
    const p = fas[i];
    if (p.agencyId === state.playerAgencyId) continue;
    removePlayer(state, p, p.proSeasons > 0);
  }
}

export function rolloverSeason(state: GameState, rng: Rng): void {
  const oldSeason = state.date.season;
  const season = oldSeason + 1;
  logAgencySeason(state, oldSeason);
  state.league.capBySeason[season] = nextCap(rng, capFor(state, oldSeason));
  state.league.minSalaryBySeason[season] = roundTo(minSalaryFor(state, oldSeason) + CAP.minSalaryGrowth, 25_000);
  state.date.season = season;

  for (const id in state.players) state.players[id].age++;
  progressPools(state, rng, season);
  pruneFreeAgents(state);
  createYouthCohort(state, rng);

  // Contracts that somehow ended stay with the player as null (safety).
  for (const id in state.players) {
    const p = state.players[id];
    if (p.contract && contractEndSeason(p.contract) < season) {
      const club = p.clubId ? state.clubs[p.clubId] : null;
      if (club) {
        removeFrom(club.roster, p.id);
        removeFrom(club.farm, p.id);
      }
      p.contract = null;
      p.clubId = null;
      p.level = 'fa';
      p.minorTeam = null;
      if (!state.league.freeAgents.includes(p.id)) state.league.freeAgents.push(p.id);
    }
  }

  for (const clubId of state.clubOrder) {
    const club = state.clubs[clubId];
    optimizeRoster(state, club);
    ensureRoster(state, rng, club, season);
    fillFarm(state, rng, club, season);
  }
  updateClubStrategies(state);

  state.league.schedule = generateSchedule(rng, state.clubOrder);
  state.league.standings = emptyStandings(state.clubOrder);
  state.league.playoffs = [];
  state.league.draftOrder = [];

  // Keep the ledger bounded.
  for (const a of Object.values(state.agencies)) if (a.ledger.length > 300) a.ledger.splice(0, a.ledger.length - 300);
}

/** Snapshot the player's agency at the end of a season (history and records). */
function logAgencySeason(state: GameState, season: number): void {
  const a = state.agencies[state.playerAgencyId];
  const ranked = agencyStandings(state).map((r) => r.agency);
  const rankId = a.parentId ?? a.id;
  const commission = a.ledger.filter((e) => e.season === season && e.kind === 'commission').reduce((s, e) => s + e.amount, 0);
  (state.agencyLog ??= []).push({
    season,
    reputation: Math.round(a.reputation),
    clients: a.clients.length,
    cash: a.cash,
    commission,
    rank: ranked.findIndex((x) => x.id === rankId) + 1,
  });
}
