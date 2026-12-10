import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Download, LogOut, Upload } from 'lucide-react-native';
import { AppText, Card, Divider, Header, Screen, SectionHeader, SegmentedTabs, SettingRow } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { useSettings, type ThemePreference } from '@/state/settingsStore';
import { useGame } from '@/state/gameStore';
import { exportSave, importSave } from '@/persistence/exportImport';
import { saveGame, SLOT_COUNT } from '@/persistence/saves';

export default function Settings() {
  const theme = useTheme();
  const pref = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const hapticsOn = useSettings((s) => s.haptics);
  const setHaptics = useSettings((s) => s.setHaptics);
  const pauseOn = useSettings((s) => s.pauseOnEvents);
  const setPause = useSettings((s) => s.setPauseOnEvents);
  const game = useGame((s) => s.game);
  const slot = useGame((s) => s.slot);
  const setGame = useGame((s) => s.setGame);
  const close = useGame((s) => s.close);
  const save = useGame((s) => s.save);
  const [busy, setBusy] = useState(false);
  const targetSlot = slot ?? 1;

  const onExport = async () => {
    if (!game) return;
    try {
      setBusy(true);
      await save();
      await exportSave(game);
    } catch {
      Alert.alert(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const onImport = async () => {
    try {
      setBusy(true);
      const imported = await importSave();
      if (!imported) return;
      if (game) await setGame(imported, targetSlot);
      else await saveGame(targetSlot, imported);
      Alert.alert(t('settings.importDone', { n: targetSlot }));
    } catch {
      Alert.alert(t('settings.importFailed'));
    } finally {
      setBusy(false);
    }
  };

  const toMenu = async () => {
    await save();
    close();
    router.dismissAll();
    router.replace('/');
  };

  return (
    <Screen>
      <Header />
      <AppText variant="display" style={{ marginBottom: theme.spacing.md }}>
        {t('settings.title')}
      </AppText>

      <SectionHeader title={t('settings.theme')} />
      <SegmentedTabs<ThemePreference>
        options={[
          { key: 'light', label: t('settings.theme.light') },
          { key: 'dark', label: t('settings.theme.dark') },
          { key: 'system', label: t('settings.theme.system') },
        ]}
        value={pref}
        onChange={setTheme}
      />

      <Card padding="lg" style={{ marginTop: theme.spacing.xl, paddingVertical: theme.spacing.xs }}>
        <SettingRow title={t('settings.haptics')} subtitle={t('settings.hapticsDesc')} toggle={{ value: hapticsOn, onChange: setHaptics }} />
        <Divider />
        <SettingRow title={t('settings.pauseOnEvents')} subtitle={t('settings.pauseOnEventsDesc')} toggle={{ value: pauseOn, onChange: setPause }} />
      </Card>

      <SectionHeader title={t('settings.saves')} />
      <Card padding="lg" style={{ paddingVertical: theme.spacing.xs }}>
        {game ? (
          <>
            <SettingRow icon={Upload} title={t('settings.export')} onPress={busy ? undefined : onExport} />
            <Divider />
          </>
        ) : null}
        <SettingRow icon={Download} title={t('settings.import', { n: Math.min(targetSlot, SLOT_COUNT) })} onPress={busy ? undefined : onImport} />
        {game ? (
          <>
            <Divider />
            <SettingRow icon={LogOut} title={t('settings.mainMenu')} onPress={toMenu} tone="negative" />
          </>
        ) : null}
      </Card>

      <SectionHeader title={t('settings.about')} />
      <View style={{ gap: theme.spacing.xs }}>
        <AppText variant="label" color="textSecondary">
          {t('app.name')} · {t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
        </AppText>
        <AppText variant="label" color="textSecondary">
          {t('settings.disclaimer')}
        </AppText>
      </View>
    </Screen>
  );
}
