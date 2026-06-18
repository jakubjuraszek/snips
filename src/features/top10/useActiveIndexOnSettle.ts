import { useCallback, useEffect, useRef } from 'react';
import type { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { usePlaybackStore } from '../../playback/coordinator';
import { selectActiveIndex } from '../../playback/selectActiveIndex';
import { SNAP_INTERVAL, SETTLE_FALLBACK_MS } from '../../theme/constants';

// Commits the active card only on scroll settle (momentum end, with a fallback
// for momentum-less drags), so fast swipes don't play every tile they pass.
export function useActiveIndexOnSettle(sectionId: string, itemCount: number) {
  const fallbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitIndex = useCallback(
    (offsetX: number) => {
      const idx = selectActiveIndex(offsetX, SNAP_INTERVAL, itemCount);
      usePlaybackStore.getState().cardBecameActive(sectionId, idx);
    },
    [sectionId, itemCount],
  );

  const onScrollEndDrag = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      fallbackTimer.current = setTimeout(() => commitIndex(offsetX), SETTLE_FALLBACK_MS);
    },
    [commitIndex],
  );

  const onMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (fallbackTimer.current) {
        clearTimeout(fallbackTimer.current);
        fallbackTimer.current = null;
      }
      commitIndex(e.nativeEvent.contentOffset.x);
    },
    [commitIndex],
  );

  useEffect(() => {
    return () => {
      if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
    };
  }, []);

  return { onScrollEndDrag, onMomentumScrollEnd };
}
