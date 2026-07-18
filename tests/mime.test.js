import { describe, it, expect } from 'vitest';
import { extOf, isVideo, isImage, isAudio, VIDEO_EXTS, IMAGE_EXTS, AUDIO_EXTS } from '../src/util/mime.js';

describe('mime', () => {
  it('extracts lowercased extension without dot', () => {
    expect(extOf('Foo.MP4')).toBe('mp4');
    expect(extOf('noext')).toBe('');
  });
  it('classifies videos, images, audio', () => {
    expect(isVideo('a.mp4')).toBe(true);
    expect(isVideo('a.mkv')).toBe(true);
    expect(isVideo('a.png')).toBe(false);
    expect(isImage('b.JPG')).toBe(true);
    expect(isAudio('c.ogg')).toBe(true);
  });
  it('exposes extension lists', () => {
    expect(VIDEO_EXTS).toContain('webm');
    expect(IMAGE_EXTS).toContain('avif');
    expect(AUDIO_EXTS).toContain('flac');
  });
});
