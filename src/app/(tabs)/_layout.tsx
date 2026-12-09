import { Tabs } from 'expo-router';

import { Icon } from '@/components/ui/icon';
import { IconSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Menú principal: barra de pestañas inferior con icono y etiqueta corta (CLAUDE.md).
export default function TabsLayout() {
  const { colors } = useTheme();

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
          title: 'Escanear',
          headerShown: false,
          tabBarIcon: ({ color }) => <Icon name="barcode-outline" color={color} size={IconSize.tab} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Biblioteca',
          tabBarIcon: ({ color }) => <Icon name="library-outline" color={color} size={IconSize.tab} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color }) => <Icon name="settings-outline" color={color} size={IconSize.tab} />,
        }}
      />
    </Tabs>
  );
}
