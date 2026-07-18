import { describe, it, expect } from 'vitest';
import { saveSettings, loadSettings, saveRootHandle, loadRootHandle } from '../src/state/persistence.js';

function memStore() {
  let m = {};
  return {
    getItem: (k) => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
    removeItem: (k) => { delete m[k]; },
  };
}

// Fake IndexedDB store: single-record, keyless put(value)/get() — matches the impl.
function memIdb() {
  let v;
  return {
    async put(val) { v = val; },
    async get() { return v; },
  };
}

describe('persistence', () => {
  it('round-trips settings through local storage', () => {
    const ls = memStore();
    saveSettings({ videoVolume: 0.7, mode: 'random' }, ls);
    expect(loadSettings(ls)).toEqual({ videoVolume: 0.7, mode: 'random' });
  });

  it('returns defaults when no settings stored', () => {
    expect(loadSettings(memStore())).toEqual({});
  });

  it('round-trips the root handle through idb', async () => {
    const idb = memIdb();
    const handle = { name: 'mods', kind: 'directory' };
    await saveRootHandle(handle, idb);
    const got = await loadRootHandle(idb);
    expect(got).toEqual(handle);
  });
});
