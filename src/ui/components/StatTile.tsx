import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

export function StatTile({ value, label, tone = 'text' }: { value: string; label: string; tone?: 'text' | 'positive' | 'negative' }) {
  const t = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: t.colors.card, borderRadius: t.radii.lg, paddingHorizontal: t.spacing.md, paddingVertical: t.spacing.md }, t.shadows.card]}>
      <AppText variant="stat" color={tone} tabular numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="label" color="textSecondary" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}
