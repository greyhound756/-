// Agent actions outside the negotiating table: pitching a prospect to become a client,
// asking a club to trade a client, and asking for a call-up from the farm.

import { brandOf, effectiveReputation, kindOf, kindPitchBonus } from './career';
import { CALENDAR } from '../config/league';
import { RECRUIT, TRADE_REQUEST } from '../config/negotiation';
import { addInbox, addNews } from '../messages';
import { absWeekOf, clubInterest, isClientOf, NegotiationError } from '../negotiation/negotiation';
import { fullName } from '../players/ratings';
import { clamp, Rng } from '../rng';
import { clubName } from '../sim/playoffs';
import { callUp } from '../story/effects';
import { tradePlayer } from '../league/trades';
import type { GameState, Id, Player } from '../types';
import { removeFrom } from '../util';
import { clientLimit } from './finance';

export type PitchAngle = 'money' | 'development' | 'personal' | 'discount';
export const PITCH_ANGLES: PitchAngle[] = ['money', 'development', 'personal', 'discount'];

const agencyOf = (s: GameState) => s.agencies[s.playerAgencyId];

export function pitchCost(p: Player): number {
  return RECRUIT.cost[p.level] ?? 3_000;
}

/** How well an angle fits the player's personality: -0.15 .. +0.2. */
function angleFit(p: Player, angle: PitchAngle): number {
  const t = p.personality;
  switch (angle) {
    case 'money':
      return (t.greed - 50) / 250;
    case 'development':
      return ((t.ambition + t.professionalism) / 2 - 50) / 250 + (p.age <= 21 ? 0.05 : -0.05);
    case 'personal':
      return (t.loyalty - 50) / 250;
    case 'discount':
      return 0.06 + (t.greed - 50) / 300;
  }
}

/** Why a pitch can't happen now (i18n key) or null. */
export function pitchBlocker(state: GameState, p: Player): string | null {
  const agency = agencyOf(state);
  if (isClientOf(state, p)) return 'pitch.err.client';
  if (p.level === 'retired') return 'pitch.err.retired';
  if (agency.clients.length >= clientLimit(agency)) return 'pitch.err.full';
  if ((state.cooldowns[`pitch:${p.id}`] ?? 0) >= state.date.season) return 'pitch.err.season';
  if (agency.cash < pitchCost(p)) return 'pitch.err.cash';
  return null;
}

/** Chance the player signs with the agency for a given angle (0..1). */
export function pitchChance(state: GameState, p: Player, angle: PitchAngle): number {
  const agency = agencyOf(state);
  const rep = effectiveReputation(state, agency);
  let c = RECRUIT.base + (rep - 50) / 150 + angleFit(p, angle) + kindPitchBonus(kindOf(brandOf(state, agency)), p);
  // Stars expect a big agency.
  c -= Math.max(0, p.ovr - 72) / 60 - rep / 400;
  if (p.agencyId) c -= RECRUIT.representedPenalty * (p.satisfaction / 70);
  c -= p.interest * 0.03;
  return clamp(Math.round(c * 100) / 100, 0.03, 0.9);
}

export interface PitchResult {
  signed: boolean;
  chance: number;
  cost: number;
}

/** Meet the player and make the pitch. One try per player per season. */
export function pitchPlayer(state: GameState, playerId: Id, angle: PitchAngle): PitchResult {
  const p = state.players[playerId];
  if (!p) throw new NegotiationError('pitch.err.client');
  const err = pitchBlocker(state, p);
  if (err) throw new NegotiationError(err);
  const agency = agencyOf(state);
  const rng = new Rng(state.rngState);
  try {
    const chance = pitchChance(state, p, angle);
    const cost = pitchCost(p);
    agency.cash -= cost;
    agency.ledger.push({ season: state.date.season, week: state.date.week, kind: 'expense', amount: -cost, label: 'ledger.pitch' });
    state.cooldowns[`pitch:${p.id}`] = state.date.season;
    const signed = rng.chance(chance);
    if (signed) {
      if (p.agencyId) removeFrom(state.agencies[p.agencyId].clients, p.id);
      p.agencyId = agency.id;
      agency.clients.push(p.id);
      p.satisfaction = 70;
      if (angle === 'discount') p.agentFee = RECRUIT.discountFee;
      else delete p.agentFee;
      addInbox(state, 'client', 'inbox.newClient.title', 'inbox.newClient.body', { name: fullName(p) }, { playerId: p.id });
    }
    return { signed, chance, cost };
  } finally {
    state.rngState = rng.state;
  }
}

// ---------------------------------------------------------------------------
// Requests to the client's club
// ---------------------------------------------------------------------------

export function tradeRequestBlocker(state: GameState, p: Player): string | null {
  if (!isClientOf(state, p)) return 'neg.err.notClient';
  if (!p.contract || !p.clubId) return 'req.err.noClub';
  const w = state.date.week;
  if (w < CALENDAR.preseason.from || w > CALENDAR.tradeDeadlineWeek) return 'req.err.deadline';
  if ((state.cooldowns[`trade:${p.id}`] ?? 0) >= state.date.season) return 'req.err.season';
  return null;
}

/** Ask the club to trade the client. Returns the new club id or null. */
export function requestTrade(state: GameState, playerId: Id): Id | null {
  const p = state.players[playerId];
  const err = tradeRequestBlocker(state, p);
  if (err) throw new NegotiationError(err);
  const rng = new Rng(state.rngState);
  try {
    state.cooldowns[`trade:${p.id}`] = state.date.season;
    const from = p.clubId as Id;
    const gm = state.gms[state.clubs[from].gmId];
    const rel = gm.relations[state.playerAgencyId] ?? 0;
    const want = clubInterest(state, state.clubs[from], p);
    const chance = clamp(TRADE_REQUEST.base + rel / 200 + (1 - want) * 0.3 + (p.satisfaction < 40 ? 0.1 : 0), 0.05, 0.9);
    const res = rng.chance(chance) ? tradePlayer(state, rng, p, { respectNtc: false }) : null;
    const params = { name: fullName(p), club: clubName(state, from) };
    if (!res) {
      gm.relations[state.playerAgencyId] = clamp(rel + TRADE_REQUEST.failRelation, -100, 100);
      p.morale = clamp(p.morale - 4, 0, 100);
      addInbox(state, 'client', 'inbox.tradeDenied.title', 'inbox.tradeDenied.body', params, { playerId: p.id, clubId: from });
      return null;
    }
    p.satisfaction = clamp(p.satisfaction + 8, 0, 100);
    const to = res.to.id;
    addInbox(state, 'client', 'inbox.tradeDone.title', 'inbox.tradeDone.body', { ...params, club: clubName(state, to), from: clubName(state, from), back: fullName(res.back) }, { playerId: p.id, clubId: to });
    addNews(state, 'news.trade', { name: fullName(p), from: clubName(state, from), to: clubName(state, to), back: fullName(res.back) }, { playerId: p.id, clubId: to });
    return to;
  } finally {
    state.rngState = rng.state;
  }
}

export function callUpBlocker(state: GameState, p: Player): string | null {
  if (!isClientOf(state, p)) return 'neg.err.notClient';
  if (p.level !== 'farm' || !p.clubId) return 'req.err.notFarm';
  if ((state.cooldowns[`callup:${p.id}`] ?? 0) > absWeekOf(state)) return 'req.err.recent';
  const w = state.date.week;
  if (w > CALENDAR.regular.to) return 'req.err.offseason';
  return null;
}

/** Push the club to call the client up. Success depends on his level vs. the roster. */
export function requestCallUp(state: GameState, playerId: Id): boolean {
  const p = state.players[playerId];
  const err = callUpBlocker(state, p);
  if (err) throw new NegotiationError(err);
  const rng = new Rng(state.rngState);
  try {
    state.cooldowns[`callup:${p.id}`] = absWeekOf(state) + 6;
    const club = state.clubs[p.clubId as Id];
    const gm = state.gms[club.gmId];
    const rel = gm.relations[state.playerAgencyId] ?? 0;
    const want = clubInterest(state, club, p);
    const chance = clamp(0.1 + want * 0.5 + rel / 250, 0.03, 0.85);
    const ok = rng.chance(chance) && callUp(state, p);
    const params = { name: fullName(p), club: clubName(state, club.id) };
    if (ok) {
      p.morale = clamp(p.morale + 8, 0, 100);
      addInbox(state, 'client', 'inbox.calledUp.title', 'inbox.calledUp.body', params, { playerId: p.id, clubId: club.id });
    } else {
      p.morale = clamp(p.morale - 3, 0, 100);
      gm.relations[state.playerAgencyId] = clamp(rel - 2, -100, 100);
      addInbox(state, 'client', 'inbox.callUpDenied.title', 'inbox.callUpDenied.body', params, { playerId: p.id, clubId: club.id });
    }
    return ok;
  } finally {
    state.rngState = rng.state;
  }
}
