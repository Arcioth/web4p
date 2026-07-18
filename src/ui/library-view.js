import { icons } from './icons.js';

const stores = new WeakMap(); // container -> { grid, cards: Map, onSelect }

export function mountDensity(container, { onChange } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'density-toggle';
  for (const d of ['large', 'small', 'compact']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'density-btn';
    b.dataset.density = d;
    b.setAttribute('aria-label', `${d} cards`);
    b.innerHTML = icons.grid();
    b.onclick = () => { onChange && onChange(d); setValue(d); };
    wrap.appendChild(b);
  }
  container.appendChild(wrap);
  function setValue(d) {
    for (const b of wrap.children) b.classList.toggle('active', b.dataset.density === d);
  }
  setValue('small');
  return { setValue };
}

export function renderLibrary(container, groups, { onSelect, activeId, getLogoUrl, density = 'small' } = {}) {
  let st = stores.get(container);
  if (!st) {
    // Find or create the grid child WITHOUT wiping the container, so a co-resident
    // density toggle (or other header) inside the same panel survives.
    let grid = container.querySelector(':scope > .grid');
    if (!grid) {
      grid = document.createElement('div');
      grid.className = 'grid';
      container.appendChild(grid);
    }
    st = { grid, cards: new Map(), onSelect: null };
    stores.set(container, st);
  }
  st.onSelect = onSelect;
  st.grid.className = 'grid ' + density;

  const seen = new Set();
  for (const g of groups) {
    seen.add(g.id);
    let card = st.cards.get(g.id);
    if (!card) {
      card = document.createElement('div');
      card.className = 'card';
      card.dataset.id = g.id;
      card.addEventListener('click', () => st.onSelect && st.onSelect(card._group));
      st.cards.set(g.id, card);
      st.grid.appendChild(card);
    }
    card._group = g;
    card.classList.toggle('active', g.id === activeId);
    card.innerHTML = '';
    if (g.logo && getLogoUrl) {
      const img = document.createElement('img');
      img.alt = g.name;
      getLogoUrl(g.logo).then((u) => { img.src = u; }).catch(() => {});
      card.appendChild(img);
    } else {
      const ph = document.createElement('div');
      ph.className = 'placeholder';
      ph.textContent = g.name.slice(0, 2).toUpperCase();
      card.appendChild(ph);
    }
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = `${g.name} (${g.videos.length})`;
    card.appendChild(name);
  }
  for (const [id, card] of st.cards) {
    if (!seen.has(id)) { card.remove(); st.cards.delete(id); }
  }
  return st.grid;
}
