import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UrlCache } from '../src/core/media-url-cache.js';

const media = (id) => ({ id, fileHandle: { getFile: async () => ({ name: id, size: 10 }) } });

beforeEach(() => {
  URL.createObjectURL.mockClear?.();
  URL.revokeObjectURL.mockClear?.();
});

describe('UrlCache', () => {
  it('creates a blob URL lazily and reuses it', async () => {
    const cache = new UrlCache();
    const u1 = await cache.urlFor(media('a'));
    const u2 = await cache.urlFor(media('a'));
    expect(u1).toBe(u2);
    expect(u1.startsWith('blob:')).toBe(true);
  });

  it('revokes when refs drop to zero', async () => {
    const cache = new UrlCache();
    const m = media('a');
    await cache.urlFor(m);
    cache.retain(m);
    cache.release(m);
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });

  it('does not revoke while refs remain', async () => {
    const cache = new UrlCache();
    const m = media('a');
    await cache.urlFor(m);
    cache.retain(m);
    cache.retain(m);
    cache.release(m); // still 1 ref
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });

  it('releaseAll revokes every cached URL', async () => {
    const cache = new UrlCache();
    await cache.urlFor(media('a'));
    await cache.urlFor(media('b'));
    cache.releaseAll();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });
});
