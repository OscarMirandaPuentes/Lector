import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { ColumnChart } from '@/components/ui/column-chart';
import { ProgressLine } from '@/components/ui/progress-line';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { listItems } from '@/lib/db/items';
import { pendingSaves } from '@/lib/db/save-queue';
import { buildStats, type Stats, type TypeStats } from '@/lib/stats';
import { todayDate, TYPE_PLURAL_LABEL } from '@/lib/tracking';

const itemsText = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;

// Totals of the collection, what was completed each year and how the scores are spread. Opened from Home.
export default function StatsScreen() {
  const db = useSQLiteContext();
  const [stats, setStats] = useState<Stats | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void pendingSaves()
        .then(() => listItems(db))
        .then((items) => {
          if (active) setStats(buildStats(items, todayDate()));
        });
      return () => {
        active = false;
      };
    }, [db]),
  );

  if (!stats) return null;
  if (stats.total === 0) {
    return (
      <View style={styles.empty}>
        <AppText variant="title">Nothing to count yet</AppText>
        <AppText tone="muted" style={styles.centered}>
          Add what you are playing, watching or reading, and its numbers will appear here.
        </AppText>
        <TextButton variant="primary" icon="add-outline" label="Add" onPress={() => router.navigate('/add')} />
      </View>
    );
  }

  const { years, older, undated, scores, scored, average } = stats;
  const leftOut = [
    older > 0 && `${older} before ${years[0].year}`,
    undated > 0 && `${undated} without a finish date`,
  ].filter(Boolean);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <SectionTitle title="Collection" detail={`${stats.completed} of ${itemsText(stats.total)} completed`} />
        {stats.byType.map((type) => (
          <TypeRow key={type.type} stats={type} />
        ))}
      </View>

      <View style={styles.section}>
        <SectionTitle title="Completed each year" />
        {years.length > 0 && (
          <ColumnChart
            label="Items completed each year"
            data={years.map(({ year, count }) => ({ label: String(year), value: count }))}
          />
        )}
        {years.length === 0 && undated === 0 && <AppText tone="muted">Nothing completed yet.</AppText>}
        {leftOut.length > 0 && (
          <AppText variant="small" tone="muted">
            {years.length > 0 ? 'Not in the chart: ' : 'Completed: '}
            {leftOut.join(', ')}.
          </AppText>
        )}
        {stats.completed > 0 && (
          <TextButton icon="calendar-outline" label="Assign years" onPress={() => router.push('/years')} />
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle
          title="My scores"
          detail={average === null ? undefined : `${average} on average, ${itemsText(scored)}`}
        />
        {average === null ? (
          <AppText tone="muted">Rate something you completed or dropped.</AppText>
        ) : (
          <ColumnChart
            label="Items with each score"
            data={scores.map(({ score, count }) => ({ label: String(score), value: count }))}
          />
        )}
      </View>
    </ScrollView>
  );
}

function SectionTitle({ title, detail }: { title: string; detail?: string }) {
  return (
    <View>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      {detail && <AppText tone="muted">{detail}</AppText>}
    </View>
  );
}

// One category: how many items are completed and how much was played, watched or read.
function TypeRow({ stats }: { stats: TypeStats }) {
  const { type, total, completed, amount } = stats;
  return (
    <View accessible style={styles.type}>
      <View style={styles.line}>
        <AppText style={styles.name}>{TYPE_PLURAL_LABEL[type]}</AppText>
        {amount && <AppText tone="muted">{amount}</AppText>}
      </View>
      <View style={styles.line}>
        <ProgressLine ratio={completed / total} />
        <AppText variant="small" tone="muted">
          {`${completed} of ${total}`}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.xxl,
  },
  section: {
    gap: Spacing.lg,
  },
  type: {
    gap: Spacing.xs,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  name: {
    flex: 1,
    fontWeight: '600',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
});
