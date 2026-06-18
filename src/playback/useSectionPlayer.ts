import { useEffect, useRef, useState } from "react";
import { useVideoPlayer } from "expo-video";
import type { VideoPlayer, StatusChangeEventPayload } from "expo-video";
import { getVideoUrl } from "../data/parseHome";
import type { Title } from "../data/types";

interface Params {
  titles: Title[];
  isPrimary: boolean;
  activeCardIndex: number;
  isSuspended: boolean;
  sectionTitle: string;
}

interface Result {
  player: VideoPlayer;
  isVideoVisible: boolean;
}

export function useSectionPlayer({
  titles,
  isPrimary,
  activeCardIndex,
  isSuspended,
  sectionTitle,
}: Params): Result {
  const player = useVideoPlayer(null, (p) => {
    p.loop = true;
    p.muted = true;
  });

  const [isReadyToPlay, setIsReadyToPlay] = useState(false);
  const [isVideoVisible, setIsVideoVisible] = useState(false);

  const sourceKey = isPrimary ? String(activeCardIndex) : "none";
  const [trackedSourceKey, setTrackedSourceKey] = useState(sourceKey);
  if (sourceKey !== trackedSourceKey) {
    setTrackedSourceKey(sourceKey);
    setIsReadyToPlay(false);
    setIsVideoVisible(false);
  }

  const isSuspendedRef = useRef(isSuspended);
  useEffect(() => {
    isSuspendedRef.current = isSuspended;
  }, [isSuspended]);

  useEffect(() => {
    const statusSub = player.addListener(
      "statusChange",
      ({ status, error }: StatusChangeEventPayload) => {
        if (status === "readyToPlay") {
          setIsReadyToPlay(true);
          setIsVideoVisible(true);
        } else if (status === "loading" || status === "idle") {
          setIsReadyToPlay(false);
        } else if (status === "error") {
          console.warn(`Playback error [${sectionTitle}]:`, error?.message);
          setIsReadyToPlay(false);
          setIsVideoVisible(false);
        }
      },
    );
    return () => statusSub.remove();
  }, [player, sectionTitle]);

  useEffect(() => {
    if (!isPrimary) {
      player.replaceAsync(null);
      return;
    }

    const title = titles[activeCardIndex];
    const videoUrl = title ? getVideoUrl(title) : null;
    if (!videoUrl) {
      player.replaceAsync(null);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        await player.replaceAsync({ uri: videoUrl, contentType: "hls" });
        if (!cancelled && !isSuspendedRef.current) {
          player.play();
        }
      } catch (e) {
        if (!cancelled) {
          console.warn(`replaceAsync failed [${sectionTitle}]:`, e);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isPrimary, activeCardIndex, player, titles, sectionTitle]);

  useEffect(() => {
    if (!isPrimary) return;
    if (isSuspended) {
      player.pause();
    } else if (isReadyToPlay) {
      player.play();
    }
  }, [isSuspended, isPrimary, isReadyToPlay, player]);

  return { player, isVideoVisible };
}
