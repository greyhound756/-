// Public API of the simulation engine.
export * from './types';
export { Rng } from './rng';
export { createNewGame, previewAgencies, SAVE_VERSION } from './gen/world';
export type { CareerStart, NewGameOptions } from './gen/world';
export {
  acceptOffer,
  agencyStandings,
  bookValue,
  brandOf,
  CareerError,
  careerOf,
  declineOffer,
  effectiveReputation,
  entryTerms,
  followChance,
  goIndependent,
  independenceBlocker,
  kindOf,
  kindPitchBonus,
  nextRole,
  offerWeeksLeft,
  rivalAgencies,
  roleTerms,
} from './agency/career';
export { AGENCY_KINDS, CAREER, OWN_KINDS } from './config/agencies';
export { OFFICE, STAFF } from './config/staff';
export {
  assistantBonus,
  fireStaff,
  hireBlocker,
  hireStaff,
  lawyerBonus,
  officeBlocker,
  officeUpgradeCost,
  officeUpgradeReputation,
  severanceOf,
  staffLevelOf,
  staffSlots,
  StaffError,
  upgradeOffice,
  upkeepFactor,
} from './agency/staff';
export { advanceWeek, advanceWeeks } from './tick';
export * from './contracts/contracts';
export { clubPayroll as clubPayrollOf } from './contracts/contracts';
export * from './sim/calendar';
export { sortedStandings, pointsPct } from './sim/standings';
export { clubStrength } from './league/roster';
export { fullName, initials, skillKeys } from './players/ratings';
export { clientLimit, officeUpkeep, seasonFinances, weeklyCommission, weeklyStaffCost } from './agency/finance';
export { migrateSave, validateSave } from './save';
export { CALENDAR, LEAGUE } from './config/league';
export { AGENCY, CONTRACT, DIFFICULTY } from './config/economy';
import { CALENDAR as CAL } from "./config/league";
export const CALENDAR_WEEKS: number = CAL.weeksPerSeason;
export { estimateOvr, estimatePotential, scoutError, scoutLevel } from './scouting';
export type { PotentialEstimate } from './scouting';
export { POTENTIAL_SCOUTING } from './config/players';
export { marketValue as playerMarketValue } from './contracts/contracts';
export { pendingEvents, resolveStoryEvent, StoryError } from './story/director';
export { TEMPLATE_BY_ID as STORY_TEMPLATES } from './story/templates';
export { STORY, MORALE } from './config/story';
export {
  bluff,
  bonusThreshold,
  clubInterest,
  evaluateOffer,
  extensionBlocker,
  NegotiationError,
  openNegotiationsFor,
  qualifyingOffer,
  roomFor,
  sendOffer,
  startExtension,
  walkAway,
} from './negotiation/negotiation';
export type { Chances, OfferOutcome } from './negotiation/negotiation';
export { fileArbitration } from './negotiation/market';
export { NEGOTIATION, RECRUIT, TRADE_REQUEST } from './config/negotiation';
export {
  callUpBlocker,
  PITCH_ANGLES,
  pitchBlocker,
  pitchChance,
  pitchCost,
  pitchPlayer,
  requestCallUp,
  requestTrade,
  tradeRequestBlocker,
} from './agency/requests';
export type { PitchAngle, PitchResult } from './agency/requests';
