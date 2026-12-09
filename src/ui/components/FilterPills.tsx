import React from 'react';
import { Pressable, ScrollView } from 'react-native';
import { useTheme } from '@/ui/theme';
import { haptics } from '@/utils/haptics';
import { AppText } from './AppText';

export interface FilterPillsProps<K extends string> {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}

export function FilterPills<K extends string>({ options, value, onChange }: FilterPillsProps<K>) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing.sm }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) haptics.tap();
              onChange(o.key);
            }}
            style={{
              height: 38,
              paddingHorizontal: t.spacing.lg + 2,
              borderRadius: t.radii.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? t.colors.pillActive : t.mode === 'light' ? t.colors.card : 'transparent',
              borderWidth: 1,
              borderColor: active ? t.colors.pillActiveBorder : t.colors.border,
            }}
          >
            <AppText variant="labelStrong" color={active ? 'onPillActive' : 'text'}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
