import React from 'react';
import { router } from 'expo-router';
import { AppText, DataTable, Header, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { agencyStandings, capHit, kindOf, type Agency } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { fullName } from '@/state/selectors';
import { money } from '@/utils/format';

export default function Rivals() {
  const game = useWorld();
  const theme = useTheme();
  const rows = agencyStandings(game);
  const agencies = rows.map((r) => r.agency);
  const mine = new Set(rows.filter((r) => r.mine).map((r) => r.agency.id));
  const desk = game.agencies[game.playerAgencyId];
  // The player's desk counts toward the employer.
  const ids = (a: Agency) => (desk.parentId === a.id ? a.clients.concat(desk.clients) : a.clients);
  const players = (a: Agency) => ids(a).map((id) => game.players[id]).filter(Boolean);
  const book = (a: Agency) => players(a).reduce((s, p) => s + (p.contract ? capHit(p.contract) : 0), 0);
  const star = (a: Agency) => players(a).sort((x, y) => y.ovr - x.ovr)[0];
  const pros = (a: Agency) => players(a).filter((p) => p.level === 'main').length;
  return (
    <Screen>
      <Header />
      <AppText variant="title">{t('rivals.title')}</AppText>
      <AppText variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.md }}>
        {t('rivals.subtitle', { count: agencies.length })}
      </AppText>
      <DataTable<Agency>
        rows={agencies}
        rowKey={(a) => a.id}
        ranked
        first={{ key: 'name', label: t('rivals.agency'), width: 0, sort: (a) => a.name, text: (a) => (mine.has(a.id) ? `${a.name} ★` : a.name) }}
        columns={[
          { key: 'rep', label: t('agency.reputation'), width: 46, sort: (a) => a.reputation, text: (a) => String(Math.round(a.reputation)), strong: true },
          { key: 'kind', label: t('rivals.kind'), width: 124, align: 'left', sort: (a) => kindOf(a), text: (a) => t(`agencyKind.${kindOf(a)}`) },
          { key: 'cl', label: t('hub.clients'), width: 50, sort: (a) => ids(a).length, text: (a) => String(ids(a).length) },
          { key: 'pro', label: t('rivals.pros'), width: 40, sort: pros, text: (a) => String(pros(a)) },
          { key: 'book', label: t('rivals.book'), width: 70, sort: book, text: (a) => money(book(a), 1) },
          { key: 'boss', label: t('rivals.boss'), width: 128, align: 'left', sort: (a) => a.ownerName, text: (a) => a.ownerName },
          { key: 'star', label: t('rivals.star'), width: 128, align: 'left', sort: (a) => star(a)?.ovr ?? 0, text: (a) => (star(a) ? `${fullName(star(a))} ${star(a).ovr}` : '—') },
        ]}
        initialSort={{ key: 'rep', dir: 'desc' }}
        highlight={(a) => mine.has(a.id)}
        onRowPress={(a) => {
          const s = star(a);
          if (s) router.push(`/client/${s.id}`);
        }}
      />
    </Screen>
  );
}
