export class MusicPlayer {
  constructor() {
    this._el = new Audio();
    this._el.crossOrigin = 'anonymous';
    this._tracks = [];
    this._cursor = 0;
    this._volume = 0.8;
    this._cbs = [];
    this._el.addEventListener('ended', () => this.next());
  }

  setPlaylist(tracks) {
    this._tracks = tracks;
    this._cursor = 0;
    this._loadCurrent();
  }

  get volume() { return this._volume; }

  current() { return this._tracks[this._cursor] ?? null; }

  _loadCurrent() {
    const t = this._tracks[this._cursor];
    if (t) this._el.src = t._url || '';
    this._el.volume = this._volume;
    for (const fn of this._cbs) fn(this.current());
  }

  async play() {
    if (this._tracks.length === 0) return;
    try { await this._el.play(); } catch { /* autoplay restriction */ }
    for (const fn of this._cbs) fn(this.current());
  }

  pause() { this._el.pause(); }

  next() {
    if (this._tracks.length === 0) return;
    this._cursor = (this._cursor + 1) % this._tracks.length;
    this._loadCurrent();
    this.play();
  }

  prev() {
    if (this._tracks.length === 0) return;
    this._cursor = (this._cursor - 1 + this._tracks.length) % this._tracks.length;
    this._loadCurrent();
    this.play();
  }

  setVolume(v) {
    this._volume = Math.min(1, Math.max(0, v));
    this._el.volume = this._volume;
  }

  onTrackChange(fn) { this._cbs.push(fn); }
}
