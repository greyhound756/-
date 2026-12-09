// Match simulation tuning.

export const MATCH = {
  /** League-average goals per team per game. */
  baseGoals: 3.25,
  homeAdvantage: 0.06,
  /** Exponent on attack/defense strength ratio. Higher = more decisive talent. */
  strengthExponent: 3.2,
  shotsPerGoal: 9.8,
  shotsSd: 4,
  overtimeWinShare: 0.55,
  /** Share of OT games decided in OT (rest go to shootout). */
  otDecidedShare: 0.6,
  /** Weights for forward lines and D pairs (ice time). */
  forwardLineWeights: [0.38, 0.3, 0.2, 0.12],
  defensePairWeights: [0.42, 0.34, 0.24],
  /** Backup goalie starts this share of games. */
  backupGoalieShare: 0.22,
  /** Penalty minutes per team per game. */
  pimPerGame: 7,
  /** Chance a goal has 0/1/2 assists. */
  assistDistribution: [0.06, 0.3, 0.64],
} as const;

/** Yearly stats generated for non-main leagues: points per game at a given OVR relative to league level. */
export const MINOR_STATS = {
  levelStrength: { farm: 60, junior: 46, college: 52, euro: 58 } as Record<string, number>,
  games: { farm: 72, junior: 64, college: 36, euro: 52 } as Record<string, number>,
  basePpg: 0.45,
  ppgPerOvr: 0.045,
} as const;
