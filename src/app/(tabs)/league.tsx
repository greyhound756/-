import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Card, Divider, EmptyState, FilterPills, ProgressBar, Screen, SegmentedTabs } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { CALENDAR, capFor, clubPayrollOf, seasonLabel, sortedStandings, type GameState, type PlayoffSeries } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { money } from '@/utils/format';

type Tab = 'standings' | 'playoffs' | 'clubs';

export default function League() {
  const game = useWorld();
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('standings');
  const [conf, setConf] = useState<'0' | '1'>('0');
  return (
    <Screen withTabBar>
      <AppText variant="display">{t('league.title')}</AppText>
      <AppText variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.lg }}>
        {seasonLabel(game.date.season)} · {t(`phase.${game.date.phase}`)} · {t('league.cap', { amount: money(capFor(game, game.date.season), 1) })}
      </AppText>
      <SegmentedTabs
        options={[
          { key: 'standings', label: t('league.standings') },
          { key: 'playoffs', label: t('league.playoffs') },
          { key: 'clubs', label: t('league.clubs') },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={{ marginTop: theme.spacing.lg, gap: theme.spacing.lg }}>
        {tab !== 'playoffs' ? (
          <FilterPills
            options={[
              { key: '0', label: t('league.east') },
              { key: '1', label: t('league.west') },
            ]}
            value={conf}
            onChange={setConf}
          />
        ) : null}
        {tab === 'standings' ? <Standings game={game} conf={Number(conf) as 0 | 1} /> : null}
        {tab === 'clubs' ? <Clubs game={game} conf={Number(conf) as 0 | 1} /> : null}
        {tab === 'playoffs' ? <Playoffs game={game} /> : null}
      </View>
    </Screen>
  );
}

function Standings({ game, conf }: { game: GameState; conf: 0 | 1 }) {
  const theme = useTheme();
  const rows = sortedStandings(game, conf);
  const cols: [string, number][] = [
    ['league.gp', 30],
    ['league.w', 30],
    ['league.l', 30],
    ['league.otl', 30],
    ['league.pts', 38],
  ];
  return (
    <Card padding="lg">
      <View style={{ flexDirection: 'row', paddingBottom: theme.spacing.sm }}>
        <AppText variant="caption" color="textSecondary" style={{ flex: 1 }}>
          #
        </AppText>
        {cols.map(([k, w]) => (
          <AppText key={k} variant="caption" color="textSecondary" style={{ width: w }} align="right">
            {t(k)}
          </AppText>
        ))}
      </View>
      {rows.map((r, i) => {
        const c = game.clubs[r.clubId];
        const cutoff = i === 8;
        return (
          <View key={r.clubId}>
            {cutoff ? <View style={{ height: 2, backgroundColor: theme.colors.accent, opacity: 0.5 }} /> : <Divider />}
            <Pressable onPress={() => router.push(`/club/${r.clubId}`)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing.sm + 2 }}>
              <AppText variant="label" color="textSecondary" style={{ width: 24 }} tabular>
                {i + 1}
              </AppText>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.colors[0], marginRight: theme.spacing.sm }} />
              <AppText variant="labelStrong" style={{ flex: 1 }} numberOfLines={1}>
                {c.city}
              </AppText>
              {[r.gp, r.w, r.l, r.otl].map((v, j) => (
                <AppText key={j} variant="label" style={{ width: 30 }} align="right" tabular>
                  {v}
                </AppText>
              ))}
              <AppText variant="labelStrong" style={{ width: 38 }} align="right" tabular>
                {r.pts}
              </AppText>
            </Pressable>
          </View>
        );
      })}
    </Card>
  );
}

function Clubs({ game, conf }: { game: GameState; conf: 0 | 1 }) {
  const theme = useTheme();
  const season = game.date.season;
  const cap = capFor(game, season);
  const clubs = game.clubOrder.map((id) => game.clubs[id]).filter((c) => c.conference === conf).sort((a, b) => a.city.localeCompare(b.city));
  return (
    <View style={{ gap: theme.spacing.md }}>
      {clubs.map((c) => {
        const payroll = clubPayrollOf(game, c.id, season);
        const space = cap - payroll;
        return (
          <Pressable key={c.id} onPress={() => router.push(`/club/${c.id}`)}>
            <Card padding="lg" style={{ gap: theme.spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
                <View style={{ width: 12, height: 32, borderRadius: 4, backgroundColor: c.colors[0] }} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {c.city} {c.name}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {t(`league.strategy.${c.strategy}`)}
                  </AppText>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <AppText variant="caption" color="textSecondary">
                    {t('league.capSpace')}
                  </AppText>
                  <AppText variant="labelStrong" color={space < 0 ? 'negative' : 'positive'} tabular>
                    {money(space)}
                  </AppText>
                </View>
              </View>
              <ProgressBar value={payroll / cap} color={payroll > cap ? theme.colors.barRed : theme.colors.barBlue} />
            </Card>
          </Pressable>
        );
      })}
    </View>
  );
}

function Playoffs({ game }: { game: GameState }) {
  const theme = useTheme();
  const series = game.league.playoffs;
  if (!series.length) return <EmptyState text={t('league.noPlayoffs', { week: CALENDAR.playoffs.from })} />;
  const rounds = Array.from(new Set(series.map((s) => s.round))).sort((a, b) => b - a);
  const line = (s: PlayoffSeries) => {
    const h = game.clubs[s.high];
    const l = game.clubs[s.low];
    return (
      <View key={`${s.round}-${s.high}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing.sm }}>
        <AppText variant="labelStrong" style={{ flex: 1 }} color={s.winner === s.high ? 'text' : s.winner ? 'textSecondary' : 'text'} numberOfLines={1}>
          {h.city}
        </AppText>
        <AppText variant="labelStrong" tabular style={{ width: 56 }} align="center">
          {s.highWins} – {s.lowWins}
        </AppText>
        <AppText variant="labelStrong" style={{ flex: 1 }} align="right" color={s.winner === s.low ? 'text' : s.winner ? 'textSecondary' : 'text'} numberOfLines={1}>
          {l.city}
        </AppText>
      </View>
    );
  };
  return (
    <View style={{ gap: theme.spacing.md }}>
      {rounds.map((r) => (
        <Card key={r} padding="lg">
          <AppText variant="heading" style={{ marginBottom: theme.spacing.xs }}>
            {r === 4 ? t('league.final') : t('league.round', { round: r })}
          </AppText>
          {series.filter((s) => s.round === r).map(line)}
        </Card>
      ))}
    </View>
  );
}
