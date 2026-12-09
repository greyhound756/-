import React from 'react';
import { View } from 'react-native';
import { AppText, Card, Divider, EmptyState, Header, Screen, SectionHeader } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { seasonLabel } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { newsText } from '@/state/selectors';

export default function News() {
  const game = useWorld();
  const theme = useTheme();
  const champs = game.history.slice().reverse();
  return (
    <Screen>
      <Header />
      <AppText variant="display">{t('news.title')}</AppText>
      {champs.length ? (
        <>
          <SectionHeader title={t('league.champions')} />
          <Card padding="lg" style={{ paddingVertical: theme.spacing.xs }}>
            {champs.map((h, i) => (
              <View key={h.season}>
                {i > 0 ? <Divider /> : null}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: theme.spacing.md }}>
                  <AppText variant="label" color="textSecondary">
                    {seasonLabel(h.season)}
                  </AppText>
                  <AppText variant="labelStrong">{h.championId ? `${game.clubs[h.championId].city} ${game.clubs[h.championId].name}` : '—'}</AppText>
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}
      <SectionHeader title={t('league.news')} />
      <Card padding="lg" style={{ paddingVertical: theme.spacing.xs }}>
        {game.news.length ? (
          game.news.slice(0, 80).map((n, i) => (
            <View key={n.id}>
              {i > 0 ? <Divider /> : null}
              <View style={{ paddingVertical: theme.spacing.md }}>
                <AppText variant="caption" color="textMuted">
                  {seasonLabel(n.season)} · {t('common.week', { week: n.week })}
                </AppText>
                <AppText variant="body">{newsText(n)}</AppText>
              </View>
            </View>
          ))
        ) : (
          <EmptyState text={t('common.empty')} />
        )}
      </Card>
    </Screen>
  );
}
