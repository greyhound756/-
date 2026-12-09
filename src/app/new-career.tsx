import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { AppText, Button, Card, FilterPills, Header, Screen, TextField } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { LEAGUE, type Difficulty } from '@/engine';
import { listSaves, SLOT_COUNT, type SlotMeta } from '@/persistence/saves';
import { useGame } from '@/state/gameStore';

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

export default function NewCareer() {
  const theme = useTheme();
  const [agentName, setAgentName] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [slot, setSlot] = useState('1');
  const [saves, setSaves] = useState<SlotMeta[]>([]);
  const newCareer = useGame((s) => s.newCareer);
  const busy = useGame((s) => s.busy);

  useEffect(() => {
    listSaves()
      .then((s) => {
        setSaves(s);
        const free = Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).find((n) => !s.some((m) => m.slot === n));
        if (free) setSlot(String(free));
      })
      .catch(() => undefined);
  }, []);

  const used = saves.some((s) => s.slot === Number(slot));
  const valid = agentName.trim().length > 1 && agencyName.trim().length > 1;

  const start = async () => {
    await newCareer({ agentName: agentName.trim(), agencyName: agencyName.trim(), difficulty, slot: Number(slot) });
    router.replace('/hub');
  };

  return (
    <Screen footer={<Button flex={1} label={busy ? t('newCareer.generating') : t('newCareer.start')} disabled={!valid} loading={busy} onPress={start} />}>
      <Header />
      <AppText variant="display">{t('newCareer.title')}</AppText>
      <AppText variant="body" color="textSecondary" style={{ marginTop: theme.spacing.xs }}>
        {t('newCareer.subtitle', { league: LEAGUE.name })}
      </AppText>

      <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.xxl }}>
        <AppText variant="labelStrong">{t('newCareer.agentName')}</AppText>
        <TextField value={agentName} onChangeText={setAgentName} placeholder={t('newCareer.agentPlaceholder')} maxLength={32} autoCapitalize="words" />
      </View>
      <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.lg }}>
        <AppText variant="labelStrong">{t('newCareer.agencyName')}</AppText>
        <TextField value={agencyName} onChangeText={setAgencyName} placeholder={t('newCareer.agencyPlaceholder')} maxLength={32} autoCapitalize="words" />
      </View>

      <AppText variant="labelStrong" style={{ marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm }}>
        {t('newCareer.difficulty')}
      </AppText>
      <View style={{ gap: theme.spacing.sm }}>
        {DIFFICULTIES.map((d) => {
          const active = d === difficulty;
          return (
            <Pressable key={d} onPress={() => setDifficulty(d)} accessibilityRole="radio" accessibilityState={{ selected: active }}>
              <Card padding="lg" radius="lg" style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, borderWidth: 1.5, borderColor: active ? theme.colors.accent : 'transparent' }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong">{t(`difficulty.${d}`)}</AppText>
                  <AppText variant="label" color="textSecondary">
                    {t(`difficulty.${d}.desc`)}
                  </AppText>
                </View>
                {active ? <Check size={theme.sizes.icon} color={theme.colors.accent} strokeWidth={2.5} /> : null}
              </Card>
            </Pressable>
          );
        })}
      </View>

      <AppText variant="labelStrong" style={{ marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm }}>
        {t('newCareer.slot')}
      </AppText>
      <FilterPills
        options={Array.from({ length: SLOT_COUNT }, (_, i) => {
          const n = i + 1;
          return { key: String(n), label: saves.some((s) => s.slot === n) ? t('newCareer.slotUsed', { n }) : t('newCareer.slotN', { n }) };
        })}
        value={slot}
        onChange={setSlot}
      />
      {used ? (
        <AppText variant="label" color="negative" style={{ marginTop: theme.spacing.sm }}>
          {t('newCareer.overwrite')}
        </AppText>
      ) : null}
    </Screen>
  );
}
