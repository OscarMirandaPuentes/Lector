import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { BOOK_ROW_HEIGHT, BookRow } from '@/components/book-row';
import { AppText } from '@/components/ui/app-text';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { countActiveItems, listItems } from '@/lib/db/items';
import type { Item } from '@/lib/types';

const SEARCH_DELAY_MS = 200;

export default function LibraryScreen() {
  const db = useSQLiteContext();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState<number | null>(null);

  // Espera 200 ms después de la última tecla antes de buscar.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // Recarga al entrar en la pestaña (por ejemplo, después de escanear) y al cambiar la búsqueda.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([listItems(db, 'book', debouncedSearch), countActiveItems(db, 'book')]).then(
        ([list, count]) => {
          if (!active) return;
          setItems(list);
          setTotal(count);
        },
      );
      return () => {
        active = false;
      };
    }, [db, debouncedSearch]),
  );

  const openBook = useCallback((id: string) => router.push({ pathname: '/book/[id]', params: { id } }), []);

  if (total === 0) {
    return (
      <View style={styles.empty}>
        <AppText variant="title">Tu biblioteca está vacía</AppText>
        <AppText tone="muted" style={styles.centered}>
          Escanea el código de barras de un libro para agregarlo.
        </AppText>
        <TextButton variant="primary" icon="barcode-outline" label="Escanear" onPress={() => router.navigate('/')} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TextField
          placeholder="Buscar por título, autor o ISBN"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {total !== null && (
          <AppText variant="small" tone="muted">
            {debouncedSearch.trim()
              ? `${items.length} de ${total} ${total === 1 ? 'libro' : 'libros'}`
              : `${total} ${total === 1 ? 'libro' : 'libros'}`}
          </AppText>
        )}
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BookRow item={item} onPress={openBook} />}
        getItemLayout={(_, index) => ({ length: BOOK_ROW_HEIGHT, offset: BOOK_ROW_HEIGHT * index, index })}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          total !== null ? (
            <AppText tone="muted" style={styles.noResults}>
              Sin resultados para &quot;{debouncedSearch.trim()}&quot;.
            </AppText>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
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
  noResults: {
    padding: Spacing.lg,
    textAlign: 'center',
  },
});
