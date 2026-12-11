import { DEVELOPMENT, INJURIES, RETIREMENT } from '../config/players';
import { logInjury } from './log';
import { applyOvrChange, fullName } from './ratings';
import { addInbox, addNews } from '../messages';
import { clamp, Rng } from '../rng';
import type { GameState, Player } from '../types';
import { interpolate, removeFrom } from '../util';

/** Yearly development: growth toward potential and age decline. */
export function developPlayer(rng: Rng, p: Player): number {
  const gap = Math.max(0, p.potential - p.ovr);
  const rate = interpolate(DEVELOPMENT.growthRateByAge, p.age);
  const prof = 1 + ((p.personality.professionalism - 50) / 50) * DEVELOPMENT.professionalismEffect;
  let delta = gap * rate * prof;
  if (p.level === 'main' && p.age <= 23) delta += DEVELOPMENT.mainLeagueBonus;
  delta -= interpolate(DEVELOPMENT.declineByAge, p.age);
  delta += rng.normal(0, DEVELOPMENT.noiseSd);
  const before = p.ovr;
  applyOvrChange(p, delta, rng);
  // Young potentials drift a little (booms and busts); veterans' potential follows their OVR.
  if (p.age <= 22) p.potential = Math.round(clamp(p.potential + rng.normal(DEVELOPMENT.potentialDrift, DEVELOPMENT.potentialDriftSd), p.ovr, 97));
  else p.potential = Math.max(p.ovr, Math.min(p.potential, p.age >= 27 ? p.ovr : p.potential));
  return p.ovr - before;
}

export function injurePlayer(state: GameState, rng: Rng, p: Player): void {
  if (p.injury) return;
  const types = INJURIES.types;
  const t = types[rng.weightedIndex(types.map((x) => x.weight))];
  const weeks = rng.int(t.weeks[0], t.weeks[1]);
  p.injury = { name: t.name, weeksLeft: weeks, severity: t.severity };
  logInjury(state, p, t.name, weeks);
  if (p.agencyId === state.playerAgencyId) {
    addInbox(state, 'injury', 'inbox.injury.title', 'inbox.injury.body', { name: fullName(p), injury: t.name, weeks }, { playerId: p.id });
  } else if (p.level === 'main' && p.ovr >= 82 && t.severity !== 'minor') {
    addNews(state, 'news.starInjured', { name: fullName(p), injury: t.name, weeks }, { playerId: p.id, clubId: p.clubId ?? undefined });
  }
}

export function healInjuries(state: GameState): void {
  for (const id in state.players) {
    const p = state.players[id];
    if (p.injury) {
      p.injury.weeksLeft--;
      if (p.injury.weeksLeft <= 0) p.injury = null;
    }
  }
}

/** Remove a player from the world (retirement or dropping out of hockey). */
export function removePlayer(state: GameState, p: Player, archive: boolean): void {
  if (p.clubId) {
    const club = state.clubs[p.clubId];
    if (club) {
      removeFrom(club.roster, p.id);
      removeFrom(club.farm, p.id);
    }
  }
  removeFrom(state.league.freeAgents, p.id);
  if (p.agencyId) {
    const a = state.agencies[p.agencyId];
    if (a) removeFrom(a.clients, p.id);
  }
  if (archive) {
    let gp = 0;
    let g = 0;
    let a = 0;
    let peak = p.ovr;
    for (const s of p.stats) {
      peak = Math.max(peak, s.ovr);
      if (s.level === 'main' && s.skater) {
        gp += s.skater.gp;
        g += s.skater.g;
        a += s.skater.a;
      } else if (s.level === 'main' && s.goalie) gp += s.goalie.gp;
    }
    state.archive.push({
      id: p.id,
      name: fullName(p),
      pos: p.pos,
      retiredSeason: state.date.season,
      gp,
      g,
      a,
      peakOvr: peak,
      agencyId: p.agencyId,
    });
  }
  delete state.players[p.id];
}

export function processRetirements(state: GameState, rng: Rng): void {
  for (const id of Object.keys(state.players)) {
    const p = state.players[id];
    const isPro = p.level === 'main' || p.level === 'farm' || p.level === 'fa' || (p.level === 'euro' && p.age >= 20);
    if (!isPro) {
      // Unsigned prospects who aged out leave the game world quietly.
      if (p.age > RETIREMENT.prospectDropAge && !p.contract) removePlayer(state, p, false);
      continue;
    }
    // Story choices can talk a client into one more season, or into retiring now.
    const flags = state.story.flags;
    const override = flags[`stay:${p.id}`] === state.date.season ? 'stay' : flags[`retire:${p.id}`] === state.date.season ? 'retire' : null;
    if (override === 'stay') continue;
    let chance = interpolate(RETIREMENT.chanceByAge, p.age);
    if (p.age < 30) chance = 0;
    if (p.ovr < RETIREMENT.lowOvrThreshold) chance *= RETIREMENT.lowOvrMultiplier;
    if (p.level === 'fa') chance *= 1.5;
    // Players under contract rarely walk away.
    if (p.contract && p.contract.startSeason + p.contract.salaries.length - 1 > state.date.season) chance *= 0.25;
    if (override === 'retire') chance = 1;
    if (!rng.chance(clamp(chance, 0, 1))) continue;
    const wasClient = p.agencyId === state.playerAgencyId;
    const name = fullName(p);
    if (wasClient) addInbox(state, 'client', 'inbox.retired.title', 'inbox.retired.body', { name, age: p.age }, { playerId: p.id });
    else if (p.proSeasons >= 10 && p.ovr >= 76) addNews(state, 'news.retired', { name, age: p.age });
    removePlayer(state, p, p.proSeasons > 0);
  }
}
