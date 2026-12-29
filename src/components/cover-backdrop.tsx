import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { largeCoverUrl } from '@/lib/covers';

type CoverBackdropProps = {
  uri: string | null;
  width: number;
  height: number;
};

// Cover as the background of the top of a screen. It fades into the color of the screen, so text can go right below.
export function CoverBackdrop({ uri, width, height }: CoverBackdropProps) {
  const { colors } = useTheme();
  const large = uri && largeCoverUrl(uri);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.backdrop, { width, height, backgroundColor: colors.surfaceMuted }]}>
      {/* The stored cover shows at once, and it stays if the larger one cannot be loaded. */}
      {uri && <CoverLayer uri={uri} />}
      {large && large !== uri && <CoverLayer uri={large} />}
      <View
        style={[
          styles.fade,
          {
            experimental_backgroundImage: `linear-gradient(to bottom, ${colors.backgroundClear} 45%, ${colors.background} 100%)`,
          },
        ]}
      />
    </View>
  );
}

function CoverLayer({ uri }: { uri: string }) {
  return (
    <Image
      source={{ uri }}
      cachePolicy="disk"
      contentFit="cover"
      contentPosition="top"
      transition={0}
      accessibilityIgnoresInvertColors
      style={StyleSheet.absoluteFill}
    />
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
  },
  fade: StyleSheet.absoluteFill,
});
