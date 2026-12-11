import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Card, DataTable, FactGrid, FilterPills, Header, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { salaryInSeason, seasonLabel, weeklyCommission, CALENDAR, type AgencySeasonLog, type LedgerEntry, type Player } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { fullName } from '@/state/selectors';
import { money, pct } from '@/utils/format';

type Tab = 'clients' | 'ledger' | 'seasons';

export default function Finances() {
  const game = useWorld();
  const theme = useTheme();
  const agency = game.agencies[game.playerAgencyId];
  const seasons = useMemo(() => Array.from(new Set(agency.ledger.map((e) => e.season))).sort((a, b) => b - a), [agency.ledger]);
  const [season, setSeason] = useState(String(game.date.season));
  const [tab, setTab] = useState<Tab>('clients');
  const s = Number(season);
  const entries = agency.ledger.filter((e) => e.season === s);
  const sum = (pred: (e: LedgerEntry) => boolean) => entries.filter(pred).reduce((x, e) => x + e.amount, 0);
  const income = sum((e) => e.amount > 0);
  const spend = sum((e) => e.amount < 0);
  const byLabel = Array.from(new Set(entries.map((e) => e.label))).map((l) => [t(l), money(sum((e) => e.label === l))] as [string, string]);

  const clients = agency.clients.map((id) => game.players[id]).filter(Boolean);
  const rate = (p: Player) => p.agentFee ?? agency.commissionRate;
  const salary = (p: Player) => (p.contract ? salaryInSeason(p.contract, game.date.season) : 0);

  return (
    <Screen>
      <Header />
      <AppText variant="title">{t('finances.title')}</AppText>
      <AppText variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.md }}>
        {agency.name} · {t('agency.cash')} {money(agency.cash)}
      </AppText>
      <FilterPills options={seasons.map((x) => ({ key: String(x), label: seasonLabel(x) }))} value={season} onChange={setSeason} />
      <Card padding="lg" style={{ marginTop: theme.spacing.md }}>
        <FactGrid
          columns={3}
          items={[
            [t('finances.income'), money(income)],
            [t('finances.spend'), money(spend)],
            [t('agency.net'), money(income + spend)],
            ...byLabel,
          ]}
        />
      </Card>
      <View style={{ marginTop: theme.spacing.lg, marginBottom: theme.spacing.md }}>
        <FilterPills
          options={[
            { key: 'clients', label: t('finances.byClient') },
            { key: 'ledger', label: t('finances.ledger') },
            { key: 'seasons', label: t('finances.seasons') },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'clients' ? (
        <DataTable<Player>
          rows={clients}
          rowKey={(p) => p.id}
          first={{ key: 'name', label: t('league.player'), width: 0, sort: (p) => p.lastName, text: (p) => fullName(p) }}
          columns={[
            { key: 'club', label: t('league.teamShort'), width: 48, align: 'left', text: (p) => (p.clubId ? game.clubs[p.clubId].abbr : '—') },
            { key: 'sal', label: t('client.salary'), width: 74, sort: salary, text: (p) => (salary(p) ? money(salary(p)) : '—') },
            { key: 'fee', label: t('client.agentFee'), width: 44, sort: rate, text: (p) => pct(rate(p), 1) },
            { key: 'wk', label: t('finances.perWeek'), width: 58, sort: (p) => weeklyCommission(game, agency, p), text: (p) => money(weeklyCommission(game, agency, p)) },
            { key: 'yr', label: t('finances.perSeason'), width: 74, sort: (p) => salary(p) * rate(p), text: (p) => money(salary(p) * rate(p)), strong: true },
          ]}
          initialSort={{ key: 'yr', dir: 'desc' }}
          onRowPress={(p) => router.push(`/client/${p.id}`)}
          emptyText={t('common.empty')}
        />
      ) : null}
      {tab === 'ledger' ? (
        <DataTable<LedgerEntry & { i: number }>
          rows={entries.map((e, i) => ({ ...e, i })).reverse()}
          rowKey={(e) => String(e.i)}
          first={{ key: 'item', label: t('finances.item'), width: 0, sort: (e) => t(e.label), text: (e) => t(e.label) }}
          columns={[
            { key: 'wk', label: t('finances.week'), width: 40, sort: (e) => e.week, text: (e) => String(e.week) },
            {
              key: 'amt',
              label: t('finances.amount'),
              width: 76,
              sort: (e) => e.amount,
              text: (e) => money(e.amount),
              tint: (e) => (e.amount >= 0 ? theme.colors.positive : theme.colors.negative),
              strong: true,
            },
          ]}
          pageSize={52}
          moreLabel={(n) => t('table.more', { count: n })}
        />
      ) : null}
      {tab === 'seasons' ? (
        <DataTable<AgencySeasonLog>
          rows={(game.agencyLog ?? []).slice().reverse()}
          rowKey={(r) => String(r.season)}
          first={{ key: 'season', label: t('history.season'), width: 0, sort: (r) => r.season, text: (r) => seasonLabel(r.season) }}
          columns={[
            { key: 'rank', label: t('finances.rank'), width: 40, sort: (r) => -r.rank, text: (r) => `#${r.rank}` },
            { key: 'rep', label: t('agency.reputation'), width: 46, sort: (r) => r.reputation, text: (r) => String(r.reputation) },
            { key: 'cl', label: t('hub.clients'), width: 50, sort: (r) => r.clients, text: (r) => String(r.clients) },
            { key: 'com', label: t('agency.commission'), width: 76, sort: (r) => r.commission, text: (r) => money(r.commission) },
            { key: 'cash', label: t('agency.cash'), width: 76, sort: (r) => r.cash, text: (r) => money(r.cash) },
          ]}
          emptyText={t('finances.noSeasons', { week: CALENDAR.weeksPerSeason })}
        />
      ) : null}
    </Screen>
  );
}

