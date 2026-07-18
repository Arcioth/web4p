const stores = new WeakMap(); // el -> { list, rows: Map(id -> row), onSelect }

export function mountPoses(el, { onSelect } = {}) {
  el.innerHTML = '';
  const header = document.createElement('div'); header.className = 'poses-header'; header.textContent = 'Poses';
  el.appendChild(header);
  const list = document.createElement('div'); list.className = 'poses-list'; el.appendChild(list);
  const st = { list, rows: new Map(), onSelect };
  stores.set(el, st);
  return {
    render(videos, activeId) {
      st.onSelect = onSelect;
      list.innerHTML = '';
      st.rows.clear();
      for (const v of videos) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'pose' + (v.id === activeId ? ' active' : '');
        row.dataset.id = v.id;
        row.textContent = v.name;
        row.title = v.name;
        row.addEventListener('click', () => st.onSelect && st.onSelect(v));
        list.appendChild(row);
        st.rows.set(v.id, row);
      }
    },
    setActive(id) {
      for (const [rid, row] of st.rows) {
        const on = rid === id;
        row.classList.toggle('active', on);
        if (on && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' });
      }
    },
  };
}
