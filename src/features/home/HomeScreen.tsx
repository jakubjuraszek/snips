import React, { useEffect, useMemo } from 'react';
import {
  ScrollView,
  View,
  StyleSheet,
  AppState,
  I18nManager,
} from 'react-native';
import { getHomeComponents, isTop10Section, hasPlayableTitles } from '../../data/parseHome';
import { getSectionRenderer } from './sectionRegistry';
import { useSectionVisibility } from './useSectionVisibility';
import { usePlaybackStore } from '../../playback/coordinator';
import { COLORS } from '../../theme/constants';

// RTL would break the horizontal offset math; out of scope (see README).
I18nManager.allowRTL(false);

export function HomeScreen() {
  const components = useMemo(() => getHomeComponents(), []);
  const { onSectionLayout, onScroll, onScrollViewLayout } = useSectionVisibility(components);

  // Register lane order (for topmost-promotion) and kick the first lane so
  // playback starts on first paint without waiting for layout measurement.
  useEffect(() => {
    const top10Ids = components
      .filter((c) => isTop10Section(c) && hasPlayableTitles(c))
      .map((c) => c.id);
    usePlaybackStore.getState().setSectionOrder(top10Ids);
    if (top10Ids.length > 0) {
      usePlaybackStore.getState().sectionBecameVisible(top10Ids[0]);
    }
  }, [components]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        usePlaybackStore.getState().appBackgrounded();
      } else if (state === 'active') {
        usePlaybackStore.getState().appForegrounded();
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      scrollEventThrottle={16}
      onScroll={onScroll}
      onLayout={onScrollViewLayout}
      showsVerticalScrollIndicator={false}
    >
      {components.map((comp) => {
        const SectionComponent = getSectionRenderer(comp.componentType);
        return (
          <View key={comp.id} onLayout={onSectionLayout(comp.id)}>
            <SectionComponent component={comp} />
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingTop: 60,
    paddingBottom: 40,
  },
});
