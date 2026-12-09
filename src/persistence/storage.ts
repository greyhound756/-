import * as SQLite from 'expo-sqlite';
import type { SlotMeta, StorageBackend } from './storage.types';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function db(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const d = await SQLite.openDatabaseAsync('hockey-agent.db');
      await d.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS saves (slot INTEGER PRIMARY KEY NOT NULL, meta TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL);
      `);
      return d;
    })();
  }
  return dbPromise;
}

export const storage: StorageBackend = {
  async kvGet(key) {
    const row = await (await db()).getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
    return row?.value ?? null;
  },
  async kvSet(key, value) {
    await (await db()).runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, value);
  },
  async writeSlot(meta: SlotMeta, data: string) {
    await (await db()).runAsync(
      'INSERT OR REPLACE INTO saves (slot, meta, data, updated) VALUES (?, ?, ?, ?)',
      meta.slot,
      JSON.stringify(meta),
      data,
      meta.savedAt,
    );
  },
  async readSlot(slot) {
    const row = await (await db()).getFirstAsync<{ data: string }>('SELECT data FROM saves WHERE slot = ?', slot);
    return row?.data ?? null;
  },
  async listSlots() {
    const rows = await (await db()).getAllAsync<{ meta: string }>('SELECT meta FROM saves ORDER BY slot');
    return rows.map((r) => JSON.parse(r.meta) as SlotMeta);
  },
  async deleteSlot(slot) {
    await (await db()).runAsync('DELETE FROM saves WHERE slot = ?', slot);
  },
};
