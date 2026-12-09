import React from 'react';
import { View } from 'react-native';
import { ratingTiers, useTheme, type RatingColors } from '@/ui/theme';
import { AppText } from './AppText';

export type RatingTier = 'high' | 'good' | 'mid' | 'low';

export function tierForOvr(ovr: number): RatingTier {
  if (ovr >= ratingTiers.high) return 'high';
  if (ovr >= ratingTiers.good) return 'good';
  if (ovr >= ratingTiers.mid) return 'mid';
  return 'low';
}

export function tierForGrade(grade: string): RatingTier {
  if (grade.startsWith('A')) return 'high';
  if (grade.startsWith('B')) return 'good';
  if (grade === 'C+' || grade === 'C') return 'mid';
  return 'low';
}

export interface RatingBadgeProps {
  value: number | string;
  tier?: RatingTier;
}

/** Pale pill with dark text (light theme) / dark pill with bright text (dark theme). */
export function RatingBadge({ value, tier }: RatingBadgeProps) {
  const t = useTheme();
  const k = tier ?? (typeof value === 'number' ? tierForOvr(value) : tierForGrade(value));
  const c: RatingColors = t.colors.rating[k];
  return (
    <View
      style={{
        minWidth: 40,
        height: 30,
        paddingHorizontal: t.spacing.sm,
        borderRadius: t.radii.pill,
        backgroundColor: c.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AppText variant="labelStrong" tint={c.fg} tabular>
        {value}
      </AppText>
    </View>
  );
}
