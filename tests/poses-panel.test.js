import { describe, it, expect, vi } from 'vitest';
import { mountPoses } from '../src/ui/poses-panel.js';

const vids = (names) => names.map((n) => ({ id: n, name: `${n}.mp4` }));

describe('poses-panel', () => {
  it('renders names only and marks the active pose', () => {
    const el = document.createElement('div');
    const api = mountPoses(el, { onSelect: () => {} });
    api.render(vids(['a', 'b', 'c']), 'b');
    const rows = el.querySelectorAll('.pose');
    expect(rows.length).toBe(3);
    expect(rows[0].textContent).toBe('a.mp4');
    expect(rows[1].classList.contains('active')).toBe(true);
  });

  it('click calls onSelect with the video', () => {
    const el = document.createElement('div');
    const onSelect = vi.fn();
    const api = mountPoses(el, { onSelect });
    api.render(vids(['a', 'b']), 'a');
    el.querySelectorAll('.pose')[1].click();
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
  });

  it('setActive updates the highlight', () => {
    const el = document.createElement('div');
    const api = mountPoses(el, { onSelect: () => {} });
    api.render(vids(['a', 'b']), 'a');
    api.setActive('b');
    expect(el.querySelectorAll('.pose')[1].classList.contains('active')).toBe(true);
    expect(el.querySelectorAll('.pose')[0].classList.contains('active')).toBe(false);
  });
});
