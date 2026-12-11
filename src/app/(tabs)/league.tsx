import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { History } from 'lucide-react-native';
import { AppText, Card, DataTable, EmptyState, FilterPills, Screen, TextField, type Column } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import {
  CALENDAR,
  capFor,
  clubPayrollOf,
  pointsPct,
  seasonLabel,
  sortedStandings,
  type Club,
  type GameState,
  type Player,
  type PlayoffSeries,
  type StandingRow,
} from '@/engine';
import { useWorld } from '@/state/gameStore';
import { fullName } from '@/state/selectors';
import { contractCells, relationTint, fmtSv, goalieLeaders, levelShort, signedNum, skaterLeaders, skaterSeason, type GoalieRow, type SkaterRow } from '@/state/stats';
import { money } from '@/utils/format';

type Tab = 'standings' | 'leaders' | 'players' | 'clubs' | 'playoffs';

export default function League() {
  const game = useWorld();
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('standings');
  return (
    <Screen withTabBar>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <AppText variant="display">{t('league.title')}</AppText>
          <AppText variant="label" color="textSecondary">
            {seasonLabel(game.date.season)} · {t(`phase.${game.date.phase}`)} · {t('league.cap', { amount: money(capFor(game, game.date.season), 1) })}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('history.title')}
          onPress={() => router.push('/history')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.xs,
            paddingHorizontal: theme.spacing.md,
            height: 36,
            borderRadius: theme.radii.pill,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.card,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <History size={16} color={theme.colors.text} />
          <AppText variant="labelStrong">{t('history.title')}</AppText>
        </Pressable>
      </View>
      <View style={{ marginTop: theme.spacing.lg }}>
        <FilterPills
          options={[
            { key: 'standings', label: t('league.standings') },
            { key: 'leaders', label: t('league.leaders') },
            { key: 'players', label: t('league.players') },
            { key: 'clubs', label: t('league.clubs') },
            { key: 'playoffs', label: t('league.playoffs') },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      <View style={{ marginTop: theme.spacing.lg, gap: theme.spacing.md }}>
        {tab === 'standings' ? <Standings game={game} /> : null}
        {tab === 'leaders' ? <Leaders game={game} /> : null}
        {tab === 'players' ? <Players game={game} /> : null}
        {tab === 'clubs' ? <Clubs game={game} /> : null}
        {tab === 'playoffs' ? <Playoffs game={game} /> : null}
      </View>
    </Screen>
  );
}

const yourClubs = (game: GameState): Set<string> =>
  new Set(game.agencies[game.playerAgencyId].clients.map((id) => game.players[id]?.clubId).filter(Boolean) as string[]);

function Standings({ game }: { game: GameState }) {
  const [conf, setConf] = useState<'0' | '1' | 'all'>('0');
  const rows = sortedStandings(game, conf === 'all' ? undefined : (Number(conf) as 0 | 1));
  const mine = yourClubs(game);
  const num = (key: string, label: string, get: (r: StandingRow) => number, width = 34, strong = false): Column<StandingRow> => ({
    key,
    label,
    width,
    sort: get,
    text: (r) => String(get(r)),
    strong,
  });
  return (
    <>
      <FilterPills
        options={[
          { key: '0', label: t('league.east') },
          { key: '1', label: t('league.west') },
          { key: 'all', label: t('league.overall') },
        ]}
        value={conf}
        onChange={setConf}
      />
      <DataTable
        rows={rows}
        rowKey={(r) => r.clubId}
        ranked
        first={{ key: 'club', label: t('league.team'), width: 0, sort: (r) => game.clubs[r.clubId].city, text: (r) => game.clubs[r.clubId].city }}
        columns={[
          num('pts', t('league.pts'), (r) => r.pts, 38, true),
          num('gp', t('league.gp'), (r) => r.gp),
          num('w', t('league.w'), (r) => r.w),
          num('l', t('league.l'), (r) => r.l),
          num('otl', t('league.otl'), (r) => r.otl),
          num('gf', t('league.gf'), (r) => r.gf, 38),
          num('ga', t('league.ga'), (r) => r.ga, 38),
          { key: 'diff', label: t('league.diff'), width: 42, sort: (r) => r.gf - r.ga, text: (r) => signedNum(r.gf - r.ga) },
          { key: 'pct', label: t('league.pct'), width: 48, sort: (r) => pointsPct(r), text: (r) => pointsPct(r).toFixed(3).replace(/^0/, '') },
        ]}
        initialSort={{ key: 'pts', dir: 'desc' }}
        highlight={(r) => mine.has(r.clubId)}
        onRowPress={(r) => router.push(`/club/${r.clubId}`)}
      />
      <Legend text={t('league.playoffLine', { count: 8 })} />
    </>
  );
}

function Legend({ text }: { text: string }) {
  return (
    <AppText variant="caption" color="textMuted">
      {text}
    </AppText>
  );
}

type LeaderKind = 'skaters' | 'goalies' | 'rookies' | 'defense';

function Leaders({ game }: { game: GameState }) {
  const [kind, setKind] = useState<LeaderKind>('skaters');
  const season = game.date.season;
  const skaters = useMemo(() => skaterLeaders(game, season), [game, season]);
  const rows =
    kind === 'rookies' ? skaters.filter((r) => r.p.proSeasons <= 1) : kind === 'defense' ? skaters.filter((r) => r.p.pos === 'D') : skaters;
  const goalies = useMemo(() => goalieLeaders(game, season, 3), [game, season]);
  const mine = (p: Player) => p.agencyId === game.playerAgencyId;
  const first: Column<{ p: Player }> = { key: 'name', label: t('league.player'), width: 0, sort: (r) => r.p.lastName, text: (r) => fullName(r.p) };
  const team = (p: Player) => (p.clubId ? game.clubs[p.clubId].abbr : '—');
  return (
    <>
      <FilterPills
        options={[
          { key: 'skaters', label: t('leaders.skaters') },
          { key: 'defense', label: t('leaders.defense') },
          { key: 'rookies', label: t('leaders.rookies') },
          { key: 'goalies', label: t('leaders.goalies') },
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'goalies' ? (
        <DataTable<GoalieRow>
          rows={goalies}
          rowKey={(r) => r.p.id}
          ranked
          first={first as Column<GoalieRow>}
          columns={[
            { key: 'team', label: t('league.teamShort'), width: 44, align: 'left', text: (r) => team(r.p) },
            { key: 'gp', label: t('league.gp'), width: 34, sort: (r) => r.gp, text: (r) => String(r.gp) },
            { key: 'w', label: t('league.w'), width: 34, sort: (r) => r.w, text: (r) => String(r.w), strong: true },
            { key: 'l', label: t('league.l'), width: 34, sort: (r) => r.l, text: (r) => String(r.l) },
            { key: 'sv', label: t('league.sv'), width: 48, sort: (r) => r.sv, text: (r) => fmtSv(r.sv) },
            { key: 'gaa', label: t('league.gaa'), width: 44, sort: (r) => -r.gaa, text: (r) => r.gaa.toFixed(2) },
            { key: 'so', label: t('league.so'), width: 34, sort: (r) => r.so, text: (r) => String(r.so) },
          ]}
          initialSort={{ key: 'w', dir: 'desc' }}
          highlight={(r) => mine(r.p)}
          onRowPress={(r) => router.push(`/client/${r.p.id}`)}
          pageSize={40}
          moreLabel={(n) => t('table.more', { count: n })}
          emptyText={t('league.noGames')}
        />
      ) : (
        <DataTable<SkaterRow>
          rows={rows}
          rowKey={(r) => r.p.id}
          ranked
          first={first as Column<SkaterRow>}
          columns={[
            { key: 'team', label: t('league.teamShort'), width: 44, align: 'left', text: (r) => team(r.p) },
            { key: 'pos', label: t('league.pos'), width: 34, align: 'center', text: (r) => r.p.pos },
            { key: 'gp', label: t('league.gp'), width: 34, sort: (r) => r.gp, text: (r) => String(r.gp) },
            { key: 'g', label: t('league.g'), width: 34, sort: (r) => r.g, text: (r) => String(r.g) },
            { key: 'a', label: t('league.a'), width: 34, sort: (r) => r.a, text: (r) => String(r.a) },
            { key: 'pts', label: t('league.p'), width: 36, sort: (r) => r.pts, text: (r) => String(r.pts), strong: true },
            { key: 'pm', label: t('league.pm'), width: 40, sort: (r) => r.pm, text: (r) => signedNum(r.pm) },
            { key: 'pim', label: t('league.pim'), width: 38, sort: (r) => r.pim, text: (r) => String(r.pim) },
            { key: 'sog', label: t('league.sog'), width: 40, sort: (r) => r.shots, text: (r) => String(r.shots) },
            { key: 'shp', label: t('league.shPct'), width: 44, sort: (r) => (r.shots ? r.g / r.shots : 0), text: (r) => (r.shots ? `${((r.g / r.shots) * 100).toFixed(1)}` : '—') },
          ]}
          initialSort={{ key: 'pts', dir: 'desc' }}
          highlight={(r) => mine(r.p)}
          onRowPress={(r) => router.push(`/client/${r.p.id}`)}
          pageSize={40}
          moreLabel={(n) => t('table.more', { count: n })}
          emptyText={t('league.noGames')}
        />
      )}
    </>
  );
}

type Pool = 'main' | 'farm' | 'fa' | 'prospects';
type Pos = 'all' | 'F' | 'D' | 'G';

function Players({ game }: { game: GameState }) {
  const [pool, setPool] = useState<Pool>('main');
  const [pos, setPos] = useState<Pos>('all');
  const [query, setQuery] = useState('');
  const season = game.date.season;
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(game.players).filter((p) => {
      if (pool === 'prospects' ? !['junior', 'college', 'euro'].includes(p.level) : p.level !== pool) return false;
      if (pos === 'G' && p.pos !== 'G') return false;
      if (pos === 'D' && p.pos !== 'D') return false;
      if (pos === 'F' && (p.pos === 'G' || p.pos === 'D')) return false;
      return !q || `${p.firstName} ${p.lastName}`.toLowerCase().includes(q);
    });
  }, [game, pool, pos, query]);
  const mine = (p: Player) => p.agencyId === game.playerAgencyId;
  const agency = (p: Player) => (p.agencyId ? (mine(p) ? t('league.you') : game.agencies[p.agencyId]?.name.split(' ')[0] ?? '—') : '—');
  return (
    <>
      <TextField value={query} onChangeText={setQuery} placeholder={t('league.searchPlayers')} />
      <FilterPills
        options={[
          { key: 'main', label: t('level.main') },
          { key: 'farm', label: t('level.farm') },
          { key: 'fa', label: t('level.fa') },
          { key: 'prospects', label: t('league.prospects') },
        ]}
        value={pool}
        onChange={setPool}
      />
      <FilterPills
        options={[
          { key: 'all', label: t('league.allPos') },
          { key: 'F', label: t('league.forwards') },
          { key: 'D', label: t('league.defense') },
          { key: 'G', label: t('league.goalies') },
        ]}
        value={pos}
        onChange={setPos}
      />
      <DataTable<Player>
        rows={rows}
        rowKey={(p) => p.id}
        first={{ key: 'name', label: t('league.player'), width: 0, sort: (p) => p.lastName, text: (p) => fullName(p) }}
        columns={[
          { key: 'pos', label: t('league.pos'), width: 34, align: 'center', sort: (p) => p.pos, text: (p) => p.pos },
          { key: 'age', label: t('league.age'), width: 36, sort: (p) => p.age, text: (p) => String(p.age) },
          { key: 'ovr', label: t('common.ovr'), width: 38, sort: (p) => p.ovr, text: (p) => String(p.ovr), strong: true },
          {
            key: 'team',
            label: t('league.teamShort'),
            width: 64,
            align: 'left',
            sort: (p) => (p.clubId ? game.clubs[p.clubId].abbr : (p.minorTeam ?? '')),
            text: (p) => (p.clubId ? game.clubs[p.clubId].abbr : (p.minorTeam ?? levelShort(p.level))),
          },
          { key: 'pts', label: t('league.p'), width: 34, sort: (p) => skaterSeason(p, season).pts, text: (p) => (p.pos === 'G' ? '—' : String(skaterSeason(p, season).pts)) },
          { key: 'hit', label: t('league.capHit'), width: 74, sort: (p) => contractCells(game, p).hit, text: (p) => (p.contract ? money(contractCells(game, p).hit) : '—') },
          { key: 'exp', label: t('league.exp'), width: 58, sort: (p) => contractCells(game, p).years, text: (p) => contractCells(game, p).exp },
          { key: 'agent', label: t('league.agent'), width: 76, align: 'left', sort: (p) => agency(p), text: (p) => agency(p) },
        ]}
        initialSort={{ key: 'ovr', dir: 'desc' }}
        highlight={mine}
        onRowPress={(p) => router.push(`/client/${p.id}`)}
        pageSize={50}
        moreLabel={(n) => t('table.more', { count: n })}
        emptyText={t('common.empty')}
      />
    </>
  );
}

function Clubs({ game }: { game: GameState }) {
  const season = game.date.season;
  const cap = capFor(game, season);
  const mine = yourClubs(game);
  const rows = game.clubOrder.map((id) => game.clubs[id]);
  const theme = useTheme();
  const roster = (c: Club) => c.roster.map((id) => game.players[id]).filter(Boolean);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
  const space = (c: Club) => cap - clubPayrollOf(game, c.id, season);
  return (
    <DataTable<Club>
      rows={rows}
      rowKey={(c) => c.id}
      first={{ key: 'club', label: t('league.team'), width: 0, sort: (c) => c.city, text: (c) => `${c.city} ${c.name}` }}
      columns={[
        { key: 'pts', label: t('league.pts'), width: 38, sort: (c) => game.league.standings[c.id].pts, text: (c) => String(game.league.standings[c.id].pts), strong: true },
        { key: 'payroll', label: t('league.payroll'), width: 74, sort: (c) => clubPayrollOf(game, c.id, season), text: (c) => money(clubPayrollOf(game, c.id, season), 1) },
        {
          key: 'space',
          label: t('league.capSpace'),
          width: 72,
          sort: space,
          text: (c) => money(space(c), 1),
          tint: (c) => (space(c) < 0 ? theme.colors.negative : theme.colors.positive),
        },
        { key: 'ovr', label: t('league.avgOvr'), width: 52, sort: (c) => avg(roster(c).map((p) => p.ovr)), text: (c) => avg(roster(c).map((p) => p.ovr)).toFixed(1) },
        { key: 'age', label: t('league.avgAge'), width: 52, sort: (c) => avg(roster(c).map((p) => p.age)), text: (c) => avg(roster(c).map((p) => p.age)).toFixed(1) },
        { key: 'strat', label: t('league.strategy'), width: 84, align: 'left', sort: (c) => c.strategy, text: (c) => t(`league.strategy.${c.strategy}`) },
        { key: 'gm', label: t('league.gmCol'), width: 96, align: 'left', sort: (c) => game.gms[c.gmId].lastName, text: (c) => `${game.gms[c.gmId].firstName.charAt(0)}. ${game.gms[c.gmId].lastName}` },
        {
          key: 'rel',
          label: t('league.relation'),
          width: 50,
          sort: (c) => game.gms[c.gmId].relations[game.playerAgencyId] ?? 0,
          text: (c) => signedNum(Math.round(game.gms[c.gmId].relations[game.playerAgencyId] ?? 0)),
          tint: (c) => relationTint(theme.colors, game.gms[c.gmId].relations[game.playerAgencyId] ?? 0),
        },
      ]}
      initialSort={{ key: 'pts', dir: 'desc' }}
      highlight={(c) => mine.has(c.id)}
      onRowPress={(c) => router.push(`/club/${c.id}`)}
    />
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
      <View key={`${s.round}-${s.high}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing.xs + 2 }}>
        <AppText variant="cellStrong" style={{ flex: 1 }} color={s.winner && s.winner !== s.high ? 'textMuted' : 'text'} numberOfLines={1}>
          {h.city}
        </AppText>
        <AppText variant="cellStrong" tabular style={{ width: 56 }} align="center">
          {s.highWins} – {s.lowWins}
        </AppText>
        <AppText variant="cellStrong" style={{ flex: 1 }} align="right" color={s.winner && s.winner !== s.low ? 'textMuted' : 'text'} numberOfLines={1}>
          {l.city}
        </AppText>
      </View>
    );
  };
  return (
    <View style={{ gap: theme.spacing.md }}>
      {rounds.map((r) => (
        <Card key={r} padding="lg">
          <AppText variant="labelStrong" color="textSecondary" style={{ marginBottom: theme.spacing.xs }}>
            {r === 4 ? t('league.final') : t('league.round', { round: r })}
          </AppText>
          {series.filter((s) => s.round === r).map(line)}
        </Card>
      ))}
    </View>
  );
}
