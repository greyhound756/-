import React from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText, Card, Chip, Divider, EmptyState, Header, KeyValueRow, PlayerRow, Screen, SectionHeader } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { capFor, capHit, clubPayrollOf, contractEndSeason, seasonLabel, type Player } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { fullName, initials } from '@/state/selectors';
import { money } from '@/utils/format';

export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = useWorld();
  const theme = useTheme();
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
  const order = { C: 0, LW: 1, RW: 2, D: 3, G: 4 };
  const sortPlayers = (ids: string[]) =>
    ids.map((pid) => game.players[pid]).filter(Boolean).sort((a, b) => order[a.pos] - order[b.pos] || b.ovr - a.ovr);
  const sub = (p: Player) =>
    `${p.pos} · ${p.age} · ${p.contract ? `${money(capHit(p.contract))} → ${seasonLabel(contractEndSeason(p.contract))}` : '—'}${p.injury ? ' · ' + t('hub.injured') : ''}`;
  const list = (players: Player[]) => (
    <Card padding="lg" style={{ paddingVertical: theme.spacing.xs }}>
      {players.map((p, i) => (
        <View key={p.id}>
          {i > 0 ? <Divider /> : null}
          <PlayerRow initials={initials(p)} name={fullName(p)} subtitle={sub(p)} rating={p.ovr} onPress={() => router.push(`/client/${p.id}`)} />
        </View>
      ))}
    </Card>
  );
  return (
    <Screen>
      <Header />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <View style={{ width: 14, height: 44, borderRadius: 4, backgroundColor: club.colors[0] }} />
        <View style={{ flex: 1 }}>
          <AppText variant="display" numberOfLines={1} adjustsFontSizeToFit>
            {club.city} {club.name}
          </AppText>
          <AppText variant="label" color="textSecondary">
            {t('club.record', { w: row.w, l: row.l, otl: row.otl, pts: row.pts })}
          </AppText>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.lg }}>
        <Chip label={`${t('league.capSpace')}: ${money(cap - payroll, 1)}`} />
        <Chip label={t(`league.strategy.${club.strategy}`)} />
        <Chip label={t('club.gm', { name: `${gm.firstName.charAt(0)}. ${gm.lastName}` })} />
      </View>
      <Card padding="xl" style={{ marginTop: theme.spacing.lg }}>
        <KeyValueRow label={t('league.payroll')} value={money(payroll)} />
        <KeyValueRow label={t('league.capSpace')} value={money(cap - payroll)} tone={cap - payroll >= 0 ? 'positive' : 'negative'} />
      </Card>
      <SectionHeader title={`${t('club.roster')} · ${club.roster.length}`} />
      {list(sortPlayers(club.roster))}
      <SectionHeader title={`${t('club.farm')} · ${club.farm.length}`} />
      {list(sortPlayers(club.farm))}
    </Screen>
  );
}
