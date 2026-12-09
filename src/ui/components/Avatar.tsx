import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

export interface AvatarProps {
  initials: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'neutral' | 'hero' | 'outline';
}

export function Avatar({ initials, size = 'sm', tone = 'neutral' }: AvatarProps) {
  const t = useTheme();
  const d = size === 'lg' ? t.sizes.avatarLg : size === 'md' ? t.sizes.avatarMd : t.sizes.avatarSm;
  const bg = tone === 'hero' ? t.colors.hero : tone === 'outline' ? t.colors.card : t.colors.fill;
  return (
    <View
      style={{
        width: d,
        height: d,
        borderRadius: d / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: tone === 'outline' ? 1 : 0,
        borderColor: t.colors.border,
      }}
    >
      <AppText variant={size === 'lg' ? 'title' : size === 'md' ? 'bodyStrong' : 'labelStrong'} color={tone === 'hero' ? 'onHero' : 'text'}>
        {initials}
      </AppText>
    </View>
  );
}
