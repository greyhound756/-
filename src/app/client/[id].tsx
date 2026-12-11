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
  DataTable,
  FactGrid,
  type Column,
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
import { money, pct, signed, svPct } from '@/utils/format';
import { careerLines, careerTotals, clubCity, fmtSv, goalieSeason, playerAwards, signedNum, skaterSeason, type CareerLine } from '@/state/stats';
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
  const theme = useTheme();
  const season = game.date.season;
  const goalie = p.pos === 'G';
  const lines = careerLines(game, p);
  const tot = careerTotals(p);
  const reg = goalie ? goalieSeason(p, season) : skaterSeason(p, season);
  const po = goalie ? goalieSeason(p, season, true) : skaterSeason(p, season, true);
  const facts = (r: typeof reg): [string, string][] =>
    'w' in r
      ? [
          [t('league.gp'), String(r.gp)],
          [t('client.record'), `${r.w}-${r.l}-${r.otl}`],
          [t('league.sv'), fmtSv(r.sv)],
          [t('league.gaa'), r.gp ? r.gaa.toFixed(2) : '—'],
          [t('league.so'), String(r.so)],
        ]
      : [
          [t('league.gp'), String(r.gp)],
          [t('league.g'), String(r.g)],
          [t('league.a'), String(r.a)],
          [t('league.p'), String(r.pts)],
          [t('league.pm'), signedNum(r.pm)],
          [t('league.pim'), String(r.pim)],
          [t('league.sog'), String(r.shots)],
          [t('league.shPct'), r.shots ? `${((r.g / r.shots) * 100).toFixed(1)}%` : '—'],
        ];
  const colLabels = goalie ? ['league.w', 'league.l', 'league.sv', 'league.gaa', 'league.so'] : ['league.g', 'league.a', 'league.p', 'league.pm', 'league.pim'];
  return (
    <>
      <Card padding="lg">
        <AppText variant="labelStrong" color="textSecondary">
          {seasonLabel(season)} · {t('client.regular')}
        </AppText>
        <FactGrid columns={4} items={facts(reg)} />
        {po.gp ? (
          <>
            <Divider />
            <AppText variant="labelStrong" color="textSecondary" style={{ marginTop: theme.spacing.sm }}>
              {t('league.playoffs')}
            </AppText>
            <FactGrid columns={4} items={facts(po)} />
          </>
        ) : null}
      </Card>
      <Card padding="lg">
        <AppText variant="labelStrong" color="textSecondary">
          {t('client.careerPro')}
        </AppText>
        <FactGrid
          columns={4}
          items={[
            [t('client.seasons'), String(tot.seasons)],
            [t('league.gp'), String(tot.gp)],
            ...(goalie
              ? ([
                  [t('league.w'), String(tot.w)],
                  [t('league.so'), String(tot.so)],
                ] as [string, string][])
              : ([
                  [t('league.g'), String(tot.g)],
                  [t('league.p'), String(tot.g + tot.a)],
                ] as [string, string][])),
            [t('client.poGp'), String(tot.poGp)],
          ]}
        />
      </Card>
      <DataTable<CareerLine>
        rows={lines}
        rowKey={(l) => l.key}
        first={{ key: 'season', label: t('history.season'), width: 0, text: (l) => `${l.season}${l.playoffs ? ' ' + t('client.poShort') : ''}` }}
        columns={[
          { key: 'team', label: t('league.teamShort'), width: 92, align: 'left', text: (l) => l.team },
          { key: 'lvl', label: t('client.lvl'), width: 40, align: 'center', text: (l) => l.level },
          { key: 'gp', label: t('league.gp'), width: 34, text: (l) => String(l.gp) },
          ...colLabels.map((k, i): Column<CareerLine> => ({ key: k, label: t(k), width: i >= 2 && goalie ? 46 : 38, text: (l) => String(l.c[i]), strong: !goalie && i === 2 })),
        ]}
        emptyText={t('client.noStats')}
      />
    </>
  );
}

function History({ p }: { p: Player }) {
  const game = useWorld();
  const theme = useTheme();
  const awards = playerAwards(game, p.id);
  const contracts = (p.contractLog ?? []).slice().reverse();
  const injuries = (p.injuryLog ?? []).slice().reverse();
  const talks = game.negotiations.filter((n) => n.playerId === p.id).slice().reverse();
  const draft = p.draft ? t('client.draftLine', { season: seasonLabel(p.draft.season), round: p.draft.round, pick: p.draft.pick, club: clubCity(game, p.draft.clubId) }) : t('client.undrafted');
  return (
    <>
      <Card padding="lg">
        <AppText variant="labelStrong" color="textSecondary">
          {t('client.bio')}
        </AppText>
        <FactGrid
          columns={2}
          items={[
            [t('client.born'), `${p.birthYear} · ${p.hometown}`],
            [t('client.nationality'), p.nationality],
            [t('client.shoots'), p.shoots === 'L' ? t('client.left') : t('client.right')],
            [t('client.proSeasons'), String(p.proSeasons)],
            [t('client.draft'), draft],
            [t('client.rights'), clubCity(game, p.rightsClubId)],
            [t('client.agentCol'), p.agencyId ? game.agencies[p.agencyId]?.name ?? '—' : t('client.noAgent')],
            [t('client.level'), t(`level.${p.level}`)],
          ]}
        />
      </Card>

      <SectionLabel text={`${t('client.awards')} · ${awards.length}`} />
      {awards.length ? (
        <Card padding="lg" style={{ gap: theme.spacing.xs }}>
          {awards.map((a, i) => (
            <View key={i} style={{ flexDirection: 'row' }}>
              <AppText variant="cell" color="textSecondary" style={{ width: 70 }} tabular>
                {seasonLabel(a.season)}
              </AppText>
              <AppText variant="cellStrong">{a.label}</AppText>
            </View>
          ))}
        </Card>
      ) : (
        <EmptyLine text={t('client.noAwards')} />
      )}

      <SectionLabel text={t('client.contractHistory')} />
      <DataTable
        rows={contracts}
        rowKey={(c) => `${c.season}-${c.week}-${c.clubId}`}
        first={{ key: 'when', label: t('client.signed'), width: 0, text: (c) => `${seasonLabel(c.season)} · ${t('common.weekShort', { week: c.week })}` }}
        columns={[
          { key: 'club', label: t('league.teamShort'), width: 48, align: 'left', text: (c) => game.clubs[c.clubId]?.abbr ?? '—' },
          { key: 'yrs', label: t('client.yrs'), width: 36, text: (c) => String(c.years) },
          { key: 'hit', label: t('league.capHit'), width: 74, text: (c) => money(c.capHit) },
          { key: 'how', label: t('client.how'), width: 120, align: 'left', text: (c) => t(`contract.how.${c.how}`) },
        ]}
        emptyText={t('client.noContracts')}
      />

      <SectionLabel text={`${t('client.injuries')} · ${injuries.length}`} />
      <DataTable
        rows={injuries}
        rowKey={(c) => `${c.season}-${c.week}-${c.name}`}
        first={{ key: 'when', label: t('client.when'), width: 0, text: (c) => `${seasonLabel(c.season)} · ${t('common.weekShort', { week: c.week })}` }}
        columns={[
          { key: 'name', label: t('client.injury'), width: 130, align: 'left', text: (c) => t(c.name) },
          { key: 'wk', label: t('client.weeksOut'), width: 48, text: (c) => String(c.weeks) },
        ]}
        emptyText={t('client.noInjuries')}
      />

      {talks.length ? (
        <>
          <SectionLabel text={t('client.negotiations')} />
          <DataTable
            rows={talks}
            rowKey={(n) => n.id}
            first={{ key: 'club', label: t('league.team'), width: 0, text: (n) => clubCity(game, n.clubId) }}
            columns={[
              { key: 'kind', label: t('client.kind'), width: 76, align: 'left', text: (n) => t(`market.kind.${n.kind}`) },
              { key: 'last', label: t('client.lastOffer'), width: 96, text: (n) => `${n.counter.years} × ${money(n.counter.salary)}` },
              { key: 'st', label: t('market.status'), width: 76, align: 'left', text: (n) => t(`client.neg.${n.status}`) },
            ]}
            onRowPress={(n) => router.push(`/negotiation/${n.id}`)}
          />
        </>
      ) : null}
    </>
  );
}

function SectionLabel({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <AppText variant="labelStrong" color="textSecondary" style={{ marginTop: theme.spacing.xs }}>
      {text}
    </AppText>
  );
}

function EmptyLine({ text }: { text: string }) {
  return (
    <AppText variant="label" color="textMuted">
      {text}
    </AppText>
  );
}

const useStyles = makeStyles((t) => ({
  top: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md + 2, marginBottom: t.spacing.xl },
}));
