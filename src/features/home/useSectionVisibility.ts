import { useCallback, useRef } from 'react';
import type { LayoutChangeEvent, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { usePlaybackStore } from '../../playback/coordinator';
import { isTop10Section, hasPlayableTitles } from '../../data/parseHome';
import type { HomeComponent } from '../../data/types';
import { VISIBILITY_THRESHOLD } from '../../theme/constants';

interface SectionLayout {
  y: number;
  height: number;
}

export function useSectionVisibility(components: HomeComponent[]) {
  const sectionLayouts = useRef<Record<string, SectionLayout>>({});
  const prevVisibleRef = useRef<Set<string>>(new Set());
  const viewportRef = useRef<{ scrollY: number; height: number }>({ scrollY: 0, height: 0 });

  const updateVisibility = useCallback(
    (scrollY: number, viewportH: number) => {
      if (viewportH === 0) return;
      const nowVisible = new Set<string>();

      for (const comp of components) {
        if (!isTop10Section(comp) || !hasPlayableTitles(comp)) continue;
        const layout = sectionLayouts.current[comp.id];
        if (!layout) continue;

        const visibleTop = Math.max(layout.y, scrollY);
        const visibleBottom = Math.min(layout.y + layout.height, scrollY + viewportH);
        const visibleHeight = Math.max(0, visibleBottom - visibleTop);
        const visibleFraction = layout.height > 0 ? visibleHeight / layout.height : 0;

        if (visibleFraction >= VISIBILITY_THRESHOLD) {
          nowVisible.add(comp.id);
        }
      }

      const prev = prevVisibleRef.current;
      const store = usePlaybackStore.getState();

      for (const id of prev) {
        if (!nowVisible.has(id)) {
          store.sectionBecameHidden(id);
        }
      }

      // Iterate in DOM order so first-visible (topmost) wins on entry.
      for (const comp of components) {
        if (nowVisible.has(comp.id) && !prev.has(comp.id)) {
          store.sectionBecameVisible(comp.id);
        }
      }

      prevVisibleRef.current = nowVisible;
    },
    [components],
  );

  // Re-check visibility as soon as a section is measured, so initial activation
  // doesn't depend on scroll or rAF timing.
  const onSectionLayout = useCallback(
    (sectionId: string) => (e: LayoutChangeEvent) => {
      const layout = {
        y: e.nativeEvent.layout.y,
        height: e.nativeEvent.layout.height,
      };
      sectionLayouts.current[sectionId] = layout;

      const vp = viewportRef.current;
      if (vp.height > 0) {
        updateVisibility(vp.scrollY, vp.height);
      }
    },
    [updateVisibility],
  );

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement } = e.nativeEvent;
      viewportRef.current = { scrollY: contentOffset.y, height: layoutMeasurement.height };
      updateVisibility(contentOffset.y, layoutMeasurement.height);
    },
    [updateVisibility],
  );

  const onScrollViewLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const viewportH = e.nativeEvent.layout.height;
      viewportRef.current = { scrollY: 0, height: viewportH };
      updateVisibility(0, viewportH);
    },
    [updateVisibility],
  );

  return { onSectionLayout, onScroll, onScrollViewLayout };
}
