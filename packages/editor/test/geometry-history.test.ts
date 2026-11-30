import { describe, expect, it } from 'vitest';
import { fitImage, fromCenterBox, History, normalizeAngle, scaledFontSize, toCenterBox } from '../src';

describe('geometry', () => {
  it('round-trips between top-left and centre boxes', () => {
    const g = { x: 140, y: 560, width: 800, height: 60, rotation: 30 };
    expect(toCenterBox(g)).toEqual({ cx: 540, cy: 590, width: 800, height: 60, angle: 30 });
    expect(fromCenterBox(toCenterBox(g))).toEqual(g);
  });

  it('rounds, clamps size and normalizes the angle', () => {
    expect(fromCenterBox({ cx: 100.123456, cy: 50, width: 0.2, height: 10.556, angle: 370 })).toEqual({
      x: 99.62,
      y: 44.72,
      width: 1,
      height: 10.56,
      rotation: 10,
    });
  });

  it.each([
    [0, 0],
    [180, 180],
    [-180, 180],
    [190, -170],
    [-190, 170],
    [720.5, 0.5],
    [-360, 0],
  ])('normalizeAngle(%s) = %s', (input, expected) => {
    expect(normalizeAngle(input)).toBe(expected);
  });

  it('scales font size within limits', () => {
    expect(scaledFontSize(36, 1.5)).toBe(54);
    expect(scaledFontSize(36, 0.001)).toBe(1);
    expect(scaledFontSize(900, 2)).toBe(1000);
  });

  it('fits images', () => {
    // 2000x1000 landscape into a 500x500 square
    expect(fitImage('cover', 2000, 1000, 500, 500)).toEqual({ cropX: 500, cropY: 0, cropW: 1000, cropH: 1000, scaleX: 0.5, scaleY: 0.5 });
    expect(fitImage('contain', 2000, 1000, 500, 500)).toMatchObject({ cropW: 2000, cropH: 1000, scaleX: 0.25, scaleY: 0.25 });
    expect(fitImage('fill', 2000, 1000, 500, 500)).toMatchObject({ scaleX: 0.25, scaleY: 0.5 });
  });
});

describe('History', () => {
  function setup() {
    let now = 0;
    const history = new History<{ n: number }>({
      clone: (v) => ({ ...v }),
      coalesceMs: 500,
      limit: 3,
      now: () => now,
    });
    return { history, tick: (ms: number) => (now += ms) };
  }

  it('undoes and redoes', () => {
    const { history } = setup();
    let state = { n: 0 };
    history.record(state);
    state = { n: 1 };
    history.record(state);
    state = { n: 2 };

    state = history.undo(state)!;
    expect(state.n).toBe(1);
    state = history.undo(state)!;
    expect(state.n).toBe(0);
    expect(history.undo(state)).toBeUndefined();
    state = history.redo(state)!;
    expect(state.n).toBe(1);
    state = history.redo(state)!;
    expect(state.n).toBe(2);
    expect(history.canRedo).toBe(false);
  });

  it('coalesces quick edits with the same key into one step', () => {
    const { history, tick } = setup();
    let state = { n: 0 };
    for (let i = 1; i <= 5; i++) {
      history.record(state, 'typing');
      state = { n: i };
      tick(100);
    }
    expect(history.undo(state)).toEqual({ n: 0 });
  });

  it('starts a new step after a pause or with another key', () => {
    const { history, tick } = setup();
    history.record({ n: 0 }, 'a');
    tick(600);
    history.record({ n: 1 }, 'a');
    history.record({ n: 2 }, 'b');
    let state = { n: 3 };
    state = history.undo(state)!;
    expect(state).toEqual({ n: 2 });
    state = history.undo(state)!;
    expect(state).toEqual({ n: 1 });
  });

  it('drops the oldest steps beyond the limit and clears redo on a new change', () => {
    const { history } = setup();
    for (let i = 0; i < 5; i++) history.record({ n: i });
    let state = { n: 5 };
    const seen: number[] = [];
    for (let s = history.undo(state); s; s = history.undo(state)) {
      seen.push(s.n);
      state = s;
    }
    expect(seen).toEqual([4, 3, 2]);
    history.record(state);
    expect(history.canRedo).toBe(false);
  });

  it('keeps snapshots independent of later mutation', () => {
    const { history } = setup();
    const state = { n: 1 };
    history.record(state);
    state.n = 99;
    expect(history.undo(state)).toEqual({ n: 1 });
  });
});
