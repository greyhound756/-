import { Alert, Platform } from 'react-native';
import { t } from '@/i18n';

/** Yes/no question. Uses the browser dialog on web where Alert buttons are unsupported. */
export function confirmDialog(message: string, onYes: () => void, title = ''): void {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(title ? `${title}\n\n${message}` : message) ?? true) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('common.confirm'), onPress: onYes },
  ]);
}

/** Simple notice. */
export function notify(title: string, message = ''): void {
  if (Platform.OS === 'web') {
    globalThis.alert?.(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}
