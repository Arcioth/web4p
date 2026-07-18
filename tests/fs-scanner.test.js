import { describe, it, expect } from 'vitest';
import { scanRoot, pickLogo } from '../src/core/fs-scanner.js';

// Build a fake directory tree. file entries expose getFile() returning { name, size }.
function fileEntry(name) {
  return { kind: 'file', name, getFile: async () => ({ name, size: 1 }) };
}
function dirEntry(name, children) {
  return {
    kind: 'directory',
    name,
    async *values() { for (const c of children) yield c; },
  };
}

describe('fs-scanner', () => {
  it('creates one group per folder that directly contains videos', async () => {
    const root = dirEntry('mods', [
      dirEntry('Rei', [fileEntry('a.mp4'), fileEntry('b.mp4'), fileEntry('logo.png')]),
      dirEntry('Empty', []),
      dirEntry('Pics', [fileEntry('x.jpg')]), // images only -> no group
      fileEntry('readme.txt'),
    ]);
    const { groups, totalVideos } = await scanRoot(root);
    expect(groups.map((g) => g.name)).toEqual(['Rei']);
    expect(groups[0].videos.map((v) => v.name)).toEqual(['a.mp4', 'b.mp4']);
    expect(totalVideos).toBe(2);
  });

  it('recurses into nested folders and groups each video folder', async () => {
    const root = dirEntry('root', [
      dirEntry('Anime', [
        dirEntry('Asuka', [fileEntry('p1.mp4'), fileEntry('cover.webp')]),
        dirEntry('Mari', [fileEntry('p2.mp4')]),
      ]),
    ]);
    const { groups } = await scanRoot(root);
    expect(groups.map((g) => g.name).sort()).toEqual(['Asuka', 'Mari']);
    expect(groups.find((g) => g.name === 'Asuka').logo.name).toBe('cover.webp');
  });

  it('pickLogo prefers named poster/cover/folder then falls back to first image', () => {
    const imgs = (names) => names.map((n) => ({ name: n }));
    expect(pickLogo(imgs(['random.png']), 'Asuka', 'Anime/Asuka').name).toBe('random.png');
    expect(pickLogo(imgs(['z.png', 'poster.jpg']), 'Asuka', 'Anime/Asuka').name).toBe('poster.jpg');
    expect(pickLogo(imgs(['asuka.png', 'other.jpg']), 'Asuka', 'Asuka').name).toBe('asuka.png');
    expect(pickLogo([], 'Asuka', 'Asuka')).toBeNull();
  });

  it('builds stable ids and relPaths relative to root', async () => {
    const root = dirEntry('mods', [
      dirEntry('Rei', [fileEntry('a.mp4')]),
    ]);
    const { groups } = await scanRoot(root);
    const g = groups[0];
    expect(g.relPath).toBe('Rei');
    expect(g.id).toBeTruthy();
    expect(g.videos[0].relPath).toBe('Rei/a.mp4');
  });
});
