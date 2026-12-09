import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { createManualBook, type ManualBookInput } from '@/lib/books';
import type { Item } from '@/lib/types';

type Errors = Partial<Record<keyof ManualBookInput, string>>;

// Alta manual para libros que no aparecen en las APIs.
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
  const [errors, setErrors] = useState<Errors>({});
  const [duplicate, setDuplicate] = useState<Item | null>(null);
  const [saving, setSaving] = useState(false);

  const setField = (field: keyof ManualBookInput) => (value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  const save = async () => {
    setSaving(true);
    try {
      const result = await createManualBook(db, form);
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
});
