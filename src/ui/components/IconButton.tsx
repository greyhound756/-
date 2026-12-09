import React from 'react';
import { Pressable, type PressableProps } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/ui/theme';
import { haptics } from '@/utils/haptics';

export interface IconButtonProps extends Omit<PressableProps, 'children'> {
  icon: LucideIcon;
  accessibilityLabel: string;
}

/** Round bordered button used for back / close actions. */
export function IconButton({ icon: Icon, onPress, ...rest }: IconButtonProps) {
  const t = useTheme();
  const size = t.sizes.iconButton;
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      hitSlop={8}
      onPress={(e) => {
        haptics.tap();
        onPress?.(e);
      }}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: t.colors.card,
        borderWidth: 1,
        borderColor: t.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon size={t.sizes.iconSm + 2} color={t.colors.text} strokeWidth={2.2} />
    </Pressable>
  );
}
