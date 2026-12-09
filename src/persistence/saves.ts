import { migrateSave, validateSave, type GameState } from '@/engine';
import { storage } from './storage';
import type { SlotMeta } from './storage.types';

export const SLOT_COUNT = 3;
export type { SlotMeta };

export function metaFor(slot: number, state: GameState): SlotMeta {
  const agency = state.agencies[state.playerAgencyId];
  return {
    slot,
    agencyName: agency.name,
    agentName: agency.ownerName,
    season: state.date.season,
    week: state.date.week,
    clients: agency.clients.length,
    cash: agency.cash,
    savedAt: Date.now(),
  };
}

export async function saveGame(slot: number, state: GameState): Promise<void> {
  await storage.writeSlot(metaFor(slot, state), JSON.stringify(state));
  await storage.kvSet('lastSlot', String(slot));
}

export async function loadGame(slot: number): Promise<GameState | null> {
  const raw = await storage.readSlot(slot);
  if (!raw) return null;
  return parseSave(raw);
}

export function parseSave(raw: string): GameState {
  const data: unknown = JSON.parse(raw);
  if (!validateSave(data)) throw new Error('save.invalid');
  return migrateSave(data);
}

export const listSaves = (): Promise<SlotMeta[]> => storage.listSlots();
export const deleteSave = (slot: number): Promise<void> => storage.deleteSlot(slot);

export async function lastSlot(): Promise<number | null> {
  const v = await storage.kvGet('lastSlot');
  return v ? Number(v) : null;
}
