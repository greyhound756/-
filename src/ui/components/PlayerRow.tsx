import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { RatingBadge } from './RatingBadge';

export interface PlayerRowProps {
  initials: string;
  name: string;
  subtitle: string;
  subtitleTone?: 'secondary' | 'negative';
  rating?: number | string;
  right?: React.ReactNode;
  onPress?: () => void;
}

/** Row inside a list card: avatar, name, secondary line, rating pill. */
export function PlayerRow({ initials, name, subtitle, subtitleTone = 'secondary', rating, right, onPress }: PlayerRowProps) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing.md + 2,
        paddingVertical: t.spacing.md + 1,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Avatar initials={initials} />
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="label" color={subtitleTone === 'negative' ? 'negative' : 'textSecondary'} numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      {right}
      {rating != null ? <RatingBadge value={rating} /> : null}
    </Pressable>
  );
}
