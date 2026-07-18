import { describe, it, expect, vi } from 'vitest';
import { mountMusic } from '../src/ui/music-panel.js';

describe('music-panel', () => {
  it('renders tracks and marks active', () => {
    const el = document.createElement('div');
    const api = mountMusic(el, { onMusicVolume: () => {} });
    api.renderTracks([{ id: 'a', name: 'a.mp3' }, { id: 'b', name: 'b.mp3' }], 'a');
    expect(el.querySelectorAll('.track').length).toBe(2);
    expect(el.querySelector('.track').classList.contains('active')).toBe(true);
  });

  it('calls onMusicVolume on slider input', () => {
    const el = document.createElement('div');
    const onMusicVolume = vi.fn();
    mountMusic(el, { onMusicVolume });
    const slider = el.querySelector('input[type=range]');
    slider.value = '0.4';
    slider.dispatchEvent(new Event('input'));
    expect(onMusicVolume).toHaveBeenCalledWith(0.4);
  });
});
