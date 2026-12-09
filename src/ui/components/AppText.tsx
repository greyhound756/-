import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme, type ThemeColors, type TypographyVariant, type FontWeight } from '@/ui/theme';

type ColorKey = { [K in keyof ThemeColors]: ThemeColors[K] extends string ? K : never }[keyof ThemeColors];

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: ColorKey;
  /** Raw color from a token value (e.g. rating fg); prefer `color`. */
  tint?: string;
  weight?: FontWeight;
  align?: TextStyle['textAlign'];
  tabular?: boolean;
}

export function AppText({ variant = 'body', color = 'text', tint, weight, align, tabular, style, ...rest }: AppTextProps) {
  const t = useTheme();
  const v = t.typography[variant];
  return (
    <Text
      {...rest}
      allowFontScaling={rest.allowFontScaling ?? true}
      maxFontSizeMultiplier={1.3}
      style={[
        {
          fontFamily: t.fonts[weight ?? v.weight],
          fontSize: v.size,
          lineHeight: v.line,
          letterSpacing: v.tracking,
          color: tint ?? t.colors[color],
          textAlign: align,
          fontVariant: tabular ? ['tabular-nums'] : undefined,
        },
        style,
      ]}
    />
  );
}
