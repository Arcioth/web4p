import { describe, it, expect, vi } from 'vitest';
import { setupMediaSession, updateMetadata, setPlaybackState } from '../src/core/media-session.js';

describe('media-session', () => {
  it('registers action handlers', () => {
    const spy = vi.spyOn(navigator.mediaSession, 'setActionHandler');
    const handlers = { onPlay: vi.fn(), onPause: vi.fn(), onNext: vi.fn(), onPrev: vi.fn() };
    setupMediaSession(handlers);
    expect(spy).toHaveBeenCalledWith('play', expect.any(Function));
    expect(spy).toHaveBeenCalledWith('pause', expect.any(Function));
    expect(spy).toHaveBeenCalledWith('previoustrack', expect.any(Function));
    expect(spy).toHaveBeenCalledWith('nexttrack', expect.any(Function));
    spy.mockRestore();
  });

  it('sets metadata with artwork', () => {
    updateMetadata({ title: 'Rei', artist: 'web4p', artworkUrl: 'blob:logo' });
    expect(navigator.mediaSession.metadata.title).toBe('Rei');
    expect(navigator.mediaSession.metadata.artwork[0].src).toBe('blob:logo');
  });

  it('sets playback state', () => {
    setPlaybackState('playing');
    expect(navigator.mediaSession.playbackState).toBe('playing');
  });
});
