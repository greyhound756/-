import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';
import { tierForOvr } from './RatingBadge';

/** Circular OVR indicator from the client profile. */
export function OvrRing({ ovr, label }: { ovr: number; label: string }) {
  const t = useTheme();
  const d = t.sizes.ovrRing;
  const stroke = 4;
  const tier = tierForOvr(ovr);
  const color = tier === 'high' ? t.colors.barGreen : tier === 'good' ? t.colors.rating.good.fg : tier === 'mid' ? t.colors.barOrange : t.colors.barRed;
  return (
    <View style={{ alignItems: 'center', gap: t.spacing.xs }}>
      <View style={{ width: d, height: d, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={d} height={d} style={{ position: 'absolute' }}>
          <Circle cx={d / 2} cy={d / 2} r={(d - stroke) / 2} stroke={color} strokeWidth={stroke} fill="none" />
        </Svg>
        <AppText variant="bodyStrong" weight="extrabold" tabular>
          {ovr}
        </AppText>
      </View>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
    </View>
  );
}
