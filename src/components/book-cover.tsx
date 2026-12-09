import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type BookCoverProps = {
  uri: string | null;
  width: number;
  // Para listas que reciclan filas: evita mostrar la portada anterior mientras carga la nueva.
  recyclingKey?: string;
};

// Portada con proporción 2:3 y caché en disco. Si no hay portada, queda un recuadro neutro.
export function BookCover({ uri, width, recyclingKey }: BookCoverProps) {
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
