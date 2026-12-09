import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Card, Divider, EmptyState, FilterPills, PlayerRow, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { clientLimit, contractEndSeason } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { clientsOf, clientSubtitle, fullName, initials, teamLabel } from '@/state/selectors';

type Filter = 'all' | 'pro' | 'prospects' | 'expiring';

export default function Clients() {
  const game = useWorld();
  const theme = useTheme();
  const [filter, setFilter] = useState<Filter>('all');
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
      <AppText variant="display">{t('clients.title')}</AppText>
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
    </Screen>
  );
}
