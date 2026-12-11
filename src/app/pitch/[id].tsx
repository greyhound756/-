import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card, EmptyState, Header, Screen } from '@/ui/components';
import { makeStyles, useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { estimateOvr, estimatePotential, PITCH_ANGLES, pitchBlocker, pitchChance, pitchCost, pitchPlayer, type PitchAngle, type PitchResult } from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import { chanceLabel, fullName, initials, teamLabel } from '@/state/selectors';
import { money } from '@/utils/format';
import { haptics } from '@/utils/haptics';

export default function PitchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = useWorld();
  const theme = useTheme();
  const s = useStyles();
  const act = useGame((st) => st.act);
  const [angle, setAngle] = useState<PitchAngle | null>(null);
  const [result, setResult] = useState<PitchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const p = game.players[id ?? ''];
  if (!p) {
    return (
      <Screen>
        <Header />
        <EmptyState text={t('client.notFound')} />
      </Screen>
    );
  }
  const agency = game.agencies[game.playerAgencyId];
  const blocker = result ? null : pitchBlocker(game, p);
  const ovr = estimateOvr(p, agency);
  const pot = p.age <= 23 ? estimatePotential(p, agency) : null;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/scouting'));

  const go = () => {
    if (!angle) return;
    const r = act((g) => pitchPlayer(g, p.id, angle));
    if (!r.ok) {
      setError(t(r.error));
      return;
    }
    setResult(r.value);
    if (r.value.signed) haptics.success();
    else haptics.warning();
  };

  const footer = result ? (
    <Button flex={1} label={t('common.continue')} onPress={() => (result.signed ? router.replace(`/client/${p.id}`) : close())} />
  ) : (
    <Button flex={1} label={t('pitch.go')} disabled={!angle || !!blocker} onPress={go} />
  );

  return (
    <Screen footer={footer}>
      <Header close onBack={close} />
      <AppText variant="display">{t('pitch.title', { name: p.lastName })}</AppText>
      <AppText variant="body" color="textSecondary" style={{ marginTop: theme.spacing.xs, marginBottom: theme.spacing.lg }}>
        {t('pitch.subtitle')}
      </AppText>

      <Card tone="hero" padding="lg" radius="xl" style={s.person}>
        <Avatar initials={initials(p)} size="md" tone="outline" />
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" color="onHero" numberOfLines={1}>
            {fullName(p)}
          </AppText>
          <AppText variant="label" color="onHeroMuted" numberOfLines={1}>
            {p.pos} · {p.age} · {teamLabel(game, p)}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <AppText variant="bodyStrong" color="onHero" tabular>
            {ovr.low === ovr.high ? ovr.low : `${ovr.low}–${ovr.high}`}
          </AppText>
          <AppText variant="caption" color="onHeroMuted">
            {pot ? `${t('client.potential')} ${pot.grade}` : t('common.ovr')}
          </AppText>
        </View>
      </Card>

      {result ? (
        <Card padding="xl" style={{ marginTop: theme.spacing.lg, gap: theme.spacing.sm }}>
          <View style={{ alignSelf: 'flex-start' }}>
            <Badge label={result.signed ? t('story.success') : t('story.failure')} tone={result.signed ? 'positive' : 'danger'} />
          </View>
          <AppText variant="heading">{result.signed ? t('pitch.signed', { name: fullName(p) }) : t('pitch.refused', { name: fullName(p) })}</AppText>
          {!result.signed ? (
            <AppText variant="body" color="textSecondary">
              {t('pitch.refusedDesc')}
            </AppText>
          ) : null}
        </Card>
      ) : (
        <>
          <View style={s.sectionRow}>
            <AppText variant="heading">{t('story.yourMove')}</AppText>
            <Badge label={t('pitch.cost', { amount: money(pitchCost(p)) })} tone="neutral" />
          </View>
          <View style={{ gap: theme.spacing.md }}>
            {PITCH_ANGLES.map((a) => {
              const c = chanceLabel(pitchChance(game, p, a));
              const on = angle === a;
              return (
                <Pressable
                  key={a}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, disabled: !!blocker }}
                  disabled={!!blocker}
                  onPress={() => {
                    haptics.tap();
                    setAngle(a);
                  }}
                  style={({ pressed }) => [s.choice, on && s.choiceOn, { opacity: blocker ? 0.45 : pressed ? 0.85 : 1 }]}
                >
                  <View style={{ flex: 1, gap: theme.spacing.xs }}>
                    <AppText variant="bodyStrong">{t(`pitch.angle.${a}`)}</AppText>
                    <AppText variant="label" color="textSecondary">
                      {t(`pitch.angle.${a}.desc`)}
                    </AppText>
                    <View style={{ alignSelf: 'flex-start', marginTop: theme.spacing.xs }}>
                      <Badge label={c.label} tone={c.tone} />
                    </View>
                  </View>
                  <View style={[s.radio, on && s.radioOn]}>{on ? <Check size={14} color={theme.colors.onAccent} strokeWidth={3} /> : null}</View>
                </Pressable>
              );
            })}
          </View>
          {blocker || error ? (
            <AppText variant="label" color="negative" style={{ marginTop: theme.spacing.md }}>
              {error ?? t(blocker!)}
            </AppText>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  person: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.spacing.xl, marginBottom: t.spacing.md },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    backgroundColor: t.colors.card,
    borderRadius: t.radii.lg,
    padding: t.spacing.lg,
    borderWidth: 1.5,
    borderColor: t.colors.border,
  },
  choiceOn: { borderColor: t.colors.accent },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: t.colors.border, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
}));
