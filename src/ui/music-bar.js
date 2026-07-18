import { icons } from './icons.js';

export function mountMusicBar(el, { onPrev, onNext, onVolume } = {}) {
  el.innerHTML = '';
  el.className = 'music-bar';

  const prev = document.createElement('button');
  prev.type = 'button'; prev.className = 'ctrl-btn sm';
  prev.setAttribute('aria-label', 'Previous track'); prev.innerHTML = icons.prev();
  prev.onclick = () => onPrev && onPrev();

  const name = document.createElement('span');
  name.className = 'now-playing'; name.textContent = '—';

  const next = document.createElement('button');
  next.type = 'button'; next.className = 'ctrl-btn sm';
  next.setAttribute('aria-label', 'Next track'); next.innerHTML = icons.next();
  next.onclick = () => onNext && onNext();

  const vol = document.createElement('input');
  vol.type = 'range'; vol.className = 'vol'; vol.min = 0; vol.max = 1; vol.step = 0.01; vol.value = 0.8;
  vol.setAttribute('aria-label', 'Music volume');
  vol.oninput = () => onVolume && onVolume(Number(vol.value));

  el.append(prev, name, next, vol);

  return {
    setTrack(n) { name.textContent = n || '—'; name.title = n || ''; },
    setVolume(v) { vol.value = String(v); },
  };
}
