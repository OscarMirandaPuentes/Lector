import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { ProgressLine } from '@/components/ui/progress-line';
import { TextButton } from '@/components/ui/text-button';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getItemById } from '@/lib/db/items';
import { needsKeys, STEAM_FAILURE_TEXT, type SteamFailure } from '@/lib/import/steam-account';
import { loadAchievements, type Achievement } from '@/lib/import/steam-achievements';
import { todayDate } from '@/lib/tracking';

const ICON_SIZE = 48;
const ROW_HEIGHT = 88;

type State =
  | { step: 'loading' }
  | { step: 'failed'; reason: SteamFailure }
  | { step: 'ready'; title: string; achievements: Achievement[] };

// Steam achievements of a game. They are read from Steam each time the screen opens.
export default function AchievementsScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [state, setState] = useState<State>({ step: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<State> => {
      const item = await getItemById(db, id);
      if (!item) return { step: 'ready', title: '', achievements: [] };
      const result = await loadAchievements(db, item);
      return result.ok
        ? { step: 'ready', title: item.title, achievements: result.achievements }
        : { step: 'failed', reason: result.reason };
    };
    load()
      .catch((): State => ({ step: 'failed', reason: 'server' }))
      .then((next) => {
        if (active) setState(next);
      });
    return () => {
      active = false;
    };
  }, [db, id, attempt]);

  const retry = () => {
    setState({ step: 'loading' });
    setAttempt((value) => value + 1);
  };

  if (state.step === 'ready' && state.achievements.length > 0) {
    const { title, achievements } = state;
    const unlocked = achievements.filter((achievement) => achievement.unlocked).length;
    const ratio = unlocked / achievements.length;
    return (
      <>
        <View style={styles.header}>
          <AppText variant="title">{title}</AppText>
          <View style={styles.progress}>
            <ProgressLine ratio={ratio} />
            <AppText variant="small" tone="muted">
              {`${unlocked}/${achievements.length} · ${Math.floor(ratio * 100)}%`}
            </AppText>
          </View>
        </View>
        <FlatList
          data={achievements}
          keyExtractor={(achievement) => achievement.id}
          renderItem={({ item }) => <AchievementRow achievement={item} />}
          getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
        />
      </>
    );
  }

  return (
    <View style={styles.message}>
      {state.step === 'loading' && <ActivityIndicator color={colors.accent} />}
      {state.step === 'ready' && <AppText tone="muted">This game has no Steam achievements.</AppText>}
      {state.step === 'failed' && (
        <>
          <AppText tone="muted" style={styles.centered}>
            {STEAM_FAILURE_TEXT[state.reason]}
          </AppText>
          <TextButton label="Try again" onPress={retry} />
          {needsKeys(state.reason) && (
            <TextButton icon="key-outline" label="Service keys" onPress={() => router.push('/keys')} />
          )}
        </>
      )}
    </View>
  );
}

function AchievementRow({ achievement }: { achievement: Achievement }) {
  const { colors } = useTheme();
  const { name, description, iconUrl, unlocked, unlockedAt, rarity } = achievement;
  const facts = [
    unlocked ? (unlockedAt ? `Unlocked ${todayDate(new Date(unlockedAt))}` : 'Unlocked') : 'Locked',
    rarity === null ? null : `${rarity}% of players`,
  ];
  return (
    <View accessible style={[styles.row, { borderBottomColor: colors.border }]}>
      <Image
        source={iconUrl ? { uri: iconUrl } : null}
        cachePolicy="disk"
        recyclingKey={achievement.id}
        transition={0}
        style={[styles.icon, { backgroundColor: colors.surfaceMuted }]}
      />
      <View style={styles.texts}>
        <AppText numberOfLines={1} tone={unlocked ? 'default' : 'muted'} style={styles.name}>
          {name}
        </AppText>
        <AppText variant="small" tone="muted" numberOfLines={1}>
          {description ?? 'Hidden achievement'}
        </AppText>
        <AppText variant="small" tone={unlocked ? 'accent' : 'muted'} numberOfLines={1}>
          {facts.filter(Boolean).join(' · ')}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: Radius.sm,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontWeight: '600',
  },
});
