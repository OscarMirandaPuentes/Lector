import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CurrentCard, currentCardHeight } from '@/components/current-card';
import { ProgressDialog } from '@/components/progress-dialog';
import { RecentGameRow } from '@/components/recent-game-row';
import { AppText } from '@/components/ui/app-text';
import { Banner, type BannerProps } from '@/components/ui/banner';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { useItemSaver } from '@/hooks/use-item-saver';
import { listItems, listSteamGames } from '@/lib/db/items';
import { getSteamRefresh, saveSteamRefresh } from '@/lib/db/preferences';
import { pendingSaves } from '@/lib/db/save-queue';
import { describeRefresh, sortCurrent, suggestStarts, type QuickAction, type SteamRefresh } from '@/lib/home';
import { needsKeys, STEAM_FAILURE_TEXT } from '@/lib/import/steam-account';
import { refreshSteam, type SteamRefreshResult } from '@/lib/import/steam-refresh';
import { changeStatus, stepProgress, todayDate } from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';

const CARD_MIN_WIDTH = 160;
const MIN_COLUMNS = 2;

type HomeData = { items: Item[]; suggested: Item[]; refresh: SteamRefresh | null };

// The detail screen reads the item again, so it waits for the last tap to be saved.
const openItem = (id: string) =>
  void pendingSaves().then(() => router.push({ pathname: '/item/[id]', params: { id } }));

function noticeOf(result: SteamRefreshResult): BannerProps {
  if (!result.ok) {
    return {
      title: 'Not updated',
      message: STEAM_FAILURE_TEXT[result.reason],
      icon: 'alert-circle-outline',
      iconTone: 'danger',
      actions: needsKeys(result.reason) ? [{ label: 'Service keys', onPress: () => router.push('/keys') }] : [],
    };
  }
  const { updated, missing } = result;
  return {
    title: updated === 0 ? 'Already up to date' : `${updated} ${updated === 1 ? 'game' : 'games'} updated`,
    message:
      missing.length === 0
        ? undefined
        : missing.length === 1
          ? `You also played ${missing[0]}, which is not imported yet.`
          : `You also played ${missing.length} games that are not imported yet.`,
    icon: 'checkmark-circle-outline',
    actions: missing.length > 0 ? [{ label: 'Import from Steam', onPress: () => router.push('/import-steam') }] : [],
  };
}

// First tab: what the user is watching, playing or reading now, with one button to update each item.
export default function HomeScreen() {
  const db = useSQLiteContext();
  const window = useWindowDimensions();
  const saveItem = useItemSaver();
  const [data, setData] = useState<HomeData | null>(null);
  const [typingId, setTypingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<BannerProps | null>(null);
  const [updating, setUpdating] = useState(false);
  // The same data as the state, for taps that arrive before the screen is drawn again.
  const latest = useRef<HomeData | null>(null);
  const changes = useRef(0);

  const show = useCallback((next: HomeData) => {
    latest.current = next;
    setData(next);
  }, []);

  // Reads everything again. The order only changes here, never while the user is tapping.
  const load = useCallback(async () => {
    let before: number;
    let next: HomeData;
    do {
      before = changes.current;
      await pendingSaves();
      const refresh = await getSteamRefresh().catch(() => null);
      const [items, games] = await Promise.all([
        listItems(db, { status: 'in_progress' }),
        listSteamGames(db, refresh?.recentAppIds ?? []),
      ]);
      next = { items: sortCurrent(items), suggested: suggestStarts(games, refresh), refresh };
      // A tap during the reading would be lost from the screen, so it is read again.
    } while (before !== changes.current);
    show(next);
  }, [db, show]);

  useFocusEffect(
    useCallback(() => {
      void load();
      // Undo must not act on an item that was changed in another screen.
      return () => setNotice(null);
    }, [load]),
  );

  // Shows a change at once and saves it in the background.
  const change = useCallback(
    (id: string, patch: ItemPatch, toItems: (items: Item[]) => Item[]) => {
      if (!latest.current) return;
      changes.current++;
      show({
        ...latest.current,
        items: toItems(latest.current.items),
        suggested: latest.current.suggested.filter((item) => item.id !== id),
      });
      saveItem(id, patch);
    },
    [saveItem, show],
  );

  const setProgress = useCallback(
    (id: string, progress: number | null) =>
      change(id, { progress }, (items) => items.map((item) => (item.id === id ? { ...item, progress } : item))),
    [change],
  );

  const complete = useCallback(
    (item: Item, index: number) => {
      const undo = () => {
        setNotice(null);
        change(
          item.id,
          { status: item.status, progress: item.progress, finishedAt: item.finishedAt },
          (items) => [...items.slice(0, index), item, ...items.slice(index)],
        );
      };
      change(item.id, changeStatus(item, 'completed', todayDate()), (items) =>
        items.filter((other) => other.id !== item.id),
      );
      setNotice({
        title: 'Completed',
        message: item.title,
        icon: 'checkmark-circle-outline',
        actions: [
          { label: 'Undo', onPress: undo },
          { label: 'Rate it', onPress: () => openItem(item.id) },
        ],
      });
    },
    [change],
  );

  const act = useCallback(
    (id: string, action: QuickAction) => {
      const items = latest.current?.items ?? [];
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) return;
      if (action === 'type') setTypingId(id);
      else if (action === 'step') setProgress(id, stepProgress(items[index], 1));
      else complete(items[index], index);
    },
    [complete, setProgress],
  );

  const start = (item: Item) => {
    const patch = changeStatus(item, 'in_progress', todayDate());
    change(item.id, patch, (items) => [{ ...item, ...patch }, ...items]);
  };

  const updateFromSteam = async () => {
    setUpdating(true);
    setNotice(null);
    try {
      await pendingSaves();
      const result = await refreshSteam(db);
      if (result.ok) {
        await saveSteamRefresh(result.refresh);
        await load();
      }
      setNotice(noticeOf(result));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setNotice({ title: 'Not updated', message, icon: 'alert-circle-outline', iconTone: 'danger' });
    } finally {
      setUpdating(false);
    }
  };

  // Nothing is drawn until the first reading ends, which only takes an instant.
  if (!data) return null;

  const contentWidth = window.width - Spacing.lg * 2;
  const columns = Math.max(MIN_COLUMNS, Math.floor((contentWidth + Spacing.lg) / (CARD_MIN_WIDTH + Spacing.lg)));
  const cardWidth = Math.floor((contentWidth - Spacing.lg * (columns - 1)) / columns);
  const rowHeight = currentCardHeight(cardWidth) + Spacing.lg;
  const typing = data.items.find((item) => item.id === typingId);

  return (
    <View style={styles.screen}>
      <View style={styles.steam}>
        <View style={styles.flex}>
          <AppText style={styles.strong}>Steam</AppText>
          <AppText variant="small" tone="muted">
            {describeRefresh(data.refresh)}
          </AppText>
        </View>
        <TextButton icon="refresh-outline" label="Update" loading={updating} onPress={() => void updateFromSteam()} />
      </View>
      <FlatList
        key={columns}
        data={data.items}
        numColumns={columns}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <CurrentCard item={item} width={cardWidth} onOpen={openItem} onAction={act} />}
        getItemLayout={(_, index) => ({ length: rowHeight, offset: rowHeight * index, index })}
        columnWrapperStyle={styles.cards}
        ListEmptyComponent={
          <View style={styles.empty}>
            <AppText variant="title">Nothing in progress</AppText>
            <AppText tone="muted" style={styles.centered}>
              Set an item to In progress and it will appear here.
            </AppText>
            <TextButton label="Open collection" onPress={() => router.navigate('/collection')} />
          </View>
        }
        ListFooterComponent={
          data.suggested.length > 0 ? (
            <View style={styles.recent}>
              <AppText variant="label" tone="muted">
                Played recently
              </AppText>
              {data.suggested.map((item) => (
                <RecentGameRow key={item.id} item={item} onOpen={openItem} onStart={() => start(item)} />
              ))}
            </View>
          ) : undefined
        }
      />
      {notice && (
        <View style={styles.notice}>
          <Banner {...notice} onDismiss={() => setNotice(null)} />
        </View>
      )}
      {typing && (
        <ProgressDialog
          item={typing}
          onSave={(progress) => setProgress(typing.id, progress)}
          onClose={() => setTypingId(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  strong: {
    fontWeight: '600',
  },
  steam: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  // The bottom margin is part of the row height given to getItemLayout.
  cards: {
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
  },
  centered: {
    textAlign: 'center',
  },
  recent: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  notice: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
});
