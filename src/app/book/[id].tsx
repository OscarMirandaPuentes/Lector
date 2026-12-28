import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { takeCoverPhoto } from '@/components/cover-photo';
import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { deleteLocalCover, isLocalCover, storeCoverPhoto } from '@/lib/covers';
import { getItemById, softDeleteItem, updateItem } from '@/lib/db/items';
import type { Item, ItemCondition, ItemSource } from '@/lib/types';

const SOURCE_LABEL: Record<ItemSource, string> = {
  google_books: 'Google Books',
  open_library: 'Open Library',
  igdb: 'IGDB',
  manual: 'Ingreso manual',
};

const CONDITIONS: { value: ItemCondition; label: string }[] = [
  { value: 'new', label: 'Nuevo' },
  { value: 'used', label: 'Usado' },
];

export default function BookScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  const [notes, setNotes] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getItemById(db, id).then((found) => {
        if (!active) return;
        setItem(found && !found.deletedAt ? found : null);
        setNotes(found?.notes ?? '');
      });
      return () => {
        active = false;
      };
    }, [db, id]),
  );

  if (item === undefined) return null;
  if (item === null) {
    return (
      <View style={styles.missing}>
        <AppText tone="muted">Este libro ya no está en tu colección.</AppText>
      </View>
    );
  }

  const setCondition = async (value: ItemCondition) => {
    // Tocar el estado seleccionado lo quita.
    const next = item.condition === value ? null : value;
    setItem((await updateItem(db, item.id, { condition: next })) ?? item);
  };

  const saveNotes = async () => {
    const value = notes.trim() || null;
    if (value === item.notes) return;
    setItem((await updateItem(db, item.id, { notes: value })) ?? item);
  };

  // Sirve para libros sin portada (manuales o sin imagen en la fuente) o con una portada incorrecta.
  const changeCover = async () => {
    try {
      const result = await takeCoverPhoto();
      if (result.status === 'denied') {
        Alert.alert('Cámara sin permiso', 'Permite el acceso a la cámara en los ajustes del teléfono.');
        return;
      }
      if (result.status !== 'taken') return;
      const previous = item.coverUrl;
      const updated = await updateItem(db, item.id, { coverUrl: await storeCoverPhoto(result.uri) });
      if (updated) {
        setItem(updated);
        deleteLocalCover(previous);
      }
    } catch {
      Alert.alert('Portada', 'No se pudo guardar la foto.');
    }
  };

  const confirmDelete = () => {
    Alert.alert('Eliminar libro', `Se quitará "${item.title}" de tu colección.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await softDeleteItem(db, item.id);
          router.back();
        },
      },
    ]);
  };

  const facts = [
    item.publisher,
    item.releaseYear?.toString(),
    item.pageCount ? `${item.pageCount} páginas` : null,
    item.language?.toUpperCase(),
  ].filter(Boolean);
  const notesChanged = (notes.trim() || null) !== item.notes;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.top}>
        <BookCover uri={item.coverUrl} width={112} />
        <View style={styles.topTexts}>
          <AppText variant="title">{item.title}</AppText>
          {item.subtitle ? <AppText tone="muted">{item.subtitle}</AppText> : null}
          {item.creators.length > 0 && <AppText>{item.creators.join(', ')}</AppText>}
          {facts.length > 0 && (
            <AppText variant="small" tone="muted">
              {facts.join(' · ')}
            </AppText>
          )}
          {item.barcode ? (
            <AppText variant="small" tone="muted">
              ISBN {item.barcode}
            </AppText>
          ) : null}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="label" tone="muted">
          Estado
        </AppText>
        <View style={styles.conditions}>
          {CONDITIONS.map((condition) => (
            <TextButton
              key={condition.value}
              label={condition.label}
              variant={item.condition === condition.value ? 'primary' : 'secondary'}
              onPress={() => void setCondition(condition.value)}
              style={styles.condition}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="label" tone="muted">
          Notas
        </AppText>
        <TextField
          value={notes}
          onChangeText={setNotes}
          onBlur={() => void saveNotes()}
          placeholder="Edición, dedicatoria, dónde está guardado..."
          multiline
          style={styles.notes}
        />
        {notesChanged && (
          <TextButton label="Guardar notas" variant="plain" onPress={() => void saveNotes()} style={styles.saveNotes} />
        )}
      </View>

      {item.description ? (
        <View style={styles.section}>
          <AppText variant="label" tone="muted">
            Descripción
          </AppText>
          <AppText>{item.description}</AppText>
        </View>
      ) : null}

      <AppText variant="small" tone="muted">
        Datos: {SOURCE_LABEL[item.source]}
      </AppText>

      <View style={[styles.actions, { borderTopColor: colors.border }]}>
        <ListRow
          icon="camera-outline"
          label={isLocalCover(item.coverUrl) ? 'Cambiar foto de portada' : 'Tomar foto de portada'}
          onPress={() => void changeCover()}
          showChevron={false}
        />
        <ListRow icon="trash-outline" label="Eliminar de la colección" tone="danger" onPress={confirmDelete} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  top: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  topTexts: {
    flex: 1,
    gap: Spacing.xs,
  },
  section: {
    gap: Spacing.sm,
  },
  conditions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  condition: {
    flex: 1,
  },
  notes: {
    minHeight: 88,
    paddingTop: Spacing.md,
    textAlignVertical: 'top',
  },
  saveNotes: {
    alignSelf: 'flex-end',
  },
  actions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: -Spacing.lg,
  },
});
