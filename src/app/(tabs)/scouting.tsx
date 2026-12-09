import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { Search } from 'lucide-react-native';
import { AppText, Avatar, Button, Card, EmptyState, FilterPills, RatingBadge, Screen, TextField } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { estimateOvr, estimatePotential, scoutError, type Player } from '@/engine';
import { useWorld } from '@/state/gameStore';
import { fullName, initials } from '@/state/selectors';

type Pool = 'junior' | 'college' | 'euro';
const MAX_SCOUTS = 5;
const LIST_LIMIT = 40;

export default function Scouting() {
  const game = useWorld();
  const theme = useTheme();
  const [pool, setPool] = useState<Pool>('junior');
  const [query, setQuery] = useState('');
  const agency = game.agencies[game.playerAgencyId];
  const scouts = agency.staff.filter((m) => m.role === 'scout').length;

  const prospects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(game.players)
      .filter((p) => p.level === pool && !p.contract && p.age <= (pool === 'euro' ? 21 : 23))
      .filter((p) => !q || fullName(p).toLowerCase().includes(q) || (p.minorTeam ?? '').toLowerCase().includes(q))
      .map((p) => ({ p, est: estimatePotential(p, agency), ovr: estimateOvr(p, agency) }))
      .sort((a, b) => b.est.high + b.est.low - (a.est.high + a.est.low))
      .slice(0, LIST_LIMIT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, game.date.week, pool, query, agency.staff.length]);

  const tip = prospects.find((x) => x.p.agencyId !== agency.id);

  return (
    <Screen withTabBar>
      <AppText variant="display">{t('scouting.title')}</AppText>
      <AppText variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.lg }}>
        {t('scouting.subtitle', { count: scouts, max: MAX_SCOUTS, acc: scoutError(agency) })}
      </AppText>
      <TextField icon={Search} value={query} onChangeText={setQuery} placeholder={t('scouting.search')} returnKeyType="search" />
      <View style={{ marginTop: theme.spacing.lg, marginBottom: theme.spacing.lg }}>
        <FilterPills
          options={[
            { key: 'junior', label: t('scouting.juniors') },
            { key: 'college', label: t('scouting.college') },
            { key: 'euro', label: t('scouting.europe') },
          ]}
          value={pool}
          onChange={setPool}
        />
      </View>
      <View style={{ gap: theme.spacing.md }}>
        {prospects.length ? (
          prospects.map(({ p, est, ovr }) => (
            <ProspectCard key={p.id} p={p} range={`${ovr.low}–${ovr.high}`} grade={est.grade} mine={p.agencyId === agency.id} />
          ))
        ) : (
          <EmptyState text={t('scouting.empty')} />
        )}
        {tip ? (
          <Card tone="tintBlue" radius="lg" padding="lg" elevated={false}>
            <AppText variant="label">
              <AppText variant="labelStrong">{t('scouting.tip')} </AppText>
              {t(tipKey(tip.p), { name: tip.p.lastName })}
            </AppText>
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}

function tipKey(p: Player): string {
  const { ambition, greed, loyalty, media } = p.personality;
  const top = Math.max(ambition, greed, loyalty, media);
  if (top < 60) return 'scouting.tip.default';
  if (top === ambition) return 'scouting.tip.ambition';
  if (top === greed) return 'scouting.tip.greed';
  if (top === loyalty) return 'scouting.tip.loyalty';
  return 'scouting.tip.media';
}

function ProspectCard({ p, range, grade, mine }: { p: Player; range: string; grade: string; mine: boolean }) {
  const theme = useTheme();
  const agents = p.agencyId && !mine ? Math.max(1, p.interest) : p.interest;
  const agentsText = mine ? t('scouting.yours') : agents === 0 ? t('scouting.noAgent') : agents === 1 ? t('scouting.agent1') : t('scouting.agents', { count: agents });
  return (
    <Card padding="lg" radius="xl" style={{ gap: theme.spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md + 2 }}>
        <Avatar initials={initials(p)} size="md" />
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" numberOfLines={1} onPress={() => router.push(`/client/${p.id}`)}>
            {fullName(p)}
          </AppText>
          <AppText variant="label" color="textSecondary" numberOfLines={1}>
            {p.pos} · {p.age} · {p.minorTeam}
          </AppText>
        </View>
        <RatingBadge value={grade} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText variant="label" color="textSecondary">
          {t('common.ovr')}{' '}
          <AppText variant="labelStrong" weight="extrabold">
            {range}
          </AppText>
          {' · '}
          <AppText variant="label" color={agents > 0 && !mine ? 'negative' : 'textSecondary'}>
            {agentsText}
          </AppText>
        </AppText>
        <Button size="sm" label={t('scouting.pitch')} disabled={mine} onPress={() => Alert.alert(t('scouting.pitchSoon'))} />
      </View>
    </Card>
  );
}

