import React from 'react';
import { Pressable, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

export interface InboxItemProps {
  icon: LucideIcon;
  tone: 'red' | 'blue';
  title: string;
  subtitle: string;
  unread?: boolean;
  onPress?: () => void;
}

export function InboxItem({ icon: Icon, tone, title, subtitle, unread, onPress }: InboxItemProps) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing.md + 2,
          backgroundColor: t.colors.card,
          borderRadius: t.radii.lg,
          padding: t.spacing.lg,
          opacity: pressed ? 0.85 : 1,
        },
        t.shadows.card,
      ]}
    >
      <View
        style={{
          width: t.sizes.avatarSm,
          height: t.sizes.avatarSm,
          borderRadius: t.radii.sm,
          backgroundColor: tone === 'red' ? t.colors.tintRed : t.colors.tintBlue,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={t.sizes.iconSm + 2} color={tone === 'red' ? t.colors.iconRed : t.colors.iconBlue} strokeWidth={2} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="label" color="textSecondary" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      {unread ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} /> : null}
    </Pressable>
  );
}
