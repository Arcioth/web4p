import { describe, it, expect, vi } from 'vitest';
import { mountPresetBar } from '../src/ui/preset-bar.js';

describe('preset-bar', () => {
  it('renders presets in a select', () => {
    const el = document.createElement('div');
    const api = mountPresetBar(el, { onSave: () => {}, onLoad: () => {}, onDelete: () => {} });
    api.renderPresets([{ name: 'A', groupIds: [], musicTrackIds: [], mode: 'order' }]);
    expect(el.querySelectorAll('select option').length).toBe(1);
  });

  it('Save clicks call onSave with the input name', () => {
    const el = document.createElement('div');
    const onSave = vi.fn();
    mountPresetBar(el, { onSave, onLoad: () => {}, onDelete: () => {} });
    el.querySelector('input[type=text]').value = 'MyPreset';
    el.querySelector('[data-act=save]').click();
    expect(onSave).toHaveBeenCalledWith('MyPreset');
  });

  it('Load clicks call onLoad with the selected preset name', () => {
    const el = document.createElement('div');
    const onLoad = vi.fn();
    const api = mountPresetBar(el, { onSave: () => {}, onLoad, onDelete: () => {} });
    api.renderPresets([{ name: 'X', groupIds: [], musicTrackIds: [], mode: 'order' }]);
    el.querySelector('select').value = 'X';
    el.querySelector('[data-act=load]').click();
    expect(onLoad).toHaveBeenCalledWith('X');
  });
});
