import type { ComponentProps } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { FontSize, Radius, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

type TextFieldProps = ComponentProps<typeof TextInput> & {
  label?: string;
  error?: string;
  // Only for the searches: a button at the end of the field erases its text.
  onClear?: () => void;
};

export function TextField({ label, error, onClear, style, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  const canClear = onClear !== undefined && Boolean(rest.value);

  return (
    <View style={styles.wrapper}>
      {label ? (
        <AppText variant="small" tone="muted">
          {label}
        </AppText>
      ) : null}
      <View>
        <TextInput
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          accessibilityLabel={label ?? rest.placeholder}
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: error ? colors.danger : colors.border,
              color: colors.text,
            },
            canClear && styles.withClear,
            style,
          ]}
          {...rest}
        />
        {canClear && (
          <View style={styles.clear}>
            <IconButton icon="close-outline" accessibilityLabel="Clear text" onPress={onClear} />
          </View>
        )}
      </View>
      {error ? (
        <AppText variant="small" tone="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  input: {
    minHeight: TouchSize,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: FontSize.body,
  },
  // The text ends before the button.
  withClear: {
    paddingRight: TouchSize,
  },
  clear: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
});
