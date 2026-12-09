import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

export function EmptyState({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={{ paddingVertical: t.spacing.xl, alignItems: 'center' }}>
      <AppText variant="label" color="textSecondary" align="center">
        {text}
      </AppText>
    </View>
  );
}
