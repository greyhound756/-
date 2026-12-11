import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowRight, Handshake } from 'lucide-react-native';
import {
  ActionSheet,
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  InboxItem,
  PlayerRow,
  Screen,
  SectionHeader,
} from '@/ui/components';
import { makeStyles, useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { clientLimit, pendingEvents, phaseForWeek, type Phase } from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import { clientsOf, clientSubtitle, fullName, inboxDisplay, inboxTarget, initials, negotiationTitle, negWeeksLeft, openClientNegotiations, storyDeadline, storyIcon, storyTitle } from '@/state/selectors';
import { money } from '@/utils/format';

const INBOX_PREVIEW = 2;
const CLIENT_PREVIEW = 5;

export default function Hub() {
  const game = useWorld();
  const theme = useTheme();
  const s = useStyles();
  const nextWeek = useGame((st) => st.nextWeek);
  const simulate = useGame((st) => st.simulate);
  const busy = useGame((st) => st.busy);
  const markRead = useGame((st) => st.markRead);
  const paused = useGame((st) => st.pausedForEvent);
  const [sheet, setSheet] = useState(false);

  const agency = game.agencies[game.playerAgencyId];
  const clients = clientsOf(game).sort((a, b) => b.ovr - a.ovr);
  const decisions = pendingEvents(game);
  const talks = openClientNegotiations(game);
  const inbox = game.inbox.filter((m) => !(m.eventId && decisions.some((e) => e.id === m.eventId)) && !(m.negotiationId && talks.some((n) => n.id === m.negotiationId)));
  const preview = useMemo(
    () => [...inbox.filter((m) => !m.read), ...inbox.filter((m) => m.read)].slice(0, INBOX_PREVIEW),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inbox, inbox.length, game.date.week],
  );

  const nextPhase = (() => {
    const order: Phase[] = ['preseason', 'regular', 'tradeDeadline', 'playoffs', 'draft', 'offseason', 'freeAgency'];
    const current = phaseForWeek(game.date.week);
    for (let i = 1; i <= 52; i++) {
      const p = phaseForWeek(((game.date.week - 1 + i) % 52) + 1);
      if (p !== current) return p;
    }
    return order[0];
  })();

  return (
    <Screen withTabBar>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <AppText variant="label" color="textSecondary" numberOfLines={1}>
            {agency.name}
          </AppText>
          <AppText variant="display">{t('common.week', { week: game.date.week })}</AppText>
        </View>
        <Pressable onPress={() => router.push('/settings')} accessibilityLabel={t('settings.title')}>
          <Avatar initials={initials({ firstName: agency.ownerName.split(' ')[0] ?? '', lastName: agency.ownerName.split(' ').slice(-1)[0] ?? '' })} size="md" tone="outline" />
        </Pressable>
      </View>

      <Card tone="hero" padding="xl" radius="xxl" style={s.hero}>
        <View style={s.heroStats}>
          <HeroStat label={t('hub.balance')} value={money(agency.cash)} />
          <HeroStat label={t('hub.reputation')} value={String(Math.round(agency.reputation))} />
          <HeroStat label={t('hub.clients')} value={`${agency.clients.length}/${clientLimit(agency)}`} />
        </View>
        <Button
          label={t('hub.nextWeek')}
          icon={<ArrowRight size={theme.sizes.iconSm} color={theme.colors.onAccent} strokeWidth={2.6} />}
          onPress={nextWeek}
          onLongPress={() => setSheet(true)}
          delayLongPress={350}
          loading={busy}
        />
      </Card>

      {decisions.length ? (
        <>
          <SectionHeader title={t('story.decisions')} action={t('story.decisionsCount', { count: decisions.length })} />
          {paused ? (
            <View style={{ alignSelf: 'flex-start', marginBottom: theme.spacing.md }}>
              <Badge label={t('story.pausedForEvent')} />
            </View>
          ) : null}
          <View style={{ gap: theme.spacing.md }}>
            {decisions.map((ev) => (
              <InboxItem
                key={ev.id}
                icon={storyIcon(ev.category)}
                tone="red"
                title={storyTitle(ev)}
                subtitle={`${t(`story.category.${ev.category}`)} · ${storyDeadline(game, ev)}`}
                unread
                onPress={() => router.push(`/event/${ev.id}`)}
              />
            ))}
          </View>
        </>
      ) : null}

      {talks.length ? (
        <>
          <SectionHeader title={t('hub.negotiations')} action={String(talks.length)} />
          <View style={{ gap: theme.spacing.md }}>
            {talks.map((n) => {
              const left = negWeeksLeft(game, n);
              return (
                <InboxItem
                  key={n.id}
                  icon={Handshake}
                  tone="blue"
                  title={negotiationTitle(game, n)}
                  subtitle={`${t('neg.round', { round: n.round, max: n.maxRounds })} · ${left <= 1 ? t('neg.expiresSoon') : t('neg.expires', { weeks: left })}`}
                  unread={n.round === 1}
                  onPress={() => router.push(`/negotiation/${n.id}`)}
                />
              );
            })}
          </View>
        </>
      ) : null}

      <SectionHeader title={t('hub.inbox')} action={inbox.length ? t('common.all', { count: inbox.length }) : undefined} onAction={() => router.push('/inbox')} />
      {preview.length ? (
        <View style={{ gap: theme.spacing.md }}>
          {preview.map((m) => {
            const d = inboxDisplay(m);
            return (
              <InboxItem
                key={m.id}
                icon={d.icon}
                tone={d.tone}
                title={d.title}
                subtitle={d.subtitle}
                unread={!m.read}
                onPress={() => {
                  markRead(m.id);
                  router.push(inboxTarget(game, m) as never);
                }}
              />
            );
          })}
        </View>
      ) : (
        <EmptyState text={t('hub.noInbox')} />
      )}

      <SectionHeader title={t('hub.clientList')} action={t('common.all', { count: clients.length })} onAction={() => router.push('/clients')} />
      <Card padding="lg" style={{ paddingVertical: theme.spacing.xs }}>
        {clients.length ? (
          clients.slice(0, CLIENT_PREVIEW).map((p, i) => {
            const sub = clientSubtitle(p);
            return (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <PlayerRow
                  initials={initials(p)}
                  name={fullName(p)}
                  subtitle={sub.text}
                  subtitleTone={sub.negative ? 'negative' : 'secondary'}
                  rating={p.ovr}
                  onPress={() => router.push(`/client/${p.id}`)}
                />
              </View>
            );
          })
        ) : (
          <EmptyState text={t('hub.noClients')} />
        )}
      </Card>

      <ActionSheet
        visible={sheet}
        title={t('hub.simTo')}
        cancelLabel={t('common.cancel')}
        onClose={() => setSheet(false)}
        actions={[
          { label: t('hub.simToNextPhase', { phase: t(`phase.${nextPhase}`) }), onPress: () => simulate({ kind: 'phase', phase: nextPhase }) },
          { label: t('hub.simToEndSeason'), onPress: () => simulate({ kind: 'weeks', weeks: 53 - game.date.week }) },
          { label: t('hub.simSeasons', { count: 3 }), onPress: () => simulate({ kind: 'seasons', seasons: 3 }) },
          { label: t('hub.simSeasons', { count: 10 }), onPress: () => simulate({ kind: 'seasons', seasons: 10 }) },
        ]}
      />
    </Screen>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <AppText variant="label" color="onHeroMuted">
        {label}
      </AppText>
      <AppText variant="stat" color="onHero" tabular numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: t.spacing.lg, gap: t.spacing.md },
  hero: { gap: t.spacing.xl },
  heroStats: { flexDirection: 'row' },
}));
