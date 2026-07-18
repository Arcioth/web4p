export class UrlCache {
  constructor() {
    this._map = new Map(); // id -> { url, refs }
  }

  async urlFor(media) {
    let entry = this._map.get(media.id);
    if (!entry) {
      const file = await media.fileHandle.getFile();
      const url = URL.createObjectURL(file);
      entry = { url, refs: 0 };
      this._map.set(media.id, entry);
    }
    return entry.url;
  }

  retain(media) {
    const entry = this._map.get(media.id);
    if (entry) entry.refs++;
  }

  release(media) {
    const entry = this._map.get(media.id);
    if (!entry) return;
    entry.refs--;
    if (entry.refs <= 0) {
      URL.revokeObjectURL(entry.url);
      this._map.delete(media.id);
    }
  }

  releaseAll() {
    for (const entry of this._map.values()) URL.revokeObjectURL(entry.url);
    this._map.clear();
  }
}
