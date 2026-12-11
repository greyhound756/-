// The agent's career: an agency of their own, or a desk at someone else's.
//
// The player's book is always the agency at `state.playerAgencyId` (isPlayer). While employed, that
// agency is a desk: it carries `parentId` (the employer), the employer's name and commission rate,
// a client cap set by the role, and its cash is the agent's personal savings.
import { AGENCY_KINDS, CAREER, DOMESTIC_NATIONS } from '../config/agencies';
import { DIFFICULTY } from '../config/economy';
import { CALENDAR } from '../config/league';
import { contractEndSeason, salaryInSeason } from '../contracts/contracts';
import { addInbox, addNews } from '../messages';
import { clamp, Rng } from '../rng';
import type { Agency, AgencyKind, Career, CareerRole, GameState, Id, JobOffer, Player } from '../types';
import { newId, removeFrom, roundTo } from '../util';

export class CareerError extends Error {}

// ---------------------------------------------------------------------------
// Specializations
// ---------------------------------------------------------------------------

export const kindOf = (a: Agency): AgencyKind => a.kind ?? 'generalist';
export const isProspect = (p: Player): boolean => (p.level === 'junior' || p.level === 'college' || p.level === 'euro') && p.age <= 21;
export const isForeign = (p: Player): boolean => !DOMESTIC_NATIONS.includes(p.nationality);
export const isStar = (p: Player): boolean => p.ovr >= 82;

/** Pitch chance bonus an agency of this kind gets with a player. */
export function kindPitchBonus(kind: AgencyKind, p: Player): number {
  const s = AGENCY_KINDS[kind].pitch;
  return s.base + (isProspect(p) ? s.prospect : 0) + (isForeign(p) ? s.foreign : 0) + (isStar(p) ? s.star : 0);
}

/** How strongly an agency of this kind attracts a player (world generation weight). */
export function kindAttract(kind: AgencyKind, p: Player): number {
  const s = AGENCY_KINDS[kind].attract;
  return s.base * (isProspect(p) ? s.prospect : 1) * (isForeign(p) ? s.foreign : 1) * (isStar(p) ? s.star : 1);
}

/** The brand the player works under: the employer for a desk. */
export function brandOf(state: GameState, a: Agency = state.agencies[state.playerAgencyId]): Agency {
  return a.parentId ? (state.agencies[a.parentId] ?? a) : a;
}

/** Reputation clients see when the agent pitches: the brand's, blended with the agent's own. */
export function effectiveReputation(state: GameState, a: Agency = state.agencies[state.playerAgencyId]): number {
  if (!a.parentId) return a.reputation;
  const w = CAREER.brandWeight;
  return Math.round(brandOf(state, a).reputation * w + a.reputation * (1 - w));
}

/** Agencies that compete with the player (not their own, not their employer). */
export function rivalAgencies(state: GameState): Agency[] {
  const employer = state.career?.employerId;
  return Object.values(state.agencies).filter((a) => !a.isPlayer && a.id !== employer && !a.parentId);
}

/** Top-level agencies with the player's desk folded into its employer (for rankings). */
export function agencyStandings(state: GameState): { agency: Agency; clients: number; mine: boolean }[] {
  const desk = state.agencies[state.playerAgencyId];
  return Object.values(state.agencies)
    .filter((a) => !a.parentId)
    .map((a) => ({
      agency: a,
      clients: a.clients.length + (desk.parentId === a.id ? desk.clients.length : 0),
      mine: a.id === desk.id || a.id === desk.parentId,
    }))
    .sort((x, y) => y.agency.reputation - x.agency.reputation || y.clients - x.clients);
}

// ---------------------------------------------------------------------------
// Terms and helpers
// ---------------------------------------------------------------------------

export interface RoleTerms {
  salary: number;
  share: number;
  cap: number;
}

export function roleTerms(kind: AgencyKind, role: CareerRole): RoleTerms {
  const s = AGENCY_KINDS[kind];
  return {
    salary: roundTo(CAREER.salary[role] * s.salaryMult, 5_000),
    share: Math.min(0.7, Math.round(CAREER.share[role] * s.shareMult * 100) / 100),
    cap: Math.max(2, Math.round(CAREER.clientCap[role] * s.capMult)),
  };
}

export const nextRole = (r: CareerRole): CareerRole | null => CAREER.roles[CAREER.roles.indexOf(r) + 1] ?? null;
const absWeek = (state: GameState) => state.date.season * CALENDAR.weeksPerSeason + state.date.week;
export const playerAgencyOf = (state: GameState): Agency => state.agencies[state.playerAgencyId];

export function careerOf(state: GameState): Career {
  if (!state.career) ensureCareer(state);
  return state.career!;
}

/** Older saves: the agent always owned their agency. */
export function ensureCareer(state: GameState): void {
  for (const a of Object.values(state.agencies)) a.kind ??= 'generalist';
  if (state.career) return;
  const a = state.agencies[state.playerAgencyId];
  state.career = {
    mode: 'owner',
    salary: 0,
    share: 1,
    standing: CAREER.standingStart,
    gross: {},
    book: a.clients.slice(),
    offers: [],
    stints: [{ agencyId: a.id, name: a.name, kind: kindOf(a), mode: 'owner', fromSeason: state.date.season }],
  };
}

function ownerCareer(state: GameState, a: Agency): Career {
  return {
    mode: 'owner',
    salary: 0,
    share: 1,
    standing: CAREER.standingStart,
    gross: {},
    book: a.clients.slice(),
    offers: [],
    stints: [{ agencyId: a.id, name: a.name, kind: kindOf(a), mode: 'owner', fromSeason: state.date.season }],
  };
}

// ---------------------------------------------------------------------------
// Starting a career
// ---------------------------------------------------------------------------

/**
 * Give the agent a starting book. `fromAgency` restricts the pool to one agency's clients
 * (an employer hands over part of its roster).
 */
export function pickStartingClients(state: GameState, rng: Rng, agency: Agency, count: number, fromAgency?: Id): void {
  const all = Object.values(state.players).filter((p) => p.level !== 'retired');
  const take = (pred: (p: Player) => boolean): void => {
    let pool = all.filter((p) => p.agencyId !== agency.id && (!fromAgency || p.agencyId === fromAgency));
    const fit = pool.filter(pred);
    if (fit.length) pool = fit;
    else if (!fromAgency) return;
    // An employer hands over a mid-level client rather than a star.
    else pool = pool.filter((p) => p.ovr <= 78 && !!p.contract).concat(pool.filter((p) => p.ovr <= 78).slice(0, 1));
    if (!pool.length) return;
    const p = rng.pick(pool);
    if (p.agencyId) removeFrom(state.agencies[p.agencyId].clients, p.id);
    p.agencyId = agency.id;
    p.satisfaction = rng.int(62, 80);
    agency.clients.push(p.id);
  };
  const season = state.date.season;
  // 1: a solid player whose contract expires this season (immediate negotiation hook)
  take((p) => p.level === 'main' && p.ovr >= 74 && p.ovr <= 80 && p.age >= 22 && p.age <= 26 && !!p.contract && contractEndSeason(p.contract) === season);
  // 2: a young depth player
  if (count >= 2) take((p) => p.level === 'main' && p.age <= 24 && p.ovr >= 66 && p.ovr <= 73);
  // 3: a junior prospect
  if (count >= 3) take((p) => p.level === 'junior' && p.age === 17 && p.potential >= 72);
  for (let i = 3; i < count; i++) take((p) => p.level === 'main' && p.ovr >= 64 && p.ovr <= 78);
}

/** Found the agent's own agency (new career). */
export function startAsOwner(state: GameState, rng: Rng, name: string, focus: AgencyKind): Agency {
  const diff = DIFFICULTY[state.settings.difficulty];
  const a: Agency = {
    id: newId(state, 'a'),
    name,
    ownerName: state.settings.agentName,
    isPlayer: true,
    cash: diff.startingCash,
    reputation: diff.startingReputation,
    commissionRate: AGENCY_KINDS[focus].commission,
    clients: [],
    officeLevel: 1,
    staff: [],
    ledger: [],
    kind: focus,
  };
  state.agencies[a.id] = a;
  state.playerAgencyId = a.id;
  pickStartingClients(state, rng, a, diff.startingClients);
  state.career = ownerCareer(state, a);
  return a;
}

/** Terms a new agent gets when joining this agency at the start of a career. */
export function entryTerms(kind: AgencyKind, difficulty: GameState['settings']['difficulty']): RoleTerms & { role: CareerRole; clients: number; savings: number } {
  const st = CAREER.start[difficulty];
  return { ...roleTerms(kind, st.role), role: st.role, clients: st.clients, savings: st.savings };
}

/** Take a desk at an existing agency (new career). */
export function startAsEmployee(state: GameState, rng: Rng, employerId: Id): Agency {
  const employer = state.agencies[employerId];
  if (!employer || employer.isPlayer) throw new CareerError('career.err.agency');
  const st = CAREER.start[state.settings.difficulty];
  const terms = roleTerms(kindOf(employer), st.role);
  const desk: Agency = {
    id: newId(state, 'a'),
    name: employer.name,
    ownerName: state.settings.agentName,
    isPlayer: true,
    cash: st.savings,
    reputation: st.reputation,
    commissionRate: employer.commissionRate,
    clients: [],
    officeLevel: 1,
    staff: [],
    ledger: [],
    parentId: employer.id,
    clientCap: terms.cap,
  };
  state.agencies[desk.id] = desk;
  state.playerAgencyId = desk.id;
  pickStartingClients(state, rng, desk, st.clients, employer.id);
  state.career = {
    mode: 'employee',
    employerId: employer.id,
    role: st.role,
    salary: terms.salary,
    share: terms.share,
    standing: CAREER.standingStart,
    gross: {},
    book: desk.clients.slice(),
    offers: [],
    stints: [{ agencyId: employer.id, name: employer.name, kind: kindOf(employer), mode: 'employee', role: st.role, fromSeason: state.date.season }],
  };
  setSeasonTarget(state);
  return desk;
}

// ---------------------------------------------------------------------------
// Season targets and reviews
// ---------------------------------------------------------------------------

/** Set the boss's target for the current season (employee only). */
export function setSeasonTarget(state: GameState): void {
  const c = careerOf(state);
  if (c.mode !== 'employee' || !c.role || !c.employerId) {
    c.target = undefined;
    return;
  }
  const spec = AGENCY_KINDS[kindOf(state.agencies[c.employerId])];
  const season = state.date.season;
  const desk = playerAgencyOf(state);
  // What the current book is on course to earn this season, plus some growth.
  let projected = 0;
  for (const id of desk.clients) {
    const p = state.players[id];
    if (p?.contract) projected += salaryInSeason(p.contract, season) * (p.agentFee ?? desk.commissionRate);
  }
  const commission = roundTo(Math.max(CAREER.targetCommission[c.role] * spec.targetMult, projected * CAREER.targetGrowth), 5_000);
  c.target = { season, commission, clients: Math.min(CAREER.targetClients[c.role], desk.clientCap ?? 99) };
}

function endStint(state: GameState, endKey: string): void {
  const c = careerOf(state);
  const s = c.stints[c.stints.length - 1];
  if (s && s.toSeason == null) {
    s.toSeason = state.date.season;
    s.endKey = endKey;
  }
}

/** Chance a client follows the agent out of an agency. */
export function followChance(p: Player, fired = false): number {
  const f = CAREER.follow;
  return clamp(f.base + (p.satisfaction - 60) * f.perSatisfaction + (fired ? f.fired : 0), f.min, f.max);
}

/** Each client either follows the agent or stays behind with `stayWith` (null = unrepresented). */
function splitBook(state: GameState, rng: Rng, stayWith: Agency | null, fired: boolean): { followed: number; stayed: number } {
  const desk = playerAgencyOf(state);
  let followed = 0;
  let stayed = 0;
  for (const id of desk.clients.slice()) {
    const p = state.players[id];
    if (!p) continue;
    if (rng.chance(followChance(p, fired))) {
      followed++;
      continue;
    }
    stayed++;
    removeFrom(desk.clients, id);
    if (stayWith) {
      stayWith.clients.push(id);
      p.agencyId = stayWith.id;
    } else {
      p.agencyId = null;
    }
  }
  // Departures are the agent's choice: they don't count against standing at the new place.
  careerOf(state).book = desk.clients.slice();
  return { followed, stayed };
}

function becomeOwner(state: GameState, rng: Rng, name: string, kind: AgencyKind, fired: boolean): { followed: number; stayed: number } {
  const c = careerOf(state);
  const desk = playerAgencyOf(state);
  const employer = desk.parentId ? state.agencies[desk.parentId] : null;
  const split = splitBook(state, rng, employer, fired);
  endStint(state, fired ? 'career.end.fired' : 'career.end.left');
  delete desk.parentId;
  delete desk.clientCap;
  desk.name = name;
  desk.kind = kind;
  desk.commissionRate = AGENCY_KINDS[kind].commission;
  desk.officeLevel = 1;
  if (!fired) {
    desk.cash -= CAREER.foundingCost;
    desk.ledger.push({ season: state.date.season, week: state.date.week, kind: 'expense', amount: -CAREER.foundingCost, label: 'ledger.founding' });
  }
  Object.assign(c, {
    mode: 'owner',
    employerId: undefined,
    role: undefined,
    salary: 0,
    share: 1,
    standing: CAREER.standingStart,
    target: undefined,
    offers: [],
  } satisfies Partial<Career>);
  c.stints.push({ agencyId: desk.id, name, kind, mode: 'owner', fromSeason: state.date.season });
  addNews(state, 'news.agentFounds', { agent: state.settings.agentName, agency: name, old: employer?.name ?? '' });
  return split;
}

/** Why the agent can't go independent right now (i18n key) or null. */
export function independenceBlocker(state: GameState, name: string): string | null {
  const c = careerOf(state);
  if (c.mode !== 'employee') return 'career.err.notEmployee';
  if (name.trim().length < 2) return 'career.err.name';
  if (Object.values(state.agencies).some((a) => !a.isPlayer && a.name.toLowerCase() === name.trim().toLowerCase())) return 'career.err.nameTaken';
  if (playerAgencyOf(state).cash < CAREER.foundingCost) return 'career.err.cash';
  return null;
}

/** Leave the employer and open an agency of one's own. Clients decide whether to follow. */
export function goIndependent(state: GameState, name: string, kind: AgencyKind): { followed: number; stayed: number } {
  const err = independenceBlocker(state, name);
  if (err) throw new CareerError(err);
  const rng = new Rng(state.rngState);
  try {
    const res = becomeOwner(state, rng, name.trim(), kind, false);
    addInbox(state, 'career', 'inbox.founded.title', 'inbox.founded.body', { agency: name.trim(), followed: res.followed, stayed: res.stayed });
    return res;
  } finally {
    state.rngState = rng.state;
  }
}

function applyRole(state: GameState, role: CareerRole, terms: RoleTerms): void {
  const c = careerOf(state);
  const desk = playerAgencyOf(state);
  c.role = role;
  c.salary = terms.salary;
  c.share = terms.share;
  desk.clientCap = Math.max(terms.cap, desk.clients.length);
}

/** End-of-season review by the boss. Runs before the season rolls over. */
export function careerSeasonEnd(state: GameState, rng: Rng): void {
  const c = careerOf(state);
  if (c.mode !== 'employee' || !c.role || !c.employerId) return;
  const employer = state.agencies[c.employerId];
  const spec = AGENCY_KINDS[kindOf(employer)];
  const desk = playerAgencyOf(state);
  const season = state.date.season;
  const gross = c.gross[season] ?? 0;
  const target = c.target ?? { season, commission: 1, clients: 0 };
  let d = clamp((gross / Math.max(1, target.commission) - 1) * CAREER.reviewSlope, CAREER.reviewMin, CAREER.reviewMax);
  if (d < 0) d *= spec.strictness;
  d += desk.clients.length >= target.clients ? CAREER.clientsMet : CAREER.clientsMissed * spec.strictness;
  c.standing = clamp(Math.round(c.standing + d), 0, 100);
  const params = { agency: employer.name, amount: gross, target: target.commission, standing: c.standing };

  if (c.standing < CAREER.fireBelow) {
    const name = `${state.settings.agentName.split(' ').slice(-1)[0]} Sports Group`;
    const res = becomeOwner(state, rng, name, 'generalist', true);
    addInbox(state, 'career', 'inbox.fired.title', 'inbox.fired.body', { ...params, newAgency: name, followed: res.followed, stayed: res.stayed });
    return;
  }
  const next = nextRole(c.role);
  if (next && c.standing >= CAREER.promoteAt) {
    applyRole(state, next, roleTerms(kindOf(employer), next));
    c.standing = CAREER.standingStart;
    c.stints.push({ agencyId: employer.id, name: employer.name, kind: kindOf(employer), mode: 'employee', role: next, fromSeason: season + 1 });
    endStintBefore(c);
    addInbox(state, 'career', 'inbox.promoted.title', 'inbox.promoted.body', { ...params, role: `career.role.${next}`, salary: c.salary });
    return;
  }
  addInbox(state, 'career', 'inbox.review.title', c.standing < 40 ? 'inbox.review.bodyWarn' : 'inbox.review.body', params);
}

/** A promotion opens a new stint row; close the previous one. */
function endStintBefore(c: Career): void {
  const prev = c.stints[c.stints.length - 2];
  if (prev && prev.toSeason == null) {
    prev.toSeason = c.stints[c.stints.length - 1].fromSeason - 1;
    prev.endKey = 'career.end.promoted';
  }
}

// ---------------------------------------------------------------------------
// Weekly upkeep and the job market
// ---------------------------------------------------------------------------

export function careerWeek(state: GameState, rng: Rng): void {
  const c = careerOf(state);
  const desk = playerAgencyOf(state);
  const now = new Set(desk.clients);
  const before = new Set(c.book);
  let signed = 0;
  let lost = 0;
  for (const id of now) if (!before.has(id)) signed++;
  for (const id of before) {
    const p = state.players[id];
    if (!now.has(id) && p && p.level !== 'retired') lost++;
  }
  c.book = desk.clients.slice();
  if (c.mode === 'employee' && c.employerId) {
    const strict = AGENCY_KINDS[kindOf(state.agencies[c.employerId])].strictness;
    c.standing = clamp(c.standing + signed * CAREER.signedClient + lost * CAREER.lostClient * strict, 0, 100);
    if (state.date.week === CALENDAR.tradeDeadlineWeek && c.target) {
      addInbox(state, 'career', 'inbox.midReview.title', 'inbox.midReview.body', {
        agency: state.agencies[c.employerId].name,
        amount: c.gross[state.date.season] ?? 0,
        target: c.target.commission,
        standing: Math.round(c.standing),
      });
    }
  }

  const abs = absWeek(state);
  c.offers = c.offers.filter((o) => o.expires >= abs && state.agencies[o.agencyId]);
  const week = state.date.week;
  if (week === CAREER.offers.week) generateOffers(state, rng, desk.reputation >= CAREER.offers.secondOfferReputation ? 2 : 1);
  else if (week >= CALENDAR.preseason.from && week <= CALENDAR.regular.to && rng.chance(CAREER.offers.weeklyChance)) generateOffers(state, rng, 1);
}

/** Yearly gross the book is on pace for (offers and buyouts). */
export function bookValue(state: GameState): number {
  const c = careerOf(state);
  const season = state.date.season;
  const sofar = c.gross[season] ?? 0;
  const weeks = Math.max(1, state.date.week);
  const pace = (sofar / weeks) * CALENDAR.weeksPerSeason;
  return Math.max(pace, c.gross[season - 1] ?? 0);
}

export function generateOffers(state: GameState, rng: Rng, n: number): number {
  const c = careerOf(state);
  const desk = playerAgencyOf(state);
  const rep = desk.reputation;
  const O = CAREER.offers;
  if (rep < O.minReputation) return 0;
  let made = 0;
  const taken = new Set(c.offers.map((o) => o.agencyId));
  const pool = rivalAgencies(state).filter((a) => !taken.has(a.id));
  for (let i = 0; i < n && c.offers.length < O.max && pool.length; i++) {
    let offer: JobOffer | null = null;
    if (c.mode === 'owner') {
      if (desk.clients.length < O.buyoutMinClients || rep < O.buyoutMinReputation || !rng.chance(0.5)) break;
      const buyers = pool.filter((a) => a.reputation >= rep + 10 && (a.kind === 'powerhouse' || a.kind === 'generalist'));
      if (!buyers.length) break;
      const buyer = buyers[rng.weightedIndex(buyers.map((a) => a.reputation))];
      const role: CareerRole = rep >= 50 ? 'partner' : 'senior';
      const terms = roleTerms(kindOf(buyer), role);
      const buyout = roundTo(bookValue(state) * O.buyoutMultiple + rep * O.buyoutPerRep, 10_000);
      offer = { id: newId(state, 'o'), agencyId: buyer.id, role, salary: terms.salary, share: terms.share, expires: absWeek(state) + O.expiresWeeks, buyout };
    } else {
      const role0 = c.role ?? 'junior';
      const up = c.standing >= 60 || rep >= 35 ? (nextRole(role0) ?? role0) : role0;
      // Agencies a notch above the agent's own profile are the ones calling.
      const weights = pool.map((a) => 1 / (1 + Math.abs(a.reputation - (rep + 35)) / 20));
      const agency = pool[rng.weightedIndex(weights)];
      const terms = roleTerms(kindOf(agency), up);
      offer = {
        id: newId(state, 'o'),
        agencyId: agency.id,
        role: up,
        salary: roundTo(terms.salary * 1.1, 5_000),
        share: terms.share,
        expires: absWeek(state) + O.expiresWeeks,
      };
    }
    removeFrom(pool, state.agencies[offer.agencyId]);
    c.offers.push(offer);
    made++;
    addInbox(state, 'career', offer.buyout ? 'inbox.buyout.title' : 'inbox.jobOffer.title', offer.buyout ? 'inbox.buyout.body' : 'inbox.jobOffer.body', {
      agency: state.agencies[offer.agencyId].name,
      role: `career.role.${offer.role}`,
      salary: offer.salary,
      amount: offer.buyout ?? 0,
    });
  }
  return made;
}

/** Accept a job offer. Employees move their book (clients decide); owners sell their agency. */
export function acceptOffer(state: GameState, offerId: Id): { followed: number; stayed: number } {
  const c = careerOf(state);
  const offer = c.offers.find((o) => o.id === offerId);
  if (!offer) throw new CareerError('career.err.offer');
  const agency = state.agencies[offer.agencyId];
  if (!agency) throw new CareerError('career.err.offer');
  const desk = playerAgencyOf(state);
  const rng = new Rng(state.rngState);
  try {
    let res = { followed: desk.clients.length, stayed: 0 };
    const season = state.date.season;
    if (c.mode === 'employee') {
      const old = desk.parentId ? state.agencies[desk.parentId] : null;
      res = splitBook(state, rng, old, false);
      endStint(state, 'career.end.moved');
    } else if (offer.buyout) {
      // The buyer acquires the whole book.
      endStint(state, 'career.end.sold');
      desk.cash += offer.buyout;
      desk.ledger.push({ season, week: state.date.week, kind: 'payout', amount: offer.buyout, label: 'ledger.buyout' });
      desk.officeLevel = 1;
      desk.staff = [];
      addNews(state, 'news.agencySold', { agency: desk.name, buyer: agency.name, amount: offer.buyout });
    } else {
      res = splitBook(state, rng, null, false);
      endStint(state, 'career.end.closed');
    }
    desk.parentId = agency.id;
    desk.name = agency.name;
    delete desk.kind;
    desk.commissionRate = agency.commissionRate;
    c.mode = 'employee';
    c.employerId = agency.id;
    c.standing = CAREER.standingStart;
    applyRole(state, offer.role, { salary: offer.salary, share: offer.share, cap: roleTerms(kindOf(agency), offer.role).cap });
    c.offers = [];
    c.book = desk.clients.slice();
    c.stints.push({ agencyId: agency.id, name: agency.name, kind: kindOf(agency), mode: 'employee', role: offer.role, fromSeason: season });
    setSeasonTarget(state);
    addInbox(state, 'career', 'inbox.joined.title', 'inbox.joined.body', {
      agency: agency.name,
      role: `career.role.${offer.role}`,
      followed: res.followed,
      stayed: res.stayed,
    });
    return res;
  } finally {
    state.rngState = rng.state;
  }
}

export function declineOffer(state: GameState, offerId: Id): void {
  const c = careerOf(state);
  c.offers = c.offers.filter((o) => o.id !== offerId);
}

/** Weeks left before an offer lapses. */
export const offerWeeksLeft = (state: GameState, o: JobOffer): number => o.expires - absWeek(state) + 1;

/** Commission the employer keeps, and the yearly salary, for display. */
export function deskEconomics(state: GameState): { share: number; salary: number; employer?: Agency } {
  const c = careerOf(state);
  return { share: c.share, salary: c.salary, employer: c.employerId ? state.agencies[c.employerId] : undefined };
}

