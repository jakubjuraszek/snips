import { Dimensions } from "react-native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export const PADDING_LEFT = 16;
export const CARD_WIDTH = Math.floor(SCREEN_WIDTH * 0.65);
export const CARD_HEIGHT = Math.floor(CARD_WIDTH * 1.5);
export const CARD_GAP = 12;
export const CARD_BORDER_RADIUS = 12;
export const SNAP_INTERVAL = CARD_WIDTH + CARD_GAP;
export const SECTION_HEADER_HEIGHT = 44;

export const FADE_DURATION_MS = 200;
export const SETTLE_FALLBACK_MS = 150;
export const VISIBILITY_THRESHOLD = 0.3;

export const PADDING_RIGHT = SCREEN_WIDTH - PADDING_LEFT - CARD_WIDTH;

export const COLORS = {
  background: "#0A0A0A",
  surface: "#1A1A1A",
  textPrimary: "#FFFFFF",
  textSecondary: "#999999",
} as const;
