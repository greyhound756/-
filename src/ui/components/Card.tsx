import React from 'react';
import { View, type ViewProps } from 'react-native';
import { useTheme, type Theme } from '@/ui/theme';

export interface CardProps extends ViewProps {
  padding?: keyof Theme['spacing'];
  radius?: keyof Theme['radii'];
  tone?: 'card' | 'hero' | 'tintBlue' | 'fill';
  elevated?: boolean;
}

export function Card({ padding = 'lg', radius = 'xl', tone = 'card', elevated = true, style, ...rest }: CardProps) {
  const t = useTheme();
  const bg = tone === 'hero' ? t.colors.hero : tone === 'tintBlue' ? t.colors.tintBlue : tone === 'fill' ? t.colors.fill : t.colors.card;
  return (
    <View
      {...rest}
      style={[
        { backgroundColor: bg, borderRadius: t.radii[radius], padding: t.spacing[padding] },
        elevated && tone === 'card' ? t.shadows.card : null,
        style,
      ]}
    />
  );
}
