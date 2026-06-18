import React, { useCallback, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { usePlaybackStore } from '../../playback/coordinator';
import { useSectionPlayer } from '../../playback/useSectionPlayer';
import { useActiveIndexOnSettle } from './useActiveIndexOnSettle';
import { VideoCard } from './VideoCard';
import type { HomeComponent, Title } from '../../data/types';
import {
  CARD_HEIGHT,
  SNAP_INTERVAL,
  PADDING_LEFT,
  PADDING_RIGHT,
  SECTION_HEADER_HEIGHT,
  COLORS,
} from '../../theme/constants';

const LIST_PADDING = { paddingLeft: PADDING_LEFT, paddingRight: PADDING_RIGHT };

interface Props {
  component: HomeComponent;
}

export function Top10Section({ component }: Props) {
  const sectionId = component.id;

  // Granular selectors: re-render only when this section's own state changes.
  const isPrimary = usePlaybackStore(
    (s) => s.state.type === 'PLAYING' && s.state.sectionId === sectionId,
  );
  const activeCardIndex = usePlaybackStore((s) =>
    s.state.type === 'PLAYING' && s.state.sectionId === sectionId
      ? s.state.cardIndex
      : 0,
  );
  const isSuspended = usePlaybackStore((s) => s.isSuspended);

  // Empty lanes never register, so they can't become the active section.
  const hasTitles = component.titles.length > 0;
  useEffect(() => {
    if (!hasTitles) return;
    usePlaybackStore.getState().sectionBecameVisible(sectionId);
    return () => {
      usePlaybackStore.getState().sectionBecameHidden(sectionId);
    };
  }, [sectionId, hasTitles]);

  const { player, isVideoVisible } = useSectionPlayer({
    titles: component.titles,
    isPrimary,
    activeCardIndex,
    isSuspended,
    sectionTitle: component.sectionTitle,
  });

  const { onScrollEndDrag, onMomentumScrollEnd } = useActiveIndexOnSettle(
    sectionId,
    component.titles.length,
  );

  const renderItem = useCallback(
    ({ item, index }: { item: Title; index: number }) => {
      const isActive = isPrimary && index === activeCardIndex;
      return (
        <VideoCard
          title={item}
          index={index}
          showEnumeration={!!component.showEnumeration}
          player={isActive ? player : undefined}
          showVideo={isActive && isVideoVisible}
        />
      );
    },
    [component.showEnumeration, player, activeCardIndex, isPrimary, isVideoVisible],
  );

  const keyExtractor = useCallback((item: Title) => item.id, []);

  return (
    <View style={styles.container}>
      <Text style={styles.header}>{component.sectionTitle}</Text>
      <View style={styles.listContainer}>
        <FlashList
          horizontal
          data={component.titles}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          snapToInterval={SNAP_INTERVAL}
          decelerationRate="fast"
          onScrollEndDrag={onScrollEndDrag}
          onMomentumScrollEnd={onMomentumScrollEnd}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={LIST_PADDING}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  header: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    paddingHorizontal: PADDING_LEFT,
    height: SECTION_HEADER_HEIGHT,
    lineHeight: SECTION_HEADER_HEIGHT,
  },
  listContainer: {
    height: CARD_HEIGHT,
    position: 'relative' as const,
  },
});
