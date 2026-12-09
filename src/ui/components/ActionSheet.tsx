import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/ui/theme';
import { AppText } from './AppText';
import { Divider } from './Divider';

export interface ActionSheetProps {
  visible: boolean;
  title?: string;
  actions: { label: string; onPress: () => void }[];
  cancelLabel: string;
  onClose: () => void;
}

/** Bottom sheet with a list of actions (used for "Sim to…"). */
export function ActionSheet({ visible, title, actions, cancelLabel, onClose }: ActionSheetProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: t.colors.overlay }} onPress={onClose} />
      <View
        style={{
          backgroundColor: t.colors.card,
          borderTopLeftRadius: t.radii.xxl,
          borderTopRightRadius: t.radii.xxl,
          paddingHorizontal: t.spacing.xl,
          paddingTop: t.spacing.xl,
          paddingBottom: insets.bottom + t.spacing.lg,
        }}
      >
        {title ? (
          <AppText variant="heading" style={{ marginBottom: t.spacing.sm }}>
            {title}
          </AppText>
        ) : null}
        {actions.map((a, i) => (
          <View key={a.label}>
            {i > 0 ? <Divider /> : null}
            <Pressable
              onPress={() => {
                onClose();
                a.onPress();
              }}
              style={({ pressed }) => ({ paddingVertical: t.spacing.lg, opacity: pressed ? 0.6 : 1 })}
            >
              <AppText variant="bodyStrong">{a.label}</AppText>
            </Pressable>
          </View>
        ))}
        <Pressable onPress={onClose} style={{ paddingVertical: t.spacing.lg }}>
          <AppText variant="bodyStrong" color="textSecondary">
            {cancelLabel}
          </AppText>
        </Pressable>
      </View>
    </Modal>
  );
}
