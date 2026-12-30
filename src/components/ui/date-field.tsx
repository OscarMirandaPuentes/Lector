import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { dateFromText, dateToText, formatDate, lastDayOf, todayDate } from '@/lib/tracking';

import { AppText } from './app-text';
import { Icon } from './icon';

type CalendarOptions = {
  // Calendar dates (YYYY-MM-DD), or only the year (YYYY). Null: not set.
  value: string | null;
  onChange: (value: string | null) => void;
  // Limits, besides the future, which is never allowed.
  minimum?: string | null;
  maximum?: string | null;
};

// Opens the calendar of the phone. Its Clear button empties a date that is already set.
export function openCalendar({ value, onChange, minimum = null, maximum = null }: CalendarOptions) {
  Keyboard.dismiss();
  const today = todayDate();
  const earliest = (date: string) => (date < today ? date : today);
  const latest = maximum ? earliest(lastDayOf(maximum)) : today;
  DateTimePickerAndroid.open({
    mode: 'date',
    display: 'calendar',
    value: dateFromText(value ? earliest(lastDayOf(value)) : latest),
    // An older item may have its dates in the wrong order: the calendar rejects a minimum after the maximum.
    minimumDate: minimum && minimum <= latest ? dateFromText(minimum) : undefined,
    maximumDate: dateFromText(latest),
    neutralButton: value ? { label: 'Clear' } : undefined,
    onValueChange: (_, date) => onChange(dateToText(date)),
    onNeutralButtonPress: () => onChange(null),
  });
}

export function DateField({ label, ...calendar }: CalendarOptions & { label: string }) {
  return <DateBox label={label} value={calendar.value} onPress={() => openCalendar(calendar)} />;
}

// Only the field: what it opens depends on the date.
export function DateBox({ label, value, onPress }: { label: string; value: string | null; onPress: () => void }) {
  const { colors } = useTheme();
  const text = value ? formatDate(value) : 'Not set';
  return (
    <View style={styles.wrapper}>
      <AppText variant="small" tone="muted">
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.field,
          { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && styles.pressed,
        ]}>
        <AppText tone={value ? 'default' : 'muted'} numberOfLines={1} style={styles.text}>
          {text}
        </AppText>
        <Icon name="calendar-outline" color={colors.textMuted} />
      </Pressable>
    </View>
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
  text: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
