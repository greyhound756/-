import React from 'react';
import { Pressable, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

/** Row with a label and a square checkbox on the right. */
export function CheckboxRow({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const t = useTheme();
  const size = t.sizes.checkbox;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: t.spacing.sm, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}
    >
      <AppText variant="body" color="textSecondary" style={{ flex: 1 }}>
        {label}
      </AppText>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: t.radii.xs - 1,
          borderWidth: value ? 0 : 1.5,
          borderColor: t.colors.border,
          backgroundColor: value ? t.colors.accent : t.colors.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {value ? <Check size={size - 8} color={t.colors.onAccent} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}
