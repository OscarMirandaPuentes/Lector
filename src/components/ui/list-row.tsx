import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';

type ListRowProps = {
  label: string;
  icon?: IconName;
  detail?: string;
  onPress?: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  // La flecha indica que la fila abre otra pantalla; en filas de acción se oculta.
  showChevron?: boolean;
};

// Fila simple para acciones secundarias dentro de una pantalla (Ajustes, ficha del libro).
export function ListRow({
  label,
  icon,
  detail,
  onPress,
  tone = 'default',
  disabled,
  showChevron = true,
}: ListRowProps) {
  const { colors } = useTheme();
  const color = tone === 'danger' ? colors.danger : colors.text;

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border },
        (pressed || disabled) && styles.pressed,
      ]}>
      {icon && <Icon name={icon} color={color} />}
      <AppText tone={tone === 'danger' ? 'danger' : 'default'} style={styles.label}>
        {label}
      </AppText>
      {detail !== undefined && <AppText tone="muted">{detail}</AppText>}
      {onPress && showChevron && tone === 'default' && (
        <View>
          <Icon name="chevron-forward-outline" color={colors.textMuted} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TouchSize + Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
