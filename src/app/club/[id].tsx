import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Card, Chip, DataTable, EmptyState, FactGrid, FilterPills, Header, Screen, type Column } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { capFor, capHit, clubPayrollOf, contractEndSeason, salaryInSeason, seasonLabel, type GameState, type Player } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { fullName } from '@/state/selectors';
import { fmtSv, goalieSeason, signedNum, skaterSeason } from '@/state/stats';
import { money } from '@/utils/format';

type Tab = 'roster' | 'farm' | 'contracts' | 'history';
const POS_ORDER = { C: 0, LW: 1, RW: 2, D: 3, G: 4 };
const CONTRACT_SEASONS = 5;

export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = useWorld();
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('roster');
  const club = game.clubs[id ?? ''];
  if (!club) {
    return (
      <Screen>
        <Header />
        <EmptyState text={t('common.empty')} />
      </Screen>
    );
  }
  const season = game.date.season;
  const gm = game.gms[club.gmId];
  const row = game.league.standings[club.id];
  const cap = capFor(game, season);
  const payroll = clubPayrollOf(game, club.id, season);
  const rel = Math.round(gm.relations[game.playerAgencyId] ?? 0);
  const titles = game.history.filter((h) => h.championId === club.id).length;
  const players = (ids: string[]) => ids.map((pid) => game.players[pid]).filter(Boolean);

  return (
    <Screen>
      <Header />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <View style={{ width: 14, height: 44, borderRadius: 4, backgroundColor: club.colors[0] }} />
        <View style={{ flex: 1 }}>
          <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
            {club.city} {club.name}
          </AppText>
          <AppText variant="label" color="textSecondary">
            {t('club.record', { w: row.w, l: row.l, otl: row.otl, pts: row.pts })}
          </AppText>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
        <Chip label={t(`league.strategy.${club.strategy}`)} />
        <Chip label={t('club.gm', { name: `${gm.firstName.charAt(0)}. ${gm.lastName}` })} />
        {titles ? <Chip label={t('club.titles', { count: titles })} /> : null}
      </View>
      <Card padding="lg" style={{ marginTop: theme.spacing.md }}>
        <FactGrid
          columns={3}
          items={[
            [t('league.payroll'), money(payroll, 1)],
            [t('league.capSpace'), money(cap - payroll, 1)],
            [t('club.relation'), signedNum(rel)],
            [t('club.gf'), String(row.gf)],
            [t('club.ga'), String(row.ga)],
            [t('club.market'), `${Math.round(club.market * 100)}`],
            [t('club.frugality'), String(gm.traits.frugality)],
            [t('club.patience'), String(gm.traits.patience)],
            [t('club.analytics'), String(gm.traits.analytics)],
          ]}
        />
      </Card>
      <View style={{ marginTop: theme.spacing.lg, marginBottom: theme.spacing.md }}>
        <FilterPills
          options={[
            { key: 'roster', label: `${t('club.roster')} ${club.roster.length}` },
            { key: 'farm', label: `${t('club.farm')} ${club.farm.length}` },
            { key: 'contracts', label: t('club.contracts') },
            { key: 'history', label: t('club.history') },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'roster' ? <RosterTable game={game} players={players(club.roster)} /> : null}
      {tab === 'farm' ? <RosterTable game={game} players={players(club.farm)} /> : null}
      {tab === 'contracts' ? <ContractsTable game={game} players={players(club.roster.concat(club.farm))} clubId={club.id} /> : null}
      {tab === 'history' ? <ClubHistory game={game} clubId={club.id} /> : null}
    </Screen>
  );
}

function RosterTable({ game, players }: { game: GameState; players: Player[] }) {
  const season = game.date.season;
  const mine = (p: Player) => p.agencyId === game.playerAgencyId;
  const stat = (p: Player) => (p.pos === 'G' ? null : skaterSeason(p, season));
  const g = (p: Player) => (p.pos === 'G' ? goalieSeason(p, season) : null);
  const first: Column<Player> = { key: 'name', label: t('league.player'), width: 0, sort: (p) => p.lastName, text: (p) => fullName(p) };
  return (
    <DataTable<Player>
      rows={players}
      rowKey={(p) => p.id}
      first={first}
      columns={[
        { key: 'pos', label: t('league.pos'), width: 34, align: 'center', sort: (p) => POS_ORDER[p.pos], text: (p) => p.pos },
        { key: 'age', label: t('league.age'), width: 36, sort: (p) => p.age, text: (p) => String(p.age) },
        { key: 'ovr', label: t('common.ovr'), width: 38, sort: (p) => p.ovr, text: (p) => String(p.ovr), strong: true },
        { key: 'gp', label: t('league.gp'), width: 34, sort: (p) => stat(p)?.gp ?? g(p)!.gp, text: (p) => String(stat(p)?.gp ?? g(p)!.gp) },
        { key: 'g', label: `${t('league.g')}/${t('league.w')}`, width: 40, sort: (p) => stat(p)?.g ?? g(p)!.w, text: (p) => String(stat(p)?.g ?? g(p)!.w) },
        { key: 'p', label: `${t('league.p')}/${t('league.sv')}`, width: 48, sort: (p) => stat(p)?.pts ?? g(p)!.sv, text: (p) => (stat(p) ? String(stat(p)!.pts) : fmtSv(g(p)!.sv)) },
        { key: 'hit', label: t('league.capHit'), width: 74, sort: (p) => (p.contract ? capHit(p.contract) : 0), text: (p) => (p.contract ? money(capHit(p.contract)) : '—') },
        { key: 'exp', label: t('league.exp'), width: 58, sort: (p) => (p.contract ? contractEndSeason(p.contract) : 0), text: (p) => (p.contract ? seasonLabel(contractEndSeason(p.contract)) : '—') },
        { key: 'inj', label: t('club.status'), width: 56, align: 'left', text: (p) => (p.injury ? t('club.inj', { weeks: p.injury.weeksLeft }) : '') },
      ]}
      initialSort={{ key: 'pos', dir: 'asc' }}
      highlight={mine}
      onRowPress={(p) => router.push(`/client/${p.id}`)}
    />
  );
}

function ContractsTable({ game, players, clubId }: { game: GameState; players: Player[]; clubId: string }) {
  const theme = useTheme();
  const seasons = Array.from({ length: CONTRACT_SEASONS }, (_, i) => game.date.season + i);
  const owed = (p: Player, s: number) => (p.contract && p.contract.clubId === clubId ? salaryInSeason(p.contract, s) : 0);
  return (
    <View style={{ gap: theme.spacing.md }}>
      <Card padding="lg">
        <FactGrid
          columns={2}
          items={seasons.map((s) => {
            const total = clubPayrollOf(game, clubId, s);
            const cap = game.league.capBySeason[s] ?? capFor(game, game.date.season);
            return [seasonLabel(s), `${money(total, 1)} / ${money(cap - total, 1)}`] as [string, string];
          })}
        />
        <AppText variant="caption" color="textMuted">
          {t('club.committedLegend')}
        </AppText>
      </Card>
      <DataTable<Player>
        rows={players.filter((p) => p.contract)}
        rowKey={(p) => p.id}
        first={{ key: 'name', label: t('league.player'), width: 0, sort: (p) => p.lastName, text: (p) => fullName(p) }}
        columns={[
          { key: 'type', label: t('club.type'), width: 44, align: 'center', text: (p) => (p.contract!.type === 'ELC' ? 'ELC' : p.contract!.ntc !== 'none' ? 'NTC' : '') },
          ...seasons.map(
            (s): Column<Player> => ({
              key: `s${s}`,
              label: seasonLabel(s).slice(2),
              width: 74,
              sort: (p) => owed(p, s),
              text: (p) => (owed(p, s) ? money(owed(p, s)) : '—'),
            }),
          ),
        ]}
        initialSort={{ key: `s${seasons[0]}`, dir: 'desc' }}
        highlight={(p) => p.agencyId === game.playerAgencyId}
        onRowPress={(p) => router.push(`/client/${p.id}`)}
      />
    </View>
  );
}

type HistRow = { season: number; w: number; l: number; otl: number; pts: number; gf: number; ga: number; po: number };

function ClubHistory({ game, clubId }: { game: GameState; clubId: string }) {
  const rows: HistRow[] = game.history
    .map((h) => {
      const r = h.table?.find((x) => x.clubId === clubId);
      return r ? { season: h.season, w: r.w, l: r.l, otl: r.otl, pts: r.pts, gf: r.gf, ga: r.ga, po: r.po } : null;
    })
    .filter((x): x is HistRow => !!x)
    .reverse();
  return (
    <DataTable<HistRow>
      rows={rows}
      rowKey={(r) => String(r.season)}
      first={{ key: 'season', label: t('history.season'), width: 0, sort: (r) => r.season, text: (r) => seasonLabel(r.season) }}
      columns={[
        { key: 'pts', label: t('league.pts'), width: 38, sort: (r) => r.pts, text: (r) => String(r.pts), strong: true },
        { key: 'w', label: t('league.w'), width: 34, sort: (r) => r.w, text: (r) => String(r.w) },
        { key: 'l', label: t('league.l'), width: 34, sort: (r) => r.l, text: (r) => String(r.l) },
        { key: 'otl', label: t('league.otl'), width: 34, sort: (r) => r.otl, text: (r) => String(r.otl) },
        { key: 'diff', label: t('league.diff'), width: 42, sort: (r) => r.gf - r.ga, text: (r) => signedNum(r.gf - r.ga) },
        { key: 'po', label: t('club.playoffs'), width: 96, align: 'left', sort: (r) => r.po, text: (r) => t(`club.po.${r.po}`) },
      ]}
      emptyText={t('club.noHistory')}
    />
  );
}
