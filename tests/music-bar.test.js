import { describe, it, expect, vi } from 'vitest';
import { mountMusicBar } from '../src/ui/music-bar.js';

describe('music-bar', () => {
  it('prev/next/volume fire callbacks; setTrack updates the label', () => {
    const el = document.createElement('div');
    const onPrev = vi.fn(), onNext = vi.fn(), onVolume = vi.fn();
    const api = mountMusicBar(el, { onPrev, onNext, onVolume });
    api.setTrack('song.mp3');
    expect(el.querySelector('.now-playing').textContent).toBe('song.mp3');

    const btns = el.querySelectorAll('button');
    btns[0].click(); // prev
    btns[1].click(); // next
    expect(onPrev).toHaveBeenCalled();
    expect(onNext).toHaveBeenCalled();

    const v = el.querySelector('input[type=range]');
    v.value = '0.5';
    v.dispatchEvent(new Event('input'));
    expect(onVolume).toHaveBeenCalledWith(0.5);
  });
});
