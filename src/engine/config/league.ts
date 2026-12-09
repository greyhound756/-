// League structure and calendar. All balance numbers live in src/engine/config.

export const LEAGUE = {
  name: 'Continental Hockey League',
  shortName: 'CHL',
  clubs: 32,
  conferences: 2,
  divisionsPerConference: 2,
  gamesPerSeason: 82,
  /** Playoff teams per conference. */
  playoffTeamsPerConference: 8,
  seriesLength: 7,
  draftRounds: 7,
  startSeason: 2026,
  roster: {
    C: 4,
    LW: 4,
    RW: 4,
    D: 8,
    G: 2,
    /** Hard max on main roster. */
    max: 23,
    /** Main roster minimum before AI fills from farm / free agents. */
    min: 21,
    farmTarget: 12,
    farmMax: 16,
  },
} as const;

/**
 * Weekly calendar, 52 weeks per season. Week numbers are 1-based.
 * The phase of a week is determined by the first range that contains it.
 */
export const CALENDAR = {
  weeksPerSeason: 52,
  preseason: { from: 1, to: 3 },
  regular: { from: 4, to: 29 },
  /** Last week when trades are allowed. Shown as the 'tradeDeadline' phase. */
  tradeDeadlineWeek: 22,
  playoffs: { from: 30, to: 37 },
  /** Two weeks per round. */
  weeksPerPlayoffRound: 2,
  draftWeek: 38,
  /** AI clubs re-sign their own players, retirements are announced. */
  reSignWeek: 39,
  freeAgencyWeek: 40,
  /** Free agents keep signing during these weeks. */
  freeAgencyActiveUntil: 46,
  offseason: { from: 39, to: 52 },
  /** Month labels per week for display (approximate). */
  seasonStartMonth: 9,
} as const;
