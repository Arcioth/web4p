import { describe, it, expect, beforeEach } from 'vitest';
import { listPresets, savePreset, loadPreset, deletePreset } from '../src/state/presets.js';

function memStore() {
  let m = {};
  return {
    getItem: (k) => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
    removeItem: (k) => { delete m[k]; },
  };
}

let store;
beforeEach(() => { store = memStore(); });

describe('presets', () => {
  it('saves and loads a preset by name', () => {
    savePreset({ name: 'Faves', groupIds: ['g1', 'g2'], musicTrackIds: [], mode: 'random' }, store);
    expect(loadPreset('Faves', store).groupIds).toEqual(['g1', 'g2']);
  });

  it('lists presets sorted by name', () => {
    savePreset({ name: 'B', groupIds: [], musicTrackIds: [], mode: 'order' }, store);
    savePreset({ name: 'A', groupIds: [], musicTrackIds: [], mode: 'order' }, store);
    expect(listPresets(store).map((p) => p.name)).toEqual(['A', 'B']);
  });

  it('overwrites a preset with the same name', () => {
    savePreset({ name: 'X', groupIds: ['1'], musicTrackIds: [], mode: 'order' }, store);
    savePreset({ name: 'X', groupIds: ['2'], musicTrackIds: [], mode: 'order' }, store);
    expect(loadPreset('X', store).groupIds).toEqual(['2']);
    expect(listPresets(store).length).toBe(1);
  });

  it('deletes a preset', () => {
    savePreset({ name: 'X', groupIds: [], musicTrackIds: [], mode: 'order' }, store);
    deletePreset('X', store);
    expect(loadPreset('X', store)).toBeNull();
  });
});
