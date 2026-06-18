# Snips Top 10 — Autoplay Video Carousel

A React Native (Expo SDK 56) app rendering a vertical home feed with multiple horizontal "Top 10" video carousels. Exactly **one video plays at a time** across the entire screen, with aggressive memory management and smooth scrolling.

## Quick Start

**Before you run anything:** paste a valid home API JSON export into [`src/data/home-response.json`](src/data/home-response.json). The repo ships with an **empty placeholder only** — no production or customer data is included. Without a real export the app will build but the feed will be empty.

```bash
# 1. Paste your DEV home API response into src/data/home-response.json
#    (overwrite the placeholder; keep valid JSON)

# Install dependencies
yarn install

# Generate native projects (required — Expo Go won't work)
npx expo prebuild --clean

# Run on iOS Simulator
npx expo run:ios

# Run on Android Emulator
npx expo run:android

# Run tests
yarn jest --watchman=false

# Lint
yarn lint
```

**Requirements:** Node.js >= 20.19, Xcode 16+ (iOS), Android Studio (Android). This app uses native modules (`expo-video`, `@shopify/flash-list`) and requires a **dev build** — it cannot run in Expo Go. The New Architecture is enabled (`newArchEnabled: true`).

## Architecture

### Overview

The UI is **fully data-driven**: it renders whatever the response contains, with **0..N** `LARGE_COVERS` carousels. Every component is mapped by `componentType` to a renderer (unknown types fall back to a placeholder), and the same `Top10Section` renders every `LARGE_COVERS` lane, driven entirely by the `component` prop:

```
HomeScreen (ScrollView — outer feed; one row per component in the response)
  ├── <renderer for componentType>  (e.g. HEROCOVER → PlaceholderSection)
  ├── Top10Section                  (each LARGE_COVERS lane with titles)
  ├── ...                           (any number / order of other lanes)
  └── PlaceholderSection            (any unknown / non-video componentType)

Top10Section (reused identically for every LARGE_COVERS lane)
  ├── FlashList (horizontal) → VideoCard[]
  │     └── VideoCard: poster (expo-image) + VideoView (only on the active card)
  ├── useSectionPlayer  → 1 VideoPlayer per lane (source only when primary)
  └── useActiveIndexOnSettle → commits active card index on scroll settle
```

Nothing in the code assumes a fixed number of sections, lane titles, or component order — it renders whatever your `home-response.json` contains.

### 1. Active-Item Detection: Offset Math, Committed on Settle

Instead of `onViewableItemsChanged` (which can be ambiguous when two cards exceed a visibility threshold simultaneously), the active card is computed from the scroll offset with deterministic snap math:

```typescript
activeIndex = clamp(Math.round(contentOffset.x / SNAP_INTERVAL), 0, count - 1)
```

`selectActiveIndex` is a pure, unit-tested function with boundary clamping. It is committed to the coordinator on `onMomentumScrollEnd` (fires after every snap animation), with a **150ms `onScrollEndDrag` fallback** for drags that end without momentum (`useActiveIndexOnSettle`). Because the index is committed only at rest, fast swipes do **not** trigger a play on every tile they pass — and the previously-active video keeps playing throughout the drag.

### 2. Memory Strategy: Section-Level Players (one per lane, one loaded)

**Problem:** A native `AVPlayer` (iOS) / `ExoPlayer` (Android) instance is expensive even with no source. Per-card `useVideoPlayer` across all mounted cards would consume far more native memory than necessary.

**Solution:** `useVideoPlayer` is called once **per lane** (in `useSectionPlayer`), not per card. Cards render poster images via `expo-image`; only the active card mounts a `VideoView` bound to its lane's player.

- **One player instance per `LARGE_COVERS` lane** (so the total scales with the number of Top 10 lanes in the response, not the number of cards)
- **1 loaded source** at any time (the primary visible lane)
- Every non-primary lane's player holds a `null` source (no HLS manifest loaded)

When a card stops being active, its section either swaps to the new card's source (`replaceAsync`) or clears to `null`; the player count never grows with scrolling.

### 3. Cross-Section Coordinator: State Machine

A zustand store implements an explicit state machine ensuring **at most one video plays globally**:

- **States:** `IDLE` | `PLAYING(sectionId, cardIndex)`
- **Events:** `SECTION_VISIBLE`, `SECTION_HIDDEN`, `CARD_ACTIVE`, `APP_BG/FG`
- **Primary section:** the topmost visible Top10 section with ≥30% viewport coverage. When the active section scrolls away, playback transfers to the **topmost remaining** visible section (ranked by the canonical section order registered at mount via `setSectionOrder`, not by visibility-event insertion order).
- **Resume behavior:** `lastActiveCardMap` tracks per-section card positions; scrolling away and back resumes at the last active card.
- **AppState:** videos pause on background, resume on foreground (`isSuspended`).

The coordinator is fully unit-tested (transitions, single-owner invariant, idempotency, topmost promotion).

### 4. Poster ↔ Video Crossfade (blink-free, with loop-safe latch)

Each `VideoCard` always mounts a poster (`expo-image`) with the video layered above it behind an `Animated` opacity. The video fades in (200ms) once it is ready. Two correctness details:

- **Re-entry / recycle:** opacity is reset to 0 synchronously when the card recycles (`title.id` changes) and whenever the card stops being active, so a recycled cell never shows a stale frame.
- **Loop-safe latch:** `expo-video` re-emits `loading → readyToPlay` on every HLS loop iteration. The latched `isVideoVisible` in `useSectionPlayer` goes true on the **first** `readyToPlay` after a source change and **stays** true through later transient `loading` events, so the poster does not blink back in on every loop. It resets only on a source change or a real playback `error`.

### 5. Reusability: Section Registry

The same `Top10Section` renders every `LARGE_COVERS` section unchanged. Adding a new section type is a one-line change:

```typescript
const registry = {
  LARGE_COVERS: Top10Section,
  // NEW_TYPE: NewSectionComponent,  ← one-line change
};
```

Unknown component types fall back to `PlaceholderSection`.

### Trade-offs Considered

| Decision             | Chosen                                | Rejected                                     | Why                                                                                                                                                                                                        |
| -------------------- | ------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Outer list           | ScrollView                            | Vertical FlashList                           | Section count is small (one row per component); avoids nested-list edge cases                                                                                                                              |
| Active detection     | Offset math on settle                 | `onViewableItemsChanged` + `minimumViewTime` | Deterministic with `snapToInterval`; no ambiguity with partially-visible cards. (Deviates from the common viewability pattern, but the "play on dwell" intention is preserved by committing only at rest.) |
| Player architecture  | Section-level (1 per lane)            | Per-card players                             | Large RAM reduction; only the active card mounts a `VideoView`                                                                                                                                             |
| Source replacement   | `await replaceAsync` + cancelled flag | sync `replace`                               | Non-blocking on iOS; race-free cleanup                                                                                                                                                                     |
| Visibility crossfade | Latched `isVideoVisible`              | Raw `readyToPlay`                            | Prevents poster blink on every loop re-buffer                                                                                                                                                              |

## expo-video API Notes

- Player setup uses `muted` + `loop` in the `useVideoPlayer` setup callback.
- Sources are swapped with `replaceAsync({ uri, contentType: 'hls' })` (the async variant; the sync `replace` can block the iOS UI thread).
- Status is observed via the `statusChange` event (`'idle' | 'loading' | 'readyToPlay' | 'error'`); there is no `onError` prop in this API.

## Data

The app reads [`src/data/home-response.json`](src/data/home-response.json) at build time. **This repository does not include real API data** — only a placeholder with an empty `components` array and a `_comment` field (ignored by the parser). You must supply your own DEV export before running or reviewing the UI.

Video URLs in a real export are typically **Mux HLS** (`stream.mux.com/...m3u8?token=<JWT>`) with **signed, expiring tokens**. When tokens expire (`403`), the player reports `status: 'error'`, `isVideoVisible` resets, and **poster images continue to display** — no crash. Re-export from the API and replace the file to restore playback.

Each title plays its **first snip** (`snips[0]`, per spec). The _rendition_ within that snip is resolved with a fallback chain in `getVideoUrl`: `480p → 720p → autoLow → 1080p → 270p → any other available rendition`, and `null` (→ poster-only) if none exist.

> Enumeration badges are driven by the `showEnumeration` flag in the response, not by section title.

## Robustness (any backend response)

The parser (`parseHomeResponse`) and renderers are hardened to accept any valid response with zero code changes:

- **Any lane count (0..N):** with no `LARGE_COVERS` the coordinator simply stays `IDLE`; one or many lanes both work. Bootstrap and topmost-promotion never assume a fixed count.
- **Rendition fallback:** `getVideoUrl` walks the quality chain above; a missing preferred rendition does not break the card.
- **Per-title degradation:** missing `snips` / `snips[0]` → poster-only; missing/blank `posterUrl` → neutral card surface (no broken-image flash); empty `titles` on a lane → it renders but never becomes the active playing lane.
- **Unknown `componentType`:** routed to `PlaceholderSection` by the registry default.
- **Defensive parsing:** extra fields on `data` (`settings`, `pageType`, …), `title`, and `snip` are preserved and ignored; missing fields get safe defaults; malformed (non-object) entries are skipped instead of throwing. Each title is guaranteed a stable `id` for list keys/recycling.

These edges are covered by `__tests__/parseHome.test.ts`.

## LTR Assumption

The app forces LTR layout (`I18nManager.allowRTL(false)` in `HomeScreen`). The data source has `country: "IL"`, which would otherwise trigger RTL on some devices and break the horizontal offset math / card alignment. RTL support is out of scope for this prototype.

## Tech Stack

- **Expo SDK 56**, TypeScript, expo-router
- **expo-video** (`useVideoPlayer` + `VideoView`) — HLS playback via native AVPlayer/ExoPlayer
- **@shopify/flash-list v2** — horizontal carousels with cell recycling
- **zustand** — global playback coordinator (plain store; selectors via the hook)
- **expo-image** — memory-efficient poster display with `recyclingKey`

## File Structure

```
app/                          # expo-router pages
  _layout.tsx                 # Root Stack, dark theme
  index.tsx                   # Redirect → /home
  home.tsx                    # → HomeScreen

src/
  data/
    home-response.json        # Placeholder — paste your DEV API export here (not committed)
    types.ts                  # TypeScript interfaces
    parseHome.ts              # Defensive parser + rendition fallback (getVideoUrl)

  playback/
    coordinator.ts            # Zustand state machine
    selectActiveIndex.ts      # Pure function for offset→index
    useSectionPlayer.ts       # Section-level player + source/status/latch

  features/
    home/
      HomeScreen.tsx          # ScrollView + section visibility + AppState
      sectionRegistry.ts      # componentType → component map
      useSectionVisibility.ts # Manual intersection tracking

    top10/
      Top10Section.tsx        # Horizontal FlashList wiring
      useActiveIndexOnSettle.ts # Commit active index on scroll settle
      VideoCard.tsx           # Poster + active-card VideoView with crossfade
      NumberBadge.tsx         # Enumeration overlay

    placeholder/
      PlaceholderSection.tsx  # Generic section placeholder

  theme/
    constants.ts              # Dimensions, colors, spacing, timings

__tests__/
  selectActiveIndex.test.ts   # boundary / clamp cases
  coordinator.test.ts         # transitions + single-owner invariant + promotion
  parseHome.test.ts           # rendition fallback + defensive parsing edges
```

Run the suites with `yarn jest --watchman=false`; `tsc --noEmit` and `yarn lint` are clean.
