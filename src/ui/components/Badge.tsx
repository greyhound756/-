import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

/** Small status pill, e.g. "RFA this summer". */
export function Badge({ label, tone = 'danger' }: { label: string; tone?: 'danger' | 'neutral' | 'positive' | 'warning' }) {
  const t = useTheme();
  const c =
    tone === 'danger'
      ? t.colors.badgeDanger
      : tone === 'positive'
        ? t.colors.rating.high
        : tone === 'warning'
          ? t.colors.rating.mid
          : { bg: t.colors.fill, fg: t.colors.textSecondary };
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: t.radii.pill, paddingHorizontal: t.spacing.md, paddingVertical: t.spacing.xs }}>
      <AppText variant="labelStrong" tint={c.fg}>
        {label}
      </AppText>
    </View>
  );
}

/** Neutral info chip, e.g. "Cap space: $4.3M". */
export function Chip({ label }: { label: string }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.colors.fill, borderRadius: t.radii.pill, paddingHorizontal: t.spacing.md, paddingVertical: t.spacing.sm - 1 }}>
      <AppText variant="labelStrong">{label}</AppText>
    </View>
  );
}
