import { isVideo, isImage, extOf } from '../util/mime.js';
import { stableId } from '../util/id.js';

export async function ensurePermission(handle, mode = 'read') {
  if (!handle || typeof handle.queryPermission !== 'function') return false;
  let perm = await handle.queryPermission({ mode });
  if (perm === 'granted') return true;
  if (typeof handle.requestPermission !== 'function') return false;
  perm = await handle.requestPermission({ mode });
  return perm === 'granted';
}

export async function scanRoot(rootHandle) {
  const groups = [];
  let totalVideos = 0;
  // Seed relPath with '' so paths are relative to the picked root (root name excluded).
  await walk(rootHandle, '', groups, () => { totalVideos++; });
  groups.sort((a, b) => a.name.localeCompare(b.name));
  return { groups, totalVideos };
}

async function walk(dirHandle, relPath, groups, onVideo) {
  const videos = [];
  const images = [];
  const subs = [];
  for await (const entry of dirHandle.values()) {
    if (entry.kind === 'directory') {
      subs.push(entry);
    } else if (isVideo(entry.name)) {
      videos.push(entry);
    } else if (isImage(entry.name)) {
      images.push(entry);
    }
  }
  if (videos.length) {
    groups.push({
      id: stableId(relPath),
      name: dirHandle.name,
      relPath,
      dirHandle,
      logo: pickLogo(images, dirHandle.name, relPath),
      videos: videos
        .map((v) => toMediaFile(v, relPath))
        .sort((a, b) => a.name.localeCompare(b.name)),
    });
    videos.forEach(() => onVideo());
  }
  for (const sub of subs) {
    await walk(sub, relPath ? `${relPath}/${sub.name}` : sub.name, groups, onVideo);
  }
}

function toMediaFile(entry, relPath) {
  const path = relPath ? `${relPath}/${entry.name}` : entry.name;
  return {
    id: stableId(path),
    name: entry.name,
    relPath: path,
    fileHandle: entry,
    ext: extOf(entry.name),
  };
}

const LOGO_PREFERENCES = ['cover', 'poster', 'thumb', 'thumbnail', 'logo', 'folder'];

export function pickLogo(images, folderName, relPath) {
  if (!images.length) return null;
  const withBase = images.map((i) => ({
    entry: i,
    base: i.name.replace(/\.[^.]+$/, '').toLowerCase(),
  }));
  const folderLow = folderName.toLowerCase();
  for (const pref of LOGO_PREFERENCES) {
    const hit = withBase.find((x) => x.base === pref);
    if (hit) return toMediaFile(hit.entry, relPath);
  }
  const folderHit = withBase.find((x) => x.base === folderLow);
  if (folderHit) return toMediaFile(folderHit.entry, relPath);
  return toMediaFile(images[0], relPath); // any picture fallback
}
