import {
  parseHomeResponse,
  getVideoUrl,
  isTop10Section,
  hasPlayableTitles,
} from '../src/data/parseHome';
import type { Title } from '../src/data/types';

// Build a title with a chosen set of qualityOptions on snips[0].
function titleWithQualities(
  qualityOptions: Record<string, unknown> | undefined,
  extra: Record<string, unknown> = {},
): Title {
  return {
    id: 't1',
    posterUrl: 'https://example.com/p.jpg',
    snips: qualityOptions === undefined ? [] : [{ qualityOptions } as never],
    ...extra,
  } as unknown as Title;
}

describe('getVideoUrl — rendition fallback chain', () => {
  it('prefers 480p when present', () => {
    const t = titleWithQualities({ '480p': 'u480', '720p': 'u720', '1080p': 'u1080' });
    expect(getVideoUrl(t)).toBe('u480');
  });

  it('falls back to 720p when 480p is missing', () => {
    const t = titleWithQualities({ '720p': 'u720', '1080p': 'u1080' });
    expect(getVideoUrl(t)).toBe('u720');
  });

  it('falls back to autoLow, then 1080p, then 270p in order', () => {
    expect(getVideoUrl(titleWithQualities({ autoLow: 'uAL', '1080p': 'u1080', '270p': 'u270' }))).toBe('uAL');
    expect(getVideoUrl(titleWithQualities({ '1080p': 'u1080', '270p': 'u270' }))).toBe('u1080');
    expect(getVideoUrl(titleWithQualities({ '270p': 'u270' }))).toBe('u270');
  });

  it('falls back to any remaining rendition (e.g. only autoHigh)', () => {
    expect(getVideoUrl(titleWithQualities({ autoHigh: 'uAH' }))).toBe('uAH');
    // even an unknown future quality key is usable
    expect(getVideoUrl(titleWithQualities({ '1440p': 'u1440' }))).toBe('u1440');
  });

  it('ignores empty-string renditions', () => {
    expect(getVideoUrl(titleWithQualities({ '480p': '', '720p': 'u720' }))).toBe('u720');
    expect(getVideoUrl(titleWithQualities({ '480p': '', '720p': '' }))).toBeNull();
  });

  it('returns null when the title has no playable snip (→ poster-only)', () => {
    expect(getVideoUrl(titleWithQualities(undefined))).toBeNull(); // empty snips
    expect(getVideoUrl(titleWithQualities({}))).toBeNull(); // no renditions
    expect(getVideoUrl({ id: 'x' } as unknown as Title)).toBeNull(); // no snips field
    expect(getVideoUrl(null)).toBeNull();
    expect(getVideoUrl(undefined)).toBeNull();
  });

  it('still uses snips[0] (the first snip), ignoring later snips', () => {
    const t = {
      id: 't',
      snips: [{ qualityOptions: { '480p': 'first' } }, { qualityOptions: { '480p': 'second' } }],
    } as unknown as Title;
    expect(getVideoUrl(t)).toBe('first');
  });
});

describe('parseHomeResponse — any lane count', () => {
  const top10 = (id: string, titleCount: number) => ({
    id,
    componentType: 'LARGE_COVERS',
    sectionTitle: id,
    titles: Array.from({ length: titleCount }, (_, i) => ({ id: `${id}-${i}`, posterUrl: 'p' })),
  });

  it('handles a malformed / empty root without throwing → []', () => {
    expect(parseHomeResponse(null)).toEqual([]);
    expect(parseHomeResponse(undefined)).toEqual([]);
    expect(parseHomeResponse(42)).toEqual([]);
    expect(parseHomeResponse({})).toEqual([]);
    expect(parseHomeResponse({ data: {} })).toEqual([]);
    expect(parseHomeResponse({ data: { components: 'nope' } })).toEqual([]);
  });

  it('N = 0 Top 10 lanes: parses other components, none are Top 10', () => {
    const out = parseHomeResponse({
      data: { components: [{ id: 'h', componentType: 'HEROCOVER', titles: [] }] },
    });
    expect(out).toHaveLength(1);
    expect(out.filter(isTop10Section)).toHaveLength(0);
  });

  it('N = 1 and N = many Top 10 lanes both parse', () => {
    const one = parseHomeResponse({ data: { components: [top10('a', 3)] } });
    expect(one.filter(isTop10Section)).toHaveLength(1);

    const many = parseHomeResponse({
      data: { components: [top10('a', 3), { id: 'h', componentType: 'HEROCOVER', titles: [] }, top10('b', 5), top10('c', 1)] },
    });
    expect(many.filter(isTop10Section)).toHaveLength(3);
  });

  it('assigns unique ids even when source ids collide', () => {
    const out = parseHomeResponse({
      data: { components: [top10('dup', 1), top10('dup', 1)] },
    });
    expect(out[0].id).not.toBe(out[1].id);
  });
});

describe('parseHomeResponse — defensive parsing & degradation', () => {
  it('skips malformed (non-object) component entries instead of throwing', () => {
    const out = parseHomeResponse({
      data: { components: [null, 'string', 7, { id: 'ok', componentType: 'LARGE_COVERS', titles: [] }] },
    });
    expect(out).toHaveLength(1);
    expect(out[0].sectionTitle).toBe('');
  });

  it('supplies safe defaults for missing fields and preserves extras', () => {
    const out = parseHomeResponse({
      data: {
        settings: { theme: 'dark' }, // extra sibling field tolerated
        pageType: 'home', // extra sibling field tolerated
        components: [{ id: 'c', extraField: 'kept' }],
      },
    });
    expect(out).toHaveLength(1);
    expect(out[0].componentType).toBe('UNKNOWN'); // missing → default
    expect(out[0].sectionTitle).toBe(''); // missing → default
    expect(out[0].showEnumeration).toBe(false); // missing → default
    expect(out[0].titles).toEqual([]); // missing → []
    expect((out[0] as unknown as Record<string, unknown>).extraField).toBe('kept'); // extra preserved
  });

  it('unknown componentType is preserved and is not treated as Top 10 (→ placeholder route)', () => {
    const out = parseHomeResponse({
      data: { components: [{ id: 'm', componentType: 'SOME_FUTURE_TYPE', titles: [] }] },
    });
    expect(out[0].componentType).toBe('SOME_FUTURE_TYPE');
    expect(isTop10Section(out[0])).toBe(false);
  });

  it('skips non-object titles and guarantees every title a stable id', () => {
    const out = parseHomeResponse({
      data: {
        components: [
          { id: 'c', componentType: 'LARGE_COVERS', titles: [null, { posterUrl: 'p' }, 'bad', { id: 'keep' }] },
        ],
      },
    });
    const titles = out[0].titles;
    expect(titles).toHaveLength(2); // null + 'bad' dropped
    expect(titles[0].id).toBeTruthy(); // synthesized id for the id-less title
    expect(titles[1].id).toBe('keep'); // existing id preserved
  });

  it('hasPlayableTitles distinguishes empty lanes (→ skipped from playback)', () => {
    const out = parseHomeResponse({
      data: {
        components: [
          { id: 'empty', componentType: 'LARGE_COVERS', titles: [] },
          { id: 'full', componentType: 'LARGE_COVERS', titles: [{ id: 'x' }] },
        ],
      },
    });
    expect(hasPlayableTitles(out[0])).toBe(false);
    expect(hasPlayableTitles(out[1])).toBe(true);
  });
});
