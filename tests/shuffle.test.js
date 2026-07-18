import { describe, it, expect } from 'vitest';
import { fisherYates, stableId } from '../src/util/shuffle.js';

describe('shuffle', () => {
  it('preserves elements (a permutation)', () => {
    const input = [1, 2, 3, 4, 5];
    const out = fisherYates(input);
    expect(out.slice().sort()).toEqual(input);
  });
  it('does not mutate the input', () => {
    const input = [1, 2, 3];
    const snapshot = input.slice();
    fisherYates(input);
    expect(input).toEqual(snapshot);
  });
  it('stableId is deterministic and stable per input', () => {
    const a = stableId('Anime/Rei/a.mp4');
    const b = stableId('Anime/Rei/a.mp4');
    const c = stableId('Anime/Rei/b.mp4');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(typeof a).toBe('string');
  });
});
