import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

export function KeyValueRow({ label, value, tone = 'text' }: { label: string; value: string; tone?: 'text' | 'positive' | 'negative' }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: t.spacing.xs + 2, gap: t.spacing.md }}>
      <AppText variant="body" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="bodyStrong" color={tone} tabular numberOfLines={1} style={{ flexShrink: 1 }}>
        {value}
      </AppText>
    </View>
  );
}
