// Agency specializations and the agent's career inside agencies.
import type { AgencyKind, CareerRole, Difficulty } from '../types';

export interface AgencyKindSpec {
  /** Default commission rate. */
  commission: number;
  /** Additive pitch chance for clients of each profile. */
  pitch: { prospect: number; foreign: number; star: number; base: number };
  /** World generation: how strongly the agency attracts each profile. */
  attract: { prospect: number; foreign: number; star: number; base: number };
  /** Reputation range at world generation. */
  reputation: readonly [number, number];
  officeLevel: readonly [number, number];
  /** Employment terms relative to CAREER defaults. */
  salaryMult: number;
  shareMult: number;
  targetMult: number;
  /** Multiplies standing losses; lower = more patient boss. */
  strictness: number;
  /** Client cap multiplier for the agent's book. */
  capMult: number;
}

export const AGENCY_KINDS: Record<AgencyKind, AgencyKindSpec> = {
  powerhouse: {
    commission: 0.05,
    pitch: { prospect: 0, foreign: 0, star: 0.04, base: 0.06 },
    attract: { prospect: 1, foreign: 1, star: 1.6, base: 1.4 },
    reputation: [74, 92],
    officeLevel: [4, 5],
    salaryMult: 1.25,
    shareMult: 0.8,
    targetMult: 1.35,
    strictness: 1.3,
    capMult: 1.2,
  },
  generalist: {
    commission: 0.05,
    pitch: { prospect: 0, foreign: 0, star: 0, base: 0.02 },
    attract: { prospect: 1, foreign: 1, star: 1, base: 1 },
    reputation: [35, 75],
    officeLevel: [2, 4],
    salaryMult: 1,
    shareMult: 1,
    targetMult: 1,
    strictness: 1,
    capMult: 1,
  },
  boutique: {
    commission: 0.07,
    pitch: { prospect: -0.05, foreign: 0, star: 0.1, base: -0.02 },
    attract: { prospect: 0.4, foreign: 1, star: 2.2, base: 0.5 },
    reputation: [55, 85],
    officeLevel: [2, 3],
    salaryMult: 0.9,
    shareMult: 1.25,
    targetMult: 1.1,
    strictness: 0.9,
    capMult: 0.7,
  },
  prospects: {
    commission: 0.05,
    pitch: { prospect: 0.14, foreign: 0, star: -0.04, base: 0 },
    attract: { prospect: 2.6, foreign: 1, star: 0.6, base: 0.8 },
    reputation: [30, 65],
    officeLevel: [2, 3],
    salaryMult: 0.9,
    shareMult: 1.1,
    targetMult: 0.8,
    strictness: 0.8,
    capMult: 1.3,
  },
  european: {
    commission: 0.05,
    pitch: { prospect: 0.02, foreign: 0.14, star: 0, base: -0.02 },
    attract: { prospect: 1, foreign: 2.8, star: 1, base: 0.6 },
    reputation: [30, 70],
    officeLevel: [2, 3],
    salaryMult: 0.95,
    shareMult: 1.05,
    targetMult: 0.9,
    strictness: 0.9,
    capMult: 1,
  },
};

/** Rival agency specializations generated with a new world (one name each). */
export const RIVAL_KINDS: readonly AgencyKind[] = [
  'powerhouse',
  'powerhouse',
  'powerhouse',
  'generalist',
  'generalist',
  'generalist',
  'generalist',
  'boutique',
  'boutique',
  'boutique',
  'prospects',
  'prospects',
  'european',
  'european',
];

/** Focus a new agency of the player's own can choose. */
export const OWN_KINDS: readonly AgencyKind[] = ['generalist', 'boutique', 'prospects', 'european'];

/** Nationalities that count as domestic for the "european" focus. */
export const DOMESTIC_NATIONS: readonly string[] = ['CAN', 'USA'];

export const CAREER = {
  roles: ['junior', 'agent', 'senior', 'partner'] as readonly CareerRole[],
  salary: { junior: 70_000, agent: 120_000, senior: 220_000, partner: 380_000 } as Record<CareerRole, number>,
  share: { junior: 0.2, agent: 0.3, senior: 0.4, partner: 0.5 } as Record<CareerRole, number>,
  clientCap: { junior: 4, agent: 7, senior: 11, partner: 16 } as Record<CareerRole, number>,
  /** Season commission target (gross) by role before the agency multiplier. */
  targetCommission: { junior: 40_000, agent: 110_000, senior: 240_000, partner: 420_000 } as Record<CareerRole, number>,
  /** The target is at least this share of what the current book is projected to earn. */
  targetGrowth: 0.9,
  targetClients: { junior: 2, agent: 4, senior: 7, partner: 10 } as Record<CareerRole, number>,
  standingStart: 55,
  promoteAt: 72,
  fireBelow: 20,
  /** Weekly standing nudges from the book. */
  signedClient: 4,
  lostClient: -6,
  /** Season review: standing change per 100% over / under target, clamped. */
  reviewSlope: 40,
  reviewMax: 25,
  reviewMin: -30,
  clientsMet: 5,
  clientsMissed: -8,
  /** Effective pitch reputation of a desk: brand * w + personal * (1 - w). */
  brandWeight: 0.6,
  /** Chance a client follows the agent to a new agency. */
  follow: { base: 0.55, perSatisfaction: 1 / 90, fired: -0.15, min: 0.08, max: 0.95 },
  /** Cost of opening an office when the agent goes independent. */
  foundingCost: 40_000,
  /** Job market. */
  offers: {
    /** Week offers arrive at the end of the season. */
    week: 41,
    /** Small chance of an offer in any other regular week. */
    weeklyChance: 0.012,
    expiresWeeks: 4,
    /** Personal reputation needed to be noticed at all. */
    minReputation: 15,
    /** A second end-of-season offer needs this much reputation. */
    secondOfferReputation: 30,
    max: 3,
    /** Acquisition of the player's agency. */
    buyoutMinClients: 4,
    buyoutMinReputation: 25,
    /** Buyout = yearly gross commission * multiple + reputation * perRep. */
    buyoutMultiple: 2.5,
    buyoutPerRep: 4_000,
  },
  start: {
    easy: { savings: 90_000, reputation: 20, clients: 3, role: 'agent' as CareerRole },
    normal: { savings: 45_000, reputation: 12, clients: 2, role: 'junior' as CareerRole },
    hard: { savings: 15_000, reputation: 6, clients: 1, role: 'junior' as CareerRole },
  } as Record<Difficulty, { savings: number; reputation: number; clients: number; role: CareerRole }>,
} as const;
