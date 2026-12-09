import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { haptics } from '@/utils/haptics';
import { AppText } from './AppText';

export interface SegmentedTabsProps<K extends string> {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}

export function SegmentedTabs<K extends string>({ options, value, onChange }: SegmentedTabsProps<K>) {
  const t = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', backgroundColor: t.colors.fill, borderRadius: t.radii.md, padding: t.spacing.xs }}
    >
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) haptics.tap();
              onChange(o.key);
            }}
            style={[
              {
                flex: 1,
                height: 36,
                borderRadius: t.radii.sm,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? t.colors.segmentActive : 'transparent',
              },
              active && t.mode === 'light' ? t.shadows.card : null,
            ]}
          >
            <AppText variant="labelStrong" color={active ? 'text' : 'textSecondary'} numberOfLines={1}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
