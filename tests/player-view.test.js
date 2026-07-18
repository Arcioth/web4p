import { describe, it, expect, vi } from 'vitest';
import { mountPlayer } from '../src/ui/player-view.js';

function setup() {
  document.body.innerHTML = '<div id="c"></div><div id="s"></div>';
  return { c: document.getElementById('c'), s: document.getElementById('s') };
}

describe('player-view v2', () => {
  it('renders SVG transport + two mode groups', () => {
    const { c, s } = setup();
    const h = { onPlayPause: vi.fn(), onNext: vi.fn(), onPrev: vi.fn(), onSeek: vi.fn(), onVideoVolume: vi.fn(), onCharacterMode: vi.fn(), onPoseMode: vi.fn(), onFullscreen: vi.fn() };
    mountPlayer(c, s, h);
    expect(c.querySelector('[data-act=playpause] svg')).toBeTruthy();
    expect(c.querySelector('[data-act=next] svg')).toBeTruthy();
    c.querySelector('[data-act=playpause]').click();
    c.querySelector('[data-act=next]').click();
    expect(h.onPlayPause).toHaveBeenCalled();
    expect(h.onNext).toHaveBeenCalled();
  });

  it('character + pose mode buttons fire callbacks', () => {
    const { c, s } = setup();
    const h = { onCharacterMode: vi.fn(), onPoseMode: vi.fn() };
    mountPlayer(c, s, h);
    c.querySelector('[data-cmode=order]').click();
    c.querySelector('[data-pmode=random]').click();
    expect(h.onCharacterMode).toHaveBeenCalledWith('order');
    expect(h.onPoseMode).toHaveBeenCalledWith('random');
  });

  it('setCharacterMode / setPoseMode highlight the active button', () => {
    const { c, s } = setup();
    const api = mountPlayer(c, s, {});
    api.setCharacterMode('random');
    api.setPoseMode('loop');
    expect(c.querySelector('[data-cmode=random]').classList.contains('active')).toBe(true);
    expect(c.querySelector('[data-pmode=loop]').classList.contains('active')).toBe(true);
  });

  it('scrubber drag fires onSeek', () => {
    const { c, s } = setup();
    const onSeek = vi.fn();
    mountPlayer(c, s, { onSeek });
    const scrub = c.querySelector('input[type=range].scrub');
    scrub.value = '12';
    scrub.dispatchEvent(new Event('input'));
    expect(onSeek).toHaveBeenCalledWith(12);
  });

  it('setProgress updates scrubber + time readout', () => {
    const { c, s } = setup();
    const api = mountPlayer(c, s, {});
    api.setProgress(65, 120);
    expect(c.querySelector('input[type=range].scrub').value).toBe('65');
    expect(c.querySelector('.time').textContent).toContain('1:05');
  });
});
