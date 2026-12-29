import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatalogSearch } from '@/components/catalog-search';
import { Spacing } from '@/constants/theme';

// Add tab: one search for every category.
export default function AddScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [visit, setVisit] = useState(0);

  // Starts again after visiting another tab. A screen on top, such as the details, keeps the search and its results.
  useFocusEffect(
    useCallback(
      () => () => {
        const state = navigation.getState();
        if (state && state.routes[state.index]?.name !== 'add') setVisit((current) => current + 1);
      },
      [navigation],
    ),
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top + Spacing.sm }]}>
      <CatalogSearch key={visit} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
