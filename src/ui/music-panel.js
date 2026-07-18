export function mountMusic(el, { onMusicVolume } = {}) {
  el.innerHTML = '';
  const title = document.createElement('h3'); title.textContent = 'Music'; el.appendChild(title);

  const vol = document.createElement('input');
  vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.01; vol.value = 0.8;
  vol.oninput = () => onMusicVolume && onMusicVolume(Number(vol.value));
  el.appendChild(vol);

  const list = document.createElement('div'); list.className = 'track-list'; el.appendChild(list);

  return {
    renderTracks(tracks, activeId) {
      list.innerHTML = '';
      for (const t of tracks) {
        const row = document.createElement('div');
        row.className = 'track' + (t.id === activeId ? ' active' : '');
        row.dataset.id = t.id;
        row.textContent = t.name;
        list.appendChild(row);
      }
    },
    setActive(id) {
      for (const row of list.children) row.classList.toggle('active', row.dataset.id === id);
    },
    setVolume(v) { vol.value = String(v); },
  };
}
