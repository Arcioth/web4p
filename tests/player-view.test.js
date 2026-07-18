import { describe, it, expect, vi } from 'vitest';
import { mountPlayer } from '../src/ui/player-view.js';

function setup() {
  document.body.innerHTML = '<div id="c"></div><div id="s"></div>';
  return { c: document.getElementById('c'), s: document.getElementById('s') };
}

describe('player-view', () => {
  it('renders transport controls and wires callbacks', () => {
    const { c, s } = setup();
    const handlers = {
      onPlayPause: vi.fn(), onNext: vi.fn(), onPrev: vi.fn(),
      onMode: vi.fn(), onSeek: vi.fn(), onVideoVolume: vi.fn(), onFullscreen: vi.fn(),
    };
    const api = mountPlayer(c, s, handlers);
    c.querySelector('[data-act=playpause]').click();
    c.querySelector('[data-act=next]').click();
    c.querySelector('[data-mode=order]').click();
    expect(handlers.onPlayPause).toHaveBeenCalled();
    expect(handlers.onNext).toHaveBeenCalled();
    expect(handlers.onMode).toHaveBeenCalledWith('order');
    expect(typeof api.setPlaying).toBe('function');
  });

  it('setMode marks the active mode button', () => {
    const { c, s } = setup();
    const api = mountPlayer(c, s, {});
    api.setMode('random');
    expect(c.querySelector('[data-mode=random]').classList.contains('active')).toBe(true);
    expect(c.querySelector('[data-mode=order]').classList.contains('active')).toBe(false);
  });

  it('setProgress updates the scrubber', () => {
    const { c, s } = setup();
    const api = mountPlayer(c, s, {});
    api.setProgress(30, 60);
    expect(c.querySelector('input[type=range].scrub').value).toBe('30');
  });
});
