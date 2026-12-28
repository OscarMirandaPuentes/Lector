import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { IconButton } from './icon-button';
import { TextButton } from './text-button';

export type BannerAction = {
  label: string;
  onPress: () => void;
};

type BannerProps = {
  title: string;
  message?: string;
  icon?: IconName;
  iconTone?: 'accent' | 'danger' | 'muted';
  // Contenido a la izquierda en lugar del icono (por ejemplo, la miniatura de una portada).
  leading?: ReactNode;
  actions?: BannerAction[];
  onDismiss?: () => void;
};

// Aviso compacto con hasta dos acciones de texto. Se usa en la parte inferior de la pantalla.
export function Banner({ title, message, icon, iconTone = 'accent', leading, actions = [], onDismiss }: BannerProps) {
  const { colors } = useTheme();
  const iconColor = { accent: colors.accent, danger: colors.danger, muted: colors.textMuted }[iconTone];

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.row}>
        {leading ?? (icon && <Icon name={icon} color={iconColor} />)}
        <View style={styles.texts}>
          <AppText variant="title" numberOfLines={2}>
            {title}
          </AppText>
          {message ? (
            <AppText variant="small" tone="muted" numberOfLines={2}>
              {message}
            </AppText>
          ) : null}
        </View>
        {onDismiss && <IconButton icon="close-outline" accessibilityLabel="Cerrar aviso" onPress={onDismiss} />}
      </View>
      {actions.length > 0 && (
        <View style={styles.actions}>
          {actions.map((action) => (
            <TextButton key={action.label} label={action.label} onPress={action.onPress} variant="plain" />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
  },
});
