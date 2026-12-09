// Salary cap, salaries and agency economy.

export const CAP = {
  startCap: 92_000_000,
  startMinSalary: 800_000,
  /** Yearly cap growth is uniform in [min, max]. */
  growthMin: 0.02,
  growthMax: 0.06,
  /** Min salary grows by a fixed amount each season (rounded to 25k). */
  minSalaryGrowth: 25_000,
  /** Clubs try to stay under this fraction of the cap when signing AI players. */
  aiTargetUsage: 0.97,
  /** Fraction of the cap the generated initial rosters use. */
  initialUsage: { min: 0.84, max: 0.98 },
} as const;

/**
 * Market value curve: [ovr, salary as fraction of cap]. Interpolated linearly.
 * At a 92M cap: 70 OVR ~ 1.5M, 80 OVR ~ 5.0M, 88 OVR ~ 10M.
 */
export const VALUE_CURVE: ReadonlyArray<readonly [number, number]> = [
  [50, 0.0087],
  [62, 0.0092],
  [66, 0.011],
  [70, 0.016],
  [74, 0.027],
  [78, 0.043],
  [82, 0.064],
  [86, 0.09],
  [90, 0.118],
  [95, 0.14],
];

export const CONTRACT = {
  elc: {
    /** ELC salary cap (dollars, constant). */
    maxSalary: 975_000,
    /** Years by age at signing. */
    yearsByAge: [
      [20, 3],
      [23, 2],
      [99, 1],
    ] as ReadonlyArray<readonly [number, number]>,
  },
  /** Players younger than this when the contract ends are RFAs. */
  ufaAge: 27,
  /** Or with at least this many pro seasons. */
  ufaProSeasons: 7,
  maxYears: 8,
  /** Goalies are paid a bit less at equal OVR. */
  goalieValueFactor: 0.92,
  /** Age multipliers applied to market value. */
  ageValue: [
    [21, 0.75],
    [24, 0.95],
    [29, 1.05],
    [31, 0.95],
    [33, 0.8],
    [35, 0.6],
    [99, 0.45],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Random spread on AI contracts (+/-). */
  aiNoise: 0.15,
} as const;

export const AGENCY = {
  defaultCommission: 0.05,
  minCommission: 0.02,
  maxCommission: 0.1,
  /** Client limit per office level (index = level - 1). */
  clientLimitByOffice: [6, 10, 15, 22, 30],
  /** Weekly office upkeep per level. */
  officeUpkeepWeekly: [1_500, 4_000, 8_000, 14_000, 22_000],
  /** Number of AI agencies in the world. */
  rivalAgencies: 14,
  /** Share of pro players that have an agent. */
  representedShare: 0.95,
  /** Satisfaction drift toward this baseline each week. */
  satisfactionBaseline: 60,
  satisfactionDriftPerWeek: 0.5,
} as const;

export const DIFFICULTY = {
  easy: { startingCash: 600_000, startingReputation: 30, startingClients: 3, rivalAggression: 0.6 },
  normal: { startingCash: 350_000, startingReputation: 20, startingClients: 2, rivalAggression: 1 },
  hard: { startingCash: 150_000, startingReputation: 10, startingClients: 1, rivalAggression: 1.4 },
} as const;
