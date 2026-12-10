import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AppText, EmptyState, Header, InboxItem, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { seasonLabel } from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import { inboxDisplay, inboxTarget } from '@/state/selectors';

export default function InboxScreen() {
  const game = useWorld();
  const theme = useTheme();
  const markRead = useGame((s) => s.markRead);
  return (
    <Screen>
      <Header />
      <AppText variant="display" style={{ marginBottom: theme.spacing.lg }}>
        {t('inbox.title')}
      </AppText>
      <View style={{ gap: theme.spacing.md }}>
        {game.inbox.length ? (
          game.inbox.map((m) => {
            const d = inboxDisplay(m);
            return (
              <View key={m.id}>
                <AppText variant="caption" color="textMuted" style={{ marginBottom: theme.spacing.xs }}>
                  {seasonLabel(m.season)} · {t('common.week', { week: m.week })}
                </AppText>
                <InboxItem
                  icon={d.icon}
                  tone={d.tone}
                  title={d.title}
                  subtitle={d.subtitle}
                  unread={!m.read}
                  onPress={() => {
                    markRead(m.id);
                    const to = inboxTarget(game, m);
                    if (to !== '/inbox') router.push(to as never);
                  }}
                />
              </View>
            );
          })
        ) : (
          <EmptyState text={t('inbox.empty')} />
        )}
      </View>
    </Screen>
  );
}
