import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Avatar, Button, Card, CheckboxRow, Chip, EmptyState, Header, ProgressBar, Screen, Slider } from '@/ui/components';
import { makeStyles, useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import {
  bluff,
  bonusThreshold,
  capSpace,
  CONTRACT,
  evaluateOffer,
  minSalaryFor,
  NEGOTIATION,
  sendOffer,
  walkAway,
  type GameState,
  type Negotiation,
  type NegotiationMessage,
  type Offer,
} from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import { gmInitials, gmShortName, gmTraitLabel, negMessageText, negotiationTitle, negWeeksLeft } from '@/state/selectors';
import { money, pct } from '@/utils/format';
import { haptics } from '@/utils/haptics';
import { confirmDialog } from '@/utils/dialog';

const SALARY_STEP = 50_000;

function initialOffer(n: Negotiation): Offer {
  // Start from the agent's last position (or the client's ask on the first round).
  return { ...n.last };
}

function salaryRange(game: GameState, n: Negotiation): { min: number; max: number } {
  const min = game.league.minSalaryBySeason[n.startSeason] ?? minSalaryFor(game, game.date.season);
  const top = Math.max(n.clientAsk * 1.35, n.counter.salary * 1.6, min * 3);
  return { min, max: Math.ceil(top / 250_000) * 250_000 };
}

export default function NegotiationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = useWorld();
  const theme = useTheme();
  const s = useStyles();
  const act = useGame((st) => st.act);
  const n = game.negotiations.find((x) => x.id === id);
  const [offer, setOffer] = useState<Offer | null>(n ? initialOffer(n) : null);
  const [error, setError] = useState<string | null>(null);

  // A counter or a new round resets the sliders to the agent's last offer.
  const round = n?.round;
  useEffect(() => {
    if (n) setOffer(initialOffer(n));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, n?.status]);

  const chances = useMemo(() => (n && offer && n.status === 'open' ? evaluateOffer(game, n, offer) : null), [game, n, offer]);

  if (!n || !offer) {
    return (
      <Screen>
        <EmptyState text={t('neg.err.closed')} />
      </Screen>
    );
  }

  const p = game.players[n.playerId];
  const club = game.clubs[n.clubId];
  const gm = game.gms[club.gmId];
  const open = n.status === 'open';
  const { min, max } = salaryRange(game, n);
  const room = capSpace(game, n.clubId, n.startSeason) + (p.contract?.clubId === n.clubId ? (p.contract.salaries[n.startSeason - p.contract.startSeason] ?? 0) : 0);
  const bonus = bonusThreshold(p);
  const steps = NEGOTIATION.bonusSteps;
  const trait = gmTraitLabel(gm);
  const weeks = negWeeksLeft(game, n);
  const chat = n.messages.slice(-3);

  const run = <T,>(fn: (g: GameState) => T): T | undefined => {
    const r = act(fn);
    if (!r.ok) {
      setError(t(r.error));
      haptics.warning();
      return undefined;
    }
    setError(null);
    return r.value;
  };

  const onSend = () => {
    const outcome = run((g) => sendOffer(g, n.id, offer));
    if (outcome === 'signed' || outcome === 'matched') haptics.success();
    else if (outcome === 'walked') haptics.warning();
  };
  const onBluff = () => {
    const ok = run((g) => bluff(g, n.id));
    if (ok) haptics.success();
    else if (ok === false) haptics.warning();
  };
  const onWalk = () => confirmDialog(t('neg.walkAwayConfirm', { club: club.city }), () => run((g) => walkAway(g, n.id)));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/hub'));

  const footer = open ? (
    <View style={s.footer}>
      <Button variant="secondary" label={n.bluffed ? t('neg.bluffUsed') : t('neg.bluff')} disabled={n.bluffed} onPress={onBluff} style={{ minWidth: 120 }} />
      <Button flex={1} label={t('neg.send')} onPress={onSend} disabled={chances?.overCap} />
    </View>
  ) : (
    <Button flex={1} label={t('neg.done')} onPress={close} />
  );

  const bonusIndex = Math.max(0, steps.indexOf(offer.bonus as (typeof steps)[number]));

  return (
    <Screen footer={footer}>
      <Header
        close
        onBack={close}
        right={
          <View style={s.roundPill}>
            <AppText variant="labelStrong">{t('neg.round', { round: n.round, max: n.maxRounds })}</AppText>
          </View>
        }
      />
      <Pressable onPress={() => router.push(`/client/${p.id}`)}>
        <AppText variant="display" style={{ marginBottom: theme.spacing.lg }}>
          {negotiationTitle(game, n)}
        </AppText>
      </Pressable>

      <View style={{ gap: theme.spacing.md }}>
        {chat.map((m, i) => (
          <Bubble key={`${m.round}-${i}-${m.key}`} game={game} n={n} m={m} gmName={`${gmShortName(gm)} · ${club.city}`} gmInit={gmInitials(gm)} />
        ))}
      </View>

      <View style={s.chips}>
        <Chip label={t('neg.capSpace', { amount: money(Math.max(0, room), 1) })} />
        <Chip label={t(`neg.strategy.${club.strategy}`)} />
        {trait ? <Chip label={trait} /> : null}
        {n.kind === 'rfa' && p.qualifyingOffer ? <Chip label={t('neg.qo', { amount: money(p.qualifyingOffer) })} /> : null}
      </View>

      {open ? (
        <>
          <Card padding="xl" style={{ marginTop: theme.spacing.lg, gap: theme.spacing.xs }}>
            <ValueRow label={t('neg.salary')} value={money(offer.salary)} team={money(n.counter.salary)} />
            <Slider
              value={offer.salary}
              min={min}
              max={max}
              step={SALARY_STEP}
              marker={n.counter.salary}
              accessibilityLabel={t('neg.salary')}
              onChange={(v) => setOffer({ ...offer, salary: v })}
            />
            <ValueRow label={t('neg.term')} value={t(offer.years === 1 ? 'neg.yr' : 'neg.yrs', { count: offer.years })} team={String(n.counter.years)} />
            <Slider
              value={offer.years}
              min={1}
              max={CONTRACT.maxYears}
              step={1}
              marker={n.counter.years}
              accessibilityLabel={t('neg.term')}
              onChange={(v) => setOffer({ ...offer, years: v })}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                haptics.tap();
                setOffer({ ...offer, bonus: steps[(bonusIndex + 1) % steps.length] });
              }}
              style={({ pressed }) => [s.row, { opacity: pressed ? 0.7 : 1 }]}
            >
              <AppText variant="body" color="textSecondary" style={{ flex: 1 }}>
                {t(`neg.bonus.${bonus.stat}`, { threshold: bonus.threshold })}
              </AppText>
              <AppText variant="bodyStrong" tabular>
                {offer.bonus ? money(offer.bonus) : t('neg.bonusNone')}
              </AppText>
            </Pressable>
            <CheckboxRow label={t('neg.ntcPartial')} value={offer.ntc !== 'none'} onChange={(v) => setOffer({ ...offer, ntc: v ? 'partial' : 'none' })} />
          </Card>

          <View style={s.meters}>
            <Meter label={t('neg.teamAccepts')} value={chances?.team ?? 0} note={chances?.overCap ? t('neg.overCap') : undefined} />
            <Meter label={t('neg.clientAccepts')} value={chances?.client ?? 0} />
          </View>

          <View style={s.metaRow}>
            <AppText variant="label" color={weeks <= 1 ? 'negative' : 'textSecondary'}>
              {weeks <= 1 ? t('neg.expiresSoon') : t('neg.expires', { weeks })}
            </AppText>
            <Pressable accessibilityRole="button" onPress={onWalk} hitSlop={8}>
              <AppText variant="labelStrong" color="negative">
                {t('neg.walkAway')}
              </AppText>
            </Pressable>
          </View>
        </>
      ) : (
        <Result game={game} n={n} />
      )}

      {error ? (
        <AppText variant="label" color="negative" style={{ marginTop: theme.spacing.md }}>
          {error}
        </AppText>
      ) : null}
    </Screen>
  );
}

function ValueRow({ label, value, team }: { label: string; value: string; team: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: theme.spacing.sm }}>
      <AppText variant="body" color="textSecondary" style={{ flex: 1 }}>
        {label}
      </AppText>
      <AppText variant="bodyStrong" tabular>
        {value}
      </AppText>
      <AppText variant="body" color="textSecondary" tabular>
        {t('neg.teamValue', { value: team })}
      </AppText>
    </View>
  );
}

function Meter({ label, value, note }: { label: string; value: number; note?: string }) {
  const theme = useTheme();
  const tier = value >= 0.7 ? theme.colors.rating.high : value >= 0.45 ? theme.colors.rating.mid : theme.colors.rating.low;
  const bar = value >= 0.7 ? theme.colors.barGreen : value >= 0.45 ? theme.colors.barOrange : theme.colors.barRed;
  return (
    <Card padding="lg" style={{ flex: 1, gap: theme.spacing.xs }}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="title" tint={tier.fg} tabular>
        {pct(value)}
      </AppText>
      <ProgressBar value={value} color={bar} />
      {note ? (
        <AppText variant="caption" color="negative">
          {note}
        </AppText>
      ) : null}
    </Card>
  );
}

function Bubble({ game, n, m, gmName, gmInit }: { game: GameState; n: Negotiation; m: NegotiationMessage; gmName: string; gmInit: string }) {
  const theme = useTheme();
  const s = useStyles();
  const text = negMessageText(game, n, m);
  if (m.from === 'system') {
    return (
      <AppText variant="labelStrong" color="textSecondary" style={{ textAlign: 'center' }}>
        {text}
      </AppText>
    );
  }
  if (m.from === 'agent') {
    return (
      <View style={[s.bubble, s.bubbleMine]}>
        <AppText variant="caption" color="textSecondary">
          {t('neg.you')}
        </AppText>
        <AppText variant="body">{text}</AppText>
      </View>
    );
  }
  const p = game.players[n.playerId];
  const name = m.from === 'gm' ? gmName : p.firstName;
  const init = m.from === 'gm' ? gmInit : `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing.md }}>
      <Avatar initials={init} size="sm" tone={m.from === 'gm' ? 'hero' : 'neutral'} />
      <View style={[s.bubble, { flex: 1 }]}>
        <AppText variant="label" color="textSecondary">
          {name}
        </AppText>
        <AppText variant="body">{text}</AppText>
      </View>
    </View>
  );
}

function Result({ game, n }: { game: GameState; n: Negotiation }) {
  const theme = useTheme();
  const signed = n.status === 'signed';
  const matched = n.messages.some((m) => m.key === 'neg.matched');
  const p = game.players[n.playerId];
  const title = matched
    ? t('neg.result.matched', { club: game.clubs[p.clubId ?? n.clubId]?.city ?? '' })
    : t(`neg.result.${n.status === 'open' ? 'walked' : n.status}`);
  const c = signed ? theme.colors.rating.high : theme.colors.rating.low;
  return (
    <Card padding="xl" style={{ marginTop: theme.spacing.lg, gap: theme.spacing.sm }}>
      <View style={{ alignSelf: 'flex-start', backgroundColor: c.bg, borderRadius: theme.radii.pill, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.xs }}>
        <AppText variant="labelStrong" tint={c.fg}>
          {title}
        </AppText>
      </View>
      {signed ? (
        <AppText variant="heading" tabular>
          {t('common.perYear', { amount: money(n.counter.salary) })} · {t(n.counter.years === 1 ? 'neg.yr' : 'neg.yrs', { count: n.counter.years })}
        </AppText>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  roundPill: {
    backgroundColor: t.colors.card,
    borderRadius: t.radii.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.sm,
  },
  bubble: {
    backgroundColor: t.colors.card,
    borderRadius: t.radii.lg,
    borderBottomLeftRadius: t.radii.xs,
    padding: t.spacing.lg,
    gap: t.spacing.xs,
    ...t.shadows.card,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    maxWidth: '80%',
    backgroundColor: t.colors.tintBlue,
    borderBottomLeftRadius: t.radii.lg,
    borderBottomRightRadius: t.radii.xs,
    shadowOpacity: 0,
    elevation: 0,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, marginTop: t.spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: t.spacing.sm, marginTop: t.spacing.xs },
  meters: { flexDirection: 'row', gap: t.spacing.md, marginTop: t.spacing.lg },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: t.spacing.lg },
  footer: { flexDirection: 'row', gap: t.spacing.md, flex: 1 },
}));
