import { icons } from './icons.js';

const MODES = ['loop', 'order', 'random'];

function fmt(t) {
  if (!t || !isFinite(t)) return '0:00';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function mountPlayer(controlsEl, stageEl, h = {}) {
  controlsEl.innerHTML = '';
  controlsEl.className = 'controls';

  const mk = (iconFn, act, label) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ctrl-btn';
    b.setAttribute('data-act', act);
    b.setAttribute('aria-label', label);
    b.innerHTML = iconFn();
    return b;
  };

  const prev = mk(icons.prev, 'prev', 'Previous');
  prev.onclick = () => h.onPrev && h.onPrev();
  const playPause = mk(icons.play, 'playpause', 'Play/Pause');
  playPause.onclick = () => h.onPlayPause && h.onPlayPause();
  const next = mk(icons.next, 'next', 'Next');
  next.onclick = () => h.onNext && h.onNext();

  const scrubWrap = document.createElement('div'); scrubWrap.className = 'scrub-wrap';
  const time = document.createElement('span'); time.className = 'time'; time.textContent = '0:00';
  const scrub = document.createElement('input');
  scrub.type = 'range'; scrub.className = 'scrub'; scrub.min = 0; scrub.max = 100; scrub.value = 0;
  scrub.setAttribute('aria-label', 'Seek');
  let scrubbing = false;
  scrub.addEventListener('pointerdown', () => { scrubbing = true; });
  scrub.addEventListener('pointerup', () => { scrubbing = false; });
  scrub.addEventListener('input', () => h.onSeek && h.onSeek(Number(scrub.value)));
  scrubWrap.append(time, scrub);

  const volBtn = document.createElement('button');
  volBtn.type = 'button'; volBtn.className = 'ctrl-btn'; volBtn.setAttribute('aria-label', 'Volume'); volBtn.innerHTML = icons.volume();
  const vol = document.createElement('input');
  vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.01; vol.value = 1; vol.className = 'vol';
  vol.setAttribute('aria-label', 'Video volume');
  vol.oninput = () => h.onVideoVolume && h.onVideoVolume(Number(vol.value));

  const cMode = modeGroup('data-cmode', (m) => h.onCharacterMode && h.onCharacterMode(m));
  const pMode = modeGroup('data-pmode', (m) => h.onPoseMode && h.onPoseMode(m));
  const cLabel = label('Character');
  const pLabel = label('Pose');

  const fs = mk(icons.fullscreen, 'fullscreen', 'Fullscreen');
  fs.onclick = () => h.onFullscreen && h.onFullscreen();

  controlsEl.append(prev, playPause, next, scrubWrap, volBtn, vol, cLabel, cMode, pLabel, pMode, fs);

  return {
    setPlaying(isPlaying) { playPause.innerHTML = isPlaying ? icons.pause() : icons.play(); },
    setCharacterMode(mode) { setActive(cMode, 'data-cmode', mode); },
    setPoseMode(mode) { setActive(pMode, 'data-pmode', mode); },
    setProgress(cur, dur) {
      if (!scrubbing) { scrub.max = String(dur || 0); scrub.value = String(cur || 0); }
      time.textContent = `${fmt(cur)} / ${fmt(dur)}`;
    },
    setVideoVolume(v) { vol.value = String(v); volBtn.innerHTML = (v === 0 ? icons.mute() : icons.volume()); },
    stageEl,
  };
}

function label(text) {
  const l = document.createElement('span'); l.className = 'mode-label'; l.textContent = text; return l;
}
function modeGroup(attr, onClick) {
  const g = document.createElement('div'); g.className = 'mode-group';
  const iconFor = { loop: icons.repeat, order: icons.list, random: icons.shuffle };
  for (const m of MODES) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mode-btn'; b.setAttribute(attr, m);
    b.setAttribute('aria-label', m); b.innerHTML = iconFor[m]();
    b.onclick = () => onClick(m);
    g.appendChild(b);
  }
  return g;
}
function setActive(group, attr, mode) {
  for (const b of group.children) b.classList.toggle('active', b.getAttribute(attr) === mode);
}
