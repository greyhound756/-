import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.spacing.xl, marginBottom: t.spacing.md }}>
      <AppText variant="heading">{title}</AppText>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="link">
          <AppText variant="labelStrong" color="link">
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
