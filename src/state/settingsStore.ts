import { create } from 'zustand';
import { storage } from '@/persistence/storage';

export type ThemePreference = 'system' | 'light' | 'dark';

interface SettingsState {
  theme: ThemePreference;
  haptics: boolean;
  /** Stop multi-week simulation when a situation needs a decision. */
  pauseOnEvents: boolean;
  /** Clients tab layout. */
  clientsView: 'table' | 'cards';
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setTheme: (t: ThemePreference) => void;
  setHaptics: (on: boolean) => void;
  setPauseOnEvents: (on: boolean) => void;
  setClientsView: (v: 'table' | 'cards') => void;
}

type Persisted = Pick<SettingsState, 'theme' | 'haptics' | 'pauseOnEvents' | 'clientsView'>;
const persist = (s: Persisted) =>
  storage
    .kvSet('settings', JSON.stringify({ theme: s.theme, haptics: s.haptics, pauseOnEvents: s.pauseOnEvents, clientsView: s.clientsView }))
    .catch(() => undefined);

export const useSettings = create<SettingsState>((set, get) => ({
  theme: 'system',
  haptics: true,
  pauseOnEvents: true,
  clientsView: 'table',
  hydrated: false,
  async hydrate() {
    try {
      const raw = await storage.kvGet('settings');
      if (raw) {
        const v = JSON.parse(raw) as Partial<SettingsState>;
        set({ theme: v.theme ?? 'system', haptics: v.haptics ?? true, pauseOnEvents: v.pauseOnEvents ?? true, clientsView: v.clientsView ?? 'table' });
      }
    } finally {
      set({ hydrated: true });
    }
  },
  setTheme(theme) {
    set({ theme });
    persist({ ...get(), theme });
  },
  setHaptics(haptics) {
    set({ haptics });
    persist({ ...get(), haptics });
  },
  setPauseOnEvents(pauseOnEvents) {
    set({ pauseOnEvents });
    persist({ ...get(), pauseOnEvents });
  },
  setClientsView(clientsView) {
    set({ clientsView });
    persist({ ...get(), clientsView });
  },
}));
