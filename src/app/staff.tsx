import React from 'react';
import { View } from 'react-native';
import { AppText, Button, Card, EmptyState, FactGrid, Header, Screen, SectionHeader } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import {
  CALENDAR_WEEKS,
  clientLimit,
  fireStaff,
  hireBlocker,
  hireStaff,
  officeBlocker,
  officeUpgradeCost,
  officeUpgradeReputation,
  officeUpkeep,
  severanceOf,
  staffSlots,
  upgradeOffice,
  type StaffCandidate,
  type StaffMember,
} from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import { confirmDialog, notify } from '@/utils/dialog';
import { money } from '@/utils/format';

/** Five small bars showing a 1..5 level. */
function LevelBars({ level }: { level: number }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessibilityLabel={t('staff.level', { level })}>
      {[1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={{ width: 10, height: 6, borderRadius: 2, backgroundColor: i <= level ? theme.colors.accent : theme.colors.track }} />
      ))}
    </View>
  );
}

function PersonCard({ m, action, note, compact }: { m: StaffMember; action?: React.ReactNode; note?: React.ReactNode; compact?: boolean }) {
  const theme = useTheme();
  return (
    <Card padding="lg" style={{ gap: theme.spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {m.name}
          </AppText>
          <AppText variant="label" color="textSecondary">
            {t(`staff.role.${m.role}`)} · {t('staff.level', { level: m.level })}
          </AppText>
        </View>
        <LevelBars level={m.level} />
      </View>
      {compact ? null : (
        <AppText variant="caption" color="textMuted">
          {t(`staff.role.${m.role}.desc`)}
        </AppText>
      )}
      {note || action ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
          <View style={{ flex: 1 }}>{note}</View>
          {action}
        </View>
      ) : null}
    </Card>
  );
}

export default function StaffScreen() {
  const game = useWorld();
  const theme = useTheme();
  const act = useGame((s) => s.act);
  const a = game.agencies[game.playerAgencyId];
  const employee = !!a.parentId;
  const market = (game.staffMarket ?? []).slice().sort((x, y) => x.role.localeCompare(y.role) || y.level - x.level);
  const absWeek = game.date.season * CALENDAR_WEEKS + game.date.week;
  const nextCost = officeUpgradeCost(a);
  const nextRep = officeUpgradeReputation(a);
  const officeErr = officeBlocker(game);
  const payroll = a.staff.reduce((s, m) => s + m.weeklySalary, 0);

  const run = (fn: Parameters<typeof act>[0], ok?: string) => {
    const r = act(fn);
    if (!r.ok) notify(t(r.error));
    else if (ok) notify(ok);
  };

  const hire = (c: StaffCandidate) =>
    confirmDialog(t('staff.confirmHire', { name: c.name, role: t(`staff.role.${c.role}`), fee: money(c.fee), salary: money(c.weeklySalary * CALENDAR_WEEKS) }), () =>
      run((g) => hireStaff(g, c.id)),
    );
  const fire = (m: StaffMember) =>
    confirmDialog(t('staff.confirmFire', { name: m.name, amount: money(severanceOf(m)) }), () => run((g) => fireStaff(g, m.id)));
  const upgrade = () =>
    confirmDialog(t('office.confirmUpgrade', { level: a.officeLevel + 1, cost: money(nextCost ?? 0) }), () =>
      run((g) => upgradeOffice(g), t('office.upgraded', { level: a.officeLevel + 1 })),
    );

  return (
    <Screen>
      <Header />
      <AppText variant="title">{t('staff.title')}</AppText>
      <AppText variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.md }}>
        {employee ? t('staff.employeeNote', { agency: a.name }) : t('staff.subtitle', { used: a.staff.length, slots: staffSlots(a) })}
      </AppText>

      {employee ? null : (
        <>
          <Card padding="lg" style={{ gap: theme.spacing.md }}>
            <FactGrid
              columns={2}
              items={[
                [t('office.level'), t('office.levelN', { level: a.officeLevel })],
                [t('agency.clientLimit'), `${a.clients.length}/${clientLimit(a)}`],
                [t('staff.slots'), `${a.staff.length}/${staffSlots(a)}`],
                [t('office.upkeep'), `${money(officeUpkeep(a) * CALENDAR_WEEKS)}/${t('common.yearShort')}`],
                [t('staff.payroll'), `${money(payroll * CALENDAR_WEEKS)}/${t('common.yearShort')}`],
                [t('agency.cash'), money(a.cash)],
              ]}
            />
            {nextCost != null ? (
              <>
                <AppText variant="label" color="textSecondary">
                  {t('office.next', { level: a.officeLevel + 1, cost: money(nextCost), rep: nextRep ?? 0 })}
                </AppText>
                {officeErr ? (
                  <AppText variant="label" color="negative">
                    {t(officeErr, { rep: nextRep ?? 0, cost: money(nextCost) })}
                  </AppText>
                ) : null}
                <Button label={t('office.upgrade', { level: a.officeLevel + 1 })} disabled={!!officeErr} onPress={upgrade} />
              </>
            ) : (
              <AppText variant="label" color="textSecondary">
                {t('office.max')}
              </AppText>
            )}
          </Card>

          <SectionHeader title={t('staff.yours', { count: a.staff.length })} />
          {a.staff.length === 0 ? (
            <EmptyState text={t('staff.none')} />
          ) : (
            <View style={{ gap: theme.spacing.sm }}>
              {a.staff.map((m) => (
                <PersonCard
                  key={m.id}
                  m={m}
                  note={
                    <AppText variant="label" tabular>
                      {money(m.weeklySalary * CALENDAR_WEEKS)}/{t('common.yearShort')}
                    </AppText>
                  }
                  action={<Button size="sm" variant="secondary" label={t('staff.fire')} onPress={() => fire(m)} />}
                />
              ))}
            </View>
          )}
        </>
      )}

      <SectionHeader title={t('staff.market', { count: market.length })} />
      {market.length === 0 ? (
        <EmptyState text={t('staff.marketEmpty')} />
      ) : (
        <View style={{ gap: theme.spacing.sm }}>
          <Card padding="lg" style={{ gap: theme.spacing.xs }}>
            {(['scout', 'lawyer', 'pr', 'finance', 'assistant'] as const).map((role) => (
              <AppText key={role} variant="cell" color="textSecondary">
                <AppText variant="cellStrong" color="text">
                  {t(`staff.role.${role}`)}
                </AppText>
                {' — '}
                {t(`staff.role.${role}.desc`)}
              </AppText>
            ))}
          </Card>
          {market.map((c) => {
            const err = employee ? null : hireBlocker(game, c);
            return (
              <PersonCard
                key={c.id}
                m={c}
                compact
                note={
                  <>
                    <AppText variant="label" tabular>
                      {t('staff.terms', { salary: money(c.weeklySalary * CALENDAR_WEEKS), fee: money(c.fee), weeks: Math.max(1, c.expires - absWeek + 1) })}
                    </AppText>
                    {err ? (
                      <AppText variant="caption" color="negative">
                        {t(err, { rep: c.minReputation })}
                      </AppText>
                    ) : null}
                  </>
                }
                action={employee ? undefined : <Button size="sm" label={t('staff.hire')} disabled={!!err} onPress={() => hire(c)} />}
              />
            );
          })}
        </View>
      )}
    </Screen>
  );
}
