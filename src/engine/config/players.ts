// Player generation, development, injuries and retirement.

export const GENERATION = {
  /** Mean OVR for main roster slots by depth (0 = best). */
  mainOvrByDepth: { F: [84, 80, 77, 75, 73, 72, 71, 70, 68, 67, 66, 65, 63], D: [82, 78, 75, 73, 71, 69, 66, 63], G: [82, 70] },
  ovrSd: 3.5,
  farmOvr: { mean: 60, sd: 4 },
  freeAgents: 40,
  freeAgentOvr: { mean: 61, sd: 4 },
  /** Prospect pools: count per birth cohort. */
  juniorsPerCohort: 190,
  collegePerCohort: 45,
  euroYouthPerCohort: 55,
  euroPros: 220,
  euroProOvr: { mean: 61, sd: 6 },
  /** Ages for each pool. */
  juniorAges: [16, 20],
  collegeAges: [19, 23],
  euroYouthAges: [16, 19],
  euroProAges: [20, 33],
  /** Prospect OVR at age 17 and potential distribution. */
  prospectOvrAt17: { mean: 47, sd: 5 },
  prospectPotential: { mean: 64.5, sd: 7.5, min: 48, max: 96 },
  positionsWeights: { C: 0.22, LW: 0.2, RW: 0.2, D: 0.3, G: 0.08 },
} as const;

export const DEVELOPMENT = {
  /** Fraction of the gap to potential closed per year, by age. */
  growthRateByAge: [
    [17, 0.22],
    [19, 0.26],
    [21, 0.28],
    [23, 0.3],
    [25, 0.35],
    [27, 0.45],
    [99, 0.6],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Yearly decline (OVR points) by age once past peak. */
  declineByAge: [
    [28, 0],
    [29, 0.4],
    [30, 1.0],
    [31, 1.5],
    [32, 2.0],
    [33, 2.6],
    [34, 3.3],
    [36, 3.8],
    [99, 5],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Random noise on yearly change. */
  noiseSd: 1.4,
  /** Professionalism shifts growth by +/- this fraction. */
  professionalismEffect: 0.25,
  /** Ice time bonus for main-league young players (OVR points). */
  mainLeagueBonus: 0.6,
  /** Mean yearly drift of young players' potential (negative = more busts than booms). */
  potentialDrift: -0.7,
  potentialDriftSd: 2,
  maxOvr: 99,
  minOvr: 35,
} as const;

export const INJURIES = {
  /** Per player per game played. */
  chancePerGame: 0.0045,
  goalieFactor: 0.4,
  types: [
    { name: 'injury.upperBody', severity: 'minor', weeks: [1, 2], weight: 40 },
    { name: 'injury.lowerBody', severity: 'minor', weeks: [1, 3], weight: 30 },
    { name: 'injury.concussion', severity: 'moderate', weeks: [2, 6], weight: 10 },
    { name: 'injury.shoulder', severity: 'moderate', weeks: [3, 8], weight: 10 },
    { name: 'injury.knee', severity: 'major', weeks: [8, 20], weight: 6 },
    { name: 'injury.achilles', severity: 'major', weeks: [16, 30], weight: 4 },
  ],
} as const;

export const RETIREMENT = {
  /** Base retirement chance by age (offseason). */
  chanceByAge: [
    [31, 0.02],
    [33, 0.08],
    [35, 0.22],
    [37, 0.45],
    [39, 0.75],
    [99, 1],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Unsigned / low OVR veterans retire more. */
  lowOvrThreshold: 66,
  lowOvrMultiplier: 2.5,
  /** Undrafted, unsigned prospects older than this leave the game world. */
  prospectDropAge: 24,
} as const;

export const POTENTIAL_SCOUTING = {
  /** +/- range at scout level 0 (no scouts). */
  baseError: 12,
  /** Each scout level reduces the error. */
  errorPerScoutLevel: 1.5,
  minError: 2,
  /** Grade thresholds on estimated potential midpoint. */
  grades: [
    [84, 'A+'],
    [80, 'A'],
    [77, 'A-'],
    [74, 'B+'],
    [71, 'B'],
    [68, 'B-'],
    [65, 'C+'],
    [62, 'C'],
    [0, 'C-'],
  ] as ReadonlyArray<readonly [number, string]>,
  /** If the error exceeds this, the grade is shown with a '?'. */
  uncertainError: 8,
} as const;
