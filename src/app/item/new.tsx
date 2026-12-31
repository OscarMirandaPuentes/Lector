import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';

import { takeCoverPhoto } from '@/components/cover-photo';
import { GameCopyPicker } from '@/components/game-copy-picker';
import { ItemCover } from '@/components/item-cover';
import { replaceWithItem } from '@/components/open-item';
import { PhysicalPicker } from '@/components/physical-picker';
import { PlatformPicker } from '@/components/platform-picker';
import { AppText } from '@/components/ui/app-text';
import { Banner } from '@/components/ui/banner';
import { Select, type Choice } from '@/components/ui/select';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { getLastManualItem } from '@/lib/db/items';
import { createManualItem } from '@/lib/manual';
import { EMPTY_MANUAL_INPUT, MANUAL_FIELDS, type ManualErrors, type ManualItemInput } from '@/lib/manual-input';
import { toggledFormat } from '@/lib/physical';
import type { GameCopies } from '@/lib/platforms';
import { draftFromPrevious } from '@/lib/series';
import { FORMAT_LABEL, ITEM_FORMATS, ITEM_TYPES, statusChoices, TYPE_LABEL } from '@/lib/tracking';
import type { Item, ItemFormat } from '@/lib/types';

const FORMATS: Choice<ItemFormat | null>[] = [
  { value: null, label: 'No format' },
  ...ITEM_FORMATS.map((format) => ({ value: format, label: FORMAT_LABEL[format] })),
];

type TextKey = Exclude<keyof ManualItemInput, 'format' | 'status' | 'platforms' | 'physicalPlatforms' | 'physical'>;

// Manual entry for any type. For books, it suggests the next volume of the last manually added book.
export default function NewItemScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ type?: string; isbn?: string; scanned?: string }>();
  const type = ITEM_TYPES.find((itemType) => itemType === params.type) ?? 'book';
  const fields = MANUAL_FIELDS[type];
  const [form, setForm] = useState<ManualItemInput>({
    ...EMPTY_MANUAL_INPUT,
    isbn: params.isbn ?? '',
    // The scanner read its barcode, but no catalog has it.
    physical: params.scanned ? ['print'] : [],
  });
  const [template, setTemplate] = useState<Item | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [errors, setErrors] = useState<ManualErrors>({});
  const [duplicate, setDuplicate] = useState<Item | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);

  // On open, copies author and publisher from the last manually added book and raises the volume number.
  // Only fills in fields the user has not typed in yet.
  useEffect(() => {
    if (type !== 'book') return;
    let active = true;
    void getLastManualItem(db, 'book').then((previous) => {
      if (!active || !previous) return;
      const draft = draftFromPrevious(previous);
      setTemplate(previous);
      setForm((current) => ({
        ...current,
        title: current.title || draft.title,
        creator: current.creator || draft.author,
        publisher: current.publisher || draft.publisher,
      }));
    });
    return () => {
      active = false;
    };
  }, [db, type]);

  const setField = (field: TextKey) => (value: string) => setForm((current) => ({ ...current, [field]: value }));

  const setCopies = ({ platforms, physicalPlatforms, physical }: GameCopies) =>
    setForm((current) => ({ ...current, platforms, physicalPlatforms, physical }));

  const clearTemplate = () => {
    setTemplate(null);
    setForm((current) => ({ ...current, title: '', creator: '', publisher: '' }));
  };

  const captureCover = async () => {
    setCoverError(null);
    try {
      const result = await takeCoverPhoto();
      if (result.status === 'taken') setCoverUri(result.uri);
      if (result.status === 'denied') setCoverError('Allow camera access to take the photo.');
    } catch {
      setCoverError('Could not take the photo.');
    }
  };

  const save = async () => {
    setSaving(true);
    setSaveError(false);
    try {
      const result = await createManualItem(db, type, form, coverUri);
      if (result.kind === 'invalid') {
        setErrors(result.errors);
        setDuplicate(null);
      } else if (result.kind === 'duplicate') {
        setErrors({});
        setDuplicate(result.item);
      } else {
        replaceWithItem(result.item.id);
      }
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <Stack.Screen options={{ title: `Add ${TYPE_LABEL[type].toLowerCase()}` }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {template && (
          <Banner
            title="Details copied"
            message={`From "${template.title}". Check before saving.`}
            icon="copy-outline"
            actions={[{ label: 'Clear', onPress: clearTemplate }]}
          />
        )}
        {fields.isbn && (
          <TextField
            label="ISBN"
            value={form.isbn}
            onChangeText={setField('isbn')}
            error={errors.isbn}
            autoCapitalize="characters"
            autoCorrect={false}
          />
        )}
        <TextField label="Title" value={form.title} onChangeText={setField('title')} error={errors.title} />
        {fields.platforms && (
          <>
            <PlatformPicker value={form} onChange={setCopies} />
            <TextField
              label="Other platform"
              value={form.platform}
              onChangeText={setField('platform')}
              placeholder="Epic Games, GOG..."
            />
          </>
        )}
        {type === 'game' ? (
          <GameCopyPicker value={form} onChange={setCopies} />
        ) : (
          <PhysicalPicker
            type={type}
            value={form.physical}
            onToggle={(format) =>
              setForm((current) => ({ ...current, physical: toggledFormat(type, current.physical, format) }))
            }
          />
        )}
        {fields.creator && (
          <TextField label={fields.creator} value={form.creator} onChangeText={setField('creator')} />
        )}
        {fields.publisher && (
          <TextField label="Publisher" value={form.publisher} onChangeText={setField('publisher')} />
        )}
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField
              label="Year"
              value={form.year}
              onChangeText={setField('year')}
              error={errors.year}
              keyboardType="number-pad"
              maxLength={4}
            />
          </View>
          {fields.total && (
            <View style={styles.flex}>
              <TextField
                label={fields.total}
                value={form.total}
                onChangeText={setField('total')}
                error={errors.total}
                keyboardType="number-pad"
              />
            </View>
          )}
        </View>
        {fields.format && (
          <Select
            label="Format"
            options={FORMATS}
            value={form.format}
            onChange={(format) => setForm((current) => ({ ...current, format }))}
          />
        )}
        <Select
          label="Status"
          options={statusChoices(type)}
          value={form.status}
          onChange={(status) => setForm((current) => ({ ...current, status }))}
        />

        <View style={styles.section}>
          <AppText variant="small" tone="muted">
            Cover
          </AppText>
          <View style={styles.coverRow}>
            <ItemCover uri={coverUri} width={72} />
            <View style={styles.coverActions}>
              <TextButton
                icon="camera-outline"
                label={coverUri ? 'Change photo' : 'Take photo'}
                onPress={() => void captureCover()}
              />
              {coverUri && <TextButton label="Remove" variant="plain" onPress={() => setCoverUri(null)} />}
              {coverError && (
                <AppText variant="small" tone="danger">
                  {coverError}
                </AppText>
              )}
            </View>
          </View>
        </View>

        {duplicate && (
          <Banner
            title="Already in your collection"
            message={duplicate.title}
            icon="checkmark-circle-outline"
            actions={[
              {
                label: 'View',
                onPress: () => replaceWithItem(duplicate.id),
              },
            ]}
          />
        )}
        {saveError && <AppText tone="danger">Could not save. Try again.</AppText>}
        <TextButton variant="primary" label="Save" loading={saving} onPress={() => void save()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  flex: {
    flex: 1,
  },
  section: {
    gap: Spacing.xs,
  },
  coverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  coverActions: {
    flex: 1,
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
});
