import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { LayoutList, Table2 } from 'lucide-react-native';
import { AppText, Card, DataTable, Divider, EmptyState, FilterPills, IconButton, PlayerRow, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { clientLimit, contractEndSeason, estimatePotential, openNegotiationsFor, type Player } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { clientsOf, clientSubtitle, fullName, initials, SATISFACTION_WARNING, teamLabel } from '@/state/selectors';
import { contractCells, goalieSeason, skaterSeason } from '@/state/stats';
import { useSettings } from '@/state/settingsStore';
import { money } from '@/utils/format';

type Filter = 'all' | 'pro' | 'prospects' | 'expiring';

export default function Clients() {
  const game = useWorld();
  const theme = useTheme();
  const [filter, setFilter] = useState<Filter>('all');
  const view = useSettings((st) => st.clientsView);
  const setView = useSettings((st) => st.setClientsView);
  const agency = game.agencies[game.playerAgencyId];
  const season = game.date.season;
  const list = clientsOf(game)
    .filter((p) => {
      if (filter === 'pro') return p.level === 'main' || p.level === 'farm';
      if (filter === 'prospects') return p.level === 'junior' || p.level === 'college' || p.level === 'euro';
      if (filter === 'expiring') return !p.contract || contractEndSeason(p.contract) === season;
      return true;
    })
    .sort((a, b) => b.ovr - a.ovr);

  return (
    <Screen withTabBar>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <AppText variant="display" style={{ flex: 1 }}>
          {t('clients.title')}
        </AppText>
        <IconButton icon={view === 'table' ? LayoutList : Table2} accessibilityLabel={t(view === 'table' ? 'clients.viewCards' : 'clients.viewTable')} onPress={() => setView(view === 'table' ? 'cards' : 'table')} />
      </View>
      <AppText variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.lg }}>
        {t('clients.subtitle', { count: agency.clients.length, limit: clientLimit(agency) })}
      </AppText>
      <FilterPills
        options={[
          { key: 'all', label: t('clients.filter.all') },
          { key: 'pro', label: t('clients.filter.pro') },
          { key: 'prospects', label: t('clients.filter.prospects') },
          { key: 'expiring', label: t('clients.filter.expiring') },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {view === 'table' ? (
        <View style={{ marginTop: theme.spacing.lg }}>
          <DataTable<Player>
            rows={list}
            rowKey={(p) => p.id}
            first={{ key: 'name', label: t('league.player'), width: 0, sort: (p) => p.lastName, text: (p) => fullName(p) }}
            columns={[
              { key: 'pos', label: t('league.pos'), width: 34, align: 'center', sort: (p) => p.pos, text: (p) => p.pos },
              { key: 'age', label: t('league.age'), width: 36, sort: (p) => p.age, text: (p) => String(p.age) },
              { key: 'ovr', label: t('common.ovr'), width: 38, sort: (p) => p.ovr, text: (p) => String(p.ovr), strong: true },
              {
                key: 'pot',
                label: t('clients.pot'),
                width: 56,
                sort: (p) => estimatePotential(p, agency).high,
                text: (p) => {
                  const e = estimatePotential(p, agency);
                  return `${e.low}-${e.high}`;
                },
              },
              { key: 'team', label: t('league.teamShort'), width: 64, align: 'left', sort: (p) => teamLabel(game, p), text: (p) => (p.clubId ? game.clubs[p.clubId].abbr : teamLabel(game, p)) },
              { key: 'pts', label: t('league.p'), width: 34, sort: (p) => skaterSeason(p, season).pts, text: (p) => (p.pos === 'G' ? `${goalieSeason(p, season).w}W` : String(skaterSeason(p, season).pts)) },
              { key: 'hit', label: t('league.capHit'), width: 74, sort: (p) => contractCells(game, p).hit, text: (p) => (p.contract ? money(contractCells(game, p).hit) : '—') },
              { key: 'exp', label: t('league.exp'), width: 58, sort: (p) => contractCells(game, p).years, text: (p) => contractCells(game, p).exp },
              {
                key: 'sat',
                label: t('clients.sat'),
                width: 42,
                sort: (p) => p.satisfaction,
                text: (p) => String(Math.round(p.satisfaction)),
                tint: (p) => (p.satisfaction < SATISFACTION_WARNING ? theme.colors.negative : undefined),
              },
              { key: 'mor', label: t('clients.mor'), width: 42, sort: (p) => p.morale, text: (p) => String(Math.round(p.morale)) },
              { key: 'st', label: t('club.status'), width: 70, align: 'left', text: (p) => (p.injury ? t('club.inj', { weeks: p.injury.weeksLeft }) : openNegotiationsFor(game, p.id).length ? t('clients.talks') : '') },
            ]}
            initialSort={{ key: 'ovr', dir: 'desc' }}
            onRowPress={(p) => router.push(`/client/${p.id}`)}
            emptyText={t('common.empty')}
          />
        </View>
      ) : (
      <Card style={{ marginTop: theme.spacing.lg, paddingVertical: theme.spacing.xs }}>
        {list.length ? (
          list.map((p, i) => {
            const sub = clientSubtitle(p);
            return (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <PlayerRow
                  initials={initials(p)}
                  name={fullName(p)}
                  subtitle={`${sub.text} · ${teamLabel(game, p)}`}
                  subtitleTone={sub.negative ? 'negative' : 'secondary'}
                  rating={p.ovr}
                  onPress={() => router.push(`/client/${p.id}`)}
                />
              </View>
            );
          })
        ) : (
          <EmptyState text={t('common.empty')} />
        )}
      </Card>
      )}
    </Screen>
  );
}
