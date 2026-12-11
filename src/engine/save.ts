import { emptyStory, SAVE_VERSION } from './gen/world';
import { ensureCareer } from './agency/career';
import type { GameState } from './types';

/** Upgrade older save formats to the current version. */
export function migrateSave(raw: GameState): GameState {
  const state = raw;
  if (state.version > SAVE_VERSION) throw new Error('save.tooNew');
  if (state.version < 2) {
    // v2: story director + player morale.
    state.story = emptyStory();
    for (const id in state.players) if (state.players[id].morale == null) state.players[id].morale = 60;
  }
  if (state.version < 3) {
    // v3: contract negotiations and action cooldowns.
    state.negotiations = [];
    state.cooldowns = {};
  }
  if (state.version < 4) {
    // v4: agency specializations and the agent's career.
    ensureCareer(state);
  }
  state.version = SAVE_VERSION;
  return state;
}

/** Basic structural validation for imported saves. */
export function validateSave(data: unknown): data is GameState {
  if (!data || typeof data !== 'object') return false;
  const s = data as Partial<GameState>;
  return (
    typeof s.version === 'number' &&
    typeof s.seed === 'number' &&
    !!s.date &&
    typeof s.date.season === 'number' &&
    !!s.clubs &&
    !!s.players &&
    !!s.agencies &&
    typeof s.playerAgencyId === 'string' &&
    !!s.league
  );
}
