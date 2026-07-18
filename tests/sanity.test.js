import { describe, it, expect } from 'vitest';

describe('sanity', () => {
  it('runs vitest with jsdom DOM', () => {
    const el = document.createElement('div');
    el.textContent = 'hello';
    document.body.appendChild(el);
    expect(document.body.textContent).toBe('hello');
  });
});
