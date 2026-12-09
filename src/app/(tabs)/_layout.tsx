import React from 'react';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { FloatingTabBar } from '@/ui/components';
import { useGame } from '@/state/gameStore';
import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const hasGame = useGame((s) => !!s.game);
  const theme = useTheme();
  if (!hasGame) return <Redirect href="/" />;
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.colors.background } }}
    >
      <Tabs.Screen name="hub" />
      <Tabs.Screen name="clients" />
      <Tabs.Screen name="scouting" />
      <Tabs.Screen name="league" />
      <Tabs.Screen name="agency" />
    </Tabs>
  );
}
