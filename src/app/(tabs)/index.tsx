import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CoverRow } from '@/components/cover-row';
import { CurrentCard, currentCardHeight } from '@/components/current-card';
import { FinishDialog, type FinishStatus } from '@/components/finish-dialog';
import { HeroCard } from '@/components/hero-card';
import { openItem } from '@/components/open-item';
import { ProgressDialog } from '@/components/progress-dialog';
import { StartCard, startCardHeight } from '@/components/start-card';
import { AppText } from '@/components/ui/app-text';
import { Banner, type BannerProps } from '@/components/ui/banner';
import { FloatingButton } from '@/components/ui/floating-button';
import { TextButton } from '@/components/ui/text-button';
import { FloatingButtonSize, Spacing } from '@/constants/theme';
import { useItemSaver } from '@/hooks/use-item-saver';
import { listItems, listSteamGames } from '@/lib/db/items';
import { getSteamRefresh, saveSteamRefresh } from '@/lib/db/preferences';
import { pendingSaves } from '@/lib/db/save-queue';
import {
  asksHowItEnds,
  describeRefresh,
  pickUpNext,
  sortCurrent,
  suggestStarts,
  UP_NEXT_LIMIT,
  type QuickAction,
  type SteamRefresh,
} from '@/lib/home';
import { isSteamSetUp, needsKeys, STEAM_FAILURE_TEXT } from '@/lib/import/steam-account';
import { refreshSteam, type SteamRefreshResult } from '@/lib/import/steam-refresh';
import { changeStatus, formatProgress, statusLabel, stepProgress, todayDate, TYPE_LABEL } from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';

const CURRENT_WIDTH = 144;
const START_WIDTH = 116;

type HomeData = {
  // In progress. The first one is the large card.
  items: Item[];
  upNext: Item[];
  // Games played recently that could be in progress.
  suggested: Item[];
  refresh: SteamRefresh | null;
  hasSteam: boolean;
};

// Opens an item of a row. Swiping in the details goes through the rest of that row.
const openFrom = (items: Item[]) => (id: string) => openItem(id, items.map((item) => item.id));

// "last" is the update before this one.
function noticeOf(result: SteamRefreshResult, last: SteamRefresh | null): BannerProps {
  if (!result.ok) {
    return {
      title: 'Not updated',
      message: `${STEAM_FAILURE_TEXT[result.reason]}${last ? ` ${describeRefresh(last)}.` : ''}`,
      icon: 'alert-circle-outline',
      iconTone: 'danger',
      actions: needsKeys(result.reason) ? [{ label: 'Service keys', onPress: () => router.push('/keys') }] : [],
    };
  }
  const { updated, missing, refresh } = result;
  return {
    title: updated === 0 ? 'Already up to date' : `${updated} ${updated === 1 ? 'game' : 'games'} updated`,
    message:
      missing.length === 0
        ? describeRefresh(refresh)
        : missing.length === 1
          ? `You also played ${missing[0]}, which is not imported yet.`
          : `You also played ${missing.length} games that are not imported yet.`,
    icon: 'checkmark-circle-outline',
    actions: missing.length > 0 ? [{ label: 'Import from Steam', onPress: () => router.push('/import-steam') }] : [],
  };
}

const kindOf = (item: Item) => [TYPE_LABEL[item.type], item.releaseYear].filter(Boolean).join(' · ');
const playedOf = (item: Item) => `${formatProgress(item.type, item.progress ?? 0, null)} · ${statusLabel(item.status)}`;

// First tab: what the user is watching, playing or reading now, with one button to update each item, and what could be next.
export default function HomeScreen() {
  const db = useSQLiteContext();
  const saveItem = useItemSaver();
  const [data, setData] = useState<HomeData | null>(null);
  const [typingId, setTypingId] = useState<string | null>(null);
  const [finishingId, setFinishingId] = useState<string | null>(null);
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
      const recentAppIds = refresh?.recentAppIds ?? [];
      const [items, planned, games, hasSteam] = await Promise.all([
        listItems(db, { status: 'in_progress' }),
        // Some may be left out because they are also suggested.
        listItems(db, { status: 'planned', limit: UP_NEXT_LIMIT + recentAppIds.length }),
        listSteamGames(db, recentAppIds),
        isSteamSetUp().catch(() => false),
      ]);
      const suggested = suggestStarts(games, refresh);
      next = { items: sortCurrent(items), upNext: pickUpNext(planned, suggested), suggested, refresh, hasSteam };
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
        upNext: latest.current.upNext.filter((item) => item.id !== id),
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

  const finish = useCallback(
    (id: string, status: FinishStatus) => {
      const index = latest.current?.items.findIndex((item) => item.id === id) ?? -1;
      const item = latest.current?.items[index];
      if (!item) return;
      const undo = () => {
        setNotice(null);
        change(
          item.id,
          { status: item.status, progress: item.progress, finishedAt: item.finishedAt },
          (items) => [...items.slice(0, index), item, ...items.slice(index)],
        );
      };
      change(item.id, changeStatus(item, status, todayDate()), (items) =>
        items.filter((other) => other.id !== item.id),
      );
      setNotice({
        title: statusLabel(status),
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
      const item = latest.current?.items.find((other) => other.id === id);
      if (!item) return;
      if (action === 'type') setTypingId(id);
      else if (action === 'step') setProgress(id, stepProgress(item, 1));
      else if (asksHowItEnds(item)) setFinishingId(id);
      else finish(id, 'completed');
    },
    [finish, setProgress],
  );

  const start = useCallback(
    (item: Item) => {
      const patch = changeStatus(item, 'in_progress', todayDate());
      change(item.id, patch, (items) => [{ ...item, ...patch }, ...items]);
    },
    [change],
  );

  const updateFromSteam = async () => {
    const last = latest.current?.refresh ?? null;
    setUpdating(true);
    setNotice(null);
    try {
      await pendingSaves();
      const result = await refreshSteam(db);
      if (result.ok) {
        await saveSteamRefresh(result.refresh);
        await load();
      }
      setNotice(noticeOf(result, last));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setNotice({ title: 'Not updated', message, icon: 'alert-circle-outline', iconTone: 'danger' });
    } finally {
      setUpdating(false);
    }
  };

  // Nothing is drawn until the first reading ends, which only takes an instant.
  if (!data) return null;

  const [current, ...others] = data.items;
  const typing = data.items.find((item) => item.id === typingId);
  const finishing = data.items.find((item) => item.id === finishingId);
  const openCurrent = openFrom(data.items);
  const openNext = openFrom(data.upNext);
  const openSuggested = openFrom(data.suggested);

  return (
    <View style={styles.screen}>
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={[styles.content, data.hasSteam && styles.roomForButton]}>
          {current ? (
            <HeroCard item={current} onOpen={openCurrent} onAction={act} />
          ) : (
            <View style={styles.empty}>
              <AppText variant="title">Nothing in progress</AppText>
              <AppText tone="muted" style={styles.centered}>
                Set an item to In progress and it will appear here.
              </AppText>
              <TextButton label="Open collection" onPress={() => router.navigate('/collection')} />
            </View>
          )}
          <CoverRow
            title="Continue"
            items={others}
            width={CURRENT_WIDTH}
            height={currentCardHeight(CURRENT_WIDTH)}
            renderItem={(item) => <CurrentCard item={item} width={CURRENT_WIDTH} onOpen={openCurrent} onAction={act} />}
          />
          <CoverRow
            title="Up next"
            items={data.upNext}
            width={START_WIDTH}
            height={startCardHeight(START_WIDTH)}
            renderItem={(item) => (
              <StartCard item={item} width={START_WIDTH} detail={kindOf(item)} onOpen={openNext} onStart={start} />
            )}
          />
          <CoverRow
            title="Played recently"
            items={data.suggested}
            width={START_WIDTH}
            height={startCardHeight(START_WIDTH)}
            renderItem={(item) => (
              <StartCard item={item} width={START_WIDTH} detail={playedOf(item)} onOpen={openSuggested} onStart={start} />
            )}
          />
        </ScrollView>
        {data.hasSteam && (
          <FloatingButton
            icon="sync-outline"
            accessibilityLabel={`Update from Steam. ${describeRefresh(data.refresh)}`}
            loading={updating}
            onPress={() => void updateFromSteam()}
          />
        )}
      </View>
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
      {finishing && (
        <FinishDialog
          item={finishing}
          onChoose={(status) => finish(finishing.id, status)}
          onClose={() => setFinishingId(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    gap: Spacing.xl,
    paddingBottom: Spacing.xl,
  },
  // The button does not cover the end of the last row.
  roomForButton: {
    paddingBottom: FloatingButtonSize + Spacing.xxl,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xxl,
  },
  centered: {
    textAlign: 'center',
  },
  notice: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
});
