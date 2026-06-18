import { usePlaybackStore } from '../src/playback/coordinator';

// Reset store between tests
beforeEach(() => {
  usePlaybackStore.setState({
    state: { type: 'IDLE' },
    isSuspended: false,
    lastActiveCardMap: {},
    visibleSectionIds: [],
    sectionOrder: [],
  });
});

describe('PlaybackCoordinator state machine', () => {
  const SEC_A = 'section-a';
  const SEC_B = 'section-b';

  it('starts in IDLE with no visible sections', () => {
    const s = usePlaybackStore.getState();
    expect(s.state.type).toBe('IDLE');
    expect(s.visibleSectionIds).toEqual([]);
  });

  it('IDLE → SECTION_VISIBLE → PLAYING(section, card 0)', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'PLAYING', sectionId: SEC_A, cardIndex: 0 });
    expect(s.visibleSectionIds).toContain(SEC_A);
  });

  it('resumes at last active card when section becomes visible', () => {
    // Record that section A was last at card 5
    usePlaybackStore.setState({ lastActiveCardMap: { [SEC_A]: 5 } });
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'PLAYING', sectionId: SEC_A, cardIndex: 5 });
  });

  it('second SECTION_VISIBLE does not change active section', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().sectionBecameVisible(SEC_B);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'PLAYING', sectionId: SEC_A, cardIndex: 0 });
    expect(s.visibleSectionIds).toEqual([SEC_A, SEC_B]);
  });

  it('PLAYING(A) → SECTION_HIDDEN(A) + B visible → PLAYING(B)', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().sectionBecameVisible(SEC_B);
    usePlaybackStore.setState({ lastActiveCardMap: { [SEC_B]: 3 } });
    usePlaybackStore.getState().sectionBecameHidden(SEC_A);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'PLAYING', sectionId: SEC_B, cardIndex: 3 });
    expect(s.visibleSectionIds).toEqual([SEC_B]);
  });

  it('PLAYING(A) → SECTION_HIDDEN(A) + none visible → IDLE', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().sectionBecameHidden(SEC_A);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'IDLE' });
    expect(s.visibleSectionIds).toEqual([]);
  });

  it('CARD_ACTIVE on primary section updates card index', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().cardBecameActive(SEC_A, 3);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'PLAYING', sectionId: SEC_A, cardIndex: 3 });
    expect(s.lastActiveCardMap[SEC_A]).toBe(3);
  });

  it('CARD_ACTIVE on non-primary section only records position', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().cardBecameActive(SEC_B, 5);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'PLAYING', sectionId: SEC_A, cardIndex: 0 });
    expect(s.lastActiveCardMap[SEC_B]).toBe(5);
  });

  it('CARD_ACTIVE is idempotent for same index', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().cardBecameActive(SEC_A, 3);
    const stateBefore = usePlaybackStore.getState().state;
    usePlaybackStore.getState().cardBecameActive(SEC_A, 3);
    const stateAfter = usePlaybackStore.getState().state;
    expect(stateAfter).toEqual(stateBefore);
  });

  it('APP_BG sets isSuspended, does not change state', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().appBackgrounded();
    const s = usePlaybackStore.getState();
    expect(s.isSuspended).toBe(true);
    expect(s.state.type).toBe('PLAYING');
  });

  it('APP_FG clears isSuspended', () => {
    usePlaybackStore.getState().appBackgrounded();
    usePlaybackStore.getState().appForegrounded();
    expect(usePlaybackStore.getState().isSuspended).toBe(false);
  });

  it('single-owner invariant: never two sections active', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().sectionBecameVisible(SEC_B);
    const s = usePlaybackStore.getState();
    // Only one section can be PLAYING
    expect(s.state.type).toBe('PLAYING');
    if (s.state.type === 'PLAYING') {
      expect(s.state.sectionId).toBe(SEC_A); // first wins
    }
  });

  it('SECTION_HIDDEN for non-active section is a no-op', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().sectionBecameVisible(SEC_B);
    usePlaybackStore.getState().sectionBecameHidden(SEC_B);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'PLAYING', sectionId: SEC_A, cardIndex: 0 });
    expect(s.visibleSectionIds).toEqual([SEC_A]);
  });

  it('duplicate SECTION_VISIBLE is idempotent', () => {
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    const s = usePlaybackStore.getState();
    expect(s.visibleSectionIds).toEqual([SEC_A]);
  });

  it('promotes the topmost remaining section by canonical order, not insertion order', () => {
    // Canonical top-to-bottom order is [A, B]; visibility happens to fire B then A.
    usePlaybackStore.getState().setSectionOrder([SEC_A, SEC_B]);
    usePlaybackStore.getState().sectionBecameVisible(SEC_B);
    usePlaybackStore.getState().sectionBecameVisible(SEC_A);
    // B is primary (first visible). When B leaves, A should be promoted as topmost.
    usePlaybackStore.getState().sectionBecameHidden(SEC_B);
    const s = usePlaybackStore.getState();
    expect(s.state).toEqual({ type: 'PLAYING', sectionId: SEC_A, cardIndex: 0 });
  });
});
