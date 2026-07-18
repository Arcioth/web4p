// Object-pooled card grid: card nodes are keyed by group id and reused across
// re-renders (WeakMap on the container), so large libraries don't thrash the DOM.
const stores = new WeakMap(); // container -> { grid, cards: Map(id -> card), onSelect }

export function renderLibrary(container, groups, { onSelect, activeId, getLogoUrl }) {
  let st = stores.get(container);
  if (!st) {
    container.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'grid';
    container.appendChild(grid);
    st = { grid, cards: new Map(), onSelect: null };
    stores.set(container, st);
  }
  st.onSelect = onSelect;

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

  // drop cards whose group disappeared
  for (const [id, card] of st.cards) {
    if (!seen.has(id)) { card.remove(); st.cards.delete(id); }
  }
  return st.grid;
}
