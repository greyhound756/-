// Contract negotiation tuning.

export const NEGOTIATION = {
  maxRounds: 5,
  /** Weeks an offer from a club stays on the table. */
  offerWeeks: 3,
  /** Open offers a free-agent client can hold at once. */
  maxOffersPerClient: 4,
  /** Chance per week a club with a need makes an offer to a free-agent client. */
  offerChanceOffseason: 0.55,
  offerChanceInSeason: 0.2,
  /** Team accept chance is 50% at its max; this many % above max drops it to ~0. */
  teamSlope: 7,
  clientSlope: 3.5,
  /** Club cost of a no-trade clause as a share of salary. */
  ntcCost: { none: 0, partial: 0.03, full: 0.07 },
  /** Bonuses are counted at this share of face value (not always earned). */
  bonusWeight: 0.5,
  /** Per-year salary penalty for each year away from the preferred term. */
  termPenalty: 0.035,
  /** GM concedes this share of the gap each round. */
  concession: 0.45,
  /** Patience lost per round, plus extra per % the offer is above the club max. */
  patiencePerRound: 0.12,
  patiencePerGap: 1.6,
  bluff: { base: 0.35, maxRaise: 0.07, failPatience: 0.35, failRelation: -6 },
  /** Bonus choices shown in the UI (dollars). */
  bonusSteps: [0, 100_000, 250_000, 500_000, 1_000_000],
  /** Qualifying offer: share of last salary (min salary floor). */
  qualifyingRaise: 1.05,
  /** Arbitration award spread around market value. */
  arbitration: { spread: 0.12, walkAwayOver: 1.15 },
  /** Relation and reputation swings. */
  signedRelation: 4,
  walkedRelation: -8,
  signedReputation: 1,
} as const;

export const RECRUIT = {
  base: 0.28,
  /** Travel / meeting cost by level. */
  cost: { junior: 2_000, college: 2_500, euro: 4_000, farm: 4_000, main: 7_000, fa: 3_000 } as Record<string, number>,
  /** Penalty for a player happy with a rival agent. */
  representedPenalty: 0.18,
  /** Commission offered with the "discount" pitch. */
  discountFee: 0.03,
} as const;

export const TRADE_REQUEST = {
  base: 0.35,
  failRelation: -6,
} as const;
