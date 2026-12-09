import { SAVE_VERSION } from './gen/world';
import type { GameState } from './types';

/** Upgrade older save formats to the current version. */
export function migrateSave(raw: GameState): GameState {
  const state = raw;
  if (state.version > SAVE_VERSION) throw new Error('save.tooNew');
  // Future migrations: if (state.version < 2) { ...; state.version = 2; }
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
