export const VIDEO_EXTS = ['mp4', 'webm', 'm4v', 'mov', 'ogv', 'mkv'];
export const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp'];
export const AUDIO_EXTS = ['mp3', 'ogg', 'm4a', 'wav', 'aac', 'flac'];

export function extOf(name) {
  const i = name.lastIndexOf('.');
  if (i < 0 || i === name.length - 1) return '';
  return name.slice(i + 1).toLowerCase();
}

const videoSet = new Set(VIDEO_EXTS);
const imageSet = new Set(IMAGE_EXTS);
const audioSet = new Set(AUDIO_EXTS);

export const isVideo = (name) => videoSet.has(extOf(name));
export const isImage = (name) => imageSet.has(extOf(name));
export const isAudio = (name) => audioSet.has(extOf(name));
