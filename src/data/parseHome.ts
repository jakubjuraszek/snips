import type { HomeComponent, Title } from './types';
import homeData from './home-response.json';

// Rendition preference within snips[0] (we always play the first snip per spec).
const QUALITY_PREFERENCE = ['480p', '720p', 'autoLow', '1080p', '270p'] as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

// Preferred renditions first, then any other available one; null → poster-only.
export function getVideoUrl(title: Title | null | undefined): string | null {
  const quality = title?.snips?.[0]?.qualityOptions;
  if (!isObject(quality)) return null;

  for (const key of QUALITY_PREFERENCE) {
    if (isNonEmptyString(quality[key])) return quality[key];
  }
  for (const value of Object.values(quality)) {
    if (isNonEmptyString(value)) return value;
  }
  return null;
}

export function isTop10Section(component: HomeComponent): boolean {
  return component.componentType === 'LARGE_COVERS';
}

export function hasPlayableTitles(component: HomeComponent): boolean {
  return component.titles.length > 0;
}

function normalizeTitle(raw: Record<string, unknown>, fallbackId: string): Title {
  // Keep all backend fields; only guarantee an id so list keys/recycling are stable.
  return {
    ...(raw as Partial<Title>),
    id: isNonEmptyString(raw.id) ? raw.id : fallbackId,
  } as Title;
}

function normalizeComponent(raw: Record<string, unknown>, index: number): HomeComponent {
  const baseId = isNonEmptyString(raw.id) ? raw.id : `component-${index}`;
  const id = `${baseId}-${index}`;
  const rawTitles = Array.isArray(raw.titles) ? raw.titles : [];
  const titles = rawTitles
    .filter(isObject)
    .map((t, ti) => normalizeTitle(t, `${id}-title-${ti}`));

  return {
    ...(raw as Partial<HomeComponent>),
    id,
    componentType: isNonEmptyString(raw.componentType) ? raw.componentType : 'UNKNOWN',
    sectionTitle: isNonEmptyString(raw.sectionTitle) ? raw.sectionTitle : '',
    showEnumeration: raw.showEnumeration === true,
    titles,
  };
}

// Normalizes an arbitrary backend payload, skipping malformed entries rather
// than throwing and filling missing fields with safe defaults.
export function parseHomeResponse(raw: unknown): HomeComponent[] {
  const components =
    isObject(raw) && isObject(raw.data) && Array.isArray(raw.data.components)
      ? raw.data.components
      : [];

  return components.filter(isObject).map((comp, i) => normalizeComponent(comp, i));
}

export function getHomeComponents(): HomeComponent[] {
  return parseHomeResponse(homeData);
}
