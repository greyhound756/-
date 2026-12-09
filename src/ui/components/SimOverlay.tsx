import React from 'react';
import { Modal, View } from 'react-native';
import { useGame } from '@/state/gameStore';
import { useTheme } from '@/ui/theme';
import { t as tr } from '@/i18n';
import { seasonLabel } from '@/engine';
import { AppText } from './AppText';
import { Button } from './Button';
import { ProgressBar } from './ProgressBar';

/** Progress modal shown while many weeks are simulated in chunks. */
export function SimOverlay() {
  const t = useTheme();
  const sim = useGame((s) => s.sim);
  const stop = useGame((s) => s.stopSim);
  return (
    <Modal visible={sim.active} transparent animationType="fade" statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: t.colors.overlay, justifyContent: 'center', padding: t.spacing.xxl }}>
        <View style={{ backgroundColor: t.colors.card, borderRadius: t.radii.xl, padding: t.spacing.xl, gap: t.spacing.md }}>
          <AppText variant="heading">{tr('sim.title')}</AppText>
          <AppText variant="label" color="textSecondary">
            {tr('sim.progress', { season: seasonLabel(sim.season), week: sim.week })}
          </AppText>
          <ProgressBar value={sim.total ? sim.done / sim.total : 0} color={t.colors.accent} height={8} />
          <Button label={tr('sim.stop')} variant="secondary" onPress={stop} />
        </View>
      </View>
    </Modal>
  );
}
