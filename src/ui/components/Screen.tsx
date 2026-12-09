import React from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/ui/theme';

export interface ScreenProps {
  children: React.ReactNode;
  /** Scrollable content (default true). */
  scroll?: boolean;
  /** Leaves room for the floating tab bar. */
  withTabBar?: boolean;
  /** Content pinned to the bottom (e.g. action buttons). */
  footer?: React.ReactNode;
  scrollProps?: ScrollViewProps;
}

export function Screen({ children, scroll = true, withTabBar = false, footer, scrollProps }: ScreenProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const bottomSpace = (withTabBar ? t.sizes.tabBarHeight + t.spacing.xxl : 0) + (footer ? 0 : insets.bottom) + t.spacing.xl;
  const content = { paddingTop: insets.top + t.spacing.md, paddingHorizontal: t.spacing.screen, paddingBottom: bottomSpace };
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      <StatusBar style={t.colors.statusBar} />
      {scroll ? (
        <ScrollView {...scrollProps} contentContainerStyle={content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, content]}>{children}</View>
      )}
      {footer ? (
        <View
          style={{
            flexDirection: 'row',
            gap: t.spacing.md,
            paddingHorizontal: t.spacing.screen,
            paddingTop: t.spacing.sm,
            paddingBottom: insets.bottom + t.spacing.md,
            backgroundColor: t.colors.background,
          }}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );
}
