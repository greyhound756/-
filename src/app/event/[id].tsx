import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp, Check } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card, EmptyState, Header, Screen } from '@/ui/components';
import { makeStyles, useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { seasonLabel, type StoryChoiceView, type StoryEvent } from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import {
  chanceLabel,
  effectText,
  fullName,
  initials,
  storyBody,
  storyChoiceLabel,
  storyDeadline,
  storyIcon,
  storyOutcome,
  storyTitle,
  teamLabel,
} from '@/state/selectors';
import { money } from '@/utils/format';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = useWorld();
  const theme = useTheme();
  const s = useStyles();
  const resolveEvent = useGame((st) => st.resolveEvent);
  const [selected, setSelected] = useState<number | null>(null);
  const ev = game.story.events.find((e) => e.id === id);

  if (!ev) {
    return (
      <Screen>
        <Header />
        <EmptyState text={t('story.gone')} />
      </Screen>
    );
  }

  const agency = game.agencies[game.playerAgencyId];
  const p = ev.playerId ? game.players[ev.playerId] : undefined;
  const Icon = storyIcon(ev.category);
  const pending = !ev.resolved;
  const canAfford = (c: StoryChoiceView) => c.cost <= agency.cash;

  const footer = pending ? (
    <Button
      flex={1}
      label={t('common.confirm')}
      disabled={selected == null}
      onPress={() => {
        if (selected != null) resolveEvent(ev.id, selected);
      }}
    />
  ) : (
    <Button flex={1} label={t('common.continue')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/hub'))} />
  );

  return (
    <Screen footer={footer}>
      <Header />
      <View style={s.kicker}>
        <View style={s.iconWrap}>
          <Icon size={theme.sizes.iconSm} color={theme.colors.iconRed} strokeWidth={2.2} />
        </View>
        <AppText variant="labelStrong" color="textSecondary">
          {t(`story.category.${ev.category}`)} · {seasonLabel(ev.season)} · {t('common.week', { week: ev.week })}
        </AppText>
      </View>
      <AppText variant="display" style={{ marginBottom: theme.spacing.lg }}>
        {storyTitle(ev)}
      </AppText>

      {p ? (
        <Pressable onPress={() => router.push(`/client/${p.id}`)}>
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
            <HeroMetric label={t('common.ovr')} value={String(p.ovr)} />
            {p.agencyId === game.playerAgencyId ? <HeroMetric label={t('story.fx.sat')} value={String(Math.round(p.satisfaction))} /> : null}
            <HeroMetric label={t('client.morale')} value={String(Math.round(p.morale))} />
          </Card>
        </Pressable>
      ) : null}

      <Card padding="xl" style={{ marginTop: theme.spacing.lg }}>
        <AppText variant="body" style={{ lineHeight: theme.typography.body.size * 1.5 }}>
          {storyBody(ev)}
        </AppText>
      </Card>

      {pending ? (
        <>
          <View style={s.sectionRow}>
            <AppText variant="heading">{t('story.yourMove')}</AppText>
            <Badge label={storyDeadline(game, ev)} tone="danger" />
          </View>
          <View style={{ gap: theme.spacing.md }}>
            {ev.choices.map((c, i) => (
              <ChoiceCard key={c.key} ev={ev} index={i} selected={selected === i} disabled={!canAfford(c)} onPress={() => setSelected(i)} />
            ))}
          </View>
        </>
      ) : (
        <Resolution ev={ev} />
      )}
    </Screen>
  );
}

function HeroMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <AppText variant="bodyStrong" color="onHero" tabular>
        {value}
      </AppText>
      <AppText variant="caption" color="onHeroMuted">
        {label}
      </AppText>
    </View>
  );
}

function ChoiceCard({ ev, index, selected, disabled, onPress }: { ev: StoryEvent; index: number; selected: boolean; disabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  const s = useStyles();
  const c = ev.choices[index];
  const chance = c.chance != null ? chanceLabel(c.chance) : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [s.choice, selected && s.choiceSelected, { opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }]}
    >
      <View style={s.choiceHead}>
        <AppText variant="bodyStrong" style={{ flex: 1 }}>
          {storyChoiceLabel(ev, index)}
        </AppText>
        <View style={[s.radio, selected && s.radioOn]}>{selected ? <Check size={14} color={theme.colors.onAccent} strokeWidth={3} /> : null}</View>
      </View>
      <View style={s.chips}>
        {chance ? <Badge label={chance.label} tone={chance.tone} /> : null}
        {c.cost > 0 ? <Badge label={disabled ? t('story.noCash') : t('story.cost', { amount: money(c.cost) })} tone="neutral" /> : null}
        {c.preview.map((pv, i) => (
          <PreviewChip key={`${pv.kind}${i}`} kind={pv.kind} dir={pv.dir} />
        ))}
      </View>
    </Pressable>
  );
}

function PreviewChip({ kind, dir }: { kind: string; dir: 1 | -1 }) {
  const theme = useTheme();
  // Leaving / injury previews are risks even though dir is -1 on a "bad" axis.
  const good = kind === 'leave' || kind === 'injure' ? false : kind === 'interest' ? dir < 0 : dir > 0;
  const color = good ? theme.colors.positive : theme.colors.negative;
  const Arrow = dir > 0 ? ArrowUp : ArrowDown;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: theme.colors.fill, borderRadius: theme.radii.pill, paddingHorizontal: theme.spacing.sm + 2, paddingVertical: theme.spacing.xs }}>
      {kind === 'leave' || kind === 'injure' ? null : <Arrow size={12} color={color} strokeWidth={2.6} />}
      <AppText variant="labelStrong" tint={color}>
        {t(`story.fx.${kind}`)}
      </AppText>
    </View>
  );
}

function Resolution({ ev }: { ev: StoryEvent }) {
  const theme = useTheme();
  const s = useStyles();
  const r = ev.resolved!;
  const hadChance = r.choice >= 0 && ev.choices[r.choice]?.chance != null;
  return (
    <>
      <View style={s.sectionRow}>
        <AppText variant="heading">{t('story.outcome')}</AppText>
        {hadChance ? <Badge label={r.success ? t('story.success') : t('story.failure')} tone={r.success ? 'positive' : 'danger'} /> : null}
      </View>
      <Card padding="xl" style={{ gap: theme.spacing.md }}>
        <AppText variant="label" color="textSecondary">
          {r.choice >= 0 ? t('story.youChose', { choice: storyChoiceLabel(ev, r.choice) }) : t('story.ignored')}
        </AppText>
        <AppText variant="body" style={{ lineHeight: theme.typography.body.size * 1.5 }}>
          {storyOutcome(ev)}
        </AppText>
        {r.effects.length ? (
          <View style={s.chips}>
            {r.effects.map((e, i) => {
              const fx = effectText(e);
              return (
                <View key={`${e.kind}${i}`} style={[s.fx, { backgroundColor: fx.good ? theme.colors.rating.high.bg : theme.colors.rating.low.bg }]}>
                  <AppText variant="labelStrong" tint={fx.good ? theme.colors.rating.high.fg : theme.colors.rating.low.fg}>
                    {fx.text}
                  </AppText>
                </View>
              );
            })}
          </View>
        ) : null}
      </Card>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  kicker: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, marginBottom: t.spacing.sm },
  iconWrap: {
    width: t.sizes.avatarSm - 8,
    height: t.sizes.avatarSm - 8,
    borderRadius: t.radii.sm,
    backgroundColor: t.colors.tintRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  person: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.spacing.xl, marginBottom: t.spacing.md },
  choice: {
    backgroundColor: t.colors.card,
    borderRadius: t.radii.lg,
    padding: t.spacing.lg,
    gap: t.spacing.md,
    borderWidth: 1.5,
    borderColor: t.colors.border,
  },
  choiceSelected: { borderColor: t.colors.accent },
  choiceHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: t.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  fx: { borderRadius: t.radii.pill, paddingHorizontal: t.spacing.md, paddingVertical: t.spacing.xs },
}));
