import { scanRoot, ensurePermission } from './core/fs-scanner.js';
import { PlaybackQueue } from './core/playback-queue.js';
import { Mode } from './core/queue-controller.js';
import { UrlCache } from './core/media-url-cache.js';
import { DoubleBufferPlayer } from './core/double-buffer-player.js';
import { MusicPlayer } from './core/music-player.js';
import { setupMediaSession, updateMetadata, setPlaybackState } from './core/media-session.js';
import { createStore } from './state/store.js';
import { saveRootHandle, loadRootHandle, saveSettings, loadSettings } from './state/persistence.js';
import { listPresets, savePreset, loadPreset, deletePreset } from './state/presets.js';
import { applyResponsive } from './ui/responsive.js';
import { renderLibrary, mountDensity } from './ui/library-view.js';
import { mountPoses } from './ui/poses-panel.js';
import { mountPlayer } from './ui/player-view.js';
import { mountMusicBar } from './ui/music-bar.js';
import { mountPresetBar } from './ui/preset-bar.js';
import { isAudio } from './util/mime.js';

const SUPPORTED = 'showDirectoryPicker' in window;

const store = createStore({
  rootHandle: null, groups: [], activeGroupId: null, activeVideoId: null,
  characterMode: Mode.ORDER, poseMode: Mode.ORDER, cardDensity: 'small',
  videoVolume: 1, musicVolume: 0.8, crossfadeMs: 400,
});

const urlCache = new UrlCache();
const player = new DoubleBufferPlayer();
const queue = new PlaybackQueue();
const music = new MusicPlayer();
let playerApi, posesApi, musicBarApi, presetApi, densityApi, musicStarted = false;

async function urlFor(media) { const u = await urlCache.urlFor(media); media._url = u; return u; }
function updateSettings(partial) { saveSettings({ ...loadSettings(), ...partial }); }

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
  store.setState({ groups, activeGroupId: null, activeVideoId: null });
  queue.setLibrary(groups, store.getState().characterMode, store.getState().poseMode);
  music.setPlaylist(await Promise.all(tracks.map(async (t) => ({ ...t, _url: await urlFor(t) }))));
  renderAll();
}

function refreshPoses() {
  const g = queue.activeGroup();
  if (g && posesApi) posesApi.render(g.videos, store.getState().activeVideoId);
}

async function startPlayback() {
  const cur = queue.current();
  if (!cur) return;
  store.setState({ activeGroupId: cur.group.id, activeVideoId: cur.video.id });
  const logoUrl = cur.group.logo ? await urlFor(cur.group.logo) : undefined;
  updateMetadata({ title: cur.group.name, artworkUrl: logoUrl });
  await player.crossfadeTo(cur.video);
  preloadNext();
  setPlaybackState('playing');
  playerApi?.setPlaying(true);
  refreshPoses();
  if (!musicStarted) { musicStarted = true; music.play().catch(() => {}); }
}

function playFromCurrent(cur) {
  store.setState({ activeGroupId: cur.group.id, activeVideoId: cur.video.id });
  player.crossfadeTo(cur.video).then(() => { preloadNext(); refreshPoses(); });
  setPlaybackState('playing');
  playerApi?.setPlaying(true);
  refreshPoses();
  if (!musicStarted) { musicStarted = true; music.play().catch(() => {}); }
}

function preloadNext() {
  const upcoming = queue.peek();
  if (upcoming) { urlFor(upcoming.video); player.preload(upcoming.video); }
}

function advance() {
  if (store.getState().poseMode === Mode.LOOP) { player.crossfadeTo(queue.current().video); return; }
  const cur = queue.next();
  if (cur) playFromCurrent(cur);
}

function renderAll() {
  const s = store.getState();
  renderLibrary(document.getElementById('library'), s.groups, {
    activeId: s.activeGroupId,
    onSelect: (g) => { queue.jumpToCharacter(g.id); const cur = queue.current(); if (cur) playFromCurrent(cur); },
    getLogoUrl: (logo) => urlFor(logo),
    density: s.cardDensity,
  });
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
  if (settings.characterMode) store.setState({ characterMode: settings.characterMode });
  if (settings.poseMode) store.setState({ poseMode: settings.poseMode });
  if (settings.cardDensity) store.setState({ cardDensity: settings.cardDensity });

  player.setCrossfadeMs(store.getState().crossfadeMs);
  player.setVideoVolume(store.getState().videoVolume);
  player.setUrlResolver(urlFor);
  player.mount(document.getElementById('video-stage'));
  player.onNearEnd(advance);
  player.onTimeUpdate((cur, dur) => playerApi?.setProgress(cur, dur));
  player.onError((v) => { if (v === player._activeVideo()) advance(); });
  music.setVolume(store.getState().musicVolume);
  music.onTrackChange((t) => musicBarApi?.setTrack(t ? t.name : '—'));

  // density toggle lives INSIDE the library panel (above the card grid),
  // so #layout stays exactly 3 grid children: library | stage | poses.
  densityApi = mountDensity(document.getElementById('library'), {
    onChange: (d) => { store.setState({ cardDensity: d }); updateSettings({ cardDensity: d }); renderAll(); },
  });
  densityApi.setValue(store.getState().cardDensity);

  playerApi = mountPlayer(document.getElementById('controls'), document.getElementById('video-stage'), {
    onPlayPause: async () => {
      const v = player._activeVideo();
      if (!v) return;
      if (v.paused) { try { await v.play(); setPlaybackState('playing'); playerApi.setPlaying(true); } catch { /* noop */ } }
      else { v.pause(); setPlaybackState('paused'); playerApi.setPlaying(false); }
    },
    onNext: advance,
    onPrev: () => { const cur = queue.prev(); if (cur) playFromCurrent(cur); },
    onCharacterMode: (m) => { store.setState({ characterMode: m }); queue.setCharacterMode(m); playerApi.setCharacterMode(m); updateSettings({ characterMode: m }); },
    onPoseMode: (m) => { store.setState({ poseMode: m }); queue.setPoseMode(m); playerApi.setPoseMode(m); updateSettings({ poseMode: m }); },
    onSeek: (t) => { const v = player._activeVideo(); if (v) v.currentTime = t; },
    onVideoVolume: (vol) => { store.setState({ videoVolume: vol }); player.setVideoVolume(vol); updateSettings({ videoVolume: vol }); },
    onFullscreen: () => document.getElementById('stage')?.requestFullscreen?.(),
  });
  playerApi.setCharacterMode(store.getState().characterMode);
  playerApi.setPoseMode(store.getState().poseMode);

  posesApi = mountPoses(document.getElementById('poses'), {
    onSelect: (video) => { queue.jumpToPose(video.id); const cur = queue.current(); if (cur) playFromCurrent(cur); },
  });

  musicBarApi = mountMusicBar(document.getElementById('music-bar'), {
    onPrev: () => music.prev(),
    onNext: () => music.next(),
    onVolume: (v) => { store.setState({ musicVolume: v }); music.setVolume(v); updateSettings({ musicVolume: v }); },
  });
  musicBarApi.setVolume(store.getState().musicVolume);

  presetApi = mountPresetBar(document.getElementById('preset-bar'), {
    onSave: (name) => {
      const s = store.getState();
      savePreset({ name, groupIds: s.activeGroupId ? [s.activeGroupId] : [], musicTrackIds: [], mode: s.poseMode, characterMode: s.characterMode });
      presetApi.renderPresets(listPresets());
    },
    onLoad: (name) => {
      const p = loadPreset(name);
      if (!p) return;
      const cm = p.characterMode || Mode.ORDER, pm = p.mode || Mode.ORDER;
      store.setState({ characterMode: cm, poseMode: pm });
      queue.setCharacterMode(cm); queue.setPoseMode(pm);
      playerApi.setCharacterMode(cm); playerApi.setPoseMode(pm);
      if (p.groupIds.length) { queue.jumpToCharacter(p.groupIds[0]); startPlayback(); }
    },
    onDelete: (name) => { deletePreset(name); presetApi.renderPresets(listPresets()); },
  });
  presetApi.renderPresets(listPresets());

  setupMediaSession({
    onPlay: () => { const v = player._activeVideo(); if (v) { v.play(); setPlaybackState('playing'); } },
    onPause: () => { const v = player._activeVideo(); if (v) { v.pause(); setPlaybackState('paused'); } },
    onNext: advance,
    onPrev: () => { const cur = queue.prev(); if (cur) playFromCurrent(cur); },
  });

  openBtn?.addEventListener('click', openFolder);
  loadRootHandle().then((h) => { if (h) store.setState({ rootHandle: h }); }).catch(() => {});
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
