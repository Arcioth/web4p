import { describe, it, expect, vi } from 'vitest';
import { DoubleBufferPlayer } from '../src/core/double-buffer-player.js';

function container() {
  document.body.innerHTML = '<div id="stage"></div>';
  return document.getElementById('stage');
}

function stubPlay(player) {
  // jsdom <video>.play() rejects; stub it and pause().
  for (const v of player._allVideos()) {
    v.play = vi.fn(() => Promise.resolve());
    v.pause = vi.fn();
  }
}

// Drive the standby through the readiness path: loadeddata -> seek to 0 -> seeked.
function markStandbyReady(player) {
  const v = player._standby;
  v.dispatchEvent(new Event('loadeddata'));
  v.dispatchEvent(new Event('seeked'));
}

describe('DoubleBufferPlayer', () => {
  it('mounts two stacked videos; A visible, B hidden', () => {
    const p = new DoubleBufferPlayer();
    p.mount(container());
    const vids = p._allVideos();
    expect(vids.length).toBe(2);
    expect(Number(vids[0].style.opacity)).toBe(1);
    expect(Number(vids[1].style.opacity)).toBe(0);
  });

  it('flip swaps which video is visible and plays the newly-active one', async () => {
    const p = new DoubleBufferPlayer();
    p.mount(container());
    stubPlay(p);
    const [a, b] = p._allVideos();
    expect(Number(a.style.opacity)).toBe(1);

    const pre = p.preload({ id: 'v1', fileHandle: {} });
    await new Promise((r) => setTimeout(r, 0)); // let listeners attach
    markStandbyReady(p);
    await pre;
    await p.playPreloaded();

    expect(Number(a.style.opacity)).toBe(0);
    expect(Number(b.style.opacity)).toBe(1);
    expect(b.play).toHaveBeenCalled();
  });

  it('preload resolves only after loadeddata + seeked', async () => {
    const p = new DoubleBufferPlayer();
    p.setUrlResolver(async () => 'blob:x');
    p.mount(container());
    stubPlay(p);

    let resolved = false;
    const pr = p.preload({ id: 'v1', fileHandle: {} }).then(() => { resolved = true; });
    await new Promise((r) => setTimeout(r, 0));
    expect(resolved).toBe(false);
    markStandbyReady(p);
    await pr;
    expect(resolved).toBe(true);
  });

  it('fires nearEnd when the active clip approaches its end', async () => {
    const p = new DoubleBufferPlayer();
    p.mount(container());
    const fired = vi.fn();
    p.onNearEnd(fired);

    const active = p._activeVideo();
    Object.defineProperty(active, 'duration', { configurable: true, value: 10 });
    Object.defineProperty(active, 'currentTime', { configurable: true, value: 9.6 });
    active.dispatchEvent(new Event('timeupdate'));
    expect(fired).toHaveBeenCalledTimes(1);
  });
});
