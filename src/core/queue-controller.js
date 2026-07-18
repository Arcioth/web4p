import { fisherYates } from '../util/shuffle.js';

export const Mode = Object.freeze({ LOOP: 'loop', ORDER: 'order', RANDOM: 'random' });

export class Queue {
  constructor() {
    this._order = [];
    this._cursor = 0;
    this._mode = Mode.ORDER;
    this._bag = [];
    this._last = null;
  }

  setVideos(videos) {
    this._order = [...videos].sort((a, b) => a.name.localeCompare(b.name));
    this._cursor = 0;
    this._rebuildBag();
  }

  setMode(mode) {
    if (!Object.values(Mode).includes(mode)) return;
    if (mode === this._mode) return;
    this._mode = mode;
    if (mode === Mode.RANDOM) this._rebuildBag();
  }

  get mode() { return this._mode; }

  _rebuildBag() {
    const pool = this._order.slice();
    if (this._last && pool.length > 1) {
      // _last goes to the FRONT so that pop() (LIFO) emits it LAST ->
      // the first clip of the new cycle is never the same as the last of the previous one.
      const others = fisherYates(pool.filter((v) => v.id !== this._last.id));
      this._bag = [this._last, ...others];
    } else {
      this._bag = fisherYates(pool);
    }
  }

  _bagPop() {
    if (this._bag.length === 0) this._rebuildBag();
    return this._bag.pop();
  }

  current() {
    return this._order[this._cursor] ?? null;
  }

  next() {
    if (this._order.length === 0) return null;
    let v;
    if (this._mode === Mode.RANDOM) {
      v = this._bagPop();
      this._cursor = this._order.findIndex((x) => x.id === v.id);
    } else {
      this._cursor = (this._cursor + 1) % this._order.length;
      v = this._order[this._cursor];
    }
    this._last = v;
    return v;
  }

  peek() {
    if (this._order.length === 0) return null;
    if (this._mode === Mode.RANDOM) {
      if (this._bag.length === 0) this._rebuildBag();
      return this._bag[this._bag.length - 1];
    }
    return this._order[(this._cursor + 1) % this._order.length];
  }

  prev() {
    if (this._order.length === 0) return null;
    if (this._mode === Mode.RANDOM) return this.current();
    this._cursor = (this._cursor - 1 + this._order.length) % this._order.length;
    return this._order[this._cursor];
  }

  isLast() {
    if (this._order.length === 0) return true;
    if (this._mode === Mode.RANDOM) return this._bag.length === 0;
    return this._cursor === this._order.length - 1;
  }

  isFirst() {
    if (this._order.length === 0) return true;
    if (this._mode === Mode.RANDOM) return false;
    return this._cursor === 0;
  }

  jumpTo(id) {
    const idx = this._order.findIndex((x) => x.id === id);
    if (idx < 0) return;
    this._cursor = idx;
    if (this._mode === Mode.RANDOM) {
      this._last = this._order[idx];
      this._rebuildBag();
    }
  }
}
