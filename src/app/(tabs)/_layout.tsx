import { router, Tabs } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { IconSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { refreshStaleItems } from '@/lib/catalog';

// Main menu: bottom tab bar with an icon and a short label (CLAUDE.md).
export default function TabsLayout() {
  const { colors } = useTheme();
  const db = useSQLiteContext();

  // In the background, once per start. If it fails (for example, offline), the next start tries again.
  useEffect(() => {
    refreshStaleItems(db).catch(() => {});
  }, [db]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarHideOnKeyboard: true,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerRight: () => (
            <IconButton icon="stats-chart-outline" accessibilityLabel="Stats" onPress={() => router.push('/stats')} />
          ),
          headerRightContainerStyle: { paddingRight: Spacing.xs },
          tabBarIcon: ({ color }) => <Icon name="home-outline" color={color} size={IconSize.tab} />,
        }}
      />
      <Tabs.Screen
        name="collection"
        options={{
          title: 'Collection',
          tabBarIcon: ({ color }) => <Icon name="library-outline" color={color} size={IconSize.tab} />,
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Add',
          headerShown: false,
          tabBarIcon: ({ color }) => <Icon name="add-circle-outline" color={color} size={IconSize.tab} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => <Icon name="settings-outline" color={color} size={IconSize.tab} />,
        }}
      />
    </Tabs>
  );
}
