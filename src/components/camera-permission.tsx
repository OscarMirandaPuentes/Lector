import type { PermissionResponse } from 'expo-camera';
import { Linking, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { AppText } from './ui/app-text';
import { TextButton } from './ui/text-button';

type CameraPermissionProps = {
  permission: PermissionResponse;
  onRequest: () => void;
  // What the camera is for, and what to do without it.
  message: string;
};

// Takes the place of the camera while the app is not allowed to use it.
export function CameraPermission({ permission, onRequest, message }: CameraPermissionProps) {
  return (
    <View style={styles.container}>
      <AppText variant="title">Camera is off</AppText>
      <AppText tone="muted" style={styles.centered}>
        {message}
      </AppText>
      {permission.canAskAgain ? (
        <TextButton variant="primary" icon="camera-outline" label="Allow camera" onPress={onRequest} />
      ) : (
        <TextButton
          variant="primary"
          icon="settings-outline"
          label="Open settings"
          onPress={() => void Linking.openSettings()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
});
