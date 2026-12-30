import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ItemCoverProps = {
  uri: string | null;
  width: number;
  // For lists that recycle rows: avoids showing the previous cover while the new one loads.
  recyclingKey?: string;
  // In gray, for what the user set aside (isSetAside in lib/tracking.ts).
  muted?: boolean;
};

// Cover with a 2:3 ratio and disk cache. Without a cover, a neutral box is shown.
export function ItemCover({ uri, width, recyclingKey, muted = false }: ItemCoverProps) {
  const { colors } = useTheme();
  const cover = (
    <Image
      source={uri ? { uri } : null}
      recyclingKey={recyclingKey}
      cachePolicy="disk"
      contentFit="cover"
      transition={0}
      accessibilityIgnoresInvertColors
      style={[styles.cover, { width, height: width * 1.5, backgroundColor: colors.surfaceMuted }]}
    />
  );
  return muted ? <View style={styles.muted}>{cover}</View> : cover;
}

const styles = StyleSheet.create({
  cover: {
    borderRadius: Radius.sm,
  },
  muted: {
    filter: 'grayscale(1)',
  },
});
