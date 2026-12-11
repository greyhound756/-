import { AGENCY, CAP } from '../config/economy';
import { logContract } from '../players/log';
import { LEAGUE } from '../config/league';
import { GENERATION } from '../config/players';
import { AGENCY_NAMES, CLUB_SEEDS } from '../data/clubs';
import { NATIONS } from '../data/names';
import { capFor, capHit, clubPayroll, contractEndSeason, makeAiContract, minSalaryFor } from '../contracts/contracts';
import { addInbox } from '../messages';
import { clamp, Rng } from '../rng';
import { generateSchedule } from '../sim/schedule';
import { emptyStandings } from '../sim/standings';
import { phaseForWeek } from '../sim/calendar';
import type { Agency, AgencyKind, Club, Difficulty, GameState, GM, Id, Player, Position, StoryState } from '../types';
import { AGENCY_KINDS, RIVAL_KINDS } from '../config/agencies';
import { kindAttract, startAsEmployee, startAsOwner } from '../agency/career';
import { newId, roundTo } from '../util';
import { createPlayer } from './players';
import { createProspect } from './prospects';
import { updateClubStrategies } from '../league/roster';

export const SAVE_VERSION = 4;

/** How the career starts: a new agency of one's own, or a job at an existing one. */
export type CareerStart = { kind: 'own'; agencyName: string; focus: AgencyKind } | { kind: 'join'; agencyId: Id };

export interface NewGameOptions {
  seed: number;
  agentName: string;
  /** Shorthand for `start: { kind: 'own', agencyName, focus: 'generalist' }`. */
  agencyName?: string;
  start?: CareerStart;
  difficulty: Difficulty;
}

export function emptyStory(): StoryState {
  return { events: [], cooldowns: {}, playerCooldown: {}, flags: {}, scheduled: [], form: {}, pts: {}, streaks: {}, tension: 30, lastEventAt: 0 };
}

function emptyState(opts: NewGameOptions): GameState {
  const season = LEAGUE.startSeason;
  return {
    version: SAVE_VERSION,
    seed: opts.seed,
    rngState: opts.seed >>> 0,
    nextId: 1,
    date: { season, week: 1, phase: phaseForWeek(1) },
    settings: { difficulty: opts.difficulty, agentName: opts.agentName },
    league: {
      name: LEAGUE.name,
      capBySeason: { [season]: CAP.startCap },
      minSalaryBySeason: { [season]: CAP.startMinSalary },
      schedule: [],
      standings: {},
      playoffs: [],
      draftOrder: [],
      freeAgents: [],
    },
    clubs: {},
    clubOrder: [],
    gms: {},
    players: {},
    agencies: {},
    playerAgencyId: '',
    inbox: [],
    news: [],
    history: [],
    archive: [],
    story: emptyStory(),
    negotiations: [],
    cooldowns: {},
  };
}

function randomAge(rng: Rng, ovr: number): number {
  // Better players skew toward prime age.
  const mean = ovr >= 80 ? 27.5 : ovr >= 72 ? 27 : 25.5;
  return Math.round(clamp(rng.normal(mean, 3.8), 19, 38));
}

export function createGM(state: GameState, rng: Rng, clubId: Id): GM {
  const nation = NATIONS[rng.weightedIndex(NATIONS.map((n) => n.weight))];
  const t = () => Math.round(clamp(rng.normal(50, 22), 5, 95));
  const gm: GM = {
    id: newId(state, 'g'),
    firstName: rng.pick(nation.first),
    lastName: rng.pick(nation.last),
    clubId,
    traits: { frugality: t(), patience: t(), stubbornness: t(), analytics: t() },
    relations: {},
  };
  state.gms[gm.id] = gm;
  return gm;
}

/** Give a generated pro a mid-term contract as if signed in an earlier season. */
function giveExistingContract(state: GameState, rng: Rng, p: Player, clubId: Id): void {
  const season = state.date.season;
  const yearsElapsed = Math.min(p.proSeasons, rng.int(0, 3));
  const probe = { ...p, contract: null, proSeasons: Math.max(0, p.proSeasons - yearsElapsed), age: p.age - yearsElapsed };
  const c = makeAiContract(rng, state, probe as Player, clubId, season - yearsElapsed);
  if (contractEndSeason(c) < season) {
    // Ensure it is still active this season.
    const extra = season - contractEndSeason(c) + rng.int(0, 2);
    for (let i = 0; i < extra; i++) c.salaries.push(c.salaries[c.salaries.length - 1]);
  }
  p.contract = c;
  logContract(state, p, 'initial');
}

function buildRoster(state: GameState, rng: Rng, club: Club, quality: number): void {
  const g = GENERATION.mainOvrByDepth;
  const make = (pos: Position, mean: number): void => {
    const ovr = Math.round(clamp(rng.normal(mean + quality, GENERATION.ovrSd), 52, 95));
    const age = randomAge(rng, ovr);
    const p = createPlayer(state, rng, { age, pos, ovr, level: 'main', clubId: club.id });
    p.proSeasons = Math.max(0, age - 20 - rng.int(0, 2));
    giveExistingContract(state, rng, p, club.id);
    club.roster.push(p.id);
  };
  const fPositions: Position[] = ['C', 'LW', 'RW'];
  g.F.forEach((mean, i) => make(i < 12 ? fPositions[i % 3] : rng.pick(fPositions), mean));
  g.D.forEach((mean) => make('D', mean));
  g.G.forEach((mean) => make('G', mean));

  for (let i = 0; i < LEAGUE.roster.farmTarget; i++) {
    const age = rng.int(19, 26);
    const ovr = Math.round(clamp(rng.normal(GENERATION.farmOvr.mean, GENERATION.farmOvr.sd), 48, 70));
    const pos: Position = i < 2 ? 'G' : i < 6 ? 'D' : rng.pick(fPositions);
    const potential = age <= 22 ? Math.round(clamp(ovr + Math.abs(rng.normal(7, 5)), ovr, 88)) : undefined;
    const p = createPlayer(state, rng, { age, pos, ovr, potential, level: 'farm', clubId: club.id });
    p.minorTeam = `${club.city} ${club.name} (farm)`;
    p.proSeasons = Math.max(0, age - 21);
    giveExistingContract(state, rng, p, club.id);
    club.farm.push(p.id);
  }
}

/** Scale salaries so the club sits inside the configured cap usage band. */
function fitUnderCap(state: GameState, rng: Rng, club: Club): void {
  const season = state.date.season;
  const cap = capFor(state, season);
  const min = minSalaryFor(state, season);
  const target = cap * rng.range(CAP.initialUsage.min, CAP.initialUsage.max);
  const payroll = clubPayroll(state, club.id, season);
  if (payroll <= 0) return;
  const factor = target / payroll;
  for (const pid of club.roster) {
    const c = state.players[pid].contract;
    if (!c || c.type === 'ELC') continue;
    c.salaries = c.salaries.map((s) => Math.max(min, roundTo(s * factor, 25_000)));
  }
}

function assignAgents(state: GameState, rng: Rng, rivals: Agency[]): void {
  for (const p of Object.values(state.players)) {
    const prospectYoung = (p.level === 'junior' || p.level === 'euro' || p.level === 'college') && p.age <= 18;
    const share = prospectYoung ? 0.3 : AGENCY.representedShare;
    if (!rng.chance(share)) continue;
    const a = rivals[rng.weightedIndex(rivals.map((r) => r.reputation * kindAttract(r.kind ?? 'generalist', p)))];
    p.agencyId = a.id;
    a.clients.push(p.id);
  }
}

/** Seed of the stream that generates agencies, kept apart so the new-career screen can preview them. */
const agencySeed = (seed: number) => (seed ^ 0x5bd1e995) >>> 0;

/** Rival agencies of a world. Must run first in world generation so ids are stable. */
function generateAgencies(state: GameState, seed: number): Agency[] {
  const rng = new Rng(agencySeed(seed));
  const names = rng.shuffle(AGENCY_NAMES.slice());
  const out: Agency[] = [];
  for (let i = 0; i < AGENCY.rivalAgencies; i++) {
    const kind = RIVAL_KINDS[i % RIVAL_KINDS.length];
    const spec = AGENCY_KINDS[kind];
    const nation = NATIONS[rng.weightedIndex(NATIONS.map((n) => n.weight))];
    const a: Agency = {
      id: newId(state, 'a'),
      name: names[i % names.length],
      ownerName: `${rng.pick(nation.first)} ${rng.pick(nation.last)}`,
      isPlayer: false,
      cash: rng.int(2, 30) * 1_000_000,
      reputation: rng.int(spec.reputation[0], spec.reputation[1]),
      commissionRate: spec.commission,
      clients: [],
      officeLevel: rng.int(spec.officeLevel[0], spec.officeLevel[1]),
      staff: [],
      ledger: [],
      kind,
    };
    state.agencies[a.id] = a;
    out.push(a);
  }
  return out;
}

/** The agencies a world with this seed will have (for the new-career screen). */
export function previewAgencies(seed: number): Agency[] {
  const state = { nextId: 1, agencies: {} } as unknown as GameState;
  return generateAgencies(state, seed);
}

export function createNewGame(opts: NewGameOptions): GameState {
  const state = emptyState(opts);
  const rng = new Rng(opts.seed);
  const season = state.date.season;
  const rivals = generateAgencies(state, opts.seed);

  // Clubs and rosters
  for (const seed of CLUB_SEEDS.slice(0, LEAGUE.clubs)) {
    const id = newId(state, 'c');
    const club: Club = {
      id,
      city: seed.city,
      name: seed.name,
      abbr: seed.abbr,
      conference: seed.conference,
      division: seed.division,
      colors: seed.colors,
      gmId: '',
      roster: [],
      farm: [],
      strategy: 'bubble',
      market: seed.market,
    };
    state.clubs[id] = club;
    state.clubOrder.push(id);
    club.gmId = createGM(state, rng, id).id;
  }
  for (const id of state.clubOrder) {
    const club = state.clubs[id];
    buildRoster(state, rng, club, rng.normal(0, 2.2));
    fitUnderCap(state, rng, club);
  }
  updateClubStrategies(state);

  // Unsigned free agents
  for (let i = 0; i < GENERATION.freeAgents; i++) {
    const ovr = Math.round(clamp(rng.normal(GENERATION.freeAgentOvr.mean, GENERATION.freeAgentOvr.sd), 50, 72));
    const p = createPlayer(state, rng, { age: rng.int(22, 35), ovr, level: 'fa' });
    p.proSeasons = Math.max(0, p.age - 21);
    state.league.freeAgents.push(p.id);
  }

  // Prospect pools
  const [jMin, jMax] = GENERATION.juniorAges;
  for (let age = jMin; age <= jMax; age++) {
    const n = age >= 19 ? Math.round(GENERATION.juniorsPerCohort * 0.55) : GENERATION.juniorsPerCohort;
    for (let i = 0; i < n; i++) createProspect(state, rng, 'junior', age);
  }
  const [cMin, cMax] = GENERATION.collegeAges;
  for (let age = cMin; age <= cMax; age++)
    for (let i = 0; i < GENERATION.collegePerCohort; i++) createProspect(state, rng, 'college', age);
  const [eMin, eMax] = GENERATION.euroYouthAges;
  for (let age = eMin; age <= eMax; age++)
    for (let i = 0; i < GENERATION.euroYouthPerCohort; i++) createProspect(state, rng, 'euroYouth', age);
  for (let i = 0; i < GENERATION.euroPros; i++)
    createProspect(state, rng, 'euroPro', rng.int(GENERATION.euroProAges[0], GENERATION.euroProAges[1]));

  // Earlier draft classes: older prospects with good potential already have their rights owned.
  for (const p of Object.values(state.players)) {
    if ((p.level === 'junior' || p.level === 'college' || p.level === 'euro') && p.age >= 19 && p.age <= 22 && !p.contract) {
      if (p.potential >= 70 && rng.chance(0.7)) {
        const clubId = rng.pick(state.clubOrder);
        const draftSeason = season - (p.age - 18);
        p.rightsClubId = clubId;
        p.draft = { season: draftSeason, round: rng.int(1, LEAGUE.draftRounds), pick: rng.int(1, 32), clubId };
      }
    }
  }

  // Agencies
  assignAgents(state, rng, rivals);
  const start: CareerStart = opts.start ?? { kind: 'own', agencyName: opts.agencyName ?? 'Agency', focus: 'generalist' };
  const mine = start.kind === 'own' ? startAsOwner(state, rng, start.agencyName, start.focus) : startAsEmployee(state, rng, start.agencyId);

  // Season setup
  state.league.schedule = generateSchedule(rng, state.clubOrder);
  state.league.standings = emptyStandings(state.clubOrder);

  if (start.kind === 'own') {
    addInbox(state, 'league', 'inbox.welcome.title', 'inbox.welcome.body', { agency: mine.name, clients: mine.clients.length });
  } else {
    addInbox(state, 'career', 'inbox.welcomeDesk.title', 'inbox.welcomeDesk.body', {
      agency: mine.name,
      clients: mine.clients.length,
      role: `career.role.${state.career!.role}`,
    });
  }

  state.rngState = rng.state;
  return state;
}

/** Total cap hit of every club; exported for tests. */
export function allPayrolls(state: GameState): Record<Id, number> {
  const out: Record<Id, number> = {};
  for (const id of state.clubOrder) out[id] = clubPayroll(state, id, state.date.season);
  return out;
}

export { capHit };
