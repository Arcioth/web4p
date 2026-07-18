import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/state/store.js';

describe('store', () => {
  it('returns initial state', () => {
    const s = createStore({ volume: 1 });
    expect(s.getState().volume).toBe(1);
  });

  it('merges partial state and notifies subscribers', () => {
    const s = createStore({ volume: 1, mode: 'order' });
    const fn = vi.fn();
    s.subscribe(fn);
    s.setState({ volume: 0.5 });
    expect(s.getState().volume).toBe(0.5);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].volume).toBe(0.5);
    expect(fn.mock.calls[0][1].volume).toBe(1); // prevState
  });

  it('unsubscribe stops notifications', () => {
    const s = createStore({ a: 0 });
    const fn = vi.fn();
    const unsub = s.subscribe(fn);
    unsub();
    s.setState({ a: 1 });
    expect(fn).not.toHaveBeenCalled();
  });
});
