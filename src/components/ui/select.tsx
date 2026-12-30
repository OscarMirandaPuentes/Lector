import { use, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';
import { InDialog } from './dialog';
import { Icon } from './icon';

export type Choice<T> = {
  value: T;
  label: string;
  // Shown in a compact field instead of the label.
  shortLabel?: string;
};

type SelectProps<T> = {
  options: Choice<T>[];
  // A value that is not in the options shows the placeholder.
  value: T;
  onChange: (value: T) => void;
  // Name of the field for the screen reader; also shown above it unless hideLabel is set.
  label: string;
  hideLabel?: boolean;
  // Small text and no label, for several fields in one row.
  compact?: boolean;
  placeholder?: string;
  // Shown for a value that is not in the options but is not empty either, such as several at once.
  summary?: string;
  // Replaces the default field, for example with a score badge.
  children?: ReactNode;
};

type Anchor = { x: number; y: number; width: number; height: number };

const MENU_MIN_WIDTH = 168;

// Droplist: a field that opens a menu with its options next to it.
export function Select<T extends string | number | null>({
  options,
  value,
  onChange,
  label,
  hideLabel = false,
  compact = false,
  placeholder = 'Choose',
  summary,
  children,
}: SelectProps<T>) {
  const { colors } = useTheme();
  const fieldRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const selected = options.find((option) => option.value === value);

  const open = () => {
    Keyboard.dismiss();
    fieldRef.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  };

  return (
    <View style={styles.wrapper}>
      {!hideLabel && !compact && (
        <AppText variant="small" tone="muted">
          {label}
        </AppText>
      )}
      <Pressable
        ref={fieldRef}
        accessibilityRole="combobox"
        accessibilityLabel={`${label}: ${selected?.label ?? summary ?? placeholder}`}
        accessibilityState={{ expanded: anchor !== null }}
        onPress={open}
        style={({ pressed }) => [
          children === undefined && [
            styles.field,
            compact && styles.compactField,
            { backgroundColor: colors.surface, borderColor: anchor ? colors.accent : colors.border },
          ],
          pressed && styles.pressed,
        ]}>
        {children ?? (
          <>
            <AppText
              variant={compact ? 'small' : 'body'}
              tone={selected || summary ? 'default' : 'muted'}
              numberOfLines={1}
              style={styles.flex}>
              {(compact && selected?.shortLabel) || (selected?.label ?? summary ?? placeholder)}
            </AppText>
            <Icon name="chevron-down-outline" color={colors.textMuted} />
          </>
        )}
      </Pressable>
      {anchor && (
        <SelectMenu
          anchor={anchor}
          options={options}
          value={value}
          onClose={() => setAnchor(null)}
          onSelect={(next) => {
            setAnchor(null);
            onChange(next);
          }}
        />
      )}
    </View>
  );
}

type SelectMenuProps<T> = {
  anchor: Anchor;
  options: Choice<T>[];
  value: T;
  onClose: () => void;
  onSelect: (value: T) => void;
};

function SelectMenu<T extends string | number | null>({ anchor, options, value, onClose, onSelect }: SelectMenuProps<T>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const inDialog = use(InDialog);

  const fieldBottom = anchor.y + anchor.height;
  const roomBelow = window.height - insets.bottom - fieldBottom - Spacing.xs - Spacing.sm;
  const roomAbove = anchor.y - insets.top - Spacing.xs - Spacing.sm;
  const wanted = options.length * TouchSize + 2 * StyleSheet.hairlineWidth;
  // Below the field unless the options do not fit there and there is more room above.
  const opensBelow = wanted <= roomBelow || roomBelow >= roomAbove;
  const width = Math.max(anchor.width, MENU_MIN_WIDTH);
  const left = Math.max(Spacing.sm, Math.min(anchor.x, window.width - width - Spacing.sm));

  return (
    // Translucent only over a dialog, which is too: the menu needs the same origin as the measure of its field.
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent={inDialog}
      navigationBarTranslucent={inDialog}
      onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close menu" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View
        accessibilityRole="menu"
        style={[
          styles.menu,
          {
            left,
            width,
            maxHeight: opensBelow ? roomBelow : roomAbove,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
          opensBelow
            ? { top: fieldBottom + Spacing.xs }
            : { top: anchor.y - Spacing.xs - Math.min(wanted, roomAbove) },
        ]}>
        <ScrollView bounces={false}>
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <Pressable
                key={String(option.value)}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelect(option.value)}
                style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surfaceMuted }]}>
                <AppText tone={isSelected ? 'accent' : 'default'} numberOfLines={1} style={styles.flex}>
                  {option.label}
                </AppText>
                {isSelected && <Icon name="checkmark-outline" color={colors.accent} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  field: {
    minHeight: TouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
  },
  compactField: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  menu: {
    position: 'absolute',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  option: {
    height: TouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
});
