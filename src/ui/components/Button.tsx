import React from 'react';
import { ActivityIndicator, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/ui/theme';
import { haptics } from '@/utils/haptics';
import { AppText } from './AppText';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'md' | 'sm';
  icon?: React.ReactNode;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Stretch to fill the parent row. */
  flex?: number;
}

export function Button({ label, variant = 'primary', size = 'md', icon, loading, disabled, style, flex, onPress, ...rest }: ButtonProps) {
  const t = useTheme();
  const height = size === 'sm' ? t.sizes.buttonHeightSm : t.sizes.buttonHeight;
  const primary = variant === 'primary';
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={(e) => {
        haptics.tap();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        {
          height,
          flex,
          borderRadius: size === 'sm' ? t.radii.sm : t.radii.md,
          paddingHorizontal: size === 'sm' ? t.spacing.lg : t.spacing.xl,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: t.spacing.xs,
          backgroundColor: primary ? (pressed ? t.colors.accentPressed : t.colors.accent) : variant === 'secondary' ? t.colors.card : 'transparent',
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: t.colors.border,
          opacity: disabled ? 0.5 : pressed && !primary ? 0.7 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? t.colors.onAccent : t.colors.text} />
      ) : (
        <>
          <AppText variant={size === 'sm' ? 'labelStrong' : 'button'} color={primary ? 'onAccent' : 'text'} numberOfLines={1}>
            {label}
          </AppText>
          {icon ? <View>{icon}</View> : null}
        </>
      )}
    </Pressable>
  );
}
