import { describe, it, expect } from 'vitest';
import { icons } from '../src/ui/icons.js';

describe('icons', () => {
  const keys = ['play', 'pause', 'prev', 'next', 'shuffle', 'repeat', 'list', 'volume', 'mute', 'fullscreen', 'grid'];
  for (const k of keys) {
    it(`${k}() returns an <svg> string`, () => {
      const out = icons[k]();
      expect(typeof out).toBe('string');
      expect(out.startsWith('<svg')).toBe(true);
      expect(out.includes('</svg>')).toBe(true);
      expect(out.includes('aria-hidden="true"')).toBe(true);
    });
  }
});
