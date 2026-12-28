import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ItemCoverProps = {
  uri: string | null;
  width: number;
  // For lists that recycle rows: avoids showing the previous cover while the new one loads.
  recyclingKey?: string;
};

// Cover with a 2:3 ratio and disk cache. Without a cover, a neutral box is shown.
export function ItemCover({ uri, width, recyclingKey }: ItemCoverProps) {
  const { colors } = useTheme();
  return (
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
}

const styles = StyleSheet.create({
  cover: {
    borderRadius: Radius.sm,
  },
});
