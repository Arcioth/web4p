export class DoubleBufferPlayer {
  constructor() {
    this._A = null;
    this._B = null;
    this._active = null;     // currently visible <video>
    this._standby = null;    // hidden <video> preloading the next clip
    this._crossfadeMs = 400;
    this._videoVolume = 1;
    this._urlResolver = null;
    this._nearEndFired = false;
    this._pending = null;    // { video, standby, ready }
    this._cbs = { nearEnd: [], end: [], timeUpdate: [], error: [] };
  }

  _makeVideo() {
    const v = document.createElement('video');
    v.playsInline = true;
    v.preload = 'auto';
    Object.assign(v.style, {
      position: 'absolute', inset: '0', width: '100%', height: '100%',
      objectFit: 'contain', background: '#000',
      transition: `opacity ${this._crossfadeMs}ms ease`,
    });
    return v;
  }

  mount(container) {
    container.innerHTML = '';
    container.style.position = 'relative';
    this._A = this._makeVideo();
    this._B = this._makeVideo();
    this._A.style.opacity = '1';
    this._B.style.opacity = '0';
    container.append(this._A, this._B);
    this._active = this._A;
    this._standby = this._B;
    this._bind(this._A);
    this._bind(this._B);
  }

  _bind(v) {
    v.addEventListener('timeupdate', () => this._onTimeUpdate(v));
    v.addEventListener('ended', () => this._emit('end', v));
    v.addEventListener('error', () => this._emit('error', v));
  }

  _onTimeUpdate(v) {
    if (v !== this._active) return;
    for (const fn of this._cbs.timeUpdate) fn(v.currentTime, v.duration);
    const threshold = this._crossfadeMs / 1000 + 0.1;
    if (!this._nearEndFired && v.duration && v.currentTime >= v.duration - threshold) {
      this._nearEndFired = true;
      for (const fn of this._cbs.nearEnd) fn();
    }
  }

  _emit(name, v) {
    for (const fn of this._cbs[name]) fn(v);
  }

  // --- diagnostic / test accessors ---
  _allVideos() { return [this._A, this._B].filter(Boolean); }
  _activeVideo() { return this._active; }

  // --- configuration ---
  setCrossfadeMs(ms) {
    this._crossfadeMs = ms;
    for (const v of this._allVideos()) v.style.transition = `opacity ${ms}ms ease`;
  }
  setVideoVolume(vol) {
    this._videoVolume = vol;
    for (const v of this._allVideos()) { v.volume = vol; v.muted = vol === 0; }
  }
  setUrlResolver(fn) { this._urlResolver = fn; }

  onNearEnd(fn) { this._cbs.nearEnd.push(fn); }
  onEnd(fn) { this._cbs.end.push(fn); }
  onTimeUpdate(fn) { this._cbs.timeUpdate.push(fn); }
  onError(fn) { this._cbs.error.push(fn); }

  _resolveUrl(video) {
    if (this._urlResolver) return this._urlResolver(video);
    return Promise.resolve(video._url); // set by an external urlFor helper
  }

  async preload(video) {
    const standby = this._standby;
    const url = await this._resolveUrl(video);
    this._pending = { video, standby, ready: false };
    standby.src = url;
    standby.volume = this._videoVolume;
    standby.muted = this._videoVolume === 0;
    await this._waitForReady(standby);
    if (this._pending && this._pending.standby === standby) this._pending.ready = true;
  }

  // Resolves once the standby has decoded enough to play from t=0 (loadeddata + seeked to 0).
  // A hard cap prevents a corrupt file from hanging preload forever.
  _waitForReady(video) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        video.removeEventListener('loadeddata', onLoaded);
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      const onLoaded = () => {
        try { video.currentTime = 0; } catch { /* noop */ }
        // 'seeked' will follow; if it doesn't (already at 0), the short tick resolves anyway
        setTimeout(finish, 60);
      };
      const onSeeked = () => finish();
      video.addEventListener('loadeddata', onLoaded);
      video.addEventListener('seeked', onSeeked);
      const timer = setTimeout(finish, 3000);
    });
  }

  async playPreloaded() {
    if (!this._pending || !this._pending.ready) return;
    const next = this._standby;
    const prev = this._active;
    prev.style.opacity = '0';
    next.style.opacity = '1';
    try { prev.pause(); } catch { /* noop */ }
    try { await next.play(); } catch { /* autoplay can throw; ignored */ }
    this._active = next;
    this._standby = prev;
    this._nearEndFired = false;
    this._pending = null;
  }

  async crossfadeTo(video) {
    await this.preload(video);
    await this.playPreloaded();
  }
}
