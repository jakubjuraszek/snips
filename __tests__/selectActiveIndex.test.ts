import { selectActiveIndex } from '../src/playback/selectActiveIndex';

describe('selectActiveIndex', () => {
  const SNAP = 272; // CARD_WIDTH(260) + CARD_GAP(12), example values
  const COUNT = 10;

  it('returns 0 at origin', () => {
    expect(selectActiveIndex(0, SNAP, COUNT)).toBe(0);
  });

  it('returns 0 just below midpoint (135)', () => {
    expect(selectActiveIndex(135, SNAP, COUNT)).toBe(0);
  });

  it('returns 1 at exactly half (136 = 0.5 * 272)', () => {
    // JS Math.round(0.5) = 1 (rounds toward +Infinity)
    expect(selectActiveIndex(136, SNAP, COUNT)).toBe(1);
  });

  it('returns 1 at exact snap point (272)', () => {
    expect(selectActiveIndex(272, SNAP, COUNT)).toBe(1);
  });

  it('returns 2 at second snap point (544)', () => {
    expect(selectActiveIndex(544, SNAP, COUNT)).toBe(2);
  });

  it('clamps negative offset (iOS bounce) to 0', () => {
    expect(selectActiveIndex(-50, SNAP, COUNT)).toBe(0);
  });

  it('clamps overscroll to last index', () => {
    expect(selectActiveIndex(5000, SNAP, COUNT)).toBe(9);
  });

  it('returns last valid index at exact last snap (2448)', () => {
    expect(selectActiveIndex(2448, SNAP, COUNT)).toBe(9);
  });

  it('returns 0 for empty list', () => {
    expect(selectActiveIndex(500, SNAP, 0)).toBe(0);
  });

  it('returns 0 for zero snapInterval', () => {
    expect(selectActiveIndex(500, 0, COUNT)).toBe(0);
  });

  it('returns 0 for single-item list at any offset', () => {
    expect(selectActiveIndex(500, SNAP, 1)).toBe(0);
  });
});
