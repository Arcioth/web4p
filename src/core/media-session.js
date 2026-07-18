const ms = () => (typeof navigator !== 'undefined' ? navigator.mediaSession : null);

export function setupMediaSession({ onPlay, onPause, onNext, onPrev, onSeekTo } = {}) {
  const s = ms();
  if (!s) return;
  const set = (action, fn) => {
    try { s.setActionHandler(action, fn || null); } catch { /* unsupported action */ }
  };
  set('play', onPlay);
  set('pause', onPause);
  set('previoustrack', onPrev);
  set('nexttrack', onNext);
  if (onSeekTo) {
    try { s.setActionHandler('seekto', (d) => onSeekTo(d && d.seekTime)); } catch { /* unsupported */ }
  }
}

export function updateMetadata({ title, artist, album, artworkUrl } = {}) {
  const s = ms();
  if (!s) return;
  s.metadata = new MediaMetadata({
    title: title || 'web4p',
    artist: artist || '',
    album: album || '',
    artwork: artworkUrl ? [{ src: artworkUrl, sizes: '512x512', type: 'image/png' }] : [],
  });
}

export function setPlaybackState(state) {
  const s = ms();
  if (!s) return;
  s.playbackState = state; // 'none' | 'paused' | 'playing'
}
