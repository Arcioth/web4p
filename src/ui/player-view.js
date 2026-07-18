const MODES = ['loop', 'order', 'random'];

export function mountPlayer(controlsEl, stageEl, h = {}) {
  controlsEl.innerHTML = '';

  const mk = (label, attrs = {}) => {
    const b = document.createElement('button');
    b.textContent = label;
    for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
    return b;
  };

  const playPause = mk('⏯', { 'data-act': 'playpause' });
  playPause.onclick = () => h.onPlayPause && h.onPlayPause();
  const prev = mk('⏮', { 'data-act': 'prev' });
  prev.onclick = () => h.onPrev && h.onPrev();
  const next = mk('⏭', { 'data-act': 'next' });
  next.onclick = () => h.onNext && h.onNext();

  const modeGroup = document.createElement('div');
  modeGroup.className = 'mode-group';
  for (const m of MODES) {
    const b = mk(m, { 'data-mode': m });
    b.onclick = () => h.onMode && h.onMode(m);
    modeGroup.appendChild(b);
  }

  const scrub = document.createElement('input');
  scrub.type = 'range'; scrub.className = 'scrub';
  scrub.min = 0; scrub.max = 100; scrub.value = 0; scrub.style.flex = '1';
  scrub.onchange = () => h.onSeek && h.onSeek(Number(scrub.value));

  const vol = document.createElement('input');
  vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.01; vol.value = 1;
  vol.oninput = () => h.onVideoVolume && h.onVideoVolume(Number(vol.value));

  const fs = mk('⛶', { 'data-act': 'fullscreen' });
  fs.onclick = () => h.onFullscreen && h.onFullscreen();

  const spacer = document.createElement('div'); spacer.className = 'spacer';

  controlsEl.append(playPause, prev, next, modeGroup, scrub, spacer, vol, fs);

  return {
    setPlaying(isPlaying) { playPause.textContent = isPlaying ? '⏸' : '▶'; },
    setMode(mode) {
      for (const b of modeGroup.children) b.classList.toggle('active', b.getAttribute('data-mode') === mode);
    },
    setProgress(cur, dur) { scrub.max = String(dur || 0); scrub.value = String(cur || 0); },
    setVideoVolume(v) { vol.value = String(v); },
    stageEl,
  };
}
