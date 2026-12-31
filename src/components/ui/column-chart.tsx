import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';

const PLOT_HEIGHT = 96;
const COLUMN_WIDTH = 24;
const COLUMN_RADIUS = 4;
// The smallest column that can still be seen.
const MIN_HEIGHT = 2;

type ColumnChartProps = {
  // What is counted, for the screen reader.
  label: string;
  // Up to 10 columns: each one has its number on top, so there is no axis.
  data: { label: string; value: number }[];
  // Value of the tallest column, for several charts with the same scale. Without it, the highest one of this chart.
  highest?: number;
};

// Columns of one series, such as the items completed each year. They share one color.
export function ColumnChart({ label, data, highest }: ColumnChartProps) {
  const { colors } = useTheme();
  const tallest = highest ?? Math.max(1, ...data.map(({ value }) => value));
  return (
    <View
      accessible
      accessibilityLabel={`${label}. ${data.map((column) => `${column.label}: ${column.value}`).join(', ')}`}>
      <View style={[styles.plot, { borderBottomColor: colors.textMuted }]}>
        {data.map((column) => (
          <View key={column.label} style={styles.slot}>
            {column.value > 0 && (
              <>
                <AppText variant="small" numberOfLines={1}>
                  {column.value}
                </AppText>
                <View
                  style={[
                    styles.column,
                    {
                      height: Math.max(MIN_HEIGHT, (column.value / tallest) * PLOT_HEIGHT),
                      backgroundColor: colors.accent,
                    },
                  ]}
                />
              </>
            )}
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        {data.map((column) => (
          <View key={column.label} style={styles.slot}>
            <AppText variant="small" tone="muted" numberOfLines={1}>
              {column.label}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  slot: {
    flex: 1,
    alignItems: 'center',
  },
  column: {
    width: '70%',
    maxWidth: COLUMN_WIDTH,
    borderTopLeftRadius: COLUMN_RADIUS,
    borderTopRightRadius: COLUMN_RADIUS,
  },
  labels: {
    flexDirection: 'row',
    paddingTop: Spacing.xs,
  },
});
