import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Card, DataTable, FactGrid, FilterPills, Header, ProgressBar, Screen, SectionHeader, TextField } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import {
  acceptOffer,
  CAREER,
  careerOf,
  clientLimit,
  declineOffer,
  followChance,
  fullName,
  goIndependent,
  independenceBlocker,
  kindOf,
  offerWeeksLeft,
  OWN_KINDS,
  seasonLabel,
  type AgencyKind,
  type CareerStint,
  type JobOffer,
  type Player,
} from '@/engine';
import { useGame, useWorld } from '@/state/gameStore';
import { confirmDialog, notify } from '@/utils/dialog';
import { money, pct } from '@/utils/format';

export default function CareerScreen() {
  const game = useWorld();
  const theme = useTheme();
  const act = useGame((s) => s.act);
  const c = careerOf(game);
  const desk = game.agencies[game.playerAgencyId];
  const employer = c.employerId ? game.agencies[c.employerId] : undefined;
  const brand = employer ?? desk;
  const kind = kindOf(brand);
  const season = game.date.season;
  const [name, setName] = useState('');
  const [focus, setFocus] = useState<AgencyKind>('generalist');

  const accept = (o: JobOffer) => {
    const agency = game.agencies[o.agencyId];
    const msg = o.buyout
      ? t('career.confirmBuyout', { agency: agency.name, amount: money(o.buyout) })
      : c.mode === 'employee'
        ? t('career.confirmMove', { agency: agency.name, old: brand.name })
        : t('career.confirmClose', { agency: agency.name });
    confirmDialog(msg, () => {
      const r = act((g) => acceptOffer(g, o.id));
      if (!r.ok) notify(t(r.error));
      else notify(t('career.joinedToast', { agency: agency.name, followed: r.value.followed, stayed: r.value.stayed }));
    }, t('career.acceptTitle'));
  };

  const blocker = independenceBlocker(game, name);
  const found = () =>
    confirmDialog(t('career.confirmFound', { agency: name.trim(), cost: money(CAREER.foundingCost), old: brand.name }), () => {
      const r = act((g) => goIndependent(g, name, focus));
      if (!r.ok) notify(t(r.error));
      else notify(t('career.foundedToast', { agency: name.trim(), followed: r.value.followed, stayed: r.value.stayed }));
    }, t('career.foundTitle'));

  const book = desk.clients.map((id) => game.players[id]).filter(Boolean);
  const target = c.target;
  const earned = c.gross[season] ?? 0;
  const standingColor = c.standing >= CAREER.promoteAt ? theme.colors.positive : c.standing < 35 ? theme.colors.negative : theme.colors.accent;

  return (
    <Screen>
      <Header />
      <AppText variant="title">{t('career.title')}</AppText>
      <AppText variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.md }}>
        {c.mode === 'employee' ? t('career.subtitleEmployee', { role: t(`career.role.${c.role}`), agency: brand.name }) : t('career.subtitleOwner', { agency: brand.name })}
      </AppText>

      <Card padding="lg">
        <FactGrid
          columns={2}
          items={
            c.mode === 'employee'
              ? [
                  [t('career.agency'), brand.name],
                  [t('rivals.kind'), t(`agencyKind.${kind}`)],
                  [t('career.roleLabel'), t(`career.role.${c.role}`)],
                  [t('rivals.boss'), brand.ownerName],
                  [t('career.salary'), money(c.salary)],
                  [t('career.share'), pct(c.share)],
                  [t('career.savings'), money(desk.cash)],
                  [t('agency.clientLimit'), `${desk.clients.length}/${clientLimit(desk)}`],
                ]
              : [
                  [t('career.agency'), brand.name],
                  [t('rivals.kind'), t(`agencyKind.${kind}`)],
                  [t('agency.cash'), money(desk.cash)],
                  [t('agency.commission'), pct(desk.commissionRate)],
                  [t('agency.reputation'), String(Math.round(desk.reputation))],
                  [t('agency.clientLimit'), `${desk.clients.length}/${clientLimit(desk)}`],
                ]
          }
        />
        <AppText variant="caption" color="textMuted" style={{ marginTop: theme.spacing.sm }}>
          {t(`agencyKind.${kind}.desc`)}
        </AppText>
      </Card>

      {c.mode === 'employee' && target ? (
        <>
          <SectionHeader title={t('career.review', { season: seasonLabel(season) })} />
          <Card padding="lg" style={{ gap: theme.spacing.md }}>
            <View style={{ gap: theme.spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="labelStrong">{t('career.trust')}</AppText>
                <AppText variant="labelStrong" tabular>
                  {Math.round(c.standing)}/100
                </AppText>
              </View>
              <ProgressBar value={c.standing / 100} color={standingColor} />
              <AppText variant="caption" color="textMuted">
                {t('career.trustHint', { promote: CAREER.promoteAt, fire: CAREER.fireBelow })}
              </AppText>
            </View>
            <View style={{ gap: theme.spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="labelStrong">{t('career.targetCommission')}</AppText>
                <AppText variant="labelStrong" tabular>
                  {money(earned)} / {money(target.commission)}
                </AppText>
              </View>
              <ProgressBar value={earned / Math.max(1, target.commission)} color={earned >= target.commission ? theme.colors.positive : theme.colors.accent} />
            </View>
            <View style={{ gap: theme.spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="labelStrong">{t('career.targetClients')}</AppText>
                <AppText variant="labelStrong" tabular>
                  {desk.clients.length} / {target.clients}
                </AppText>
              </View>
              <ProgressBar value={desk.clients.length / Math.max(1, target.clients)} color={desk.clients.length >= target.clients ? theme.colors.positive : theme.colors.accent} />
            </View>
            <AppText variant="caption" color="textMuted">
              {t('career.targetHint')}
            </AppText>
          </Card>
        </>
      ) : null}

      <SectionHeader title={t('career.offers', { count: c.offers.length })} />
      {c.offers.length === 0 ? (
        <Card padding="lg">
          <AppText variant="label" color="textSecondary">
            {t(c.mode === 'employee' ? 'career.noOffers' : 'career.noOffersOwner', { rep: CAREER.offers.minReputation, buyRep: CAREER.offers.buyoutMinReputation, clients: CAREER.offers.buyoutMinClients })}
          </AppText>
        </Card>
      ) : (
        <View style={{ gap: theme.spacing.sm }}>
          {c.offers.map((o) => {
            const a = game.agencies[o.agencyId];
            return (
              <Card key={o.id} padding="lg" style={{ gap: theme.spacing.xs }}>
                <AppText variant="bodyStrong">{a.name}</AppText>
                <AppText variant="label" color="textSecondary">
                  {t(`agencyKind.${kindOf(a)}`)} · {t('newCareer.rep', { rep: Math.round(a.reputation) })} · {t('newCareer.boss', { name: a.ownerName })}
                </AppText>
                <AppText variant="label">
                  {t(`career.role.${o.role}`)} · {t('career.offerTerms', { salary: money(o.salary), share: pct(o.share) })}
                </AppText>
                {o.buyout ? (
                  <AppText variant="labelStrong" color="positive">
                    {t('career.buyout', { amount: money(o.buyout) })}
                  </AppText>
                ) : null}
                <AppText variant="caption" color="textMuted">
                  {t('career.expires', { count: offerWeeksLeft(game, o) })}
                </AppText>
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
                  <Button flex={1} size="sm" variant="secondary" label={t('career.decline')} onPress={() => act((g) => declineOffer(g, o.id))} />
                  <Button flex={1} size="sm" label={t('career.accept')} onPress={() => accept(o)} />
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {c.mode === 'employee' ? (
        <>
          <SectionHeader title={t('career.goIndependent')} />
          <Card padding="lg" style={{ gap: theme.spacing.md }}>
            <AppText variant="label" color="textSecondary">
              {t('career.goIndependentDesc', { cost: money(CAREER.foundingCost), agency: brand.name })}
            </AppText>
            <TextField value={name} onChangeText={setName} placeholder={t('newCareer.agencyPlaceholder')} maxLength={32} autoCapitalize="words" />
            <FilterPills options={OWN_KINDS.map((k) => ({ key: k, label: t(`agencyKind.${k}`) }))} value={focus} onChange={(k) => setFocus(k as AgencyKind)} />
            <AppText variant="caption" color="textMuted">
              {t(`agencyKind.${focus}.desc`)}
            </AppText>
          </Card>
          {book.length ? (
            <View style={{ marginTop: theme.spacing.md }}>
              <DataTable<Player>
                rows={book}
                rowKey={(p) => p.id}
                first={{ key: 'name', label: t('league.player'), width: 0, sort: (p) => p.lastName, text: (p) => fullName(p) }}
                columns={[
                  { key: 'ovr', label: t('common.ovr'), width: 40, sort: (p) => p.ovr, text: (p) => String(p.ovr) },
                  { key: 'sat', label: t('clients.sat'), width: 44, sort: (p) => p.satisfaction, text: (p) => String(Math.round(p.satisfaction)) },
                  { key: 'follow', label: t('career.follow'), width: 64, sort: (p) => followChance(p), text: (p) => pct(followChance(p)), strong: true },
                ]}
                initialSort={{ key: 'follow', dir: 'desc' }}
                onRowPress={(p) => router.push(`/client/${p.id}`)}
              />
            </View>
          ) : null}
          {name.trim().length > 0 && blocker ? (
            <AppText variant="label" color="negative" style={{ marginTop: theme.spacing.sm }}>
              {t(blocker, { cost: money(CAREER.foundingCost) })}
            </AppText>
          ) : null}
          <Button label={t('career.openAgency')} disabled={!!blocker} onPress={found} style={{ marginTop: theme.spacing.md }} />
        </>
      ) : null}

      <SectionHeader title={t('career.history')} />
      <DataTable<CareerStint & { i: number }>
        rows={c.stints.map((s, i) => ({ ...s, i }))}
        rowKey={(s) => String(s.i)}
        first={{ key: 'agency', label: t('career.agency'), width: 0, sort: (s) => s.name, text: (s) => s.name }}
        columns={[
          { key: 'from', label: t('career.seasons'), width: 112, align: 'left', sort: (s) => s.fromSeason, text: (s) => `${seasonLabel(s.fromSeason)} – ${s.toSeason != null ? seasonLabel(s.toSeason) : t('career.now')}` },
          { key: 'role', label: t('career.roleLabel'), width: 104, align: 'left', text: (s) => (s.mode === 'owner' ? t('career.owner') : t(`career.role.${s.role}`)) },
          { key: 'kind', label: t('rivals.kind'), width: 124, align: 'left', text: (s) => t(`agencyKind.${s.kind}`) },
          { key: 'end', label: t('career.end'), width: 96, align: 'left', text: (s) => (s.endKey ? t(s.endKey) : '') },
        ]}
        initialSort={{ key: 'from', dir: 'desc' }}
      />
    </Screen>
  );
}
