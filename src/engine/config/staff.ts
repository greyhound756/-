// Agency staff, the staff market and office upgrades.
import type { StaffRole } from '../types';

export const STAFF = {
  roles: ['scout', 'lawyer', 'pr', 'finance', 'assistant'] as readonly StaffRole[],
  /** Weekly salary by level (index = level - 1) before the role multiplier. */
  weeklySalary: [500, 900, 1_500, 2_400, 3_600],
  roleSalary: { scout: 0.9, lawyer: 1.25, pr: 1, finance: 1, assistant: 0.7 } as Record<StaffRole, number>,
  /** Signing fee in weeks of salary. */
  feeWeeks: 4,
  /** Severance when letting someone go, in weeks of salary. */
  severanceWeeks: 4,
  /** Staff slots by office level. */
  slotsByOffice: [1, 2, 4, 6, 8],
  /** Agency reputation a candidate of each level expects. */
  minReputationByLevel: [0, 0, 15, 30, 50],
  market: {
    size: 7,
    /** New faces arrive every this many weeks. */
    refreshEvery: 4,
    newPerRefresh: 2,
    expiresWeeks: 12,
    /** Candidate level ~ normal(base + agencyRep / repDiv, sd). */
    levelBase: 1.6,
    levelRepDiv: 35,
    levelSd: 1,
  },
  effects: {
    /** Lawyer: higher club limits in client negotiations, per level of the best lawyer. */
    lawyerClubMax: 0.006,
    /** PR: weekly reputation drift per level, and share of reputation losses absorbed per level. */
    prReputationPerWeek: 0.015,
    prShield: 0.1,
    /** Finance: office upkeep cut per level (capped). */
    financeUpkeepCut: 0.06,
    financeUpkeepMaxCut: 0.3,
    /** Assistant: client satisfaction baseline per level (summed over assistants). */
    assistantSatisfaction: 2,
    assistantMaxSatisfaction: 12,
  },
  /** Season end: chance a member grows a level, and the raise that comes with it. */
  growthChance: 0.3,
  growthRaise: 0.18,
} as const;

export const OFFICE = {
  maxLevel: 5,
  /** Cost to move up to level i + 1 (index = current level - 1). */
  upgradeCost: [60_000, 180_000, 420_000, 900_000],
  /** Reputation needed to move up to level i + 2. */
  upgradeReputation: [10, 25, 40, 60],
} as const;
