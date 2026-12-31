import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { completeEntry, findKnown, type AddChoices, type KnownItem } from '@/lib/catalog';
import { toggledFormat } from '@/lib/physical';
import { NO_COPIES, type GameCopies } from '@/lib/platforms';
import { FORMAT_LABEL, formatTotal, statusChoices, todayDate, TYPE_LABEL } from '@/lib/tracking';
import type { ItemStatus, NewItemInput } from '@/lib/types';
import { yearChoices } from '@/lib/years';

import { GameCopyPicker } from './game-copy-picker';
import { ItemCover } from './item-cover';
import { PhysicalPicker } from './physical-picker';
import { PlatformPicker } from './platform-picker';
import { AppText } from './ui/app-text';
import { Banner } from './ui/banner';
import { Dialog } from './ui/dialog';
import { Select } from './ui/select';
import { TextButton } from './ui/text-button';

const COVER_WIDTH = 96;

type AddPreviewProps = {
  entry: NewItemInput;
  onClose: () => void;
  onOpen: (id: string) => void;
  // openVolumes: only for a manga, to say next which of its volumes the user has.
  onAdd: (entry: NewItemInput, choices: AddChoices, openVolumes: boolean) => Promise<void>;
};

// What a search result is, before it is saved: the user checks it, chooses the status and adds it.
export function AddPreview({ entry, onClose, onOpen, onAdd }: AddPreviewProps) {
  const db = useSQLiteContext();
  // Asked only once: the data of the search is shown meanwhile, and adding waits for the answer.
  const [request] = useState(() => completeEntry(entry));
  const [details, setDetails] = useState(entry);
  // Undefined until the collection has been checked.
  const [known, setKnown] = useState<KnownItem | null | undefined>(undefined);
  const [status, setStatus] = useState<ItemStatus | null>(null);
  // Only for something completed: the year it was finished.
  const [finishedAt, setFinishedAt] = useState<string | null>(null);
  // The physical copies are never guessed: a catalog does not know what the user has.
  const [copies, setCopies] = useState<GameCopies>({ ...NO_COPIES, platforms: entry.platforms ?? [] });
  // Which of its buttons is saving.
  const [adding, setAdding] = useState<'item' | 'volumes' | null>(null);
  const isOpen = useRef(true);

  useEffect(() => {
    isOpen.current = true;
    void request.then((complete) => {
      if (isOpen.current) setDetails(complete);
    });
    findKnown(db, entry)
      .catch(() => null)
      .then((found) => {
        if (isOpen.current) setKnown(found);
      });
    return () => {
      isOpen.current = false;
    };
  }, [db, entry, request]);

  const add = async (button: 'item' | 'volumes') => {
    setAdding(button);
    const complete = await request;
    // Closing the panel while it waits cancels it.
    if (isOpen.current) await onAdd(complete, { status, ...copies, finishedAt }, button === 'volumes');
  };

  const facts = [TYPE_LABEL[details.type], details.format && FORMAT_LABEL[details.format], details.releaseYear]
    .filter(Boolean)
    .join(' · ');
  const volumes = details.volumesTotal ? `${details.volumesTotal} ${details.volumesTotal === 1 ? 'volume' : 'volumes'}` : null;
  const total = [formatTotal(details), volumes].filter(Boolean).join(' · ');

  return (
    <Dialog title={details.title} onClose={onClose}>
      {/* Everything scrolls except the buttons, so they are always visible. */}
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.summary}>
          <ItemCover uri={details.coverUrl ?? null} width={COVER_WIDTH} />
          <View style={styles.facts}>
            {details.subtitle && <AppText>{details.subtitle}</AppText>}
            <AppText variant="small" tone="muted">
              {facts}
            </AppText>
            {details.creators && details.creators.length > 0 && (
              <AppText variant="small" tone="muted">
                {details.creators.join(', ')}
              </AppText>
            )}
            {total ? (
              <AppText variant="small" tone="muted">
                {total}
              </AppText>
            ) : null}
          </View>
        </View>
        {known && (
          <Banner
            title={known.kind === 'same' ? 'Already in your collection' : 'You may already have this'}
            message={known.item.title}
            icon={known.kind === 'same' ? 'checkmark-circle-outline' : 'help-circle-outline'}
            iconTone={known.kind === 'same' ? 'accent' : 'muted'}
            actions={[{ label: 'View', onPress: () => onOpen(known.item.id) }]}
          />
        )}
        {known?.kind !== 'same' && (
          <>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Select label="Status" options={statusChoices(entry.type)} value={status} onChange={setStatus} />
              </View>
              {status === 'completed' && (
                <View style={styles.flex}>
                  <Select
                    label="Finished"
                    options={[
                      { value: null, label: 'Not set' },
                      ...yearChoices(todayDate(), details.releaseYear).map((year) => ({ value: year, label: year })),
                    ]}
                    value={finishedAt}
                    onChange={setFinishedAt}
                  />
                </View>
              )}
            </View>
            {entry.type === 'game' ? (
              <>
                <PlatformPicker value={copies} onChange={setCopies} />
                <GameCopyPicker value={copies} onChange={setCopies} />
              </>
            ) : (
              <PhysicalPicker
                type={entry.type}
                value={copies.physical}
                onToggle={(format) =>
                  setCopies((current) => ({ ...current, physical: toggledFormat(entry.type, current.physical, format) }))
                }
              />
            )}
          </>
        )}
        {details.description && (
          <AppText variant="small" tone="muted">
            {details.description}
          </AppText>
        )}
      </ScrollView>
      {known?.kind !== 'same' && (
        <View style={styles.buttons}>
          <TextButton
            variant="primary"
            label={known ? 'Add anyway' : 'Add'}
            disabled={known === undefined || adding !== null}
            loading={adding === 'item'}
            onPress={() => void add('item')}
          />
          {/* The physical copies of a manga are its volumes. */}
          {entry.type === 'manga' && (
            <>
              <TextButton
                icon="library-outline"
                label="Add with my volumes"
                disabled={known === undefined || adding !== null}
                loading={adding === 'volumes'}
                onPress={() => void add('volumes')}
              />
              <AppText variant="small" tone="muted">
                {volumes ? `It has ${volumes}.` : 'AniList does not say how many volumes it has.'} Choose the ones you
                have and take a photo of each cover.
              </AppText>
            </>
          )}
        </View>
      )}
    </Dialog>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
  },
  summary: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  facts: {
    flex: 1,
    gap: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  buttons: {
    gap: Spacing.md,
    paddingTop: Spacing.sm,
  },
});
