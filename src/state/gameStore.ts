import { create } from 'zustand';
import {
  advanceWeek,
  CALENDAR_WEEKS,
  createNewGame,
  phaseForWeek as phaseOf,
  resolveStoryEvent,
  type StoryResolution,
  type CareerStart,
  type Difficulty,
  type GameState,
  type Phase,
} from '@/engine';
import { loadGame, saveGame } from '@/persistence/saves';
import { haptics } from '@/utils/haptics';
import { useSettings } from './settingsStore';

/** A fresh world seed for a new career. */
export const newSeed = (): number => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

export interface SimProgress {
  active: boolean;
  done: number;
  total: number;
  season: number;
  week: number;
}

export type SimTarget = { kind: 'weeks'; weeks: number } | { kind: 'phase'; phase: Phase } | { kind: 'seasons'; seasons: number };

interface GameStore {
  game: GameState | null;
  slot: number | null;
  /** Incremented after each in-place mutation of `game` so subscribers re-render. */
  rev: number;
  sim: SimProgress;
  busy: boolean;
  /** Set when a multi-week sim stopped because a situation needs a decision. */
  pausedForEvent: boolean;
  newCareer: (opts: { agentName: string; start: CareerStart; difficulty: Difficulty; slot: number; seed: number }) => Promise<void>;
  load: (slot: number) => Promise<boolean>;
  setGame: (game: GameState, slot: number) => Promise<void>;
  nextWeek: () => Promise<void>;
  simulate: (target: SimTarget) => Promise<void>;
  stopSim: () => void;
  markRead: (id: string) => void;
  resolveEvent: (eventId: string, choice: number) => StoryResolution | null;
  /** Run an engine action on the game; returns its value or an i18n error key. */
  act: <T>(fn: (game: GameState) => T) => { ok: true; value: T } | { ok: false; error: string };
  save: () => Promise<void>;
  close: () => void;
}

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Weeks per chunk between UI updates when simulating many weeks. */
const CHUNK_WEEKS = 2;

let cancelSim = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useGame = create<GameStore>((set, get) => ({
  game: null,
  slot: null,
  rev: 0,
  sim: { active: false, done: 0, total: 0, season: 0, week: 0 },
  busy: false,
  pausedForEvent: false,

  async newCareer({ agentName, start, difficulty, slot, seed }) {
    set({ busy: true });
    await yieldToUi();
    const game = createNewGame({ seed, agentName, start, difficulty });
    set({ game, slot, rev: get().rev + 1, busy: false });
    await saveGame(slot, game);
  },

  async load(slot) {
    set({ busy: true });
    try {
      const game = await loadGame(slot);
      if (!game) return false;
      set({ game, slot, rev: get().rev + 1 });
      return true;
    } finally {
      set({ busy: false });
    }
  },

  async setGame(game, slot) {
    set({ game, slot, rev: get().rev + 1 });
    await saveGame(slot, game);
  },

  async nextWeek() {
    const { game, sim } = get();
    if (!game || sim.active || get().busy) return;
    set({ busy: true, pausedForEvent: false });
    await yieldToUi();
    const res = advanceWeek(game);
    set({ rev: get().rev + 1, busy: false });
    if (res.newEvents > 0) haptics.warning();
    else if (res.newInbox > 0) haptics.success();
    else haptics.press();
    scheduleSave(get);
  },

  async simulate(target) {
    const { game } = get();
    if (!game || get().sim.active) return;
    cancelSim = false;
    const total =
      target.kind === 'weeks'
        ? target.weeks
        : target.kind === 'seasons'
          ? target.seasons * CALENDAR_WEEKS
          : weeksUntilPhase(game, target.phase);
    set({ sim: { active: true, done: 0, total, season: game.date.season, week: game.date.week } });
    let done = 0;
    let paused = false;
    const pause = useSettings.getState().pauseOnEvents;
    set({ pausedForEvent: false });
    try {
      while (done < total && !cancelSim && !paused) {
        for (let i = 0; i < CHUNK_WEEKS && done < total; i++) {
          const res = advanceWeek(game);
          done++;
          if (pause && res.newEvents > 0) {
            paused = true;
            break;
          }
        }
        set({ sim: { active: true, done, total, season: game.date.season, week: game.date.week } });
        await yieldToUi();
      }
    } finally {
      set({ sim: { active: false, done, total, season: game.date.season, week: game.date.week }, rev: get().rev + 1, pausedForEvent: paused });
      if (paused) haptics.warning();
      else haptics.success();
      await get().save();
    }
  },

  stopSim() {
    cancelSim = true;
  },

  markRead(id) {
    const { game } = get();
    if (!game) return;
    const m = game.inbox.find((x) => x.id === id);
    if (m && !m.read) {
      m.read = true;
      set({ rev: get().rev + 1 });
      scheduleSave(get);
    }
  },

  resolveEvent(eventId, choice) {
    const { game } = get();
    if (!game) return null;
    try {
      const r = resolveStoryEvent(game, eventId, choice);
      set({ rev: get().rev + 1 });
      if (r.success) haptics.success();
      else haptics.warning();
      scheduleSave(get);
      return r;
    } catch {
      return null;
    }
  },

  act(fn) {
    const { game } = get();
    if (!game) return { ok: false, error: 'common.error' };
    try {
      const value = fn(game);
      set({ rev: get().rev + 1 });
      scheduleSave(get);
      return { ok: true, value };
    } catch (e) {
      set({ rev: get().rev + 1 });
      const msg = e instanceof Error ? e.message : '';
      return { ok: false, error: /^[a-z]+\.[\w.]+$/i.test(msg) ? msg : 'common.error' };
    }
  },

  async save() {
    const { game, slot } = get();
    if (!game || slot == null) return;
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    await saveGame(slot, game);
  },

  close() {
    set({ game: null, slot: null, rev: get().rev + 1 });
  },
}));

function scheduleSave(get: () => GameStore): void {
  if (saveTimer) clearTimeout(saveTimer);
  // Debounced so rapid "Next week" taps don't serialize the world every time.
  saveTimer = setTimeout(() => {
    saveTimer = null;
    get().save().catch(() => undefined);
  }, 800);
}

function weeksUntilPhase(game: GameState, phase: Phase): number {
  for (let i = 1; i <= CALENDAR_WEEKS; i++) {
    const w = ((game.date.week - 1 + i) % CALENDAR_WEEKS) + 1;
    if (phaseOf(w) === phase) return i;
  }
  return 1;
}

/** Subscribe to the current game (non-null) and re-render on every simulation step. */
export function useWorld(): GameState {
  useGame((s) => s.rev);
  const game = useGame((s) => s.game);
  if (!game) throw new Error('No game loaded');
  return game;
}
