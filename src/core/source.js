// Platform-aware library source.
//  - Web: File System Access API (showDirectoryPicker) + scanRoot.
//  - Android: @capacitor/filesystem scans the fixed folder /sdcard/web4p and
//    hands every media file a WebView-playable URL via Capacitor.convertFileSrc.
// Capacitor is imported DYNAMICALLY and only on Android, so the web build stays
// free of bare-specifier imports (no bundler needed for the web deployment).

import { isVideo, isImage, isAudio, extOf } from '../util/mime.js';
import { stableId } from '../util/id.js';
import { scanRoot, ensurePermission, pickLogo } from './fs-scanner.js';

export function isAndroid() {
  return typeof window !== 'undefined' && window.Capacitor?.getPlatform?.() === 'android';
}

// ---------------- Web (File System Access API) ----------------
export async function openLibraryWeb() {
  let handle;
  try { handle = await window.showDirectoryPicker(); } catch { return null; /* cancelled */ }
  const ok = await ensurePermission(handle);
  if (!ok) return { groups: [], tracks: [], rootHandle: null, error: 'permission' };
  const { groups } = await scanRoot(handle);
  const tracks = await collectMusicWeb(handle);
  return { groups, tracks, rootHandle: handle };
}

async function collectMusicWeb(dir, rel = dir.name) {
  const out = [];
  for await (const e of dir.values()) {
    if (e.kind === 'directory') out.push(...await collectMusicWeb(e, `${rel}/${e.name}`));
    else if (isAudio(e.name)) out.push({ id: `${rel}/${e.name}`, name: e.name, relPath: `${rel}/${e.name}`, fileHandle: e });
  }
  return out;
}

// ---------------- Android (Capacitor Filesystem; fixed folder /sdcard/web4p) ----------------
// Scan ALL of external storage (from the root) instead of one fixed folder —
// the fixed /sdcard/web4p folder wasn't reliably present/readable, so walk the
// whole tree and let the scanner turn any folder that contains videos into a
// character card, wherever it lives on the device.
const ANDROID_ROOT = '';

export async function openLibraryAndroid() {
  const [{ Filesystem, Directory }, { Capacitor }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/core'),
  ]);

  let rootUri;
  try {
    const r = await Filesystem.getUri({ path: ANDROID_ROOT || '.', directory: Directory.ExternalStorage });
    rootUri = r.uri.replace(/\/+\.?$/, ''); // e.g. file:///storage/emulated/0
  } catch {
    return { groups: [], tracks: [], rootHandle: null, error: 'no-folder' };
  }
  const toUrl = (relPath) => Capacitor.convertFileSrc(`${rootUri}/${relPath}`);

  const groups = [];
  const tracks = [];
  await walkAndroid(Filesystem, Directory, ANDROID_ROOT, '', toUrl, groups, tracks);
  groups.sort((a, b) => a.name.localeCompare(b.name));
  return { groups, tracks, rootHandle: null };
}

async function walkAndroid(Filesystem, Directory, path, relPath, toUrl, groups, tracks) {
  let files = [];
  try {
    files = (await Filesystem.readdir({ path: path || '.', directory: Directory.ExternalStorage })).files;
  } catch {
    return; // unreadable / missing / restricted subdirectory
  }
  const videos = [];
  const images = [];
  for (const e of files) {
    const childRel = relPath ? `${relPath}/${e.name}` : e.name;
    const childPath = path ? `${path}/${e.name}` : e.name;
    if (e.type === 'directory') {
      // skip the huge/restricted Android data tree and hidden folders
      if (e.name === 'Android' || e.name.startsWith('.')) continue;
      await walkAndroid(Filesystem, Directory, childPath, childRel, toUrl, groups, tracks);
    } else if (isVideo(e.name)) {
      videos.push(mediaOf(e.name, childRel, toUrl));
    } else if (isImage(e.name)) {
      images.push(mediaOf(e.name, childRel, toUrl));
    } else if (isAudio(e.name)) {
      tracks.push(mediaOf(e.name, childRel, toUrl));
    }
  }
  if (videos.length) {
    const name = relPath ? baseName(path) : 'Storage';
    groups.push({
      id: stableId(relPath || '/'),
      name,
      relPath,
      dirHandle: null,
      logo: pickLogo(images, name),
      videos: videos.sort((a, b) => a.name.localeCompare(b.name)),
    });
  }
}

function mediaOf(name, relPath, toUrl) {
  return { id: stableId(relPath), name, relPath, _url: toUrl(relPath), ext: extOf(name) };
}

function baseName(path) {
  const i = path.lastIndexOf('/');
  return i >= 0 ? path.slice(i + 1) : path;
}
