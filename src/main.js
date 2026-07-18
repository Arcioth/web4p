import { scanRoot, ensurePermission } from './core/fs-scanner.js';
import { Queue, Mode } from './core/queue-controller.js';
import { UrlCache } from './core/media-url-cache.js';
import { DoubleBufferPlayer } from './core/double-buffer-player.js';
import { MusicPlayer } from './core/music-player.js';
import { setupMediaSession, updateMetadata, setPlaybackState } from './core/media-session.js';
import { createStore } from './state/store.js';
import { saveRootHandle, loadRootHandle, saveSettings, loadSettings } from './state/persistence.js';
import { listPresets, savePreset, loadPreset, deletePreset } from './state/presets.js';
import { applyResponsive } from './ui/responsive.js';
import { renderLibrary } from './ui/library-view.js';
import { mountPlayer } from './ui/player-view.js';
import { mountMusic } from './ui/music-panel.js';
import { mountPresetBar } from './ui/preset-bar.js';
import { isAudio } from './util/mime.js';

const SUPPORTED = 'showDirectoryPicker' in window;

const store = createStore({
  rootHandle: null,
  groups: [],
  activeGroupId: null,
  mode: Mode.ORDER,
  videoVolume: 1,
  musicVolume: 0.8,
  crossfadeMs: 400,
  musicTracks: [],
});

const urlCache = new UrlCache();
const player = new DoubleBufferPlayer();
const queue = new Queue();
const music = new MusicPlayer();
let playerApi, musicApi, presetApi;

async function urlFor(media) {
  const u = await urlCache.urlFor(media);
  media._url = u; // cache for the player's default resolver
  return u;
}

// Merge-and-save so updating one setting doesn't wipe the others.
function updateSettings(partial) {
  saveSettings({ ...loadSettings(), ...partial });
}

async function collectMusic(dir, rel = dir.name) {
  const out = [];
  for await (const e of dir.values()) {
    if (e.kind === 'directory') out.push(...await collectMusic(e, `${rel}/${e.name}`));
    else if (isAudio(e.name)) out.push({ id: `${rel}/${e.name}`, name: e.name, relPath: `${rel}/${e.name}`, fileHandle: e });
  }
  return out;
}

async function openFolder() {
  if (!SUPPORTED) return;
  // reset any previous session
  try { player._activeVideo()?.pause(); } catch { /* noop */ }
  music.pause();
  urlCache.releaseAll();

  let handle = store.getState().rootHandle;
  if (!handle) {
    try { handle = await window.showDirectoryPicker(); } catch { return; /* user cancelled */ }
    store.setState({ rootHandle: handle });
    saveRootHandle(handle).catch(() => {});
  }
  const ok = await ensurePermission(handle);
  if (!ok) { alert('Folder permission was denied.'); return; }

  const { groups } = await scanRoot(handle);
  const tracks = await collectMusic(handle);
  store.setState({ groups, musicTracks: tracks, activeGroupId: null });

  music.setPlaylist(await Promise.all(tracks.map(async (t) => ({ ...t, _url: await urlFor(t) }))));
  renderAll();
}

async function playGroup(group) {
  store.setState({ activeGroupId: group.id });
  queue.setVideos(group.videos);
  queue.setMode(store.getState().mode);

  const logoUrl = group.logo ? await urlFor(group.logo) : undefined;
  updateMetadata({ title: group.name, artworkUrl: logoUrl });

  await player.crossfadeTo(queue.current());
  preloadNext();
  setPlaybackState('playing');
  playerApi?.setPlaying(true);
  renderAll();
}

function preloadNext() {
  const upcoming = queue.peek();
  if (upcoming) { urlFor(upcoming); player.preload(upcoming); }
}

function advance() {
  if (store.getState().mode === Mode.LOOP) {
    player.crossfadeTo(queue.current()); // replay the same clip
    return;
  }
  const v = queue.next();
  if (v) player.crossfadeTo(v).then(preloadNext);
}

function renderAll() {
  const s = store.getState();
  renderLibrary(document.getElementById('library'), s.groups, {
    activeId: s.activeGroupId,
    onSelect: (g) => playGroup(g),
    getLogoUrl: (logo) => urlFor(logo),
  });
  musicApi?.renderTracks(s.musicTracks, null);
}

function init() {
  const banner = document.getElementById('unsupported-banner');
  const openBtn = document.getElementById('open-folder-btn');
  if (!SUPPORTED) {
    if (banner) {
      banner.hidden = false;
      banner.textContent = 'This browser does not support folder access. Use Chromium desktop (Chrome/Edge/Opera).';
    }
    if (openBtn) openBtn.disabled = true;
    return;
  }

  applyResponsive();
  const settings = loadSettings();
  if (settings.videoVolume != null) store.setState({ videoVolume: settings.videoVolume });
  if (settings.musicVolume != null) store.setState({ musicVolume: settings.musicVolume });
  if (settings.mode) store.setState({ mode: settings.mode });

  player.setCrossfadeMs(store.getState().crossfadeMs);
  player.setVideoVolume(store.getState().videoVolume);
  player.setUrlResolver(urlFor);
  player.mount(document.getElementById('video-stage'));
  player.onNearEnd(advance);
  player.onTimeUpdate((cur, dur) => playerApi?.setProgress(cur, dur));
  player.onError((v) => { if (v === player._activeVideo()) advance(); }); // skip unsupported active clip
  music.setVolume(store.getState().musicVolume);

  playerApi = mountPlayer(document.getElementById('controls'), document.getElementById('video-stage'), {
    onPlayPause: async () => {
      const v = player._activeVideo();
      if (!v) return;
      if (v.paused) {
        try { await v.play(); setPlaybackState('playing'); playerApi.setPlaying(true); } catch { /* noop */ }
      } else {
        v.pause(); setPlaybackState('paused'); playerApi.setPlaying(false);
      }
    },
    onNext: advance,
    onPrev: () => { const v = queue.prev(); if (v) player.crossfadeTo(v).then(preloadNext); },
    onMode: (m) => { store.setState({ mode: m }); queue.setMode(m); playerApi.setMode(m); updateSettings({ mode: m }); },
    onSeek: (t) => { const v = player._activeVideo(); if (v) v.currentTime = t; },
    onVideoVolume: (vol) => { store.setState({ videoVolume: vol }); player.setVideoVolume(vol); updateSettings({ videoVolume: vol }); },
    onFullscreen: () => document.getElementById('stage')?.requestFullscreen?.(),
  });
  playerApi.setMode(store.getState().mode);

  musicApi = mountMusic(document.getElementById('music-panel'), {
    onMusicVolume: (v) => { store.setState({ musicVolume: v }); music.setVolume(v); updateSettings({ musicVolume: v }); },
  });

  presetApi = mountPresetBar(document.getElementById('preset-bar'), {
    onSave: (name) => {
      const s = store.getState();
      savePreset({ name, groupIds: s.activeGroupId ? [s.activeGroupId] : [], musicTrackIds: [], mode: s.mode });
      presetApi.renderPresets(listPresets());
    },
    onLoad: (name) => {
      const p = loadPreset(name);
      if (!p) return;
      store.setState({ mode: p.mode }); queue.setMode(p.mode); playerApi.setMode(p.mode);
      if (p.groupIds.length) {
        const g = store.getState().groups.find((x) => x.id === p.groupIds[0]);
        if (g) playGroup(g);
      }
    },
    onDelete: (name) => { deletePreset(name); presetApi.renderPresets(listPresets()); },
  });
  presetApi.renderPresets(listPresets());

  setupMediaSession({
    onPlay: () => { const v = player._activeVideo(); if (v) { v.play(); setPlaybackState('playing'); } },
    onPause: () => { const v = player._activeVideo(); if (v) { v.pause(); setPlaybackState('paused'); } },
    onNext: advance,
    onPrev: () => { const v = queue.prev(); if (v) player.crossfadeTo(v); },
  });

  openBtn?.addEventListener('click', openFolder);

  // restore previous folder handle (re-grant happens on the next Open Folder click)
  loadRootHandle().then((h) => { if (h) store.setState({ rootHandle: h }); }).catch(() => {});
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
