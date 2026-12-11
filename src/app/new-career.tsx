import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Check, RefreshCw } from 'lucide-react-native';
import { AppText, Button, Card, FilterPills, Header, Screen, SegmentedTabs, TextField } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { t } from '@/i18n';
import { entryTerms, LEAGUE, OWN_KINDS, previewAgencies, type Agency, type AgencyKind, type Difficulty } from '@/engine';
import { listSaves, SLOT_COUNT, type SlotMeta } from '@/persistence/saves';
import { newSeed, useGame } from '@/state/gameStore';
import { money, pct } from '@/utils/format';

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
type Path = 'own' | 'join';

/** One hiring agency per specialization, strongest first. */
function hiringAgencies(seed: number): Agency[] {
  const byKind = new Map<AgencyKind, Agency>();
  for (const a of previewAgencies(seed)) {
    const k = a.kind ?? 'generalist';
    const cur = byKind.get(k);
    // Juniors get hired by the mid-table shop of each kind.
    if (!cur || Math.abs(a.reputation - 60) < Math.abs(cur.reputation - 60)) byKind.set(k, a);
  }
  return [...byKind.values()].sort((a, b) => b.reputation - a.reputation);
}

function SelectCard({ active, onPress, children }: { active: boolean; onPress: () => void; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: active }}>
      <Card
        padding="lg"
        radius="lg"
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, borderWidth: 1.5, borderColor: active ? theme.colors.accent : 'transparent' }}
      >
        <View style={{ flex: 1, gap: 2 }}>{children}</View>
        {active ? <Check size={theme.sizes.icon} color={theme.colors.accent} strokeWidth={2.5} /> : null}
      </Card>
    </Pressable>
  );
}

export default function NewCareer() {
  const theme = useTheme();
  const [agentName, setAgentName] = useState('');
  const [path, setPath] = useState<Path>('own');
  const [agencyName, setAgencyName] = useState('');
  const [focus, setFocus] = useState<AgencyKind>('generalist');
  const [seed, setSeed] = useState(newSeed);
  const [employer, setEmployer] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [slot, setSlot] = useState('1');
  const [saves, setSaves] = useState<SlotMeta[]>([]);
  const newCareer = useGame((s) => s.newCareer);
  const busy = useGame((s) => s.busy);
  const hiring = useMemo(() => hiringAgencies(seed), [seed]);

  useEffect(() => {
    listSaves()
      .then((s) => {
        setSaves(s);
        const free = Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).find((n) => !s.some((m) => m.slot === n));
        if (free) setSlot(String(free));
      })
      .catch(() => undefined);
  }, []);

  const used = saves.some((s) => s.slot === Number(slot));
  const valid = agentName.trim().length > 1 && (path === 'own' ? agencyName.trim().length > 1 : !!employer);

  const start = async () => {
    await newCareer({
      agentName: agentName.trim(),
      start: path === 'own' ? { kind: 'own', agencyName: agencyName.trim(), focus } : { kind: 'join', agencyId: employer! },
      difficulty,
      slot: Number(slot),
      seed,
    });
    router.replace('/hub');
  };

  return (
    <Screen footer={<Button flex={1} label={busy ? t('newCareer.generating') : t('newCareer.start')} disabled={!valid} loading={busy} onPress={start} />}>
      <Header />
      <AppText variant="display">{t('newCareer.title')}</AppText>
      <AppText variant="body" color="textSecondary" style={{ marginTop: theme.spacing.xs }}>
        {t('newCareer.subtitle', { league: LEAGUE.name })}
      </AppText>

      <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.xxl }}>
        <AppText variant="labelStrong">{t('newCareer.agentName')}</AppText>
        <TextField value={agentName} onChangeText={setAgentName} placeholder={t('newCareer.agentPlaceholder')} maxLength={32} autoCapitalize="words" />
      </View>

      <AppText variant="labelStrong" style={{ marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm }}>
        {t('newCareer.path')}
      </AppText>
      <SegmentedTabs<Path>
        options={[
          { key: 'own', label: t('newCareer.pathOwn') },
          { key: 'join', label: t('newCareer.pathJoin') },
        ]}
        value={path}
        onChange={setPath}
      />
      <AppText variant="label" color="textSecondary" style={{ marginTop: theme.spacing.sm }}>
        {t(path === 'own' ? 'newCareer.pathOwnDesc' : 'newCareer.pathJoinDesc')}
      </AppText>

      {path === 'own' ? (
        <>
          <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.lg }}>
            <AppText variant="labelStrong">{t('newCareer.agencyName')}</AppText>
            <TextField value={agencyName} onChangeText={setAgencyName} placeholder={t('newCareer.agencyPlaceholder')} maxLength={32} autoCapitalize="words" />
          </View>
          <AppText variant="labelStrong" style={{ marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm }}>
            {t('newCareer.focus')}
          </AppText>
          <View style={{ gap: theme.spacing.sm }}>
            {OWN_KINDS.map((k) => (
              <SelectCard key={k} active={k === focus} onPress={() => setFocus(k)}>
                <AppText variant="bodyStrong">{t(`agencyKind.${k}`)}</AppText>
                <AppText variant="label" color="textSecondary">
                  {t(`agencyKind.${k}.desc`)}
                </AppText>
              </SelectCard>
            ))}
          </View>
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm }}>
            <AppText variant="labelStrong" style={{ flex: 1 }}>
              {t('newCareer.hiring')}
            </AppText>
            <Button
              variant="ghost"
              size="sm"
              label={t('newCareer.otherAgencies')}
              icon={<RefreshCw size={theme.sizes.iconSm} color={theme.colors.text} strokeWidth={2} />}
              onPress={() => {
                setSeed(newSeed());
                setEmployer(null);
              }}
            />
          </View>
          <View style={{ gap: theme.spacing.sm }}>
            {hiring.map((a) => {
              const k = a.kind ?? 'generalist';
              const terms = entryTerms(k, difficulty);
              return (
                <SelectCard key={a.id} active={a.id === employer} onPress={() => setEmployer(a.id)}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {a.name}
                  </AppText>
                  <AppText variant="label" color="textSecondary">
                    {t(`agencyKind.${k}`)} · {t('newCareer.rep', { rep: a.reputation })} · {t('newCareer.boss', { name: a.ownerName })}
                  </AppText>
                  <AppText variant="label">
                    {t(`career.role.${terms.role}`)} · {t('newCareer.terms', { salary: money(terms.salary), share: pct(terms.share), clients: terms.clients })}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {t(`agencyKind.${k}.desc`)}
                  </AppText>
                </SelectCard>
              );
            })}
          </View>
        </>
      )}

      <AppText variant="labelStrong" style={{ marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm }}>
        {t('newCareer.difficulty')}
      </AppText>
      <View style={{ gap: theme.spacing.sm }}>
        {DIFFICULTIES.map((d) => (
          <SelectCard key={d} active={d === difficulty} onPress={() => setDifficulty(d)}>
            <AppText variant="bodyStrong">{t(`difficulty.${d}`)}</AppText>
            <AppText variant="label" color="textSecondary">
              {t(path === 'own' ? `difficulty.${d}.desc` : `difficulty.${d}.descJoin`)}
            </AppText>
          </SelectCard>
        ))}
      </View>

      <AppText variant="labelStrong" style={{ marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm }}>
        {t('newCareer.slot')}
      </AppText>
      <FilterPills
        options={Array.from({ length: SLOT_COUNT }, (_, i) => {
          const n = i + 1;
          return { key: String(n), label: saves.some((s) => s.slot === n) ? t('newCareer.slotUsed', { n }) : t('newCareer.slotN', { n }) };
        })}
        value={slot}
        onChange={setSlot}
      />
      {used ? (
        <AppText variant="label" color="negative" style={{ marginTop: theme.spacing.sm }}>
          {t('newCareer.overwrite')}
        </AppText>
      ) : null}
    </Screen>
  );
}
