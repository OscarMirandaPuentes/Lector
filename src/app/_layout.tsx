import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { useTheme } from '@/hooks/use-theme';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/lib/db/migrations';

// Root: database (with migrations at startup), theme, and a Stack that holds the tabs
// and the detail screens that open on top.
export default function RootLayout() {
  const { scheme, colors } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
      <ThemeProvider value={navigationTheme}>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* It draws its own bar over the cover (src/components/detail-bar.tsx). */}
          <Stack.Screen name="item/[id]" options={{ title: 'Details', headerShown: false }} />
          <Stack.Screen name="group/[id]" options={{ title: 'Group' }} />
          <Stack.Screen name="volumes/[id]" options={{ title: 'Volumes' }} />
          <Stack.Screen name="volume-photos/[id]" options={{ title: 'Cover photos' }} />
          <Stack.Screen name="episodes/[id]" options={{ title: 'Episodes' }} />
          <Stack.Screen name="achievements/[id]" options={{ title: 'Achievements' }} />
          <Stack.Screen name="stats" options={{ title: 'Stats' }} />
          <Stack.Screen name="years" options={{ title: 'Assign years' }} />
          <Stack.Screen name="filters" options={{ title: 'Filters' }} />
          <Stack.Screen name="scan" options={{ title: 'Scan books' }} />
          <Stack.Screen name="item/new" options={{ title: 'Add' }} />
          <Stack.Screen name="keys" options={{ title: 'Service keys' }} />
          <Stack.Screen name="import-steam" options={{ title: 'Import from Steam' }} />
          <Stack.Screen name="match-anime" options={{ title: 'Match anime' }} />
          <Stack.Screen name="group-items" options={{ title: 'Group items' }} />
          <Stack.Screen name="group-seasons" options={{ title: 'Group seasons' }} />
          <Stack.Screen name="group-volumes" options={{ title: 'Group volumes' }} />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </SQLiteProvider>
  );
}
