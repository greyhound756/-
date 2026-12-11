import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AppText, DataTable, EmptyState, FilterPills, Header, Screen, type Column } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { seasonLabel, type GameState, type Player, type SeasonSummary } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { fullName } from '@/state/selectors';
import { careerRecords, clubCity, playerName, seasonRecords, type CareerRecord, type SeasonRecord } from '@/state/stats';

type Tab = 'champions' | 'awards' | 'draft' | 'records';

export default function HistoryScreen() {
  const game = useWorld();
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('champions');
  return (
    <Screen>
      <Header />
      <AppText variant="title">{t('history.title')}</AppText>
      <AppText variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.md }}>
        {t('history.subtitle', { count: game.history.length })}
      </AppText>
      <FilterPills
        options={[
          { key: 'champions', label: t('history.champions') },
          { key: 'awards', label: t('history.awards') },
          { key: 'draft', label: t('history.draft') },
          { key: 'records', label: t('history.records') },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={{ marginTop: theme.spacing.md, gap: theme.spacing.md }}>
        {tab === 'champions' ? <Champions game={game} /> : null}
        {tab === 'awards' ? <Awards game={game} /> : null}
        {tab === 'draft' ? <Draft game={game} /> : null}
        {tab === 'records' ? <Records game={game} /> : null}
      </View>
    </Screen>
  );
}

const seasonCol = (): Column<SeasonSummary> => ({ key: 'season', label: t('history.season'), width: 0, sort: (h) => h.season, text: (h) => seasonLabel(h.season) });

function Champions({ game }: { game: GameState }) {
  const rows = game.history.slice().reverse();
  if (!rows.length) return <EmptyState text={t('history.none')} />;
  return (
    <DataTable<SeasonSummary>
      rows={rows}
      rowKey={(h) => String(h.season)}
      first={seasonCol()}
      columns={[
        { key: 'champ', label: t('history.champion'), width: 104, align: 'left', text: (h) => clubCity(game, h.championId), strong: true },
        { key: 'ru', label: t('history.runnerUp'), width: 104, align: 'left', text: (h) => clubCity(game, h.runnerUpId) },
        { key: 'pres', label: t('history.bestRecord'), width: 104, align: 'left', text: (h) => clubCity(game, h.presidentsTrophyId) },
      ]}
      onRowPress={(h) => {
        if (h.championId) router.push(`/club/${h.championId}`);
      }}
    />
  );
}

function Awards({ game }: { game: GameState }) {
  const rows = game.history.slice().reverse();
  if (!rows.length) return <EmptyState text={t('history.none')} />;
  const name = (id: string | null) => playerName(game, id);
  return (
    <DataTable<SeasonSummary>
      rows={rows}
      rowKey={(h) => String(h.season)}
      first={seasonCol()}
      columns={[
        { key: 'mvp', label: t('award.mvpShort'), width: 128, align: 'left', text: (h) => name(h.mvpId), strong: true },
        { key: 'top', label: t('award.topScorerShort'), width: 150, align: 'left', text: (h) => (h.topScorerId ? `${name(h.topScorerId)} (${h.topScorerPoints})` : '—') },
        { key: 'g', label: t('award.bestGoalieShort'), width: 128, align: 'left', text: (h) => name(h.bestGoalieId) },
        { key: 'roy', label: t('award.rookieShort'), width: 128, align: 'left', text: (h) => name(h.rookieId) },
      ]}
    />
  );
}

function Draft({ game }: { game: GameState }) {
  const years = useMemo(() => {
    const s = new Set<number>();
    for (const p of Object.values(game.players)) if (p.draft) s.add(p.draft.season);
    return Array.from(s).sort((a, b) => b - a);
  }, [game]);
  const [year, setYear] = useState(years[0] != null ? String(years[0]) : '');
  if (!years.length) return <EmptyState text={t('history.noDraft')} />;
  const rows = Object.values(game.players).filter((p) => p.draft?.season === Number(year));
  return (
    <>
      <FilterPills options={years.map((y) => ({ key: String(y), label: String(y) }))} value={year} onChange={setYear} />
      <DataTable<Player>
        rows={rows}
        rowKey={(p) => p.id}
        first={{ key: 'name', label: t('league.player'), width: 0, sort: (p) => p.lastName, text: (p) => fullName(p) }}
        columns={[
          { key: 'pick', label: t('history.pick'), width: 40, sort: (p) => -p.draft!.pick, text: (p) => String(p.draft!.pick) },
          { key: 'rd', label: t('history.round'), width: 34, sort: (p) => -p.draft!.round, text: (p) => String(p.draft!.round) },
          { key: 'club', label: t('league.teamShort'), width: 48, align: 'left', text: (p) => game.clubs[p.draft!.clubId]?.abbr ?? '—' },
          { key: 'pos', label: t('league.pos'), width: 34, align: 'center', text: (p) => p.pos },
          { key: 'ovr', label: t('common.ovr'), width: 38, sort: (p) => p.ovr, text: (p) => String(p.ovr), strong: true },
          { key: 'lvl', label: t('client.level'), width: 70, align: 'left', text: (p) => t(`level.${p.level}`) },
        ]}
        initialSort={{ key: 'pick', dir: 'desc' }}
        highlight={(p) => p.agencyId === game.playerAgencyId}
        onRowPress={(p) => router.push(`/client/${p.id}`)}
        pageSize={64}
        moreLabel={(n) => t('table.more', { count: n })}
      />
      <AppText variant="caption" color="textMuted">
        {t('history.draftNote')}
      </AppText>
    </>
  );
}

type RecordKind = 'careerPts' | 'careerG' | 'careerGp' | 'seasonPts' | 'seasonG' | 'seasonW';

function Records({ game }: { game: GameState }) {
  const [kind, setKind] = useState<RecordKind>('careerPts');
  const career = kind.startsWith('career');
  const careerRows = useMemo(
    () => (career ? careerRecords(game, kind === 'careerPts' ? 'pts' : kind === 'careerG' ? 'g' : 'gp') : []),
    [game, kind, career],
  );
  const seasonRows = useMemo(
    () => (!career ? seasonRecords(game, kind === 'seasonPts' ? 'pts' : kind === 'seasonG' ? 'g' : 'w') : []),
    [game, kind, career],
  );
  const open = (id: string) => game.players[id] && router.push(`/client/${id}`);
  return (
    <>
      <FilterPills
        options={[
          { key: 'careerPts', label: t('records.careerPts') },
          { key: 'careerG', label: t('records.careerG') },
          { key: 'careerGp', label: t('records.careerGp') },
          { key: 'seasonPts', label: t('records.seasonPts') },
          { key: 'seasonG', label: t('records.seasonG') },
          { key: 'seasonW', label: t('records.seasonW') },
        ]}
        value={kind}
        onChange={setKind}
      />
      {career ? (
        <DataTable<CareerRecord>
          rows={careerRows}
          rowKey={(r) => r.id}
          ranked
          first={{ key: 'name', label: t('league.player'), width: 0, text: (r) => r.name }}
          columns={[
            { key: 'v', label: t('records.value'), width: 56, text: (r) => String(r.value), strong: true },
            { key: 'st', label: t('market.status'), width: 70, align: 'left', text: (r) => (r.active ? t('records.active') : t('records.retired')) },
          ]}
          highlight={(r) => r.yours}
          onRowPress={(r) => open(r.id)}
          emptyText={t('history.none')}
        />
      ) : (
        <DataTable<SeasonRecord>
          rows={seasonRows}
          rowKey={(r) => r.key}
          ranked
          first={{ key: 'name', label: t('league.player'), width: 0, text: (r) => r.name }}
          columns={[
            { key: 'v', label: t('records.value'), width: 56, text: (r) => String(r.value), strong: true },
            { key: 's', label: t('history.season'), width: 70, align: 'left', text: (r) => seasonLabel(r.season) },
          ]}
          highlight={(r) => game.players[r.id]?.agencyId === game.playerAgencyId}
          onRowPress={(r) => open(r.id)}
          emptyText={t('history.none')}
        />
      )}
      <AppText variant="caption" color="textMuted">
        {career ? t('records.careerNote') : t('records.seasonNote')}
      </AppText>
    </>
  );
}
