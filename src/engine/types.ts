// Core data model for the Hockey Agent simulation engine.
// The engine is pure TypeScript: no React / React Native imports allowed here.

export type Id = string;

export type Position = 'C' | 'LW' | 'RW' | 'D' | 'G';
export type Difficulty = 'easy' | 'normal' | 'hard';

export type Phase =
  | 'preseason'
  | 'regular'
  | 'tradeDeadline'
  | 'playoffs'
  | 'draft'
  | 'freeAgency'
  | 'offseason';

/** Where a player currently plays. */
export type LeagueLevel = 'main' | 'farm' | 'junior' | 'college' | 'euro' | 'fa' | 'retired';

export interface SkaterSkills {
  skating: number;
  shooting: number;
  passing: number;
  defense: number;
  physical: number;
  iq: number;
}

export interface GoalieSkills {
  reflexes: number;
  positioning: number;
  rebound: number;
  puckHandling: number;
  mental: number;
}

export type Skills = SkaterSkills | GoalieSkills;

export interface Personality {
  /** 0..100 for every trait */
  greed: number;
  loyalty: number;
  ambition: number;
  professionalism: number;
  media: number;
}

export interface Injury {
  name: string;
  weeksLeft: number;
  severity: 'minor' | 'moderate' | 'major';
}

export type ContractType = 'ELC' | 'standard';
export type NoTradeClause = 'none' | 'partial' | 'full';

export interface PerformanceBonus {
  stat: 'goals' | 'points' | 'games' | 'wins';
  threshold: number;
  amount: number;
}

export interface Contract {
  clubId: Id;
  type: ContractType;
  /** First season covered (season start year). */
  startSeason: number;
  /** Salary per season in dollars, index 0 = startSeason. */
  salaries: number[];
  signingBonus: number;
  bonuses: PerformanceBonus[];
  ntc: NoTradeClause;
  /** Two-way deals pay less in the farm league. */
  twoWay: boolean;
}

export interface SkaterSeasonStats {
  gp: number;
  g: number;
  a: number;
  pm: number;
  pim: number;
  shots: number;
}

export interface GoalieSeasonStats {
  gp: number;
  w: number;
  l: number;
  otl: number;
  sa: number;
  ga: number;
  so: number;
}

export interface SeasonStatLine {
  season: number;
  level: LeagueLevel;
  /** Club id for main league, display team name otherwise. */
  team: string;
  ovr: number;
  skater?: SkaterSeasonStats;
  goalie?: GoalieSeasonStats;
  playoffs?: SkaterSeasonStats | GoalieSeasonStats;
}

export interface Player {
  id: Id;
  firstName: string;
  lastName: string;
  birthYear: number;
  age: number;
  nationality: string;
  hometown: string;
  pos: Position;
  shoots: 'L' | 'R';
  level: LeagueLevel;
  /** Main or farm club when level is main/farm. */
  clubId: Id | null;
  /** Club that owns the draft rights / RFA rights. */
  rightsClubId: Id | null;
  /** Display name of the minor/junior/euro team. */
  minorTeam: string | null;
  skills: Skills;
  ovr: number;
  /** Hidden true potential (max OVR the player can reach). */
  potential: number;
  personality: Personality;
  contract: Contract | null;
  /** Seasons played as a pro (main league games counted). */
  proSeasons: number;
  draft: { season: number; round: number; pick: number; clubId: Id } | null;
  agencyId: Id | null;
  /** 0..100, only meaningful for clients of an agency. */
  satisfaction: number;
  injury: Injury | null;
  stats: SeasonStatLine[];
  /** Agencies interested in signing this player (rival AI). */
  interest: number;
  /** 0..100 confidence / mood. Nudges on-ice output and drives story events. */
  morale: number;
  /** Personal commission rate agreed when recruiting (overrides the agency rate). */
  agentFee?: number;
  /** Qualifying offer tendered by the club holding RFA rights. */
  qualifyingOffer?: number;
  /** Contracts signed during the career (newest last). */
  contractLog?: ContractLogEntry[];
  /** Injuries during the career (newest last). */
  injuryLog?: InjuryLogEntry[];
}

export interface ContractLogEntry {
  season: number;
  week: number;
  clubId: Id;
  startSeason: number;
  years: number;
  capHit: number;
  type: ContractType;
  /** How it came about. */
  how: 'initial' | 'elc' | 'signed' | 'reSigned' | 'extension' | 'agent' | 'arbitration' | 'alone';
}

export interface InjuryLogEntry {
  season: number;
  week: number;
  name: string;
  weeks: number;
}

export type ClubStrategy = 'contender' | 'bubble' | 'rebuild';

export interface Club {
  id: Id;
  city: string;
  name: string;
  abbr: string;
  conference: 0 | 1;
  division: 0 | 1 | 2 | 3;
  colors: [string, string];
  gmId: Id;
  roster: Id[];
  farm: Id[];
  strategy: ClubStrategy;
  /** Market size 0..1 influences budget. */
  market: number;
}

export interface GMTraits {
  /** 0..100 */
  frugality: number;
  patience: number;
  stubbornness: number;
  analytics: number;
}

export interface GM {
  id: Id;
  firstName: string;
  lastName: string;
  clubId: Id;
  traits: GMTraits;
  /** Relationship with agencies, keyed by agency id, -100..100. */
  relations: Record<Id, number>;
}

export type StaffRole = 'scout' | 'lawyer' | 'pr' | 'finance' | 'assistant';

export interface StaffMember {
  id: Id;
  name: string;
  role: StaffRole;
  /** 1..5 */
  level: number;
  weeklySalary: number;
  /** Season the member joined. */
  hiredSeason?: number;
}

/** Someone on the staff market. */
export interface StaffCandidate extends StaffMember {
  /** One-off signing fee. */
  fee: number;
  /** Absolute week the candidate takes another job. */
  expires: number;
  /** Agency reputation the candidate expects. */
  minReputation: number;
}

export interface LedgerEntry {
  season: number;
  week: number;
  kind: 'commission' | 'expense' | 'staff' | 'office' | 'bonus' | 'salary' | 'payout' | 'other';
  amount: number;
  label: string;
}

export interface Agency {
  id: Id;
  name: string;
  ownerName: string;
  isPlayer: boolean;
  cash: number;
  reputation: number;
  commissionRate: number;
  clients: Id[];
  officeLevel: number;
  staff: StaffMember[];
  ledger: LedgerEntry[];
  /** Specialization; changes who the agency attracts and how it pays its agents. */
  kind?: AgencyKind;
  /** Set on the player's desk while they work for another agency. */
  parentId?: Id;
  /** Client limit set by the employer (desk only). */
  clientCap?: number;
}

export type AgencyKind = 'powerhouse' | 'generalist' | 'boutique' | 'prospects' | 'european';
export type CareerRole = 'junior' | 'agent' | 'senior' | 'partner';

export interface JobOffer {
  id: Id;
  agencyId: Id;
  role: CareerRole;
  /** Yearly salary. */
  salary: number;
  /** Share of the commission the player's book earns. */
  share: number;
  /** Absolute week the offer lapses. */
  expires: number;
  /** Paid to the player when the offer buys their own agency. */
  buyout?: number;
}

export interface CareerStint {
  agencyId: Id;
  name: string;
  kind: AgencyKind;
  mode: 'owner' | 'employee';
  role?: CareerRole;
  fromSeason: number;
  toSeason?: number;
  /** i18n key of how the stint ended. */
  endKey?: string;
}

export interface Career {
  mode: 'owner' | 'employee';
  employerId?: Id;
  role?: CareerRole;
  /** Yearly salary (employee). */
  salary: number;
  /** Share of the book's commission kept by the player (owner: 1). */
  share: number;
  /** The boss's trust, 0..100 (employee). */
  standing: number;
  target?: { season: number; commission: number; clients: number };
  /** Gross commission the player's book earned, by season. */
  gross: Record<number, number>;
  /** Client ids on the book last week; used to spot signings and departures. */
  book: Id[];
  offers: JobOffer[];
  stints: CareerStint[];
}

export type InboxKind = 'negotiation' | 'prospect' | 'injury' | 'contract' | 'finance' | 'league' | 'client' | 'story' | 'career';

export interface InboxMessage {
  id: Id;
  season: number;
  week: number;
  kind: InboxKind;
  /** i18n key + params so the UI can translate. */
  titleKey: string;
  bodyKey: string;
  params: Record<string, string | number>;
  read: boolean;
  playerId?: Id;
  clubId?: Id;
  /** Story event this message opens. */
  eventId?: Id;
  /** Negotiation this message opens. */
  negotiationId?: Id;
}

export interface NewsItem {
  id: Id;
  season: number;
  week: number;
  key: string;
  params: Record<string, string | number>;
  playerId?: Id;
  clubId?: Id;
}

export interface Game {
  week: number;
  home: Id;
  away: Id;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  /** 'REG' | 'OT' | 'SO' */
  decidedIn: 'REG' | 'OT' | 'SO' | null;
}

export interface StandingRow {
  clubId: Id;
  gp: number;
  w: number;
  l: number;
  otl: number;
  gf: number;
  ga: number;
  pts: number;
}

export interface PlayoffSeries {
  round: number;
  conference: 0 | 1 | null;
  high: Id;
  low: Id;
  highWins: number;
  lowWins: number;
  winner: Id | null;
}

export interface SeasonSummary {
  season: number;
  championId: Id | null;
  runnerUpId: Id | null;
  presidentsTrophyId: Id | null;
  topScorerId: Id | null;
  topScorerPoints: number;
  mvpId: Id | null;
  bestGoalieId: Id | null;
  rookieId: Id | null;
  /** Final regular-season table and playoff round reached (0 = missed, 5 = champion). */
  table?: { clubId: Id; w: number; l: number; otl: number; pts: number; gf: number; ga: number; po: number }[];
}

export interface AgencySeasonLog {
  season: number;
  reputation: number;
  clients: number;
  cash: number;
  commission: number;
  /** Rank among all agencies by reputation. */
  rank: number;
}

export interface RetiredPlayer {
  id: Id;
  name: string;
  pos: Position;
  retiredSeason: number;
  gp: number;
  g: number;
  a: number;
  peakOvr: number;
  agencyId: Id | null;
}

export interface LeagueState {
  name: string;
  capBySeason: Record<number, number>;
  minSalaryBySeason: Record<number, number>;
  schedule: Game[];
  standings: Record<Id, StandingRow>;
  playoffs: PlayoffSeries[];
  draftOrder: Id[];
  /** Players currently without a club (free agents). */
  freeAgents: Id[];
}

export interface GameDate {
  season: number;
  week: number;
  phase: Phase;
}

export interface GameSettings {
  difficulty: Difficulty;
  agentName: string;
}

export interface GameState {
  version: number;
  seed: number;
  rngState: number;
  nextId: number;
  date: GameDate;
  settings: GameSettings;
  league: LeagueState;
  clubs: Record<Id, Club>;
  clubOrder: Id[];
  gms: Record<Id, GM>;
  players: Record<Id, Player>;
  agencies: Record<Id, Agency>;
  playerAgencyId: Id;
  inbox: InboxMessage[];
  news: NewsItem[];
  history: SeasonSummary[];
  archive: RetiredPlayer[];
  story: StoryState;
  negotiations: Negotiation[];
  /** "<kind>:<playerId>" -> season when last used (pitches, trade requests...). */
  cooldowns: Record<string, number>;
  /** People looking for a job at an agency. */
  staffMarket?: StaffCandidate[];
  /** Where the agent works: own agency or a desk at someone else's. */
  career?: Career;
  /** End-of-season snapshots of the player's agency. */
  agencyLog?: AgencySeasonLog[];
}

// ---------------------------------------------------------------------------
// Contract negotiation

export type NegotiationKind = 'extension' | 'freeAgent' | 'rfa';
export type NegotiationStatus = 'open' | 'signed' | 'walked' | 'expired' | 'lost';

export interface Offer {
  salary: number;
  years: number;
  /** Performance bonus paid if the player hits the threshold. */
  bonus: number;
  ntc: NoTradeClause;
}

export interface NegotiationMessage {
  from: 'gm' | 'agent' | 'client' | 'system';
  key: string;
  params: Record<string, string | number>;
  round: number;
}

export interface Negotiation {
  id: Id;
  playerId: Id;
  clubId: Id;
  kind: NegotiationKind;
  /** First season the new deal covers. */
  startSeason: number;
  round: number;
  maxRounds: number;
  /** The club's current position (shown as "team ..."). */
  counter: Offer;
  /** The agent's last offer (pre-fills the sliders). */
  last: Offer;
  /** Hidden: most the club will pay per year at its preferred term. */
  clubMax: number;
  clubYears: number;
  /** Hidden: 0..1 tolerance left before the GM walks away. */
  patience: number;
  /** Hidden: what the client wants. */
  clientAsk: number;
  clientYears: number;
  bluffed: boolean;
  status: NegotiationStatus;
  messages: NegotiationMessage[];
  /** Absolute week after which an unanswered offer lapses. */
  expires: number;
  createdSeason: number;
  createdWeek: number;
}

// ---------------------------------------------------------------------------
// Story director: generated situations with choices and consequences.

export type StoryEffectKind =
  | 'cash'
  | 'rep'
  | 'sat'
  | 'morale'
  | 'gm'
  | 'ovr'
  | 'potential'
  | 'heal'
  | 'injure'
  | 'interest'
  | 'leave'
  | 'trade'
  | 'extend'
  | 'raise'
  | 'callUp'
  | 'retire'
  | 'stay';

export interface StoryEffect {
  kind: StoryEffectKind;
  value: number;
}

export type StoryCategory = 'client' | 'media' | 'money' | 'gm' | 'agency' | 'health' | 'rival';

export interface StoryChoiceView {
  key: string;
  /** Upfront cost in dollars (0 = free). */
  cost: number;
  /** Success probability if the outcome is uncertain, else null. */
  chance: number | null;
  /** Expected direction of the main consequences, for preview chips. */
  preview: { kind: StoryEffectKind; dir: 1 | -1 }[];
}

export interface StoryResolution {
  choice: number;
  success: boolean;
  outcomeKey: string;
  effects: StoryEffect[];
  auto: boolean;
  season: number;
  week: number;
}

export interface StoryEvent {
  id: Id;
  templateId: string;
  category: StoryCategory;
  season: number;
  week: number;
  /** Absolute week index after which the default choice is applied. */
  expires: number;
  playerId?: Id;
  clubId?: Id;
  gmId?: Id;
  rivalId?: Id;
  params: Record<string, string | number>;
  choices: StoryChoiceView[];
  defaultChoice: number;
  resolved: StoryResolution | null;
}

export interface ScheduledStory {
  templateId: string;
  at: number;
  playerId?: Id;
  params: Record<string, string | number>;
}

export interface StoryState {
  events: StoryEvent[];
  /** templateId -> absolute week when it may fire again. */
  cooldowns: Record<string, number>;
  /** playerId -> absolute week when they may be the subject again. */
  playerCooldown: Record<Id, number>;
  /** Free-form flags, e.g. "stay:<id>" = season. */
  flags: Record<string, number>;
  scheduled: ScheduledStory[];
  /** Client points per recent week (newest last). */
  form: Record<Id, number[]>;
  /** Season points snapshot per player (clients + league for player of the week). */
  pts: Record<Id, number>;
  /** Club result streaks: positive = wins, negative = losses. */
  streaks: Record<Id, number>;
  /** 0..100: how much drama the agency has been through lately. */
  tension: number;
  lastEventAt: number;
}

export interface WeekResult {
  /** Week that was just simulated. */
  season: number;
  week: number;
  gamesPlayed: number;
  newInbox: number;
  /** Story events that need a decision, created this week. */
  newEvents: number;
  phaseChanged: boolean;
  seasonRolled: boolean;
}
