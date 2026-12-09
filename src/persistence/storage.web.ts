// Web fallback (used for browser previews only): localStorage.
import type { SlotMeta, StorageBackend } from './storage.types';

const ls = (): Storage | null => (typeof localStorage !== 'undefined' ? localStorage : null);

export const storage: StorageBackend = {
  async kvGet(key) {
    return ls()?.getItem(`kv:${key}`) ?? null;
  },
  async kvSet(key, value) {
    ls()?.setItem(`kv:${key}`, value);
  },
  async writeSlot(meta: SlotMeta, data: string) {
    try {
      ls()?.setItem(`save:${meta.slot}`, data);
      ls()?.setItem(`meta:${meta.slot}`, JSON.stringify(meta));
    } catch {
      // Quota exceeded on web: keep meta only.
      ls()?.setItem(`meta:${meta.slot}`, JSON.stringify(meta));
    }
  },
  async readSlot(slot) {
    return ls()?.getItem(`save:${slot}`) ?? null;
  },
  async listSlots() {
    const out: SlotMeta[] = [];
    for (let i = 1; i <= 3; i++) {
      const m = ls()?.getItem(`meta:${i}`);
      if (m) out.push(JSON.parse(m) as SlotMeta);
    }
    return out;
  },
  async deleteSlot(slot) {
    ls()?.removeItem(`save:${slot}`);
    ls()?.removeItem(`meta:${slot}`);
  },
};
