import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { FolderOpen, History, Inbox, Newspaper, Settings as SettingsIcon, Users, Wallet } from 'lucide-react-native';
import { AppText, Card, Divider, KeyValueRow, Screen, SectionHeader, SettingRow } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { clientLimit, seasonFinances, seasonLabel } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { money, pct } from '@/utils/format';

export default function Agency() {
  const game = useWorld();
  const theme = useTheme();
  const agency = game.agencies[game.playerAgencyId];
  const fin = seasonFinances(agency, game.date.season);
  const income = fin.commission ?? 0;
  const office = fin.office ?? 0;
  const staff = fin.staff ?? 0;
  const net = income + office + staff;
  const rankings = Object.values(game.agencies)
    .map((a) => ({ a, score: a.reputation + a.clients.length * 0.5 }))
    .sort((x, y) => y.score - x.score);
  const myRank = rankings.findIndex((r) => r.a.id === agency.id) + 1;

  return (
    <Screen withTabBar>
      <AppText variant="label" color="textSecondary">
        {agency.ownerName}
      </AppText>
      <AppText variant="display" numberOfLines={1} adjustsFontSizeToFit>
        {agency.name}
      </AppText>

      <Card tone="hero" padding="xl" radius="xxl" style={{ marginTop: theme.spacing.lg }}>
        <View style={{ flexDirection: 'row' }}>
          {[
            [t('agency.cash'), money(agency.cash)],
            [t('agency.reputation'), String(Math.round(agency.reputation))],
            [t('agency.commission'), pct(agency.commissionRate)],
          ].map(([label, value]) => (
            <View key={label} style={{ flex: 1 }}>
              <AppText variant="label" color="onHeroMuted">
                {label}
              </AppText>
              <AppText variant="stat" color="onHero" tabular>
                {value}
              </AppText>
            </View>
          ))}
        </View>
        <AppText variant="label" color="onHeroMuted" style={{ marginTop: theme.spacing.md }}>
          {t('agency.office', { level: agency.officeLevel })} · {t('agency.clientLimit')} {agency.clients.length}/{clientLimit(agency)}
        </AppText>
      </Card>

      <SectionHeader title={`${t('agency.finances')} · ${seasonLabel(game.date.season)}`} action={t('agency.details')} onAction={() => router.push('/finances')} />
      <Card padding="xl">
        <KeyValueRow label={t('agency.income')} value={money(income)} tone="positive" />
        <KeyValueRow label={t('agency.officeCost')} value={money(office)} />
        <KeyValueRow label={t('agency.staffCost')} value={money(staff)} />
        <Divider />
        <KeyValueRow label={t('agency.net')} value={money(net)} tone={net >= 0 ? 'positive' : 'negative'} />
      </Card>

      <SectionHeader title={t('agency.staff')} />
      <Card padding="xl">
        <AppText variant="label" color="textSecondary">
          {t('agency.noStaff')}
        </AppText>
      </Card>

      <SectionHeader title={`${t('agency.rankings')} · #${myRank}`} action={t('common.all', { count: rankings.length })} onAction={() => router.push('/rivals')} />
      <Card padding="lg" style={{ paddingVertical: theme.spacing.xs }}>
        {rankings.slice(0, 8).map(({ a }, i) => (
          <View key={a.id}>
            {i > 0 ? <Divider /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing.md, gap: theme.spacing.md }}>
              <AppText variant="labelStrong" color="textSecondary" style={{ width: 22 }} tabular>
                {i + 1}
              </AppText>
              <AppText variant="bodyStrong" style={{ flex: 1 }} color={a.isPlayer ? 'accent' : 'text'} numberOfLines={1}>
                {a.name}
              </AppText>
              <AppText variant="label" color="textSecondary">
                {t('agency.clientsShort', { count: a.clients.length })}
              </AppText>
            </View>
          </View>
        ))}
      </Card>

      <Card padding="lg" style={{ marginTop: theme.spacing.xl, paddingVertical: theme.spacing.xs }}>
        <SettingRow icon={Wallet} title={t('finances.title')} onPress={() => router.push('/finances')} />
        <Divider />
        <SettingRow icon={Users} title={t('rivals.title')} onPress={() => router.push('/rivals')} />
        <Divider />
        <SettingRow icon={History} title={t('history.title')} onPress={() => router.push('/history')} />
        <Divider />
        <SettingRow icon={Inbox} title={t('inbox.title')} onPress={() => router.push('/inbox')} />
        <Divider />
        <SettingRow icon={Newspaper} title={t('agency.news')} onPress={() => router.push('/news')} />
        <Divider />
        <SettingRow icon={FolderOpen} title={t('agency.saves')} onPress={() => router.push('/saves')} />
        <Divider />
        <SettingRow icon={SettingsIcon} title={t('agency.settings')} onPress={() => router.push('/settings')} />
      </Card>
    </Screen>
  );
}
