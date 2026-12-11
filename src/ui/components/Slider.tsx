import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { haptics } from '@/utils/haptics';
import { useTheme } from '@/ui/theme';

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  /** Optional marker on the track (e.g. the team's number). */
  marker?: number;
  accessibilityLabel?: string;
  disabled?: boolean;
}

/** Horizontal slider: filled accent track and a round thumb. */
export function Slider({ value, min, max, step, onChange, marker, accessibilityLabel, disabled }: SliderProps) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const startX = useRef(0);
  const last = useRef(value);
  const thumb = t.sizes.sliderThumb;
  const track = t.sizes.sliderTrack;
  const span = Math.max(1e-9, max - min);
  const frac = (v: number) => Math.max(0, Math.min(1, (v - min) / span));
  const usable = Math.max(1, width - thumb);

  const state = useRef({ usable, min, max, step, onChange });
  state.current = { usable, min, max, step, onChange };

  const pick = (x: number) => {
    const s = state.current;
    const f = Math.max(0, Math.min(1, x / s.usable));
    const raw = s.min + f * (s.max - s.min);
    const v = Math.max(s.min, Math.min(s.max, Math.round((raw - s.min) / s.step) * s.step + s.min));
    if (v !== last.current) {
      last.current = v;
      haptics.tap();
      s.onChange(v);
    }
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
        onStartShouldSetPanResponderCapture: () => !disabled,
        onMoveShouldSetPanResponderCapture: () => !disabled,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          startX.current = e.nativeEvent.locationX - thumb / 2;
          pick(startX.current);
        },
        onPanResponderMove: (_e, g) => pick(startX.current + g.dx),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disabled, thumb],
  );

  last.current = value;
  const x = frac(value) * usable;
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const d = e.nativeEvent.actionName === 'increment' ? step : -step;
        onChange(Math.max(min, Math.min(max, value + d)));
      }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: thumb + 16, justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}
      {...responder.panHandlers}
    >
      <View pointerEvents="none" style={{ marginHorizontal: thumb / 2, height: track, borderRadius: track / 2, backgroundColor: t.colors.track, borderWidth: 1, borderColor: t.colors.border }}>
        <View style={{ width: x, height: '100%', borderRadius: track / 2, backgroundColor: t.colors.accent }} />
        {marker != null ? (
          <View
            style={{
              position: 'absolute',
              left: frac(marker) * usable - 1,
              top: -3,
              width: 2,
              height: track + 4,
              borderRadius: 1,
              backgroundColor: t.colors.textMuted,
            }}
          />
        ) : null}
      </View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: x,
          width: thumb,
          height: thumb,
          borderRadius: thumb / 2,
          backgroundColor: t.colors.accent,
          borderWidth: 2,
          borderColor: t.colors.card,
          ...t.shadows.card,
        }}
      />
    </View>
  );
}
