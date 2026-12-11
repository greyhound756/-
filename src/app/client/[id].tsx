import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  Header,
  KeyValueRow,
  LabeledBar,
  OvrRing,
  ProgressBar,
  Screen,
  SegmentedTabs,
  StatTile,
} from '@/ui/components';
import { makeStyles, useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import {
  callUpBlocker,
  estimatePotential,
  openNegotiationsFor,
  requestCallUp,
  requestTrade,
  seasonLabel,
  skillKeys,
  startExtension,
  tradeRequestBlocker,
  type Player,
} from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import { contractDisplay, fullName, initials, seasonTotals, storyDeadline, storyOutcome, storyTitle, teamLabel } from '@/state/selectors';
import { pct, signed, svPct } from '@/utils/format';
import { confirmDialog, notify } from '@/utils/dialog';

type Tab = 'overview' | 'skills' | 'stats' | 'history';

export default function ClientProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = useWorld();
  const theme = useTheme();
  const s = useStyles();
  const [tab, setTab] = useState<Tab>('overview');
  const act = useGame((st) => st.act);
  const p = game.players[id ?? ''];

  if (!p) {
    return (
      <Screen>
        <Header />
        <EmptyState text={t('client.notFound')} />
      </Screen>
    );
  }

  const isClient = p.agencyId === game.playerAgencyId;
  const club = p.clubId ? game.clubs[p.clubId] : undefined;
  const talks = openNegotiationsFor(game, p.id);
  const onFarm = p.level === 'farm';

  const onNegotiate = () => {
    if (p.level === 'fa' || talks.length > 1 || talks.some((n) => n.kind !== 'extension')) {
      router.push(`/market/${p.id}`);
      return;
    }
    if (talks.length === 1) {
      router.push(`/negotiation/${talks[0].id}`);
      return;
    }
    const r = act((g) => startExtension(g, p.id));
    if (r.ok) router.push(`/negotiation/${r.value.id}`);
    else notify(t(r.error));
  };

  const onRequest = () => {
    const name = fullName(p);
    const clubCity = club ? club.city : '';
    if (onFarm) {
      const err = callUpBlocker(game, p);
      if (err) return notify(t(err));
      confirmDialog(t('client.callUpConfirm', { club: clubCity, name }), () => {
        const r = act((g) => requestCallUp(g, p.id));
        if (!r.ok) return notify(t(r.error));
        notify(r.value ? t('client.calledUp') : t('client.callUpRefused'));
      });
      return;
    }
    const err = tradeRequestBlocker(game, p);
    if (err) return notify(t(err));
    confirmDialog(t('client.tradeConfirm', { club: clubCity, name }), () => {
      const r = act((g) => requestTrade(g, p.id));
      if (!r.ok) return notify(t(r.error));
      notify(r.value ? t('client.tradeDone', { club: game.clubs[r.value].city }) : t('client.tradeRefused'));
    });
  };

  const footer = isClient ? (
    <>
      <Button flex={1.2} variant="secondary" label={onFarm ? t('client.callUp') : t('client.tradeRequest')} onPress={onRequest} style={{ paddingHorizontal: theme.spacing.sm }} />
      <Button flex={1.8} label={p.level === 'fa' ? t('client.market') : t('client.negotiate')} onPress={onNegotiate} />
    </>
  ) : p.level !== 'retired' ? (
    <Button flex={1} label={t('client.pitch')} onPress={() => router.push(`/pitch/${p.id}`)} />
  ) : undefined;

  return (
    <Screen footer={footer}>
      <Header />
      <View style={s.top}>
        <Avatar initials={initials(p)} size="lg" tone="hero" />
        <View style={{ flex: 1 }}>
          <AppText variant="title" numberOfLines={2}>
            {fullName(p)}
          </AppText>
          <AppText variant="body" color="textSecondary" numberOfLines={1}>
            {t('client.subtitle', { pos: t(`pos.${p.pos}`), age: p.age, team: teamLabel(game, p) })}
          </AppText>
        </View>
        <OvrRing ovr={p.ovr} label={t('common.ovr')} />
      </View>

      <SegmentedTabs
        options={[
          { key: 'overview', label: t('client.tab.overview') },
          { key: 'skills', label: t('client.tab.skills') },
          { key: 'stats', label: t('client.tab.stats') },
          { key: 'history', label: t('client.tab.history') },
        ]}
        value={tab}
        onChange={setTab}
      />

      <View style={{ marginTop: theme.spacing.lg, gap: theme.spacing.lg }}>
        {tab === 'overview' ? <Overview p={p} isClient={isClient} /> : null}
        {tab === 'skills' ? <Skills p={p} /> : null}
        {tab === 'stats' ? <Stats p={p} /> : null}
        {tab === 'history' ? <History p={p} /> : null}
      </View>
    </Screen>
  );
}

function SeasonTiles({ p }: { p: Player }) {
  const game = useWorld();
  const theme = useTheme();
  const totals = seasonTotals(p, game.date.season);
  if (p.pos === 'G') {
    const g = totals.goalie ?? { gp: 0, w: 0, l: 0, otl: 0, sa: 0, ga: 0, so: 0 };
    return (
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <StatTile value={String(g.w)} label={t('client.wins')} />
        <StatTile value={svPct(g.sa - g.ga, g.sa)} label={t('client.svPct')} />
        <StatTile value={String(g.so)} label={t('client.shutouts')} />
        <StatTile value={String(g.gp)} label={t('client.games')} />
      </View>
    );
  }
  const k = totals.skater ?? { gp: 0, g: 0, a: 0, pm: 0, pim: 0, shots: 0 };
  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
      <StatTile value={String(k.g)} label={t('client.goals')} />
      <StatTile value={String(k.a)} label={t('client.assists')} />
      <StatTile value={signed(k.pm)} label={t('client.plusMinus')} tone={k.pm > 0 ? 'positive' : k.pm < 0 ? 'negative' : 'text'} />
      <StatTile value={String(k.gp)} label={t('client.games')} />
    </View>
  );
}

function Overview({ p, isClient }: { p: Player; isClient: boolean }) {
  const game = useWorld();
  const theme = useTheme();
  const c = contractDisplay(game, p);
  const agency = game.agencies[game.playerAgencyId];
  const young = p.age <= 23;
  const est = young ? estimatePotential(p, agency) : null;
  return (
    <>
      <SeasonTiles p={p} />
      <Card padding="xl">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing.sm }}>
          <AppText variant="heading">{t('client.contract')}</AppText>
          {c.badge ? <Badge label={c.badge} /> : p.contract?.type === 'ELC' ? <Badge label={t('client.elc')} tone="neutral" /> : null}
        </View>
        <KeyValueRow label={t('client.salary')} value={c.salary ?? '—'} />
        <KeyValueRow label={t('client.remaining')} value={c.remaining} />
        <KeyValueRow label={t('client.marketValue')} value={c.marketValue} tone="positive" />
        {isClient && p.agentFee != null ? <KeyValueRow label={t('client.agentFee')} value={pct(p.agentFee)} /> : null}
        {est ? <KeyValueRow label={t('client.potential')} value={`${est.low}–${est.high} · ${est.grade}`} /> : null}
        {p.injury ? <KeyValueRow label={t(p.injury.name)} value={t('client.injuryWeeks', { weeks: p.injury.weeksLeft })} tone="negative" /> : null}
      </Card>
      <Card padding="xl">
        <AppText variant="heading" style={{ marginBottom: theme.spacing.sm }}>
          {t('client.personality')}
        </AppText>
        <LabeledBar label={t('client.greed')} value={p.personality.greed / 100} color={theme.colors.barOrange} />
        <LabeledBar label={t('client.loyalty')} value={p.personality.loyalty / 100} color={theme.colors.barBlue} />
        <LabeledBar label={t('client.ambition')} value={p.personality.ambition / 100} color={theme.colors.barBlue} />
        {isClient ? <LabeledBar label={t('client.happyWithYou')} value={p.satisfaction / 100} color={theme.colors.barGreen} /> : null}
        <LabeledBar label={t('client.morale')} value={p.morale / 100} color={p.morale < 40 ? theme.colors.barRed : theme.colors.barGreen} />
      </Card>
      <StoryTimeline p={p} />
    </>
  );
}

const TIMELINE_MAX = 5;

function StoryTimeline({ p }: { p: Player }) {
  const game = useWorld();
  const theme = useTheme();
  const events = game.story.events.filter((e) => e.playerId === p.id).slice(0, TIMELINE_MAX);
  if (!events.length) return null;
  return (
    <Card padding="xl">
      <AppText variant="heading" style={{ marginBottom: theme.spacing.sm }}>
        {t('story.timeline')}
      </AppText>
      {events.map((ev, i) => (
        <View key={ev.id}>
          {i > 0 ? <Divider /> : null}
          <Pressable onPress={() => router.push(`/event/${ev.id}`)} style={({ pressed }) => ({ paddingVertical: theme.spacing.md, opacity: pressed ? 0.7 : 1, gap: theme.spacing.xs })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              <AppText variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {storyTitle(ev)}
              </AppText>
              {ev.resolved ? (
                <AppText variant="caption" color="textMuted">
                  {seasonLabel(ev.season)} · {t('common.week', { week: ev.week })}
                </AppText>
              ) : (
                <Badge label={storyDeadline(game, ev)} />
              )}
            </View>
            {ev.resolved ? (
              <AppText variant="label" color="textSecondary" numberOfLines={2}>
                {storyOutcome(ev)}
              </AppText>
            ) : null}
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

function Skills({ p }: { p: Player }) {
  const theme = useTheme();
  const skills = p.skills as unknown as Record<string, number>;
  return (
    <Card padding="xl" style={{ gap: theme.spacing.md }}>
      {skillKeys(p.pos).map((k) => {
        const v = Math.round(skills[k]);
        const color = v >= 78 ? theme.colors.barGreen : v >= 66 ? theme.colors.barBlue : v >= 55 ? theme.colors.barOrange : theme.colors.barRed;
        return (
          <View key={k} style={{ gap: theme.spacing.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="body" color="textSecondary">
                {t(`skill.${k}`)}
              </AppText>
              <AppText variant="bodyStrong" tabular>
                {v}
              </AppText>
            </View>
            <ProgressBar value={v / 99} color={color} />
          </View>
        );
      })}
      <Divider />
      <KeyValueRow label={t('client.professionalism')} value={String(p.personality.professionalism)} />
      <KeyValueRow label={t('client.media')} value={String(p.personality.media)} />
    </Card>
  );
}

function Stats({ p }: { p: Player }) {
  const game = useWorld();
  const totals = seasonTotals(p, game.date.season);
  if (!totals.skater && !totals.goalie) return <EmptyState text={t('client.noStats')} />;
  if (totals.goalie) {
    const g = totals.goalie;
    const gaa = g.gp ? ((g.ga / g.gp)).toFixed(2) : '—';
    return (
      <Card padding="xl">
        <KeyValueRow label={t('client.games')} value={String(g.gp)} />
        <KeyValueRow label={t('client.wins')} value={`${g.w}-${g.l}-${g.otl}`} />
        <KeyValueRow label={t('client.svPct')} value={svPct(g.sa - g.ga, g.sa)} />
        <KeyValueRow label={t('client.gaa')} value={gaa} />
        <KeyValueRow label={t('client.shutouts')} value={String(g.so)} />
      </Card>
    );
  }
  const k = totals.skater!;
  return (
    <Card padding="xl">
      <KeyValueRow label={t('client.games')} value={String(k.gp)} />
      <KeyValueRow label={t('client.goals')} value={String(k.g)} />
      <KeyValueRow label={t('client.assists')} value={String(k.a)} />
      <KeyValueRow label="PTS" value={String(k.g + k.a)} />
      <KeyValueRow label={t('client.plusMinus')} value={signed(k.pm)} tone={k.pm > 0 ? 'positive' : k.pm < 0 ? 'negative' : 'text'} />
      <KeyValueRow label="PIM" value={String(k.pim)} />
      <KeyValueRow label="SOG" value={String(k.shots)} />
    </Card>
  );
}

function History({ p }: { p: Player }) {
  const game = useWorld();
  const theme = useTheme();
  const lines = p.stats.slice().reverse();
  if (!lines.length) return <EmptyState text={t('client.noStats')} />;
  const goalie = p.pos === 'G';
  const cols = goalie ? ['client.history.gp', 'client.history.w', 'client.history.sv'] : ['client.history.gp', 'client.history.g', 'client.history.a', 'client.history.p'];
  return (
    <Card padding="lg">
      <View style={{ flexDirection: 'row', paddingBottom: theme.spacing.sm }}>
        <AppText variant="caption" color="textSecondary" style={{ flex: 1 }}>
          {t('client.history.season')}
        </AppText>
        {cols.map((c) => (
          <AppText key={c} variant="caption" color="textSecondary" style={{ width: 40 }} align="right">
            {t(c)}
          </AppText>
        ))}
      </View>
      {lines.map((l, i) => {
        const team = l.level === 'main' && game.clubs[l.team] ? game.clubs[l.team].abbr : l.team;
        const vals = goalie
          ? [l.goalie?.gp ?? 0, l.goalie?.w ?? 0, svPct((l.goalie?.sa ?? 0) - (l.goalie?.ga ?? 0), l.goalie?.sa ?? 0)]
          : [l.skater?.gp ?? 0, l.skater?.g ?? 0, l.skater?.a ?? 0, (l.skater?.g ?? 0) + (l.skater?.a ?? 0)];
        return (
          <View key={`${l.season}-${l.team}-${i}`}>
            <Divider />
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <AppText variant="labelStrong">{seasonLabel(l.season)}</AppText>
                <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                  {team}
                </AppText>
              </View>
              {vals.map((v, j) => (
                <AppText key={j} variant="label" style={{ width: 40 }} align="right" tabular>
                  {v}
                </AppText>
              ))}
            </View>
          </View>
        );
      })}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  top: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md + 2, marginBottom: t.spacing.xl },
}));
