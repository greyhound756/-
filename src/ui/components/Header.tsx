import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { useTheme } from '@/ui/theme';
import { t as tr } from '@/i18n';
import { IconButton } from './IconButton';

/** Top bar with a round back (or close) button and optional right content. */
export function Header({ close, right, onBack }: { close?: boolean; right?: React.ReactNode; onBack?: () => void }) {
  const t = useTheme();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/hub')));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: t.spacing.lg }}>
      <IconButton icon={close ? X : ChevronLeft} accessibilityLabel={tr(close ? 'common.close' : 'common.back')} onPress={back} />
      {right}
    </View>
  );
}
