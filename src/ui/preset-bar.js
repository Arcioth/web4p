export function mountPresetBar(el, { onSave, onLoad, onDelete } = {}) {
  el.innerHTML = '';

  const input = document.createElement('input');
  input.type = 'text'; input.placeholder = 'preset name';

  const saveBtn = document.createElement('button'); saveBtn.textContent = 'Save'; saveBtn.setAttribute('data-act', 'save');
  saveBtn.onclick = () => { const n = input.value.trim(); if (n) { onSave && onSave(n); input.value = ''; } };

  const select = document.createElement('select');
  const loadBtn = document.createElement('button'); loadBtn.textContent = 'Load'; loadBtn.setAttribute('data-act', 'load');
  loadBtn.onclick = () => { if (select.value) onLoad && onLoad(select.value); };
  const delBtn = document.createElement('button'); delBtn.textContent = 'Delete'; delBtn.setAttribute('data-act', 'delete');
  delBtn.onclick = () => { if (select.value) onDelete && onDelete(select.value); };

  el.append(input, saveBtn, select, loadBtn, delBtn);

  return {
    renderPresets(presets) {
      select.innerHTML = '';
      for (const p of presets) {
        const o = document.createElement('option');
        o.value = p.name; o.textContent = p.name;
        select.appendChild(o);
      }
    },
  };
}
