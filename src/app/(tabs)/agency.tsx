import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Briefcase, Building2, FolderOpen, History, Inbox, Newspaper, Settings as SettingsIcon, Users, Wallet } from 'lucide-react-native';
import { AppText, Card, Divider, KeyValueRow, ProgressBar, Screen, SectionHeader, SettingRow } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { agencyStandings, CALENDAR_WEEKS, CAREER, careerOf, clientLimit, kindOf, seasonFinances, seasonLabel, staffSlots } from '@/engine';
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
  const salary = fin.salary ?? 0;
  const other = (fin.expense ?? 0) + (fin.payout ?? 0) + (fin.bonus ?? 0) + (fin.other ?? 0);
  const net = income + salary + office + staff + other;
  const career = careerOf(game);
  const employee = career.mode === 'employee';
  const brand = agency.parentId ? game.agencies[agency.parentId] : agency;
  const rankings = agencyStandings(game);
  const myRank = rankings.findIndex((r) => r.mine) + 1;

  return (
    <Screen withTabBar>
      <AppText variant="label" color="textSecondary">
        {employee ? t('agency.deskOf', { name: agency.ownerName, role: t(`career.role.${career.role}`) }) : agency.ownerName} · {t(`agencyKind.${kindOf(brand)}`)}
      </AppText>
      <AppText variant="display" numberOfLines={1} adjustsFontSizeToFit>
        {agency.name}
      </AppText>

      <Card tone="hero" padding="xl" radius="xxl" style={{ marginTop: theme.spacing.lg }}>
        <View style={{ flexDirection: 'row' }}>
          {[
            [t(employee ? 'career.savings' : 'agency.cash'), money(agency.cash)],
            [t(employee ? 'agency.personalRep' : 'agency.reputation'), String(Math.round(agency.reputation))],
            employee ? [t('career.share'), pct(career.share)] : [t('agency.commission'), pct(agency.commissionRate)],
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
          {employee ? t('agency.brandRep', { rep: Math.round(brand.reputation) }) : t('agency.office', { level: agency.officeLevel })} · {t('agency.clientLimit')} {agency.clients.length}/
          {clientLimit(agency)}
        </AppText>
      </Card>

      <SectionHeader title={`${t('agency.finances')} · ${seasonLabel(game.date.season)}`} action={t('agency.details')} onAction={() => router.push('/finances')} />
      <Card padding="xl">
        <KeyValueRow label={t(employee ? 'agency.incomeShare' : 'agency.income')} value={money(income)} tone="positive" />
        {employee ? (
          <KeyValueRow label={t('ledger.salary')} value={money(salary)} tone="positive" />
        ) : (
          <>
            <KeyValueRow label={t('agency.officeCost')} value={money(office)} />
            <KeyValueRow label={t('agency.staffCost')} value={money(staff)} />
          </>
        )}
        {other ? <KeyValueRow label={t('agency.otherCost')} value={money(other)} /> : null}
        <Divider />
        <KeyValueRow label={t('agency.net')} value={money(net)} tone={net >= 0 ? 'positive' : 'negative'} />
      </Card>

      <SectionHeader title={t('career.title')} action={t('agency.details')} onAction={() => router.push('/career')} />
      <Card padding="xl" style={{ gap: theme.spacing.sm }}>
        {employee && career.target ? (
          <>
            <KeyValueRow label={t('career.trust')} value={`${Math.round(career.standing)}/100`} />
            <ProgressBar value={career.standing / 100} color={career.standing >= CAREER.promoteAt ? theme.colors.positive : career.standing < 35 ? theme.colors.negative : theme.colors.accent} />
            <KeyValueRow label={t('career.targetCommission')} value={`${money(career.gross[game.date.season] ?? 0)} / ${money(career.target.commission)}`} />
          </>
        ) : (
          <KeyValueRow label={t('career.roleLabel')} value={t('career.owner')} />
        )}
        <KeyValueRow label={t('career.offersShort')} value={String(career.offers.length)} tone={career.offers.length ? 'positive' : undefined} />
      </Card>

      {employee ? null : (
        <>
          <SectionHeader title={`${t('agency.staff')} · ${agency.staff.length}/${staffSlots(agency)}`} action={t('staff.manage')} onAction={() => router.push('/staff')} />
          <Card padding="xl" style={{ paddingVertical: agency.staff.length ? theme.spacing.xs : undefined }}>
            {agency.staff.length === 0 ? (
              <AppText variant="label" color="textSecondary">
                {t('agency.noStaff')}
              </AppText>
            ) : (
              agency.staff.map((m, i) => (
                <View key={m.id}>
                  {i > 0 ? <Divider /> : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing.md, gap: theme.spacing.md }}>
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {m.name}
                      </AppText>
                      <AppText variant="label" color="textSecondary">
                        {t(`staff.role.${m.role}`)} · {t('staff.level', { level: m.level })}
                      </AppText>
                    </View>
                    <AppText variant="label" color="textSecondary" tabular>
                      {money(m.weeklySalary * CALENDAR_WEEKS)}
                    </AppText>
                  </View>
                </View>
              ))
            )}
          </Card>
        </>
      )}

      <SectionHeader title={`${t('agency.rankings')} · #${myRank}`} action={t('common.all', { count: rankings.length })} onAction={() => router.push('/rivals')} />
      <Card padding="lg" style={{ paddingVertical: theme.spacing.xs }}>
        {rankings.slice(0, 8).map(({ agency: a, clients, mine }, i) => (
          <View key={a.id}>
            {i > 0 ? <Divider /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing.md, gap: theme.spacing.md }}>
              <AppText variant="labelStrong" color="textSecondary" style={{ width: 22 }} tabular>
                {i + 1}
              </AppText>
              <AppText variant="bodyStrong" style={{ flex: 1 }} color={mine ? 'accent' : 'text'} numberOfLines={1}>
                {a.name}
              </AppText>
              <AppText variant="label" color="textSecondary">
                {t('agency.clientsShort', { count: clients })}
              </AppText>
            </View>
          </View>
        ))}
      </Card>

      <Card padding="lg" style={{ marginTop: theme.spacing.xl, paddingVertical: theme.spacing.xs }}>
        <SettingRow icon={Briefcase} title={t('career.title')} onPress={() => router.push('/career')} />
        <Divider />
        {employee ? null : (
          <>
            <SettingRow icon={Building2} title={t('staff.title')} onPress={() => router.push('/staff')} />
            <Divider />
          </>
        )}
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
