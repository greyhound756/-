import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

export function ProgressBar({ value, color, height }: { value: number; color: string; height?: number }) {
  const t = useTheme();
  const h = height ?? t.sizes.progressHeight;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height: h, borderRadius: h / 2, backgroundColor: t.colors.track, overflow: 'hidden' }}>
      <View style={{ width: `${v * 100}%`, height: h, borderRadius: h / 2, backgroundColor: color }} />
    </View>
  );
}

/** Label on the left, bar on the right (Personality card). */
export function LabeledBar({ label, value, color }: { label: string; value: number; color: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: t.spacing.xs + 1 }}>
      <AppText variant="body" color="textSecondary" style={{ width: '42%' }} numberOfLines={1}>
        {label}
      </AppText>
      <View style={{ flex: 1 }}>
        <ProgressBar value={value} color={color} />
      </View>
    </View>
  );
}
