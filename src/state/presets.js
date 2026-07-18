const KEY = 'web4p.presets';

function read(store) {
  const s = (store || localStorage).getItem(KEY);
  return s ? JSON.parse(s) : {};
}
function write(obj, store) {
  (store || localStorage).setItem(KEY, JSON.stringify(obj));
}

export function listPresets(store) {
  return Object.values(read(store)).sort((a, b) => a.name.localeCompare(b.name));
}

export function savePreset(preset, store) {
  const obj = read(store);
  obj[preset.name] = preset;
  write(obj, store);
}

export function loadPreset(name, store) {
  return read(store)[name] ?? null;
}

export function deletePreset(name, store) {
  const obj = read(store);
  delete obj[name];
  write(obj, store);
}
