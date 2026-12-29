import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

const MAX_WIDTH = 340;

type DialogProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
};

// Panel in the middle of the screen, over a dimmed background. The parent shows it by rendering it.
// It closes with its button, by tapping outside or with the back button of the phone.
export function Dialog({ title, onClose, children }: DialogProps) {
  const { colors } = useTheme();
  return (
    // Translucent bars, so the background is dimmed from edge to edge.
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={[styles.screen, { backgroundColor: colors.overlay }]}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View
          accessibilityViewIsModal
          style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.header}>
            <AppText variant="title" accessibilityRole="header" numberOfLines={2} style={styles.title}>
              {title}
            </AppText>
            <IconButton icon="close-outline" accessibilityLabel="Close" onPress={onClose} />
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  panel: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    gap: Spacing.sm,
    padding: Spacing.lg,
    paddingTop: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
  },
  // The close button has its own margin inside, so it lines up with the edge of the content.
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: -Spacing.md,
  },
  title: {
    flex: 1,
  },
});
