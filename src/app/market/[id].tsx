import React from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card, Divider, EmptyState, Header, Screen } from '@/ui/components';
import { makeStyles, useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { CALENDAR, fileArbitration, type Negotiation } from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import { fullName, initials, negWeeksLeft } from '@/state/selectors';
import { money } from '@/utils/format';
import { confirmDialog, notify } from '@/utils/dialog';

const HISTORY_MAX = 6;

export default function MarketScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = useWorld();
  const theme = useTheme();
  const s = useStyles();
  const act = useGame((st) => st.act);
  const p = game.players[id ?? ''];
  if (!p) {
    return (
      <Screen>
        <Header />
        <EmptyState text={t('client.notFound')} />
      </Screen>
    );
  }

  const mine = game.negotiations.filter((n) => n.playerId === p.id);
  const open = mine.filter((n) => n.status === 'open').sort((a, b) => b.counter.salary - a.counter.salary);
  const past = mine.filter((n) => n.status !== 'open').slice(-HISTORY_MAX).reverse();
  const rights = p.rightsClubId && p.level === 'fa' ? game.clubs[p.rightsClubId] : undefined;
  const w = game.date.week;
  const canArbitrate = !!rights && w >= CALENDAR.freeAgencyWeek && w <= CALENDAR.freeAgencyActiveUntil;

  const onArbitrate = () => {
    if (!rights) return;
    confirmDialog(t('market.arbitrationConfirm', { club: rights.city }), () => {
      const r = act((g) => fileArbitration(g, p.id));
      if (!r.ok) return notify(t(r.error));
      const params = { name: fullName(p), club: rights.city, salary: money(r.value.salary), years: r.value.years };
      notify(
        r.value.awarded ? t('inbox.arbitration.title', params) : t('inbox.arbitrationWalk.title', params),
        r.value.awarded ? t('inbox.arbitration.body', params) : t('inbox.arbitrationWalk.body', params),
      );
    });
  };

  return (
    <Screen>
      <Header />
      <AppText variant="label" color="textSecondary">
        {t('market.title')}
      </AppText>
      <Pressable onPress={() => router.push(`/client/${p.id}`)} style={s.person}>
        <Avatar initials={initials(p)} size="md" tone="hero" />
        <View style={{ flex: 1 }}>
          <AppText variant="title" numberOfLines={1}>
            {fullName(p)}
          </AppText>
          <AppText variant="label" color="textSecondary" numberOfLines={1}>
            {t(`pos.${p.pos}`)} · {p.age} · {t('common.ovr')} {p.ovr}
          </AppText>
        </View>
      </Pressable>

      <Card padding="xl" style={{ gap: theme.spacing.sm }}>
        <AppText variant="heading">{t('market.status')}</AppText>
        <AppText variant="body" color="textSecondary">
          {rights ? t('market.rfa', { club: rights.city }) : p.level === 'fa' ? t('market.ufa') : `${p.clubId ? game.clubs[p.clubId].city : ''}`}
        </AppText>
        {canArbitrate ? (
          <>
            <AppText variant="label" color="textSecondary">
              {t('market.arbitrationDesc', { club: rights!.city })}
            </AppText>
            <Button variant="secondary" size="sm" label={t('market.arbitration')} onPress={onArbitrate} />
          </>
        ) : null}
      </Card>

      <AppText variant="heading" style={s.section}>
        {t('market.offers')}
      </AppText>
      {open.length ? (
        <Card padding="none">
          {open.map((n, i) => (
            <View key={n.id}>
              {i > 0 ? <Divider /> : null}
              <OfferRow n={n} />
            </View>
          ))}
        </Card>
      ) : (
        <Card padding="xl">
          <AppText variant="body" color="textSecondary">
            {t('market.noOffers')}
          </AppText>
        </Card>
      )}

      {past.length ? (
        <>
          <AppText variant="heading" style={s.section}>
            {t('market.history')}
          </AppText>
          <Card padding="none">
            {past.map((n, i) => (
              <View key={n.id}>
                {i > 0 ? <Divider /> : null}
                <OfferRow n={n} />
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function OfferRow({ n }: { n: Negotiation }) {
  const game = useWorld();
  const theme = useTheme();
  const club = game.clubs[n.clubId];
  const open = n.status === 'open';
  const left = negWeeksLeft(game, n);
  const status = open
    ? left <= 1
      ? { label: t('neg.expiresSoon'), tone: 'danger' as const }
      : { label: t('neg.expires', { weeks: left }), tone: 'neutral' as const }
    : { label: t(`neg.result.${n.status}`, { club: club.city }), tone: n.status === 'signed' ? ('positive' as const) : ('neutral' as const) };
  return (
    <Pressable
      onPress={() => router.push(`/negotiation/${n.id}`)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, padding: theme.spacing.lg, opacity: pressed ? 0.7 : 1 })}
    >
      <Avatar initials={club.abbr} size="sm" />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {club.city} {club.name}
        </AppText>
        <AppText variant="label" color="textSecondary" tabular>
          {t(`market.kind.${n.kind}`)} · {t('market.offerRow', { years: n.counter.years, salary: money(n.counter.salary) })}
        </AppText>
      </View>
      <Badge label={status.label} tone={status.tone} />
      <ChevronRight size={theme.sizes.iconSm} color={theme.colors.textMuted} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  person: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, marginTop: t.spacing.xs, marginBottom: t.spacing.lg },
  section: { marginTop: t.spacing.xl, marginBottom: t.spacing.md },
}));
