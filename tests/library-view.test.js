import { describe, it, expect, vi } from 'vitest';
import { renderLibrary, mountDensity } from '../src/ui/library-view.js';

function group(name, logoId) {
  return {
    id: name, name, relPath: name, dirHandle: {},
    videos: [{ id: name + '/v', name: 'v.mp4' }],
    logo: logoId ? { id: logoId, name: logoId + '.png', fileHandle: {} } : null,
  };
}

describe('character panel (library-view)', () => {
  it('renders cards and respects density class', () => {
    const el = document.createElement('div');
    renderLibrary(el, [group('Rei', 'rei'), group('Asuka', 'asu')], {
      onSelect() {}, getLogoUrl: async () => 'x', density: 'compact', activeId: 'Rei',
    });
    expect(el.querySelectorAll('.card').length).toBe(2);
    expect(el.querySelector('.grid').classList.contains('compact')).toBe(true);
    expect(el.querySelectorAll('.card')[0].classList.contains('active')).toBe(true);
  });

  it('click selects the character', () => {
    const el = document.createElement('div');
    const onSelect = vi.fn();
    renderLibrary(el, [group('Rei', 'rei')], { onSelect, getLogoUrl: async () => 'x', density: 'large' });
    el.querySelector('.card').click();
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rei' }));
  });

  it('reuses card nodes across re-renders (pooling)', () => {
    const el = document.createElement('div');
    renderLibrary(el, [group('Rei', 'rei')], { onSelect() {}, getLogoUrl: async () => 'x', density: 'small' });
    const before = el.querySelector('.card');
    renderLibrary(el, [group('Rei', 'rei')], { onSelect() {}, getLogoUrl: async () => 'x', density: 'small' });
    expect(el.querySelector('.card')).toBe(before);
  });

  it('density toggle calls onChange', () => {
    const el = document.createElement('div');
    const onChange = vi.fn();
    mountDensity(el, { onChange });
    el.querySelector('[data-density=compact]').click();
    expect(onChange).toHaveBeenCalledWith('compact');
  });
});
