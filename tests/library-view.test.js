import { describe, it, expect, vi } from 'vitest';
import { renderLibrary } from '../src/ui/library-view.js';

function group(name, logoId) {
  return {
    id: name, name, relPath: name, dirHandle: {},
    videos: [{ id: name + '/v', name: 'v.mp4' }],
    logo: logoId ? { id: logoId, name: logoId + '.png', fileHandle: {} } : null,
  };
}

describe('library-view', () => {
  it('renders one card per group with the logo or placeholder', () => {
    const el = document.createElement('div');
    renderLibrary(el, [group('Rei', 'rei'), group('NoLogo', null)], {
      onSelect() {}, getLogoUrl: async () => 'blob:logo',
    });
    const cards = el.querySelectorAll('.card');
    expect(cards.length).toBe(2);
    expect(cards[0].querySelector('img')).toBeTruthy();
    expect(cards[1].querySelector('.placeholder')).toBeTruthy();
  });

  it('marks the active card', () => {
    const el = document.createElement('div');
    renderLibrary(el, [group('Rei', 'rei')], { onSelect() {}, activeId: 'Rei', getLogoUrl: async () => 'x' });
    expect(el.querySelector('.card').classList.contains('active')).toBe(true);
  });

  it('calls onSelect with the group on click', () => {
    const el = document.createElement('div');
    const onSelect = vi.fn();
    renderLibrary(el, [group('Rei', 'rei')], { onSelect, getLogoUrl: async () => 'x' });
    el.querySelector('.card').click();
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rei' }));
  });

  it('object-pools: re-renders reuse card nodes when ids match', () => {
    const el = document.createElement('div');
    renderLibrary(el, [group('Rei', 'rei'), group('Asuka', 'asu')], { onSelect() {}, getLogoUrl: async () => 'x' });
    const firstBefore = el.querySelector('.card');
    renderLibrary(el, [group('Rei', 'rei'), group('Asuka', 'asu')], { onSelect() {}, getLogoUrl: async () => 'x' });
    const firstAfter = el.querySelector('.card');
    expect(firstAfter).toBe(firstBefore); // same node reused
  });
});
