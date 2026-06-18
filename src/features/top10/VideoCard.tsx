import React, { memo, useRef, useEffect } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { VideoView } from 'expo-video';
import type { VideoPlayer } from 'expo-video';
import { NumberBadge } from './NumberBadge';
import type { Title } from '../../data/types';
import {
  CARD_WIDTH,
  CARD_HEIGHT,
  CARD_GAP,
  CARD_BORDER_RADIUS,
  FADE_DURATION_MS,
  COLORS,
} from '../../theme/constants';

interface Props {
  title: Title;
  index: number;
  showEnumeration: boolean;
  player?: VideoPlayer | null;
  showVideo?: boolean;
}

export const VideoCard = memo(function VideoCard({
  title,
  index,
  showEnumeration,
  player,
  showVideo,
}: Props) {
  const videoOpacity = useRef(new Animated.Value(0)).current;

  // Blank/missing poster falls back to the card surface (no broken-image flash).
  const posterUri =
    typeof title.posterUrl === 'string' && title.posterUrl.length > 0
      ? title.posterUrl
      : undefined;

  // Reset opacity when the cell recycles so it never shows the previous card's frame.
  useEffect(() => {
    videoOpacity.setValue(0);
  }, [title.id, videoOpacity]);

  useEffect(() => {
    if (showVideo) {
      Animated.timing(videoOpacity, {
        toValue: 1,
        duration: FADE_DURATION_MS,
        useNativeDriver: true,
      }).start();
    } else {
      videoOpacity.setValue(0);
    }
  }, [showVideo, videoOpacity]);

  return (
    <View style={styles.card}>
      {posterUri && (
        <Image
          source={{ uri: posterUri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          recyclingKey={title.id}
          cachePolicy="memory-disk"
          transition={FADE_DURATION_MS}
        />
      )}
      {/* Kept mounted so opacity never resets via an unmount/remount cycle. */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: videoOpacity }]} pointerEvents="none">
        {player && (
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
          />
        )}
      </Animated.View>
      {showEnumeration && <NumberBadge number={index + 1} />}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: CARD_BORDER_RADIUS,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    marginRight: CARD_GAP,
  },
});
