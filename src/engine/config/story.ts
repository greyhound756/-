// Story director tuning: how often situations happen and how strongly they hit.

export const STORY = {
  /** Base chance per week that the director creates a new situation. */
  baseChancePerWeek: 0.32,
  /** Extra chance per quiet week since the last situation. */
  quietWeekBonus: 0.07,
  /** Never more than this many undecided situations at once. */
  maxPending: 3,
  /** Weeks a situation waits for a decision before the default choice applies. */
  responseWeeks: 2,
  /** Weeks before the same client can be the subject of a new situation. */
  playerCooldown: 5,
  /** Resolved situations kept for the client timeline. */
  keepResolved: 60,
  /** Weeks of recent form kept per client. */
  formWeeks: 4,
  /** Tension: rises after bad outcomes, falls after good ones; steers good vs bad situations. */
  tensionDecay: 0.92,
  tensionBad: 14,
  tensionGood: -8,
  /** Agency cash below this counts as a crisis (director favors opportunities). */
  lowCash: 60_000,
} as const;

export const MORALE = {
  baseline: 60,
  driftPerWeek: 1.5,
  /** Scoring weight multiplier at morale 0 and 100. */
  minFactor: 0.88,
  maxFactor: 1.1,
  farmPenaltyOvr: 68,
} as const;

/** League ambience: news that makes the world feel alive. */
export const AMBIENT = {
  playerOfWeekMinPoints: 5,
  streakNewsAt: [6, 9, 12],
  losingStreakCoachFired: 8,
  coachFiredChance: 0.35,
  deadlineTrades: [2, 5] as [number, number],
  rumorChancePerWeek: 0.35,
  gmFiredBottom: 6,
  gmFiredChance: 0.3,
} as const;

/** Fictional brands for endorsement offers. */
export const BRANDS = [
  'Glacier Fuel',
  'Northpeak Outfitters',
  'Ironwood Watches',
  'Polar Byte Gaming',
  'Redline Auto Group',
  'Summit Protein',
  'Blue Harbor Bank',
  'Frostline Apparel',
  'Kestrel Headphones',
  'Timberline Coffee',
];

export const MEDIA_OUTLETS = ['The Blue Line Daily', 'Rink Report', 'Faceoff Weekly', 'The Crease Podcast', 'Overtime Network', 'Slapshot Radio'];

export const COACH_FIRST = ['Gord', 'Marc', 'Pavel', 'Dale', 'Terry', 'Lars', 'Mike', 'Jean', 'Bob', 'Andrei', 'Wade', 'Stefan'];
export const COACH_LAST = ['Brannigan', 'Lefebvre', 'Novak', 'McAllister', 'Strand', 'Holloway', 'Kurtz', 'Dumont', 'Pryce', 'Volkov', 'Ashby', 'Rask'];
