import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { Spacing } from '@/constants/theme';
import { GOOGLE_BOOKS_API_KEY } from '@/lib/config';
import { countActiveItems, exportAllItems, importItems } from '@/lib/db/items';
import { buildExport, ExportFormatError, parseExport } from '@/lib/sync/format';

type Status = { tone: 'muted' | 'danger'; text: string } | null;

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const [total, setTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const refreshCount = useCallback(() => {
    void countActiveItems(db, 'book').then(setTotal);
  }, [db]);

  useFocusEffect(refreshCount);

  const exportCollection = async () => {
    setBusy(true);
    setStatus(null);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        setStatus({ tone: 'danger', text: 'Compartir no está disponible en este dispositivo.' });
        return;
      }
      const items = await exportAllItems(db);
      const date = new Date().toISOString().slice(0, 10);
      const file = new File(Paths.cache, `lector-coleccion-${date}.json`);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(buildExport(items), null, 2));
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: 'Exportar colección',
      });
    } catch {
      setStatus({ tone: 'danger', text: 'No se pudo exportar la colección.' });
    } finally {
      setBusy(false);
    }
  };

  const importCollection = async () => {
    setStatus(null);
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'application/octet-stream', 'text/plain'],
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;

    setBusy(true);
    try {
      const text = await new File(result.assets[0].uri).text();
      const summary = await importItems(db, parseExport(text));
      const parts = [
        plural(summary.inserted, 'nuevo', 'nuevos'),
        plural(summary.updated, 'actualizado', 'actualizados'),
      ];
      if (summary.skipped > 0) parts.push(plural(summary.skipped, 'omitido por repetido', 'omitidos por repetidos'));
      setStatus({ tone: 'muted', text: `Importación lista: ${parts.join(', ')}.` });
      refreshCount();
    } catch (error) {
      const text = error instanceof ExportFormatError ? error.message : 'No se pudo importar el archivo.';
      setStatus({ tone: 'danger', text });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <AppText variant="label" tone="muted" style={styles.sectionTitle}>
          Colección
        </AppText>
        <ListRow icon="library-outline" label="Libros guardados" detail={total === null ? '' : String(total)} />
      </View>

      <View style={styles.section}>
        <AppText variant="label" tone="muted" style={styles.sectionTitle}>
          Respaldo
        </AppText>
        <ListRow
          icon="share-outline"
          label="Exportar colección"
          onPress={() => void exportCollection()}
          disabled={busy}
          showChevron={false}
        />
        <ListRow
          icon="download-outline"
          label="Importar colección"
          onPress={() => void importCollection()}
          disabled={busy}
          showChevron={false}
        />
        {status && (
          <AppText variant="small" tone={status.tone} style={styles.note}>
            {status.text}
          </AppText>
        )}
        <AppText variant="small" tone="muted" style={styles.note}>
          El archivo JSON incluye todos tus libros. Importarlo combina su contenido con la colección actual sin
          duplicar libros.
        </AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="label" tone="muted" style={styles.sectionTitle}>
          Fuentes de datos
        </AppText>
        <ListRow
          icon="key-outline"
          label="Clave de Google Books"
          detail={GOOGLE_BOOKS_API_KEY ? 'Configurada' : 'Sin configurar'}
        />
        {!GOOGLE_BOOKS_API_KEY && (
          <AppText variant="small" tone="muted" style={styles.note}>
            Sin clave se consulta primero Open Library. Para usar Google Books, agrega
            EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY en el archivo .env.
          </AppText>
        )}
      </View>

      <View style={styles.section}>
        <AppText variant="label" tone="muted" style={styles.sectionTitle}>
          Acerca de
        </AppText>
        <ListRow icon="information-circle-outline" label="Versión" detail={Constants.expoConfig?.version ?? ''} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: Spacing.lg,
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.xs,
  },
  sectionTitle: {
    paddingHorizontal: Spacing.lg,
  },
  note: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
  },
});
