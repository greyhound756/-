import React from 'react';
import { Pressable, Switch, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';

export interface SettingRowProps {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  tone?: 'text' | 'negative';
}

export function SettingRow({ icon: Icon, title, subtitle, onPress, toggle, tone = 'text' }: SettingRowProps) {
  const t = useTheme();
  const press = onPress ?? (toggle ? () => toggle.onChange(!toggle.value) : undefined);
  return (
    <Pressable
      onPress={press}
      disabled={!press}
      accessibilityRole={toggle ? 'switch' : onPress ? 'button' : undefined}
      accessibilityState={toggle ? { checked: toggle.value } : undefined}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingVertical: t.spacing.md, opacity: pressed ? 0.7 : 1 })}
    >
      {Icon ? <Icon size={t.sizes.icon} color={tone === 'negative' ? t.colors.negative : t.colors.textSecondary} strokeWidth={2} /> : null}
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" color={tone}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="label" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onChange}
          accessible={false}
          trackColor={{ true: t.colors.accent, false: t.colors.fillStrong }}
          thumbColor={t.colors.onAccent}
        />
      ) : onPress ? (
        <ChevronRight size={t.sizes.iconSm} color={t.colors.textMuted} />
      ) : null}
    </Pressable>
  );
}
