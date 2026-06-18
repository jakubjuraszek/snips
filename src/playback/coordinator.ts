import { create } from 'zustand';

export type PlaybackMachineState =
  | { type: 'IDLE' }
  | { type: 'PLAYING'; sectionId: string; cardIndex: number };

export interface PlaybackState {
  state: PlaybackMachineState;
  isSuspended: boolean;
  lastActiveCardMap: Record<string, number>;
  visibleSectionIds: string[];
  sectionOrder: string[];

  setSectionOrder: (sectionIds: string[]) => void;
  sectionBecameVisible: (sectionId: string) => void;
  sectionBecameHidden: (sectionId: string) => void;
  cardBecameActive: (sectionId: string, cardIndex: number) => void;
  appBackgrounded: () => void;
  appForegrounded: () => void;
}

function topmostSection(ids: string[], order: string[]): string {
  if (order.length === 0) return ids[0];
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? Number.POSITIVE_INFINITY : i;
  };
  return ids.slice().sort((a, b) => rank(a) - rank(b))[0];
}

export const usePlaybackStore = create<PlaybackState>()((set, get) => ({
  state: { type: 'IDLE' },
  isSuspended: false,
  lastActiveCardMap: {},
  visibleSectionIds: [],
  sectionOrder: [],

  setSectionOrder: (sectionIds: string[]) => {
    set({ sectionOrder: sectionIds });
  },

  sectionBecameVisible: (sectionId: string) => {
    const current = get();
    if (current.visibleSectionIds.includes(sectionId)) return;
    const newVisible = [...current.visibleSectionIds, sectionId];

    if (current.state.type === 'IDLE') {
      const cardIndex = current.lastActiveCardMap[sectionId] ?? 0;
      set({
        visibleSectionIds: newVisible,
        state: { type: 'PLAYING', sectionId, cardIndex },
      });
    } else {
      set({ visibleSectionIds: newVisible });
    }
  },

  sectionBecameHidden: (sectionId: string) => {
    const current = get();
    const newVisible = current.visibleSectionIds.filter((id) => id !== sectionId);

    if (
      current.state.type === 'PLAYING' &&
      current.state.sectionId === sectionId
    ) {
      if (newVisible.length > 0) {
        const nextSectionId = topmostSection(newVisible, current.sectionOrder);
        const cardIndex = current.lastActiveCardMap[nextSectionId] ?? 0;
        set({
          visibleSectionIds: newVisible,
          state: { type: 'PLAYING', sectionId: nextSectionId, cardIndex },
        });
      } else {
        set({
          visibleSectionIds: newVisible,
          state: { type: 'IDLE' },
        });
      }
    } else {
      set({ visibleSectionIds: newVisible });
    }
  },

  cardBecameActive: (sectionId: string, cardIndex: number) => {
    const current = get();

    // Self-heal: a section emitting card events is alive even if its mount
    // effect never fired (e.g. hot reload) — register it before recording.
    if (!current.visibleSectionIds.includes(sectionId)) {
      get().sectionBecameVisible(sectionId);
      const updated = get();
      const newMap = { ...updated.lastActiveCardMap, [sectionId]: cardIndex };
      if (
        updated.state.type === 'PLAYING' &&
        updated.state.sectionId === sectionId &&
        updated.state.cardIndex !== cardIndex
      ) {
        set({ state: { type: 'PLAYING', sectionId, cardIndex }, lastActiveCardMap: newMap });
      } else {
        set({ lastActiveCardMap: newMap });
      }
      return;
    }

    const newMap = { ...current.lastActiveCardMap, [sectionId]: cardIndex };

    if (
      current.state.type === 'PLAYING' &&
      current.state.sectionId === sectionId
    ) {
      if (current.state.cardIndex === cardIndex) {
        if (current.lastActiveCardMap[sectionId] !== cardIndex) {
          set({ lastActiveCardMap: newMap });
        }
        return;
      }
      set({
        state: { type: 'PLAYING', sectionId, cardIndex },
        lastActiveCardMap: newMap,
      });
    } else {
      set({ lastActiveCardMap: newMap });
    }
  },

  appBackgrounded: () => {
    set({ isSuspended: true });
  },

  appForegrounded: () => {
    set({ isSuspended: false });
  },
}));
