import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { IconButton } from './ui/icon-button';
import { TextField } from './ui/text-field';

type SearchRowProps = Omit<ComponentProps<typeof TextField>, 'label' | 'error' | 'onSubmitEditing' | 'onClear'> & {
  placeholder: string;
  onSubmit: () => void;
};

// Search field with its button. The children are more buttons for the end of the row.
export function SearchRow({ placeholder, onSubmit, onChangeText, children, ...rest }: SearchRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.field}>
        <TextField
          placeholder={placeholder}
          onChangeText={onChangeText}
          onClear={() => onChangeText?.('')}
          onSubmitEditing={onSubmit}
          returnKeyType="search"
          autoCorrect={false}
          {...rest}
        />
      </View>
      <IconButton icon="search-outline" accessibilityLabel={placeholder} onPress={onSubmit} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  field: {
    flex: 1,
  },
});
