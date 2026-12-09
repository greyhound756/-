import React from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/ui/theme';

export interface TextFieldProps extends TextInputProps {
  icon?: LucideIcon;
}

export function TextField({ icon: Icon, style, ...rest }: TextFieldProps) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        height: t.sizes.inputHeight,
        borderRadius: t.radii.md,
        borderWidth: 1,
        borderColor: t.colors.border,
        backgroundColor: t.colors.card,
        paddingHorizontal: t.spacing.lg,
        gap: t.spacing.md,
      }}
    >
      {Icon ? <Icon size={t.sizes.iconSm + 2} color={t.colors.textSecondary} strokeWidth={2} /> : null}
      <TextInput
        placeholderTextColor={t.colors.textSecondary}
        selectionColor={t.colors.accent}
        {...rest}
        style={[{ flex: 1, height: '100%', fontFamily: t.fonts.medium, fontSize: t.typography.body.size, color: t.colors.text }, style]}
      />
    </View>
  );
}
