import { CALENDAR } from './config/league';
import { processAgencyWeek } from './agency/finance';
import { contractEndSeason } from './contracts/contracts';
import { addInbox } from './messages';
import {
  aiFreeAgency,
  aiReSign,
  expireContracts,
  finishSeasonHistory,
  generateMinorStats,
  markProSeasons,
  rolloverSeason,
  runDraft,
} from './league/offseason';
import { ensureRoster, optimizeRoster, fillFarm, updateClubStrategies } from './league/roster';
import { developPlayer, healInjuries, injurePlayer, processRetirements } from './players/lifecycle';
import { fullName } from './players/ratings';
import { Rng } from './rng';
import { isPlayoffWeek, isRegularSeasonWeek, phaseForWeek, playoffSlot } from './sim/calendar';
import { buildLineup, Lineup, playMatch } from './sim/match';
import { playPlayoffWeek, startPlayoffs } from './sim/playoffs';
import { recordResult } from './sim/standings';
import type { GameState, Id, Player, WeekResult } from './types';
import { deadlineTrades, gmFirings, moraleWeek, playerOfTheWeek, tradeRumor, updatePoints, updateStreaks } from './story/ambient';
import { recordClientForm, runStoryWeek } from './story/director';
import { marketWeek, pruneNegotiations } from './negotiation/market';
import { careerSeasonEnd, careerWeek, setSeasonTarget } from './agency/career';
import { staffMarketWeek, staffSeasonEnd } from './agency/staff';

function playRegularWeek(state: GameState, rng: Rng): number {
  const week = state.date.week;
  const lineups: Record<Id, Lineup> = {};
  const lu = (id: Id) => (lineups[id] ??= buildLineup(state, state.clubs[id]));
  const injured: Player[] = [];
  let n = 0;
  for (const g of state.league.schedule) {
    if (g.week !== week || g.played) continue;
    const r = playMatch(rng, state.date.season, lu(g.home), lu(g.away), false);
    g.played = true;
    g.homeGoals = r.homeGoals;
    g.awayGoals = r.awayGoals;
    g.decidedIn = r.decidedIn;
    recordResult(state.league.standings, g.home, g.away, r.homeGoals, r.awayGoals, r.decidedIn);
    for (const p of r.injured) injured.push(p);
    n++;
  }
  for (const p of injured) injurePlayer(state, rng, p);
  return n;
}

function maintainRosters(state: GameState, rng: Rng, optimize: boolean): void {
  for (const id of state.clubOrder) {
    const club = state.clubs[id];
    if (optimize) optimizeRoster(state, club);
    ensureRoster(state, rng, club, state.date.season);
  }
}

function clientContractReminders(state: GameState): void {
  const agency = state.agencies[state.playerAgencyId];
  for (const id of agency.clients) {
    const p = state.players[id];
    if (p?.contract && contractEndSeason(p.contract) === state.date.season) {
      addInbox(state, 'contract', 'inbox.expiring.title', 'inbox.expiring.body', { name: fullName(p) }, { playerId: p.id, clubId: p.contract.clubId });
    }
  }
}

/**
 * Simulate the current week and advance the calendar by one week.
 * Mutates `state` in place (for performance) and returns a summary.
 */
export function advanceWeek(state: GameState): WeekResult {
  const rng = new Rng(state.rngState);
  const { season, week } = state.date;
  const inboxBefore = state.inbox.length ? state.inbox[0].id : null;
  let games = 0;
  let seasonRolled = false;

  healInjuries(state);

  if (week === CALENDAR.preseason.from) {
    for (const id of state.clubOrder) fillFarm(state, rng, state.clubs[id], season);
    maintainRosters(state, rng, true);
  }

  if (isRegularSeasonWeek(week)) {
    if (week % 4 === 0) maintainRosters(state, rng, true);
    else maintainRosters(state, rng, false);
    games = playRegularWeek(state, rng);
    updateStreaks(state, rng);
    if (week >= CALENDAR.tradeDeadlineWeek - 6 && week < CALENDAR.tradeDeadlineWeek) tradeRumor(state, rng);
    if (week === CALENDAR.tradeDeadlineWeek) deadlineTrades(state, rng);
    if (week === CALENDAR.regular.to) {
      generateMinorStats(state, rng);
      clientContractReminders(state);
    }
  } else if (isPlayoffWeek(week)) {
    if (week === CALENDAR.playoffs.from) startPlayoffs(state);
    maintainRosters(state, rng, false);
    games = playPlayoffWeek(state, rng, playoffSlot(week).half);
    if (week === CALENDAR.playoffs.to) finishSeasonHistory(state);
  } else if (week === CALENDAR.draftWeek) {
    gmFirings(state, rng);
    markProSeasons(state);
    runDraft(state, rng);
  } else if (week === CALENDAR.reSignWeek) {
    for (const id in state.players) developPlayer(rng, state.players[id]);
    processRetirements(state, rng);
    aiReSign(state, rng);
    updateClubStrategies(state);
  } else if (week === CALENDAR.freeAgencyWeek) {
    expireContracts(state);
    aiFreeAgency(state, rng, 3);
  } else if (week > CALENDAR.freeAgencyWeek && week <= CALENDAR.freeAgencyActiveUntil) {
    aiFreeAgency(state, rng, 2);
  }

  processAgencyWeek(state);
  marketWeek(state, rng);
  careerWeek(state, rng);
  staffMarketWeek(state, rng);

  // Story layer: form, morale, league news and situations for the agent.
  const deltas = updatePoints(state);
  const regular = isRegularSeasonWeek(week);
  if (regular) playerOfTheWeek(state, deltas);
  recordClientForm(state, deltas, regular);
  moraleWeek(state);
  const newEvents = runStoryWeek(state, rng);

  // Advance the calendar.
  const prevPhase = state.date.phase;
  if (week >= CALENDAR.weeksPerSeason) {
    careerSeasonEnd(state, rng);
    staffSeasonEnd(state, rng);
    rolloverSeason(state, rng);
    pruneNegotiations(state);
    setSeasonTarget(state);
    state.date.week = 1;
    seasonRolled = true;
  } else {
    state.date.week = week + 1;
  }
  state.date.phase = phaseForWeek(state.date.week);
  state.rngState = rng.state;

  let newInbox = 0;
  for (const m of state.inbox) {
    if (m.id === inboxBefore) break;
    newInbox++;
  }
  return { season, week, gamesPlayed: games, newInbox, newEvents, phaseChanged: prevPhase !== state.date.phase, seasonRolled };
}

/** Simulate n weeks synchronously (used by tests and chunked UI simulation). */
export function advanceWeeks(state: GameState, n: number): WeekResult[] {
  const out: WeekResult[] = [];
  for (let i = 0; i < n; i++) out.push(advanceWeek(state));
  return out;
}
