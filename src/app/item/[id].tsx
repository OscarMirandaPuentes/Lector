import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { ItemDetail } from '@/components/item-detail';
import { openedList } from '@/components/open-item';

// Details of an item. Swiping sideways goes to the next one of the list that it was opened from. The list stays as it was
// at that moment, so an item does not disappear when a change takes it out of a filter.
export default function ItemScreen() {
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ids] = useState(() => openedList(id));
  const [active, setActive] = useState(() => ids.indexOf(id));

  const updateActive = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(nativeEvent.contentOffset.x / width);
    setActive(Math.min(Math.max(page, 0), ids.length - 1));
  };

  return (
    <FlatList
      horizontal
      pagingEnabled
      data={ids}
      extraData={active}
      keyExtractor={(itemId) => itemId}
      renderItem={({ item: itemId, index }) => (
        <View style={{ width }}>
          <ItemDetail id={itemId} isActive={index === active} />
        </View>
      )}
      getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
      initialScrollIndex={active}
      // Only the page on the screen and the ones beside it.
      initialNumToRender={1}
      maxToRenderPerBatch={1}
      windowSize={3}
      scrollEnabled={ids.length > 1}
      showsHorizontalScrollIndicator={false}
      // Closing the keyboard saves the field before leaving its page.
      keyboardDismissMode="on-drag"
      onScroll={updateActive}
      scrollEventThrottle={16}
    />
  );
}
