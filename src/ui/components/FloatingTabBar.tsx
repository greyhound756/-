import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart3, Briefcase, Home, Search, User, type LucideIcon } from 'lucide-react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useTheme } from '@/ui/theme';
import { t as tr } from '@/i18n';
import { haptics } from '@/utils/haptics';
import { AppText } from './AppText';

const ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  hub: { icon: Home, label: 'tab.hub' },
  clients: { icon: User, label: 'tab.clients' },
  scouting: { icon: Search, label: 'tab.scouting' },
  league: { icon: BarChart3, label: 'tab.league' },
  agency: { icon: Briefcase, label: 'tab.agency' },
};

/** Floating pill tab bar (Hub, Clients, Scouting, League, Agency). */
export function FloatingTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, t.spacing.md) + t.spacing.xs, paddingHorizontal: t.spacing.screen }}
    >
      <View
        style={[
          {
            flexDirection: 'row',
            height: t.sizes.tabBarHeight,
            borderRadius: t.radii.xl,
            backgroundColor: t.colors.card,
            borderWidth: t.mode === 'dark' ? 0 : 1,
            borderColor: t.colors.border,
            alignItems: 'center',
          },
          t.shadows.floating,
        ]}
      >
        {state.routes.map((route, index) => {
          const meta = ICONS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          const color = focused ? t.colors.accent : t.colors.textSecondary;
          const Icon = meta.icon;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tr(meta.label)}
              onPress={() => {
                if (!focused) haptics.tap();
                navigateToTab(route.key);
              }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' }}
            >
              <Icon size={t.sizes.icon} color={color} strokeWidth={focused ? 2.2 : 1.9} />
              <AppText variant="tab" tint={color}>
                {tr(meta.label)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
