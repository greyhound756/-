// Contract negotiation between the agent and a club's GM.
//
// The club has a hidden maximum and preferred term (from market value, GM traits, team
// strategy, need, cap space and its relation with the agency). The client has a hidden ask.
// Each round the agent sends an offer: the club accepts, counters or walks away; if the club
// accepts, the client still has the final word.

import { lawyerBonus } from '../agency/staff';
import { effectiveReputation } from '../agency/career';
import { CONTRACT } from '../config/economy';
import { CALENDAR } from '../config/league';
import { NEGOTIATION } from '../config/negotiation';
import { capFor, capSpace, contractEndSeason, isRfa, marketValue, minSalaryFor, salaryInSeason } from '../contracts/contracts';
import { groupOf, moveToRoster } from '../league/roster';
import { addInbox, addNews } from '../messages';
import { logContract } from '../players/log';
import { fullName } from '../players/ratings';
import { clamp, Rng } from '../rng';
import { clubName } from '../sim/playoffs';
import type { Club, Contract, GameState, GM, Id, Negotiation, NegotiationKind, Offer, PerformanceBonus, Player } from '../types';
import { newId, removeFrom, roundTo } from '../util';

export const absWeekOf = (s: GameState): number => s.date.season * 52 + s.date.week;
const agencyOf = (s: GameState) => s.agencies[s.playerAgencyId];
const gmOf = (s: GameState, clubId: Id): GM => s.gms[s.clubs[clubId].gmId];
const relationOf = (s: GameState, clubId: Id): number => gmOf(s, clubId).relations[s.playerAgencyId] ?? 0;
export const isClientOf = (s: GameState, p: Player): boolean => p.agencyId === s.playerAgencyId;

export class NegotiationError extends Error {}

/** How much a club wants a player: ~0 (no) to ~1.2 (must have). */
export function clubInterest(state: GameState, club: Club, p: Player): number {
  const group = groupOf(p.pos);
  const peers = club.roster.map((id) => state.players[id]).filter((x) => x.id !== p.id && groupOf(x.pos) === group);
  const sorted = peers.map((x) => x.ovr).sort((a, b) => b - a);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 65;
  const depth = { F: 12, D: 6, G: 2 }[group];
  const weakest = sorted[Math.min(sorted.length, depth) - 1] ?? 50;
  let want = p.ovr >= median + 3 ? 1 : p.ovr >= median ? 0.8 : p.ovr >= weakest ? 0.5 : 0.15;
  if (sorted.length < depth) want += 0.25;
  if (p.age >= 33) want *= 0.6;
  if (club.strategy === 'rebuild') want *= p.age >= 30 ? 0.6 : p.age <= 24 ? 1.15 : 1;
  if (club.strategy === 'contender' && p.ovr >= 72) want *= 1.1;
  return clamp(want, 0, 1.2);
}

export function bonusThreshold(p: Player): { stat: PerformanceBonus['stat']; threshold: number } {
  if (p.pos === 'G') return { stat: 'wins', threshold: 30 };
  if (p.pos === 'D') return { stat: 'points', threshold: 40 };
  return { stat: 'goals', threshold: 30 };
}

function seasonFor(state: GameState, kind: NegotiationKind): number {
  // Deals done in the offseason (or for next season's extension) start next season.
  if (kind === 'extension') return state.date.season + 1;
  return state.date.week >= CALENDAR.draftWeek ? state.date.season + 1 : state.date.season;
}

function preferredYears(p: Player, rng: Rng): number {
  const base = p.age <= 22 ? 3 : p.age <= 26 ? 5 : p.age <= 29 ? 4 : p.age <= 32 ? 2 : 1;
  return clamp(base + rng.int(-1, 1), 1, CONTRACT.maxYears);
}

/** Cap room the club has for this player in the deal's first season. */
export function roomFor(state: GameState, n: Pick<Negotiation, 'clubId' | 'startSeason' | 'playerId'>): number {
  const p = state.players[n.playerId];
  let room = capSpace(state, n.clubId, n.startSeason);
  // A player already on this club's books that season frees his own salary.
  if (p.contract && p.contract.clubId === n.clubId) room += salaryInSeason(p.contract, n.startSeason);
  return room;
}

/** Start talks (or return the open ones) between a client and a club. */
export function openNegotiation(state: GameState, rng: Rng, p: Player, clubId: Id, kind: NegotiationKind): Negotiation {
  const existing = state.negotiations.find((n) => n.status === 'open' && n.playerId === p.id && n.clubId === clubId);
  if (existing) return existing;
  const club = state.clubs[clubId];
  const gm = gmOf(state, clubId);
  const startSeason = seasonFor(state, kind);
  const cap = state.league.capBySeason[startSeason] ?? capFor(state, state.date.season);
  const min = state.league.minSalaryBySeason[startSeason] ?? minSalaryFor(state, state.date.season);
  const mv = Math.max(min, marketValue(p, cap, min));
  const rel = relationOf(state, clubId);
  const interest = clubInterest(state, club, p);
  let maxFactor = 0.94 + (50 - gm.traits.frugality) / 500 + rel / 1000 + (interest - 0.7) * 0.15;
  if (club.strategy === 'contender') maxFactor += 0.03;
  if (kind === 'rfa') maxFactor -= 0.04;
  // The agent's lawyer finds a little more room.
  if (p.agencyId === state.playerAgencyId) maxFactor += lawyerBonus(state.agencies[state.playerAgencyId]);
  const room = roomFor(state, { clubId, startSeason, playerId: p.id });
  const clubMax = Math.max(min, roundTo(Math.min(mv * maxFactor, Math.max(min, room)), 25_000));
  const clubYears = preferredYears(p, rng);
  const pers = p.personality;
  let askFactor = 0.98 + (pers.greed - 50) / 300 + rng.range(-0.04, 0.04);
  if (kind === 'rfa') askFactor -= 0.04;
  const clientAsk = Math.max(min, roundTo(mv * askFactor, 25_000));
  const clientYears = clamp(p.age <= 25 ? 5 : p.age <= 29 ? 4 : p.age <= 32 ? 2 : 1, 1, CONTRACT.maxYears);
  let opening = roundTo(clubMax * (0.82 - gm.traits.analytics / 1000), 25_000);
  if (kind === 'rfa' && p.contract == null) {
    // The qualifying offer is the club's floor.
    opening = Math.max(opening, qualifyingOffer(state, p));
  }
  opening = clamp(opening, min, clubMax);
  const n: Negotiation = {
    id: newId(state, 'ng'),
    playerId: p.id,
    clubId,
    kind,
    startSeason,
    round: 1,
    maxRounds: NEGOTIATION.maxRounds,
    counter: { salary: opening, years: clubYears, bonus: 0, ntc: 'none' },
    last: { salary: clientAsk, years: clientYears, bonus: 0, ntc: 'none' },
    clubMax,
    clubYears,
    patience: 0.55 + gm.traits.patience / 200,
    clientAsk,
    clientYears,
    bluffed: false,
    status: 'open',
    messages: [],
    expires: kind === 'extension' ? state.date.season * 52 + CALENDAR.freeAgencyWeek - 1 : absWeekOf(state) + NEGOTIATION.offerWeeks,
    createdSeason: state.date.season,
    createdWeek: state.date.week,
  };
  n.messages.push({ from: 'gm', key: `neg.gm.open.${kind}`, params: { salary: opening, years: clubYears, club: clubName(state, clubId) }, round: 1 });
  state.negotiations.push(n);
  return n;
}

export function qualifyingOffer(state: GameState, p: Player): number {
  if (!p.contract && p.qualifyingOffer) return p.qualifyingOffer;
  const season = state.date.season;
  const last = p.contract ? p.contract.salaries[p.contract.salaries.length - 1] : 0;
  return Math.max(minSalaryFor(state, season), roundTo(last * NEGOTIATION.qualifyingRaise, 25_000));
}

function clubCost(n: Negotiation, o: Offer): number {
  const ntc = NEGOTIATION.ntcCost[o.ntc];
  const term = Math.abs(o.years - n.clubYears) * NEGOTIATION.termPenalty;
  return o.salary * (1 + ntc + term) + o.bonus * NEGOTIATION.bonusWeight;
}

function clientValue(n: Negotiation, o: Offer): number {
  const ntc = o.ntc === 'full' ? 0.04 : o.ntc === 'partial' ? 0.02 : 0;
  const term = Math.abs(o.years - n.clientYears) * 0.015;
  return o.salary * (1 + ntc - term) + o.bonus * NEGOTIATION.bonusWeight;
}

export interface Chances {
  team: number;
  client: number;
  /** True when the club cannot fit the salary under the cap. */
  overCap: boolean;
}

/** Probability that the club and the client accept an offer. */
export function evaluateOffer(state: GameState, n: Negotiation, o: Offer): Chances {
  const p = state.players[n.playerId];
  const club = state.clubs[n.clubId];
  const overCap = o.salary > roomFor(state, n);
  const gap = (clubCost(n, o) - n.clubMax) / n.clubMax;
  const team = overCap ? 0 : clamp(0.5 - gap * NEGOTIATION.teamSlope, 0, 0.98);
  const cgap = (n.clientAsk - clientValue(n, o)) / n.clientAsk;
  let mod = (p.satisfaction - 60) / 250;
  if (n.kind !== 'freeAgent') mod += (p.personality.loyalty - 50) / 250;
  if (p.personality.ambition > 60) mod += club.strategy === 'contender' ? 0.08 : club.strategy === 'rebuild' ? -0.08 : 0;
  const client = clamp(0.5 - cgap * NEGOTIATION.clientSlope + mod, 0.02, 0.98);
  return { team: round2(team), client: round2(client), overCap };
}

const round2 = (x: number) => Math.round(x * 100) / 100;

export type OfferOutcome = 'signed' | 'clientRejected' | 'countered' | 'walked' | 'matched';

function sanitize(state: GameState, n: Negotiation, o: Offer): Offer {
  const min = state.league.minSalaryBySeason[n.startSeason] ?? minSalaryFor(state, state.date.season);
  return {
    salary: Math.max(min, roundTo(o.salary, 25_000)),
    years: clamp(Math.round(o.years), 1, CONTRACT.maxYears),
    bonus: clamp(roundTo(o.bonus, 25_000), 0, 2_000_000),
    ntc: o.ntc,
  };
}

function getOpen(state: GameState, id: Id): Negotiation {
  const n = state.negotiations.find((x) => x.id === id);
  if (!n || n.status !== 'open') throw new NegotiationError('neg.err.closed');
  if (!state.players[n.playerId] || !isClientOf(state, state.players[n.playerId])) throw new NegotiationError('neg.err.notClient');
  return n;
}

function walk(state: GameState, n: Negotiation): void {
  n.status = 'walked';
  const gm = gmOf(state, n.clubId);
  gm.relations[state.playerAgencyId] = clamp((gm.relations[state.playerAgencyId] ?? 0) + NEGOTIATION.walkedRelation, -100, 100);
  n.messages.push({ from: 'gm', key: 'neg.gm.walk', params: {}, round: n.round });
  const p = state.players[n.playerId];
  addInbox(state, 'negotiation', 'inbox.negWalked.title', 'inbox.negWalked.body', { name: fullName(p), club: clubName(state, n.clubId) }, { playerId: p.id, clubId: n.clubId, negotiationId: n.id });
}

/** The agent sends an offer. Mutates state; returns what happened. */
export function sendOffer(state: GameState, id: Id, offer: Offer): OfferOutcome {
  const n = getOpen(state, id);
  const rng = new Rng(state.rngState);
  try {
    const o = sanitize(state, n, offer);
    n.last = o;
    n.messages.push({ from: 'agent', key: 'neg.agent.offer', params: { salary: o.salary, years: o.years }, round: n.round });
    const ch = evaluateOffer(state, n, o);
    if (rng.chance(ch.team)) {
      if (rng.chance(ch.client)) return signDeal(state, rng, n, o);
      const p = state.players[n.playerId];
      p.satisfaction = clamp(p.satisfaction - 3, 0, 100);
      n.messages.push({ from: 'client', key: 'neg.client.no', params: { first: p.firstName, ask: n.clientAsk }, round: n.round });
      n.counter = o;
      return advanceRound(state, n) ? 'clientRejected' : 'walked';
    }
    const gap = (clubCost(n, o) - n.clubMax) / n.clubMax;
    n.patience -= NEGOTIATION.patiencePerRound + Math.max(0, gap) * NEGOTIATION.patiencePerGap;
    if (n.patience <= 0 || n.round >= n.maxRounds) {
      walk(state, n);
      return 'walked';
    }
    // Counter: move toward the agent's offer, never above the hidden max.
    const target = Math.min(o.salary, n.clubMax);
    const salary = roundTo(n.counter.salary + (target - n.counter.salary) * NEGOTIATION.concession, 25_000);
    const years = o.years === n.clubYears ? o.years : n.counter.years + Math.sign(o.years - n.counter.years) * (Math.abs(o.years - n.clubYears) <= 1 ? 1 : 0);
    const ntc = o.ntc !== 'none' && gap < -0.04 ? 'partial' : 'none';
    n.counter = { salary: Math.max(n.counter.salary, salary), years: clamp(years, 1, CONTRACT.maxYears), bonus: Math.min(o.bonus, 250_000), ntc };
    const key = o.salary > n.clubMax ? (o.ntc !== 'none' && ntc === 'none' ? 'neg.gm.tooRichNtc' : 'neg.gm.tooRich') : o.years !== n.counter.years ? 'neg.gm.term' : 'neg.gm.close';
    n.round++;
    n.messages.push({ from: 'gm', key, params: { ask: o.salary, salary: n.counter.salary, years: n.counter.years }, round: n.round });
    return 'countered';
  } finally {
    state.rngState = rng.state;
  }
}

function advanceRound(state: GameState, n: Negotiation): boolean {
  if (n.round >= n.maxRounds) {
    walk(state, n);
    return false;
  }
  n.round++;
  return true;
}

/** Claim another club is offering more. Works better with reputation and real interest. */
export function bluff(state: GameState, id: Id): boolean {
  const n = getOpen(state, id);
  if (n.bluffed) throw new NegotiationError('neg.err.bluffed');
  const rng = new Rng(state.rngState);
  try {
    n.bluffed = true;
    const p = state.players[n.playerId];
    const agency = agencyOf(state);
    const gm = gmOf(state, n.clubId);
    const rivals = state.negotiations.filter((x) => x.status === 'open' && x.playerId === p.id && x.clubId !== n.clubId);
    const truth = rivals.some((x) => x.counter.salary > n.counter.salary);
    const chance = truth ? 0.9 : clamp(NEGOTIATION.bluff.base + effectiveReputation(state, agency) / 200 + p.interest * 0.04 - gm.traits.analytics / 300 + (n.kind === 'extension' ? -0.05 : 0), 0.1, 0.85);
    if (rng.chance(chance)) {
      n.clubMax = roundTo(n.clubMax * (1 + NEGOTIATION.bluff.maxRaise), 25_000);
      n.counter = { ...n.counter, salary: roundTo(n.counter.salary + (n.clubMax - n.counter.salary) * 0.35, 25_000) };
      n.messages.push({ from: 'gm', key: 'neg.gm.bluffWorked', params: { salary: n.counter.salary }, round: n.round });
      return true;
    }
    n.patience -= NEGOTIATION.bluff.failPatience;
    gm.relations[state.playerAgencyId] = clamp((gm.relations[state.playerAgencyId] ?? 0) + NEGOTIATION.bluff.failRelation, -100, 100);
    n.messages.push({ from: 'gm', key: 'neg.gm.bluffFailed', params: {}, round: n.round });
    if (n.patience <= 0) walk(state, n);
    return false;
  } finally {
    state.rngState = rng.state;
  }
}

/** Agent ends the talks. */
export function walkAway(state: GameState, id: Id): void {
  const n = getOpen(state, id);
  n.status = 'walked';
  n.messages.push({ from: 'agent', key: 'neg.agent.walk', params: {}, round: n.round });
}

function buildContract(state: GameState, n: Negotiation, o: Offer, p: Player, clubId: Id): Contract {
  const b = bonusThreshold(p);
  return {
    clubId,
    type: 'standard',
    startSeason: n.startSeason,
    salaries: new Array(o.years).fill(o.salary),
    signingBonus: 0,
    bonuses: o.bonus > 0 ? [{ stat: b.stat, threshold: b.threshold, amount: o.bonus }] : [],
    ntc: o.ntc,
    twoWay: false,
  };
}

/** Put a signed free agent on his new club. */
export function placeOnClub(state: GameState, p: Player, clubId: Id): void {
  const club = state.clubs[clubId];
  removeFrom(state.league.freeAgents, p.id);
  p.clubId = clubId;
  p.rightsClubId = clubId;
  delete p.qualifyingOffer;
  moveToRoster(state, club, p);
}

function signDeal(state: GameState, rng: Rng, n: Negotiation, o: Offer): OfferOutcome {
  const p = state.players[n.playerId];
  let clubId = n.clubId;
  let outcome: OfferOutcome = 'signed';
  if (n.kind === 'extension' && p.contract && p.contract.clubId === n.clubId) {
    // Extension: keep this season's pay, then the new years.
    const c = p.contract;
    const end = contractEndSeason(c);
    const keepFrom = Math.max(0, state.date.season - c.startSeason);
    const keep = c.salaries.slice(keepFrom, end - c.startSeason + 1);
    const fresh = buildContract(state, n, o, p, clubId);
    p.contract = { ...fresh, startSeason: c.startSeason + keepFrom, salaries: keep.concat(fresh.salaries) };
  } else {
    // Offer sheet: the club holding RFA rights may match.
    const rights = p.rightsClubId;
    if (rights && rights !== n.clubId && isRfa(p)) {
      const matchRoom = capSpace(state, rights, n.startSeason);
      const want = clubInterest(state, state.clubs[rights], p);
      if (o.salary <= matchRoom && rng.chance(clamp(want * 0.6, 0, 0.8))) {
        clubId = rights;
        outcome = 'matched';
        n.messages.push({ from: 'system', key: 'neg.matched', params: { club: clubName(state, rights) }, round: n.round });
      }
    }
    p.contract = buildContract(state, n, o, p, clubId);
    if (p.clubId !== clubId) placeOnClub(state, p, clubId);
  }
  logContract(state, p, n.kind === 'extension' ? 'extension' : 'agent');
  n.status = 'signed';
  n.counter = o;
  for (const x of state.negotiations) if (x !== n && x.status === 'open' && x.playerId === p.id) x.status = 'lost';
  const gm = gmOf(state, n.clubId);
  gm.relations[state.playerAgencyId] = clamp((gm.relations[state.playerAgencyId] ?? 0) + NEGOTIATION.signedRelation, -100, 100);
  const agency = agencyOf(state);
  agency.reputation = clamp(agency.reputation + NEGOTIATION.signedReputation + (o.salary >= 5_000_000 ? 1 : 0), 0, 100);
  p.satisfaction = clamp(p.satisfaction + 8, 0, 100);
  p.morale = clamp(p.morale + 5, 0, 100);
  n.messages.push({ from: 'system', key: 'neg.signed', params: { first: p.firstName }, round: n.round });
  const params = { name: fullName(p), club: clubName(state, clubId), salary: o.salary, years: o.years };
  addInbox(state, 'contract', 'inbox.signed.title', 'inbox.signed.body', params, { playerId: p.id, clubId, negotiationId: n.id });
  if (o.salary >= 6_000_000) addNews(state, 'news.faSigning', params, { playerId: p.id, clubId });
  return outcome;
}

/** Can the agent open extension talks for this client now? Returns an error key or null. */
export function extensionBlocker(state: GameState, p: Player): string | null {
  if (!isClientOf(state, p)) return 'neg.err.notClient';
  if (!p.contract || !p.clubId) return p.level === 'fa' ? 'neg.err.useMarket' : 'neg.err.noContract';
  if (contractEndSeason(p.contract) !== state.date.season) return 'neg.err.notYet';
  if (state.date.week >= CALENDAR.freeAgencyWeek) return 'neg.err.window';
  if ((state.cooldowns[`ext:${p.id}`] ?? 0) > absWeekOf(state)) return 'neg.err.notInterested';
  return null;
}

/** Open (or resume) extension talks with the client's current club. */
export function startExtension(state: GameState, playerId: Id): Negotiation {
  const p = state.players[playerId];
  const open = state.negotiations.find((x) => x.status === 'open' && x.playerId === playerId && x.kind === 'extension');
  if (open) return open;
  const err = extensionBlocker(state, p);
  if (err) throw new NegotiationError(err);
  const rng = new Rng(state.rngState);
  try {
    const club = state.clubs[p.clubId as Id];
    if (clubInterest(state, club, p) < 0.3 && rng.chance(0.7)) {
      state.cooldowns[`ext:${p.id}`] = absWeekOf(state) + 6;
      throw new NegotiationError('neg.err.notInterested');
    }
    return openNegotiation(state, rng, p, club.id, 'extension');
  } finally {
    state.rngState = rng.state;
  }
}

export const openNegotiationsFor = (state: GameState, playerId: Id): Negotiation[] =>
  state.negotiations.filter((n) => n.status === 'open' && n.playerId === playerId);
