export interface QualityOptions {
  autoHigh: string;
  autoLow: string;
  '1080p': string;
  '720p': string;
  '480p': string;
  '270p': string;
}

export interface Snip {
  id: string;
  titleId: string;
  name: string;
  isFree: boolean;
  duration: number;
  description: string | null;
  thumbnailUrl: string;
  snipNumber: number;
  muxPlaybackId: string;
  muxPlaybackUrl: string;
  qualityOptions: QualityOptions;
}

export interface Title {
  id: string;
  shortId: string;
  nameEn: string;
  captionsEn: string;
  tags: string[];
  posterUrl: string;
  originalPosterUrl: string;
  landscapePosterUrl: string | null;
  thumbnailUrl: string;
  genres: string[];
  snips: Snip[];
  snipsCount: number;
  freeSnipsCount: number;
}

// `(string & {})` keeps literal autocomplete while still accepting unknown
// types from future responses (which route to the placeholder renderer).
export type KnownComponentType =
  | 'HEROCOVER'
  | 'LARGE_COVERS'
  | 'COMING_SOON'
  | 'REGULAR_COVERS'
  | 'MORE_TITLES';

export type ComponentType = KnownComponentType | (string & {});

export interface HomeComponent {
  id: string;
  componentType: ComponentType;
  sectionTitle: string;
  showEnumeration?: boolean;
  titles: Title[];
}
