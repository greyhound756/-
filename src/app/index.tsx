import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Settings as SettingsIcon, FolderOpen } from 'lucide-react-native';
import { AppText, Button, Card, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { lastSlot, listSaves, type SlotMeta } from '@/persistence/saves';
import { useGame } from '@/state/gameStore';
import { seasonLabel } from '@/engine';

export default function MainMenu() {
  const theme = useTheme();
  const [last, setLast] = useState<SlotMeta | null>(null);
  const load = useGame((s) => s.load);
  const busy = useGame((s) => s.busy);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const [slot, saves] = await Promise.all([lastSlot(), listSaves()]);
        if (alive) setLast(saves.find((s) => s.slot === slot) ?? saves[0] ?? null);
      })().catch(() => undefined);
      return () => {
        alive = false;
      };
    }, []),
  );

  const continueGame = async () => {
    if (!last) return;
    if (await load(last.slot)) router.replace('/hub');
  };

  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.xxxl }}>
        <View style={{ gap: theme.spacing.sm }}>
          <View style={{ width: 56, height: 56, borderRadius: theme.radii.lg, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <AppText variant="title" color="onAccent">
              HA
            </AppText>
          </View>
          <AppText variant="display" style={{ marginTop: theme.spacing.lg }}>
            {t('app.name')}
          </AppText>
          <AppText variant="body" color="textSecondary">
            {t('menu.tagline')}
          </AppText>
        </View>

        <View style={{ gap: theme.spacing.md }}>
          {last ? (
            <Card tone="hero" padding="xl" style={{ gap: theme.spacing.lg }}>
              <View>
                <AppText variant="label" color="onHeroMuted">
                  {t('menu.continueMeta', { agency: last.agencyName, season: seasonLabel(last.season), week: last.week })}
                </AppText>
              </View>
              <Button label={t('menu.continue')} onPress={continueGame} loading={busy} />
            </Card>
          ) : null}
          <Button label={t('menu.newCareer')} variant={last ? 'secondary' : 'primary'} onPress={() => router.push('/new-career')} />
          <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <Button
              flex={1}
              label={t('menu.loadGame')}
              variant="secondary"
              icon={<FolderOpen size={theme.sizes.iconSm} color={theme.colors.text} />}
              onPress={() => router.push('/saves')}
            />
            <Button
              flex={1}
              label={t('menu.settings')}
              variant="secondary"
              icon={<SettingsIcon size={theme.sizes.iconSm} color={theme.colors.text} />}
              onPress={() => router.push('/settings')}
            />
          </View>
        </View>
      </View>
    </Screen>
  );
}
