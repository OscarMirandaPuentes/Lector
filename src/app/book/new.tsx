import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { takeCoverPhoto } from '@/components/cover-photo';
import { AppText } from '@/components/ui/app-text';
import { Banner } from '@/components/ui/banner';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { createManualBook, type ManualBookInput } from '@/lib/books';
import { getLastManualItem } from '@/lib/db/items';
import { draftFromPrevious } from '@/lib/series';
import type { Item } from '@/lib/types';

type Errors = Partial<Record<keyof ManualBookInput, string>>;

// Alta manual para libros que no aparecen en las APIs.
// Propone el siguiente tomo del último libro agregado a mano y permite fotografiar la portada.
export default function NewBookScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ isbn?: string }>();
  const [form, setForm] = useState<ManualBookInput>({
    isbn: params.isbn ?? '',
    title: '',
    author: '',
    publisher: '',
    year: '',
  });
  const [template, setTemplate] = useState<Item | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [duplicate, setDuplicate] = useState<Item | null>(null);
  const [saving, setSaving] = useState(false);

  // Al abrir, copia autor y editorial del último libro agregado a mano y sube el número de tomo.
  // Solo llena los campos que el usuario todavía no escribió.
  useEffect(() => {
    let active = true;
    void getLastManualItem(db, 'book').then((previous) => {
      if (!active || !previous) return;
      const draft = draftFromPrevious(previous);
      setTemplate(previous);
      setForm((current) => ({
        ...current,
        title: current.title || draft.title,
        author: current.author || draft.author,
        publisher: current.publisher || draft.publisher,
      }));
    });
    return () => {
      active = false;
    };
  }, [db]);

  const setField = (field: keyof ManualBookInput) => (value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  const clearTemplate = () => {
    setTemplate(null);
    setForm((current) => ({ ...current, title: '', author: '', publisher: '' }));
  };

  const captureCover = async () => {
    setCoverError(null);
    try {
      const result = await takeCoverPhoto();
      if (result.status === 'taken') setCoverUri(result.uri);
      if (result.status === 'denied') setCoverError('Permite el acceso a la cámara para tomar la foto.');
    } catch {
      setCoverError('No se pudo tomar la foto.');
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const result = await createManualBook(db, form, coverUri);
      if (result.kind === 'invalid') {
        setErrors(result.errors);
        setDuplicate(null);
      } else if (result.kind === 'duplicate') {
        setErrors({});
        setDuplicate(result.item);
      } else {
        router.replace({ pathname: '/book/[id]', params: { id: result.item.id } });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {template && (
          <Banner
            title="Datos copiados"
            message={`De "${template.title}". Revisa antes de guardar.`}
            icon="copy-outline"
            actions={[{ label: 'Limpiar', onPress: clearTemplate }]}
          />
        )}
        <TextField
          label="ISBN"
          value={form.isbn}
          onChangeText={setField('isbn')}
          error={errors.isbn}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <TextField label="Título" value={form.title} onChangeText={setField('title')} error={errors.title} />
        <TextField label="Autor" value={form.author} onChangeText={setField('author')} />
        <TextField label="Editorial" value={form.publisher} onChangeText={setField('publisher')} />
        <TextField
          label="Año"
          value={form.year}
          onChangeText={setField('year')}
          error={errors.year}
          keyboardType="number-pad"
          maxLength={4}
        />

        <View style={styles.coverSection}>
          <AppText variant="small" tone="muted">
            Portada
          </AppText>
          <View style={styles.coverRow}>
            <BookCover uri={coverUri} width={72} />
            <View style={styles.coverActions}>
              <TextButton
                icon="camera-outline"
                label={coverUri ? 'Cambiar foto' : 'Tomar foto'}
                onPress={() => void captureCover()}
              />
              {coverUri && <TextButton label="Quitar" variant="plain" onPress={() => setCoverUri(null)} />}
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
            title="Ya está en tu colección"
            message={duplicate.title}
            icon="checkmark-circle-outline"
            actions={[
              {
                label: 'Ver',
                onPress: () => router.replace({ pathname: '/book/[id]', params: { id: duplicate.id } }),
              },
            ]}
          />
        )}
        <TextButton variant="primary" label="Guardar" loading={saving} onPress={() => void save()} />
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
  coverSection: {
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
