// The market around the agent's free-agent clients: clubs make offers, RFA rights
// clubs open talks from their qualifying offer, arbitration, and clients who sign on
// their own when the agent leaves them hanging.

import { CALENDAR } from '../config/league';
import { NEGOTIATION } from '../config/negotiation';
import { capSpace, marketValue, minSalaryFor, capFor } from '../contracts/contracts';
import { addInbox } from '../messages';
import { logContract } from '../players/log';
import { fullName } from '../players/ratings';
import { clamp, Rng } from '../rng';
import { clubName } from '../sim/playoffs';
import type { Club, GameState, Id, Negotiation, Player } from '../types';
import { roundTo } from '../util';
import {
  absWeekOf,
  clubInterest,
  isClientOf,
  NegotiationError,
  openNegotiation,
  openNegotiationsFor,
  placeOnClub,
} from './negotiation';

/** Does a club tender a qualifying offer to its expiring client RFA? */
export function qualifyClient(state: GameState, club: Club, p: Player): boolean {
  return clubInterest(state, club, p) >= 0.45;
}

const isFreeAgentClient = (state: GameState, p: Player) => isClientOf(state, p) && p.level === 'fa' && !p.contract;

function inFreeAgency(state: GameState): boolean {
  const w = state.date.week;
  return w >= CALENDAR.freeAgencyWeek && w <= CALENDAR.freeAgencyActiveUntil;
}

/** Clubs that could make an offer: cap room for the player and some need. */
function suitors(state: GameState, p: Player, startSeason: number): { club: Club; w: number }[] {
  const min = state.league.minSalaryBySeason[startSeason] ?? minSalaryFor(state, state.date.season);
  const cap = state.league.capBySeason[startSeason] ?? capFor(state, state.date.season);
  const ask = Math.max(min, marketValue(p, cap, min) * 0.8);
  const out: { club: Club; w: number }[] = [];
  for (const id of state.clubOrder) {
    const club = state.clubs[id];
    if (capSpace(state, id, startSeason) < ask) continue;
    const want = clubInterest(state, club, p);
    if (want < 0.3) continue;
    out.push({ club, w: want * (1 + club.market * 0.3) });
  }
  return out;
}

function offerInbox(state: GameState, n: Negotiation): void {
  const p = state.players[n.playerId];
  addInbox(
    state,
    'negotiation',
    n.kind === 'rfa' ? 'inbox.rfaTalks.title' : 'inbox.offer.title',
    'inbox.offer.body',
    { name: fullName(p), club: clubName(state, n.clubId), salary: n.counter.salary, years: n.counter.years },
    { playerId: p.id, clubId: n.clubId, negotiationId: n.id },
  );
}

/** Weekly: expire stale talks, bring new offers, let impatient clients sign. */
export function marketWeek(state: GameState, rng: Rng): number {
  const now = absWeekOf(state);
  let created = 0;
  // 1) Expire.
  for (const n of state.negotiations) {
    if (n.status !== 'open' || n.expires > now) continue;
    const p = state.players[n.playerId];
    // An untouched offer to a free agent may simply be taken by the client.
    if (p && isFreeAgentClient(state, p) && n.round === 1 && n.kind !== 'extension' && rng.chance(inFreeAgency(state) ? 0.15 : 0.35)) {
      clientSignsAlone(state, p, n);
      continue;
    }
    n.status = 'expired';
  }
  // 2) New offers and RFA talks for free-agent clients.
  for (const id of state.agencies[state.playerAgencyId].clients) {
    const p = state.players[id];
    if (!p || !isFreeAgentClient(state, p) || p.injury?.weeksLeft && p.injury.weeksLeft > 10) continue;
    const open = openNegotiationsFor(state, p.id);
    if (p.rightsClubId && !open.some((n) => n.clubId === p.rightsClubId) && !state.negotiations.some((n) => n.playerId === p.id && n.clubId === p.rightsClubId && n.kind === 'rfa' && n.createdSeason === state.date.season)) {
      const n = openNegotiation(state, rng, p, p.rightsClubId, 'rfa');
      offerInbox(state, n);
      created++;
      continue;
    }
    if (open.length >= NEGOTIATION.maxOffersPerClient) continue;
    const chance = inFreeAgency(state) ? NEGOTIATION.offerChanceOffseason : state.date.week >= CALENDAR.preseason.from && state.date.week < CALENDAR.tradeDeadlineWeek ? NEGOTIATION.offerChanceInSeason : 0.05;
    if (!rng.chance(chance)) continue;
    const startSeason = state.date.week >= CALENDAR.draftWeek ? state.date.season + 1 : state.date.season;
    const cands = suitors(state, p, startSeason).filter((s) => !open.some((n) => n.clubId === s.club.id) && s.club.id !== p.rightsClubId);
    if (!cands.length) continue;
    const pick = cands[rng.weightedIndex(cands.map((c) => c.w))];
    const n = openNegotiation(state, rng, p, pick.club.id, 'freeAgent');
    offerInbox(state, n);
    created++;
  }
  // 3) End of free agency: unsigned clients take the best deal on the table.
  if (state.date.week === CALENDAR.freeAgencyActiveUntil) {
    for (const id of [...state.agencies[state.playerAgencyId].clients]) {
      const p = state.players[id];
      if (!p || !isFreeAgentClient(state, p)) continue;
      const best = bestOpen(state, p);
      if (best) clientSignsAlone(state, p, best);
    }
  }
  return created;
}

function bestOpen(state: GameState, p: Player): Negotiation | null {
  let best: Negotiation | null = null;
  for (const n of openNegotiationsFor(state, p.id)) {
    if (n.counter.salary <= Math.max(0, capSpace(state, n.clubId, n.startSeason))) {
      if (!best || n.counter.salary * Math.sqrt(n.counter.years) > best.counter.salary * Math.sqrt(best.counter.years)) best = n;
    }
  }
  return best;
}

/** The client accepts the club's current terms without the agent. */
function clientSignsAlone(state: GameState, p: Player, n: Negotiation): void {
  const o = n.counter;
  p.contract = {
    clubId: n.clubId,
    type: 'standard',
    startSeason: n.startSeason,
    salaries: new Array(o.years).fill(o.salary),
    signingBonus: 0,
    bonuses: [],
    ntc: 'none',
    twoWay: false,
  };
  placeOnClub(state, p, n.clubId);
  logContract(state, p, 'alone');
  n.status = 'signed';
  for (const x of state.negotiations) if (x !== n && x.status === 'open' && x.playerId === p.id) x.status = 'lost';
  p.satisfaction = clamp(p.satisfaction - 8, 0, 100);
  addInbox(state, 'contract', 'inbox.signedAlone.title', 'inbox.signedAlone.body', { name: fullName(p), club: clubName(state, n.clubId), salary: o.salary, years: o.years }, { playerId: p.id, clubId: n.clubId, negotiationId: n.id });
}

/** RFA client files for arbitration against the club holding his rights. */
export function fileArbitration(state: GameState, playerId: Id): { awarded: boolean; salary: number; years: number } {
  const p = state.players[playerId];
  if (!p || !isFreeAgentClient(state, p) || !p.rightsClubId) throw new NegotiationError('neg.err.noArbitration');
  if (!inFreeAgency(state)) throw new NegotiationError('neg.err.window');
  const rng = new Rng(state.rngState);
  try {
    const startSeason = state.date.season + 1;
    const cap = state.league.capBySeason[startSeason] ?? capFor(state, state.date.season);
    const min = state.league.minSalaryBySeason[startSeason] ?? minSalaryFor(state, state.date.season);
    const salary = Math.max(min, roundTo(marketValue(p, cap, min) * (1 + rng.range(-NEGOTIATION.arbitration.spread, NEGOTIATION.arbitration.spread)), 25_000));
    const years = rng.int(1, 2);
    const clubId = p.rightsClubId;
    const talks = openNegotiationsFor(state, p.id).find((n) => n.clubId === clubId);
    const clubMax = talks?.clubMax ?? marketValue(p, cap, min);
    const params = { name: fullName(p), club: clubName(state, clubId), salary, years };
    if (salary > clubMax * NEGOTIATION.arbitration.walkAwayOver || salary > capSpace(state, clubId, startSeason)) {
      // The club walks away from the award: the client becomes unrestricted.
      p.rightsClubId = null;
      if (talks) talks.status = 'walked';
      addInbox(state, 'negotiation', 'inbox.arbitrationWalk.title', 'inbox.arbitrationWalk.body', params, { playerId: p.id, clubId });
      return { awarded: false, salary, years };
    }
    p.contract = { clubId, type: 'standard', startSeason, salaries: new Array(years).fill(salary), signingBonus: 0, bonuses: [], ntc: 'none', twoWay: false };
    placeOnClub(state, p, clubId);
    logContract(state, p, 'arbitration');
    for (const n of openNegotiationsFor(state, p.id)) n.status = n.clubId === clubId ? 'signed' : 'lost';
    addInbox(state, 'contract', 'inbox.arbitration.title', 'inbox.arbitration.body', params, { playerId: p.id, clubId });
    return { awarded: true, salary, years };
  } finally {
    state.rngState = rng.state;
  }
}

/** Keep finished negotiations from piling up in the save. */
export function pruneNegotiations(state: GameState): void {
  const keepFrom = state.date.season - 1;
  state.negotiations = state.negotiations.filter((n) => n.status === 'open' || n.createdSeason >= keepFrom);
}

