export interface SlotMeta {
  slot: number;
  agencyName: string;
  agentName: string;
  season: number;
  week: number;
  clients: number;
  cash: number;
  savedAt: number;
}

/** Low-level storage backend (SQLite on device, localStorage on web). */
export interface StorageBackend {
  kvGet(key: string): Promise<string | null>;
  kvSet(key: string, value: string): Promise<void>;
  writeSlot(meta: SlotMeta, data: string): Promise<void>;
  readSlot(slot: number): Promise<string | null>;
  listSlots(): Promise<SlotMeta[]>;
  deleteSlot(slot: number): Promise<void>;
}
