import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppText, Button, Card, Header, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { deleteSave, listSaves, SLOT_COUNT, type SlotMeta } from '@/persistence/saves';
import { useGame } from '@/state/gameStore';
import { seasonLabel } from '@/engine';
import { money } from '@/utils/format';

export default function Saves() {
  const theme = useTheme();
  const [saves, setSaves] = useState<SlotMeta[]>([]);
  const load = useGame((s) => s.load);
  const refresh = useCallback(() => {
    listSaves().then(setSaves).catch(() => undefined);
  }, []);
  useFocusEffect(refresh);

  const onLoad = async (slot: number) => {
    try {
      if (await load(slot)) router.replace('/hub');
    } catch {
      Alert.alert(t('saves.loadFailed'));
    }
  };

  const onDelete = (slot: number) => {
    Alert.alert(t('common.delete'), t('saves.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteSave(slot).then(refresh) },
    ]);
  };

  return (
    <Screen>
      <Header />
      <AppText variant="display" style={{ marginBottom: theme.spacing.lg }}>
        {t('saves.title')}
      </AppText>
      <View style={{ gap: theme.spacing.md }}>
        {Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).map((n) => {
          const m = saves.find((s) => s.slot === n);
          return (
            <Card key={n} style={{ gap: theme.spacing.md }}>
              <View>
                <AppText variant="caption" color="textSecondary">
                  {t('newCareer.slotN', { n })}
                </AppText>
                <AppText variant="heading">{m ? m.agencyName : t('saves.empty')}</AppText>
                {m ? (
                  <AppText variant="label" color="textSecondary">
                    {t('saves.meta', { season: seasonLabel(m.season), week: m.week, clients: m.clients })} · {money(m.cash)}
                  </AppText>
                ) : null}
              </View>
              {m ? (
                <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
                  <Button flex={1} size="sm" variant="secondary" label={t('common.delete')} onPress={() => onDelete(n)} />
                  <Button flex={2} size="sm" label={t('saves.load')} onPress={() => onLoad(n)} />
                </View>
              ) : null}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
