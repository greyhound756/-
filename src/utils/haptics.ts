import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useSettings } from '@/state/settingsStore';

const enabled = () => Platform.OS !== 'web' && useSettings.getState().haptics;

export const haptics = {
  tap(): void {
    if (enabled()) Haptics.selectionAsync().catch(() => undefined);
  },
  press(): void {
    if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  },
  success(): void {
    if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  },
  warning(): void {
    if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
  },
};
