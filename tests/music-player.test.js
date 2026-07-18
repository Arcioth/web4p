import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MusicPlayer } from '../src/core/music-player.js';

// jsdom doesn't implement media playback; stub play() so it resolves cleanly.
beforeEach(() => {
  HTMLAudioElement.prototype.play = () => Promise.resolve();
});

function track(id) { return { id, name: id, _url: 'blob:' + id }; }

describe('MusicPlayer', () => {
  it('plays the first track and notifies on change', async () => {
    const mp = new MusicPlayer();
    const fn = vi.fn();
    mp.onTrackChange(fn);
    mp.setPlaylist([track('a'), track('b')]);
    await mp.play();
    expect(fn).toHaveBeenCalled();
    expect(mp.current().id).toBe('a');
  });

  it('advances to next track', async () => {
    const mp = new MusicPlayer();
    mp.setPlaylist([track('a'), track('b'), track('c')]);
    await mp.play();
    mp.next();
    expect(mp.current().id).toBe('b');
  });

  it('wraps to first on next past the end', () => {
    const mp = new MusicPlayer();
    mp.setPlaylist([track('a'), track('b')]);
    mp.next();
    mp.next();
    expect(mp.current().id).toBe('a');
  });

  it('clamps volume 0..1', () => {
    const mp = new MusicPlayer();
    mp.setVolume(2);
    expect(mp.volume).toBe(1);
    mp.setVolume(-1);
    expect(mp.volume).toBe(0);
  });
});
