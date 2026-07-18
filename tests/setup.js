import { vi } from 'vitest';

// jsdom lacks URL.createObjectURL/revokeObjectURL
if (!('createObjectURL' in URL)) {
  URL.createObjectURL = vi.fn(() => 'blob:fake-url');
  URL.revokeObjectURL = vi.fn();
}

// jsdom lacks navigator.mediaSession
if (!('mediaSession' in navigator)) {
  Object.defineProperty(navigator, 'mediaSession', {
    value: {
      setActionHandler: () => {},
      setCameraActionHandler: () => {},
      metadata: null,
      playbackState: 'none',
    },
    configurable: true,
  });
}

// jsdom lacks MediaMetadata
if (typeof globalThis.MediaMetadata === 'undefined') {
  globalThis.MediaMetadata = class MediaMetadata {
    constructor(init = {}) {
      this.title = init.title || '';
      this.artist = init.artist || '';
      this.album = init.album || '';
      this.artwork = init.artwork || [];
    }
  };
  if (typeof window !== 'undefined') window.MediaMetadata = globalThis.MediaMetadata;
}
