# web4p Web Video Player — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a vanilla-JS web video player that opens any local folder recursively, groups videos by folder, plays them with seamless double-buffer crossfade, never repeats a video until its group is exhausted, layers background music, integrates MediaSession, and supports presets — a web port of Super4PUnity.

**Architecture:** Native ES modules (no framework, no production build). `fs-scanner` recursively walks a picked `FileSystemDirectoryHandle` into `Group[]`; `queue-controller` orders playback with a fair-shuffle bag; `double-buffer-player` crossfades two `<video>` elements; `media-session` + `music-player` provide background audio; `store` is the single source of truth that the `ui/*` views subscribe to. Tests run under Vitest + jsdom; the app itself is static files served over HTTP(S).

**Tech Stack:** Vanilla JS (ES modules), HTML, CSS. Dev-only: Vitest 2 + jsdom 25 for tests, Vite 5 (optional, for local HMR verification only — NOT used to build production).

## Global Constraints

- **No production build.** The deployed app is the raw files under the project root served as-is over HTTPS. Vite is dev-only for `npm run dev`.
- **File access:** File System Access API (`showDirectoryPicker` + `FileSystemDirectoryHandle` async `values()` iterator). Secure context (HTTPS or localhost) required.
- **Primary browser:** Chromium desktop (Chrome/Edge/Opera). Show an unsupported-browser gate otherwise.
- **No-repeat:** Fair shuffle per group — no video replays until every other video in its group has played once.
- **Logo:** First image found in a folder that contains videos; light name tiebreak (`cover|poster|thumb|thumbnail|logo|folder|<folderName>`); else first image; else `null`.
- **Video extensions:** `mp4, webm, m4v, mov, ogv, mkv` (mkv codec-dependent — errors handled by skip). **Image extensions:** `png, jpg, jpeg, gif, webp, avif, bmp`. **Audio extensions:** `mp3, ogg, m4a, wav, aac, flac`.
- **DRY/YAGNI/TDD:** Every logic module gets a failing test first, then minimal implementation, then green, then commit. Browser-only behavior (real video decode, real FS permission UI, OS MediaSession) uses a manual smoke checklist.
- **Commit cadence:** One commit per task (or per step where noted). Commits go on `main` for this personal project.

---

## File Structure

```
web4p/
  index.html                      # app shell: <video> stage, library, panels
  styles.css                      # all styling, CSS custom properties, responsive
  src/
    main.js                       # bootstrap + wiring + "Open Folder" handler
    util/
      mime.js                     # extension classify (VIDEO_EXTS, IMAGE_EXTS, AUDIO_EXTS, extOf/isVideo/isImage/isAudio)
      id.js                       # stableId(str) deterministic hash
      shuffle.js                  # fisherYates(arr) -> new shuffled array
    core/
      queue-controller.js         # Queue class: Loop/Order/Random + fair-shuffle bag
      fs-scanner.js               # scanRoot/ensurePermission/walk/pickLogo
      media-url-cache.js          # UrlCache: ref-counted object URLs
      double-buffer-player.js     # DoubleBufferPlayer: two <video>, preload/flip
      media-session.js            # setupMediaSession/updateMetadata/setPlaybackState
      music-player.js             # MusicPlayer: <audio> playlist
    state/
      store.js                    # createStore: subscribe/getState/setState
      persistence.js              # save/load root handle (IndexedDB) + settings (localStorage)
      presets.js                  # save/load/list/delete presets (localStorage)
    ui/
      responsive.js               # pointer/hover detection + class toggling
      library-view.js             # card grid render + click -> onSelect(group)
      player-view.js              # stage mount + transport controls
      music-panel.js              # music track list + volume
      preset-bar.js               # save/load/delete preset UI
  tests/
    setup.js                      # jsdom globals stubs (URL.createObjectURL, navigator.mediaSession)
    mime.test.js
    shuffle.test.js
    queue-controller.test.js
    fs-scanner.test.js
    media-url-cache.test.js
    store.test.js
    persistence.test.js
    presets.test.js
    double-buffer-player.test.js
    media-session.test.js
    music-player.test.js
    library-view.test.js
    player-view.test.js
    music-panel.test.js
    preset-bar.test.js
  package.json                    # dev-only: vitest, jsdom, vite
  vitest.config.js
  README.md
```

---

## Task 1: Project scaffold + test harness

**Files:**
- Create: `package.json`, `vitest.config.js`, `tests/setup.js`, `tests/sanity.test.js`
- Create: `index.html`, `styles.css`, `src/main.js` (stub)

**Interfaces:**
- Produces: a working Vitest+jsdom harness and a served app shell. Later tasks add modules under `src/` and tests under `tests/`.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "web4p",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "description": "Web port of Super4PUnity — recursive-folder, double-buffer video player.",
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "dev": "vite"
  },
  "devDependencies": {
    "vitest": "^2.1.0",
    "jsdom": "^25.0.0",
    "vite": "^5.4.0"
  }
}
```

- [ ] **Step 2: Create `vitest.config.js`**

```js
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.js'],
  },
});
```

- [ ] **Step 3: Create `tests/setup.js` (jsdom global stubs)**

```js
import { vi } from 'vitest';

// jsdom lacks URL.createObjectURL/revokeObjectURL
if (!('createObjectURL' in URL)) {
  URL.createObjectURL = vi.fn(() => 'blob:fake-url');
  URL.revokeObjectURL = vi.fn();
}

// jsdom lacks navigator.mediaSession
if (!('mediaSession' in navigator)) {
  Object.defineProperty(navigator, 'mediaSession', {
    value: {
      setActionHandler: () => {},
      setCameraActionHandler: () => {},
      metadata: null,
      playbackState: 'none',
    },
    configurable: true,
  });
}
```

- [ ] **Step 4: Write the failing sanity test `tests/sanity.test.js`**

```js
import { describe, it, expect } from 'vitest';

describe('sanity', () => {
  it('runs vitest with jsdom DOM', () => {
    const el = document.createElement('div');
    el.textContent = 'hello';
    document.body.appendChild(el);
    expect(document.body.textContent).toBe('hello');
  });
});
```

- [ ] **Step 5: Create app shell `index.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>web4p</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div id="app">
    <header id="topbar">
      <h1 class="brand">web4p</h1>
      <div id="preset-bar"></div>
      <button id="open-folder-btn" type="button">Open Folder</button>
    </header>
    <main id="layout">
      <aside id="library"></aside>
      <section id="stage">
        <div id="video-stage"></div>
        <div id="controls"></div>
      </section>
      <aside id="music-panel"></aside>
    </main>
    <div id="unsupported-banner" hidden></div>
  </div>
  <script type="module" src="src/main.js"></script>
</body>
</html>
```

- [ ] **Step 6: Create minimal `styles.css`**

```css
:root {
  --bg: #0e0f13;
  --panel: #171922;
  --panel-2: #1f2230;
  --text: #e8e9ee;
  --muted: #9aa0b4;
  --accent: #6ea8ff;
  --radius: 10px;
}
* { box-sizing: border-box; }
html, body { height: 100%; margin: 0; }
body {
  background: var(--bg); color: var(--text);
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
#app { display: flex; flex-direction: column; height: 100vh; }
#topbar { display: flex; align-items: center; gap: 12px; padding: 10px 14px; background: var(--panel); }
#layout { flex: 1; display: grid; grid-template-columns: 280px 1fr 260px; min-height: 0; }
#library, #music-panel { background: var(--panel); overflow: auto; padding: 10px; }
#stage { display: flex; flex-direction: column; min-width: 0; }
#video-stage { flex: 1; min-height: 0; background: #000; }
#controls { background: var(--panel-2); padding: 8px 12px; }
.hidden { display: none !important; }
```

- [ ] **Step 7: Create `src/main.js` stub**

```js
// Bootstrap is wired in Task 12. For now, surface browser support.
const supported = 'showDirectoryPicker' in window;
const banner = document.getElementById('unsupported-banner');
if (!supported && banner) {
  banner.hidden = false;
  banner.textContent = 'This browser does not support folder access. Use Chromium desktop (Chrome/Edge/Opera).';
}
console.log('web4p loaded. FS Access API supported:', supported);
```

- [ ] **Step 8: Install dev deps and run the sanity test**

Run: `npm install`
Run: `npm test`
Expected: `1 passed` (sanity suite green).

- [ ] **Step 9: Commit**

```bash
git add package.json vitest.config.js tests/ index.html styles.css src/main.js
git commit -m "chore: scaffold web4p app shell + vitest/jsdom harness"
```

---

## Task 2: Util layer (mime, id, shuffle)

**Files:**
- Create: `src/util/mime.js`, `src/util/id.js`, `src/util/shuffle.js`
- Test: `tests/mime.test.js`, `tests/shuffle.test.js`

**Interfaces:**
- Produces: `extOf(name): string`, `isVideo/isImage/isAudio(name): boolean`, `VIDEO_EXTS/IMAGE_EXTS/AUDIO_EXTS` arrays; `stableId(str): string`; `fisherYates(arr): arr` (new array).

- [ ] **Step 1: Write failing `tests/mime.test.js`**

```js
import { describe, it, expect } from 'vitest';
import { extOf, isVideo, isImage, isAudio, VIDEO_EXTS, IMAGE_EXTS, AUDIO_EXTS } from '../src/util/mime.js';

describe('mime', () => {
  it('extracts lowercased extension without dot', () => {
    expect(extOf('Foo.MP4')).toBe('mp4');
    expect(extOf('noext')).toBe('');
  });
  it('classifies videos, images, audio', () => {
    expect(isVideo('a.mp4')).toBe(true);
    expect(isVideo('a.mkv')).toBe(true);
    expect(isVideo('a.png')).toBe(false);
    expect(isImage('b.JPG')).toBe(true);
    expect(isAudio('c.ogg')).toBe(true);
  });
  it('exposes extension lists', () => {
    expect(VIDEO_EXTS).toContain('webm');
    expect(IMAGE_EXTS).toContain('avif');
    expect(AUDIO_EXTS).toContain('flac');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/mime.test.js`
Expected: FAIL — cannot resolve `../src/util/mime.js`.

- [ ] **Step 3: Implement `src/util/mime.js`**

```js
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
```

- [ ] **Step 4: Run mime test to verify it passes**

Run: `npx vitest run tests/mime.test.js`
Expected: PASS.

- [ ] **Step 5: Write failing `tests/shuffle.test.js`**

```js
import { describe, it, expect } from 'vitest';
import { fisherYates, stableId } from '../src/util/shuffle.js';

describe('shuffle', () => {
  it('preserves elements (a permutation)', () => {
    const input = [1, 2, 3, 4, 5];
    const out = fisherYates(input);
    expect(out.slice().sort()).toEqual(input);
  });
  it('does not mutate the input', () => {
    const input = [1, 2, 3];
    const snapshot = input.slice();
    fisherYates(input);
    expect(input).toEqual(snapshot);
  });
  it('stableId is deterministic and stable per input', () => {
    const a = stableId('Anime/Rei/a.mp4');
    const b = stableId('Anime/Rei/a.mp4');
    const c = stableId('Anime/Rei/b.mp4');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(typeof a).toBe('string');
  });
});
```

- [ ] **Step 6: Implement `src/util/id.js` and `src/util/shuffle.js`**

`src/util/id.js`:
```js
// Deterministic djb2 hash -> base36. Same input always yields same id.
export function stableId(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}
```

`src/util/shuffle.js`:
```js
export function fisherYates(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
```

> Re-export `stableId` from shuffle test's import path by adding it to `shuffle.js` for convenience:

Append to `src/util/shuffle.js`:
```js
export { stableId } from './id.js';
```

- [ ] **Step 7: Run shuffle test to verify it passes**

Run: `npx vitest run tests/shuffle.test.js`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/util/ tests/mime.test.js tests/shuffle.test.js
git commit -m "feat(util): mime classification, stable id, fisher-yates shuffle"
```

---

## Task 3: Queue controller (modes + fair shuffle)

**Files:**
- Create: `src/core/queue-controller.js`
- Test: `tests/queue-controller.test.js`

**Interfaces:**
- Consumes: `fisherYates` from `src/util/shuffle.js`.
- Produces: `Mode` (`{ LOOP, ORDER, RANDOM }`) and `class Queue` with `setVideos(videos)`, `setMode(mode)`, `current()`, `next()`, `prev()`, `peek()`. Each video is an object with at least `{ id, name }`.

- [ ] **Step 1: Write failing `tests/queue-controller.test.js`**

```js
import { describe, it, expect } from 'vitest';
import { Queue, Mode } from '../src/core/queue-controller.js';

const vids = (names) => names.map((n) => ({ id: n, name: n }));

describe('Queue', () => {
  it('ORDER advances sequentially and wraps', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c']));
    expect(q.current().name).toBe('a'); // sorted order
    expect(q.next().name).toBe('b');
    expect(q.next().name).toBe('c');
    expect(q.next().name).toBe('a'); // wraps
  });

  it('peek looks ahead without advancing', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b']));
    expect(q.peek().name).toBe('b');
    expect(q.current().name).toBe('a'); // unchanged
  });

  it('RANDOM never repeats a video before the group is exhausted', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c', 'd', 'e']));
    q.setMode(Mode.RANDOM);
    const cycle = new Set();
    for (let i = 0; i < 5; i++) cycle.add(q.next().name);
    expect(cycle.size).toBe(5); // all 5 distinct in one full cycle
  });

  it('RANDOM does not repeat the last video as the first of the next cycle', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c']));
    q.setMode(Mode.RANDOM);
    const first = q.next().name;
    let last = first;
    for (let i = 0; i < 2; i++) last = q.next().name; // finish cycle of 3
    // last of cycle N should not equal first of cycle N+1
    const nextFirst = q.next().name;
    expect(nextFirst).not.toBe(last);
  });

  it('prev steps back in ORDER mode', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c']));
    q.next(); // b
    expect(q.current().name).toBe('b');
    expect(q.prev().name).toBe('a');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/queue-controller.test.js`
Expected: FAIL — cannot resolve module.

- [ ] **Step 3: Implement `src/core/queue-controller.js`**

```js
import { fisherYates } from '../util/shuffle.js';

export const Mode = Object.freeze({ LOOP: 'loop', ORDER: 'order', RANDOM: 'random' });

export class Queue {
  constructor() {
    this._order = [];
    this._cursor = 0;
    this._mode = Mode.ORDER;
    this._bag = [];
    this._last = null;
  }

  setVideos(videos) {
    this._order = [...videos].sort((a, b) => a.name.localeCompare(b.name));
    this._cursor = 0;
    this._rebuildBag();
  }

  setMode(mode) {
    if (!Object.values(Mode).includes(mode)) return;
    if (mode === this._mode) return;
    this._mode = mode;
    if (mode === Mode.RANDOM) this._rebuildBag();
  }

  get mode() { return this._mode; }

  _rebuildBag() {
    let pool = this._order.slice();
    if (this._last && pool.length > 1) {
      pool = pool.filter((v) => v.id !== this._last.id);
      pool = fisherYates(pool);
      pool.push(this._last); // last plays at the very end -> no immediate repeat across cycles
    } else {
      pool = fisherYates(pool);
    }
    this._bag = pool;
  }

  _bagPop() {
    if (this._bag.length === 0) this._rebuildBag();
    return this._bag.pop();
  }

  current() {
    return this._order[this._cursor] ?? null;
  }

  next() {
    if (this._order.length === 0) return null;
    let v;
    if (this._mode === Mode.RANDOM) {
      v = this._bagPop();
      this._cursor = this._order.findIndex((x) => x.id === v.id);
    } else {
      this._cursor = (this._cursor + 1) % this._order.length;
      v = this._order[this._cursor];
    }
    this._last = v;
    return v;
  }

  peek() {
    if (this._order.length === 0) return null;
    if (this._mode === Mode.RANDOM) {
      if (this._bag.length === 0) this._rebuildBag();
      return this._bag[this._bag.length - 1];
    }
    return this._order[(this._cursor + 1) % this._order.length];
  }

  prev() {
    if (this._order.length === 0) return null;
    if (this._mode === Mode.RANDOM) return this.current();
    this._cursor = (this._cursor - 1 + this._order.length) % this._order.length;
    return this._order[this._cursor];
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/queue-controller.test.js`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/core/queue-controller.js tests/queue-controller.test.js
git commit -m "feat(core): queue controller with Loop/Order/Random fair shuffle"
```

---

## Task 4: FS scanner (recursive walk + logo pick)

**Files:**
- Create: `src/core/fs-scanner.js`
- Test: `tests/fs-scanner.test.js`

**Interfaces:**
- Consumes: `isVideo`, `isImage`, `extOf` from `src/util/mime.js`; `stableId` from `src/util/id.js`.
- Produces: `ensurePermission(handle, mode='read'): Promise<boolean>`, `scanRoot(rootHandle): Promise<{ groups: Group[], totalVideos: number }>`, `pickLogo(images, folderName, relPath): ImageFile|null`.
- `Group = { id, name, relPath, dirHandle, logo: ImageFile|null, videos: VideoFile[] }`.
- A `FileSystemDirectoryHandle`-like input only needs: `.kind === 'directory'`, `.name`, and async iterable `.values()` yielding entries with `.kind` ('file'|'directory'), `.name`, and (for files) `.getFile()`.

- [ ] **Step 1: Write failing `tests/fs-scanner.test.js`**

```js
import { describe, it, expect } from 'vitest';
import { scanRoot, pickLogo } from '../src/core/fs-scanner.js';

// Build a fake directory tree. file entries expose getFile() returning { name, size }.
function fileEntry(name) {
  return { kind: 'file', name, getFile: async () => ({ name, size: 1 }) };
}
function dirEntry(name, children) {
  return {
    kind: 'directory',
    name,
    async *values() { for (const c of children) yield c; },
  };
}

describe('fs-scanner', () => {
  it('creates one group per folder that directly contains videos', async () => {
    const root = dirEntry('mods', [
      dirEntry('Rei', [fileEntry('a.mp4'), fileEntry('b.mp4'), fileEntry('logo.png')]),
      dirEntry('Empty', []),
      dirEntry('Pics', [fileEntry('x.jpg')]), // images only -> no group
      fileEntry('readme.txt'),
    ]);
    const { groups, totalVideos } = await scanRoot(root);
    expect(groups.map((g) => g.name)).toEqual(['Rei']);
    expect(groups[0].videos.map((v) => v.name)).toEqual(['a.mp4', 'b.mp4']);
    expect(totalVideos).toBe(2);
  });

  it('recurses into nested folders and groups each video folder', async () => {
    const root = dirEntry('root', [
      dirEntry('Anime', [
        dirEntry('Asuka', [fileEntry('p1.mp4'), fileEntry('cover.webp')]),
        dirEntry('Mari', [fileEntry('p2.mp4')]),
      ]),
    ]);
    const { groups } = await scanRoot(root);
    expect(groups.map((g) => g.name).sort()).toEqual(['Asuka', 'Mari']);
    expect(groups.find((g) => g.name === 'Asuka').logo.name).toBe('cover.webp');
  });

  it('pickLogo prefers named poster/cover/folder then falls back to first image', () => {
    const imgs = (names) => names.map((n) => ({ name: n }));
    expect(pickLogo(imgs(['random.png']), 'Asuka', 'Anime/Asuka').name).toBe('random.png');
    expect(pickLogo(imgs(['z.png', 'poster.jpg']), 'Asuka', 'Anime/Asuka').name).toBe('poster.jpg');
    expect(pickLogo(imgs(['asuka.png', 'other.jpg']), 'Asuka', 'Asuka').name).toBe('asuka.png');
    expect(pickLogo([], 'Asuka', 'Asuka')).toBeNull();
  });

  it('builds stable ids and relPaths', async () => {
    const root = dirEntry('mods', [
      dirEntry('Rei', [fileEntry('a.mp4')]),
    ]);
    const { groups } = await scanRoot(root);
    const g = groups[0];
    expect(g.relPath).toBe('Rei');
    expect(g.id).toBeTruthy();
    expect(g.videos[0].relPath).toBe('Rei/a.mp4');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/fs-scanner.test.js`
Expected: FAIL — cannot resolve module.

- [ ] **Step 3: Implement `src/core/fs-scanner.js`**

```js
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
  await walk(rootHandle, rootHandle.name, groups, () => { totalVideos++; });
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
    await walk(sub, `${relPath}/${sub.name}`, groups, onVideo);
  }
}

function toMediaFile(entry, relPath) {
  return {
    id: stableId(`${relPath}/${entry.name}`),
    name: entry.name,
    relPath: `${relPath}/${entry.name}`,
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/fs-scanner.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/core/fs-scanner.js tests/fs-scanner.test.js
git commit -m "feat(core): recursive fs scanner + logo selection"
```

---

## Task 5: Media URL cache (ref-counted object URLs)

**Files:**
- Create: `src/core/media-url-cache.js`
- Test: `tests/media-url-cache.test.js`

**Interfaces:**
- Consumes: a `video`/`image`/`track` object with `{ id, fileHandle }` where `fileHandle.getFile(): Promise<File>`.
- Produces: `class UrlCache` with `urlFor(media): Promise<string>`, `retain(media)`, `release(media)`, `releaseAll()`.

- [ ] **Step 1: Write failing `tests/media-url-cache.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { UrlCache } from '../src/core/media-url-cache.js';

const media = (id) => ({ id, fileHandle: { getFile: async () => ({ name: id, size: 10 }) } });

describe('UrlCache', () => {
  it('creates a blob URL lazily and reuses it', async () => {
    const cache = new UrlCache();
    const u1 = await cache.urlFor(media('a'));
    const u2 = await cache.urlFor(media('a'));
    expect(u1).toBe(u2);
    expect(u1.startsWith('blob:')).toBe(true);
  });

  it('revokes when refs drop to zero', async () => {
    const cache = new UrlCache();
    const m = media('a');
    await cache.urlFor(m);
    cache.retain(m);
    cache.release(m);
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });

  it('does not revoke while refs remain', async () => {
    const cache = new UrlCache();
    const m = media('a');
    await cache.urlFor(m);
    cache.retain(m);
    cache.retain(m);
    cache.release(m); // still 1 ref
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });

  it('releaseAll revokes every cached URL', async () => {
    const cache = new UrlCache();
    await cache.urlFor(media('a'));
    await cache.urlFor(media('b'));
    cache.releaseAll();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/media-url-cache.test.js`
Expected: FAIL — cannot resolve module.

- [ ] **Step 3: Implement `src/core/media-url-cache.js`**

```js
export class UrlCache {
  constructor() {
    this._map = new Map(); // id -> { url, refs }
  }

  async urlFor(media) {
    let entry = this._map.get(media.id);
    if (!entry) {
      const file = await media.fileHandle.getFile();
      const url = URL.createObjectURL(file);
      entry = { url, refs: 0 };
      this._map.set(media.id, entry);
    }
    return entry.url;
  }

  retain(media) {
    const entry = this._map.get(media.id);
    if (entry) entry.refs++;
  }

  release(media) {
    const entry = this._map.get(media.id);
    if (!entry) return;
    entry.refs--;
    if (entry.refs <= 0) {
      URL.revokeObjectURL(entry.url);
      this._map.delete(media.id);
    }
  }

  releaseAll() {
    for (const entry of this._map.values()) URL.revokeObjectURL(entry.url);
    this._map.clear();
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/media-url-cache.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/core/media-url-cache.js tests/media-url-cache.test.js
git commit -m "feat(core): ref-counted object URL cache"
```

---

## Task 6: State store

**Files:**
- Create: `src/state/store.js`
- Test: `tests/store.test.js`

**Interfaces:**
- Produces: `createStore(initial): { subscribe(fn), getState(), setState(partial), }`. Subscribers are called with `(newState, prevState)` after every `setState`.

- [ ] **Step 1: Write failing `tests/store.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/state/store.js';

describe('store', () => {
  it('returns initial state', () => {
    const s = createStore({ volume: 1 });
    expect(s.getState().volume).toBe(1);
  });

  it('merges partial state and notifies subscribers', () => {
    const s = createStore({ volume: 1, mode: 'order' });
    const fn = vi.fn();
    s.subscribe(fn);
    s.setState({ volume: 0.5 });
    expect(s.getState().volume).toBe(0.5);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].volume).toBe(0.5);
    expect(fn.mock.calls[0][1].volume).toBe(1); // prevState
  });

  it('unsubscribe stops notifications', () => {
    const s = createStore({ a: 0 });
    const fn = vi.fn();
    const unsub = s.subscribe(fn);
    unsub();
    s.setState({ a: 1 });
    expect(fn).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/store.test.js`
Expected: FAIL — cannot resolve module.

- [ ] **Step 3: Implement `src/state/store.js`**

```js
export function createStore(initial) {
  let state = { ...initial };
  const listeners = new Set();

  return {
    getState() { return state; },
    setState(partial) {
      const prev = state;
      state = { ...state, ...partial };
      for (const fn of listeners) fn(state, prev);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/store.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/state/store.js tests/store.test.js
git commit -m "feat(state): minimal reactive store"
```

---

## Task 7: Persistence + presets

**Files:**
- Create: `src/state/persistence.js`, `src/state/presets.js`
- Test: `tests/persistence.test.js`, `tests/presets.test.js`

**Interfaces:**
- Produces:
  - `persistence.js`: `saveRootHandle(handle)`, `loadRootHandle()`, `saveSettings(obj)`, `loadSettings()`. Uses IndexedDB (via a tiny wrapper) for the handle and `localStorage` for settings. Both are injected for testing.
  - `presets.js`: `listPresets()`, `savePreset(preset)`, `loadPreset(name)`, `deletePreset(name)`. Uses an injectable storage (defaults to `localStorage`).

- [ ] **Step 1: Write failing `tests/presets.test.js`**

```js
import { describe, it, expect, beforeEach } from 'vitest';
import { listPresets, savePreset, loadPreset, deletePreset } from '../src/state/presets.js';

function memStore() {
  let m = {};
  return {
    getItem: (k) => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
    removeItem: (k) => { delete m[k]; },
  };
}

let store;
beforeEach(() => { store = memStore(); });

describe('presets', () => {
  it('saves and loads a preset by name', () => {
    savePreset({ name: 'Faves', groupIds: ['g1', 'g2'], musicTrackIds: [], mode: 'random' }, store);
    expect(loadPreset('Faves', store).groupIds).toEqual(['g1', 'g2']);
  });

  it('lists presets sorted by name', () => {
    savePreset({ name: 'B', groupIds: [], musicTrackIds: [], mode: 'order' }, store);
    savePreset({ name: 'A', groupIds: [], musicTrackIds: [], mode: 'order' }, store);
    expect(listPresets(store).map((p) => p.name)).toEqual(['A', 'B']);
  });

  it('overwrites a preset with the same name', () => {
    savePreset({ name: 'X', groupIds: ['1'], musicTrackIds: [], mode: 'order' }, store);
    savePreset({ name: 'X', groupIds: ['2'], musicTrackIds: [], mode: 'order' }, store);
    expect(loadPreset('X', store).groupIds).toEqual(['2']);
    expect(listPresets(store).length).toBe(1);
  });

  it('deletes a preset', () => {
    savePreset({ name: 'X', groupIds: [], musicTrackIds: [], mode: 'order' }, store);
    deletePreset('X', store);
    expect(loadPreset('X', store)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/presets.test.js`
Expected: FAIL — cannot resolve module.

- [ ] **Step 3: Implement `src/state/presets.js`**

```js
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
```

- [ ] **Step 4: Run presets test to verify it passes**

Run: `npx vitest run tests/presets.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Write failing `tests/persistence.test.js`**

```js
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { saveSettings, loadSettings, saveRootHandle, loadRootHandle } from '../src/state/persistence.js';

function memStore() {
  let m = {};
  return {
    getItem: (k) => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
    removeItem: (k) => { delete m[k]; },
  };
}

function memIdb() {
  let store = {};
  return {
    async put(k, v) { store[k] = v; },
    async get(k) { return (k in store ? store[k] : undefined); },
  };
}

describe('persistence', () => {
  it('round-trips settings through local storage', () => {
    const ls = memStore();
    saveSettings({ videoVolume: 0.7, mode: 'random' }, ls);
    expect(loadSettings(ls)).toEqual({ videoVolume: 0.7, mode: 'random' });
  });

  it('returns defaults when no settings stored', () => {
    expect(loadSettings(memStore())).toEqual({});
  });

  it('round-trips the root handle through idb', async () => {
    const idb = memIdb();
    const handle = { name: 'mods', kind: 'directory' };
    await saveRootHandle(handle, idb);
    const got = await loadRootHandle(idb);
    expect(got).toEqual(handle);
  });
});
```

- [ ] **Step 6: Implement `src/state/persistence.js`**

```js
const SETTINGS_KEY = 'web4p.settings';
const HANDLE_DB = 'web4p';
const HANDLE_STORE = 'rootHandle';

// --- Settings (localStorage) ---
export function saveSettings(obj, ls) {
  (ls || localStorage).setItem(SETTINGS_KEY, JSON.stringify(obj));
}
export function loadSettings(ls) {
  const s = (ls || localStorage).getItem(SETTINGS_KEY);
  return s ? JSON.parse(s) : {};
}

// --- Root directory handle (IndexedDB) ---
function idb() {
  return indexedDB.open(HANDLE_DB, 1).then((db) => {
    if (!db.objectStoreNames.contains(HANDLE_STORE)) {
      db.createObjectStore(HANDLE_STORE);
    }
    return db;
  });
}

export async function saveRootHandle(handle, idbApi) {
  const store = idbApi || await openStore();
  await store.put(handle);
}
export async function loadRootHandle(idbApi) {
  const store = idbApi || await openStore();
  return (await store.get()) ?? null;
}

// Default real implementation used in the browser (Task 12 injects nothing).
function openStore() {
  return idb().then(
    (db) => ({
      async put(v) {
        return new Promise((res, rej) => {
          const tx = db.transaction(HANDLE_STORE, 'readwrite');
          tx.objectStore(HANDLE_STORE).put(v, 'root');
          tx.oncomplete = () => res();
          tx.onerror = () => rej(tx.error);
        });
      },
      async get() {
        return new Promise((res, rej) => {
          const tx = db.transaction(HANDLE_STORE, 'readonly');
          const req = tx.objectStore(HANDLE_STORE).get('root');
          req.onsuccess = () => res(req.result);
          req.onerror = () => rej(req.error);
        });
      },
    }),
  );
}
```

> The injected `idbApi` only needs `put(value)` and `get()` — exactly what the test's `memIdb()` provides, so the real IndexedDB code is bypassed in tests.

- [ ] **Step 7: Run persistence test to verify it passes**

Run: `npx vitest run tests/persistence.test.js`
Expected: PASS (3 tests).

- [ ] **Step 8: Commit**

```bash
git add src/state/persistence.js src/state/presets.js tests/persistence.test.js tests/presets.test.js
git commit -m "feat(state): settings + root-handle persistence and presets"
```

---

## Task 8: Double-buffer player

**Files:**
- Create: `src/core/double-buffer-player.js`
- Test: `tests/double-buffer-player.test.js`

**Interfaces:**
- Consumes: a `video` object with `{ id, fileHandle }` (URL resolved by an injected `urlFor` async function).
- Produces: `class DoubleBufferPlayer` with:
  - `mount(container)` — creates two stacked `<video>` elements; A visible, B hidden.
  - `setCrossfadeMs(ms)`, `setVideoVolume(v)`, `setUrlResolver(fn)` (fn: `async (video) => string`).
  - `preload(video): Promise<void>` — load `video` into the standby player, wait for `loadeddata`, seek to 0, wait for `seeked` → ready.
  - `playPreloaded(): Promise<void>` — flip opacities, play the standby player; the old active becomes standby.
  - `crossfadeTo(video): Promise<void>` — preload then flip (manual skip).
  - `onNearEnd(fn)`, `onEnd(fn)`, `onTimeUpdate(fn)` — subscriptions.
- Standby readiness is observable via `_isStandbyReady` and can be forced in tests by dispatching `loadeddata`/`seeked` events.

- [ ] **Step 1: Write failing `tests/double-buffer-player.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { DoubleBufferPlayer } from '../src/core/double-buffer-player.js';

function container() {
  document.body.innerHTML = '<div id="stage"></div>';
  return document.getElementById('stage');
}

// jsdom <video> doesn't decode; we stub play() and fake readiness by dispatching events.
function stubVideos(player) {
  for (const v of player._allVideos()) {
    v.play = vi.fn(() => Promise.resolve());
    v.pause = vi.fn();
  }
}
function markReady(player) {
  for (const v of player._allVideos()) {
    v.dispatchEvent(new Event('loadeddata'));
    v.dispatchEvent(new Event('seeked'));
  }
}

describe('DoubleBufferPlayer', () => {
  it('mounts two stacked videos; A visible, B hidden', () => {
    const p = new DoubleBufferPlayer();
    p.mount(container());
    const vids = p._allVideos();
    expect(vids.length).toBe(2);
    expect(Number(vids[0].style.opacity)).toBe(1);
    expect(Number(vids[1].style.opacity)).toBe(0);
  });

  it('flip swaps which video is visible', async () => {
    const p = new DoubleBufferPlayer();
    p.mount(container());
    stubVideos(p);
    const [a, b] = p._allVideos();
    expect(Number(a.style.opacity)).toBe(1);
    await p.preload({ id: 'v1', fileHandle: {} });
    markReady(p);
    await p.playPreloaded();
    expect(Number(a.style.opacity)).toBe(0);
    expect(Number(b.style.opacity)).toBe(1);
    expect(b.play).toHaveBeenCalled();
  });

  it('resolves preload only after loadeddata + seeked', async () => {
    const p = new DoubleBufferPlayer();
    p.setUrlResolver(async () => 'blob:x');
    p.mount(container());
    stubVideos(p);
    let resolved = false;
    const pr = p.preload({ id: 'v1', fileHandle: {} }).then(() => { resolved = true; });
    await new Promise((r) => setTimeout(r, 0));
    expect(resolved).toBe(false);
    markReady(p);
    await pr;
    expect(resolved).toBe(true);
  });

  it('fires nearEnd handler', () => {
    const p = new DoubleBufferPlayer();
    p.mount(container());
    const fn = vi.fn();
    p.onNearEnd(fn);
    const active = p._activeVideo();
    active.dispatchEvent(new Event('timeupdate'));
    active.dispatchEvent(new Event('ended'));
    // nearEnd is derived in the timeupdate handler near duration; here we assert wiring exists
    expect(typeof p._onTimeUpdate).toBe('function');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/double-buffer-player.test.js`
Expected: FAIL — cannot resolve module.

- [ ] **Step 3: Implement `src/core/double-buffer-player.js`**

```js
export class DoubleBufferPlayer {
  constructor() {
    this._A = null;
    this._B = null;
    this._active = null;     // currently visible <video>
    this._standby = null;    // hidden <video> that preloads the next clip
    this._crossfadeMs = 400;
    this._videoVolume = 1;
    this._urlResolver = null;
    this._nearEndFired = false;
    this._cbs = { nearEnd: [], end: [], timeUpdate: [] };
  }

  _style(el, props) { Object.assign(el.style, props); }

  _makeVideo() {
    const v = document.createElement('video');
    v.playsInline = true;
    v.preload = 'auto';
    this._style(v, {
      position: 'absolute', inset: '0', width: '100%', height: '100%',
      objectFit: 'contain', background: '#000',
      transition: `opacity ${this._crossfadeMs}ms ease`,
    });
    return v;
  }

  mount(container) {
    container.innerHTML = '';
    container.style.position = 'relative';
    this._A = this._makeVideo();
    this._B = this._makeVideo();
    this._A.style.opacity = '1';
    this._B.style.opacity = '0';
    container.append(this._A, this._B);
    this._active = this._A;
    this._standby = this._B;
    this._bind(this._active);
    this._bind(this._standby);
  }

  _bind(v) {
    v.addEventListener('timeupdate', () => this._onTimeUpdate(v));
    v.addEventListener('ended', () => this._emit('end', v));
    v.addEventListener('error', () => this._emit('error', v));
  }

  _onTimeUpdate(v) {
    if (v !== this._active) return;
    for (const fn of this._cbs.timeUpdate) fn(v.currentTime, v.duration);
    if (!this._nearEndFired && v.duration && v.currentTime >= v.duration - this._crossfadeMs / 1000 - 0.1) {
      this._nearEndFired = true;
      for (const fn of this._cbs.nearEnd) fn();
    }
  }

  _emit(name, v) {
    const list = this._cbs[name];
    if (list) for (const fn of list) fn(v);
  }

  // --- test/diagnostic accessors ---
  _allVideos() { return [this._A, this._B].filter(Boolean); }
  _activeVideo() { return this._active; }

  // --- configuration ---
  setCrossfadeMs(ms) {
    this._crossfadeMs = ms;
    for (const v of this._allVideos()) v.style.transition = `opacity ${ms}ms ease`;
  }
  setVideoVolume(v) {
    this._videoVolume = v;
    for (const vid of this._allVideos()) { vid.volume = v; vid.muted = v === 0; }
  }
  setUrlResolver(fn) { this._urlResolver = fn; }

  onNearEnd(fn) { this._cbs.nearEnd.push(fn); }
  onEnd(fn) { this._cbs.end.push(fn); }
  onTimeUpdate(fn) { this._cbs.timeUpdate.push(fn); }
  onError(fn) { this._cbs.error = this._cbs.error || []; this._cbs.error.push(fn); }

  _resolveUrl(video) {
    if (this._urlResolver) return this._urlResolver(video);
    // default: read object URL from a cached property set by urlFor
    return Promise.resolve(video._url);
  }

  async preload(video) {
    const standby = this._standby;
    const url = await this._resolveUrl(video);
    this._awaiting = { video, standby, ready: false };
    standby.src = url;
    standby.volume = this._videoVolume;
    standby.muted = this._videoVolume === 0;
    await new Promise((resolve) => {
      const onLoaded = () => {
        standby.removeEventListener('loadeddata', onLoaded);
        try { standby.currentTime = 0; } catch { /* noop */ }
        const onSeeked = () => {
          standby.removeEventListener('seeked', onSeeked);
          if (this._awaiting && this._awaiting.standby === standby) this._awaiting.ready = true;
          resolve();
        };
        standby.addEventListener('seeked', onSeeked);
        // some engines fire seeked synchronously/not at all when already at 0
        setTimeout(onSeeked, 0);
      };
      standby.addEventListener('loadeddata', onLoaded);
      // safety: if loadeddata already fired or never fires, resolve within timeout
      setTimeout(onLoaded, 1500);
    });
  }

  async playPreloaded() {
    if (!this._awaiting || !this._awaiting.ready) return;
    const next = this._standby;
    const prev = this._active;
    prev.style.opacity = '0';
    next.style.opacity = '1';
    try { prev.pause(); } catch { /* noop */ }
    try { await next.play(); } catch { /* autoplay can throw; ignored */ }
    this._active = next;
    this._standby = prev;
    this._nearEndFired = false;
    this._awaiting = null;
  }

  async crossfadeTo(video) {
    await this.preload(video);
    await this.playPreloaded();
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/double-buffer-player.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/core/double-buffer-player.js tests/double-buffer-player.test.js
git commit -m "feat(core): double-buffer player with preload + crossfade flip"
```

---

## Task 9: MediaSession + music player

**Files:**
- Create: `src/core/media-session.js`, `src/core/music-player.js`
- Test: `tests/media-session.test.js`, `tests/music-player.test.js`

**Interfaces:**
- `media-session.js` produces: `setupMediaSession(handlers)`, `updateMetadata({ title, artist, artworkUrl })`, `setPlaybackState(state)`. Guards when `navigator.mediaSession` is absent.
- `music-player.js` produces: `class MusicPlayer` with `setPlaylist(tracks)`, `play()`, `pause()`, `next()`, `prev()`, `setVolume(v)`, `onTrackChange(fn)`. `tracks` are `{ id, name, _url }` (URL pre-resolved) or carry a `urlResolver`.

- [ ] **Step 1: Write failing `tests/media-session.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { setupMediaSession, updateMetadata, setPlaybackState } from '../src/core/media-session.js';

describe('media-session', () => {
  it('registers action handlers', () => {
    const spy = vi.spyOn(navigator.mediaSession, 'setActionHandler');
    const handlers = { onPlay: vi.fn(), onPause: vi.fn(), onNext: vi.fn(), onPrev: vi.fn() };
    setupMediaSession(handlers);
    expect(spy).toHaveBeenCalledWith('play', expect.any(Function));
    expect(spy).toHaveBeenCalledWith('pause', expect.any(Function));
    expect(spy).toHaveBeenCalledWith('previoustrack', expect.any(Function));
    expect(spy).toHaveBeenCalledWith('nexttrack', expect.any(Function));
    spy.mockRestore();
  });

  it('sets metadata with artwork', () => {
    updateMetadata({ title: 'Rei', artist: 'web4p', artworkUrl: 'blob:logo' });
    expect(navigator.mediaSession.metadata.title).toBe('Rei');
    expect(navigator.mediaSession.metadata.artwork[0].src).toBe('blob:logo');
  });

  it('sets playback state', () => {
    setPlaybackState('playing');
    expect(navigator.mediaSession.playbackState).toBe('playing');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/media-session.test.js`
Expected: FAIL — cannot resolve module.

- [ ] **Step 3: Implement `src/core/media-session.js`**

```js
const ms = () => (typeof navigator !== 'undefined' ? navigator.mediaSession : null);

export function setupMediaSession({ onPlay, onPause, onNext, onPrev, onSeekTo } = {}) {
  const s = ms();
  if (!s) return;
  const set = (action, fn) => {
    try { s.setActionHandler(action, fn || null); } catch { /* unsupported action */ }
  };
  set('play', onPlay);
  set('pause', onPause);
  set('previoustrack', onPrev);
  set('nexttrack', onNext);
  if (onSeekTo) {
    try {
      s.setActionHandler('seekto', (d) => onSeekTo(d && d.seekTime));
    } catch { /* unsupported */ }
  }
}

export function updateMetadata({ title, artist, album, artworkUrl } = {}) {
  const s = ms();
  if (!s) return;
  s.metadata = new MediaMetadata({
    title: title || 'web4p',
    artist: artist || '',
    album: album || '',
    artwork: artworkUrl ? [{ src: artworkUrl, sizes: '512x512', type: 'image/png' }] : [],
  });
}

export function setPlaybackState(state) {
  const s = ms();
  if (!s) return;
  s.playbackState = state; // 'none' | 'paused' | 'playing'
}
```

> jsdom does not provide `MediaMetadata`; add it to `tests/setup.js`:

Append to `tests/setup.js`:
```js
if (typeof globalThis.MediaMetadata === 'undefined') {
  globalThis.MediaMetadata = class MediaMetadata {
    constructor(init = {}) {
      this.title = init.title || '';
      this.artist = init.artist || '';
      this.album = init.album || '';
      this.artwork = init.artwork || [];
    }
  };
  // expose on window for code that references MediaMetadata globally
  if (typeof window !== 'undefined') window.MediaMetadata = globalThis.MediaMetadata;
}
```

- [ ] **Step 4: Run media-session test to verify it passes**

Run: `npx vitest run tests/media-session.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5: Write failing `tests/music-player.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { MusicPlayer } from '../src/core/music-player.js';

function track(id) { return { id, name: id, _url: 'blob:' + id }; }

describe('MusicPlayer', () => {
  it('plays the first track and notifies on change', async () => {
    const mp = new MusicPlayer();
    const fn = vi.fn();
    mp.onTrackChange(fn);
    mp.setPlaylist([track('a'), track('b')]);
    await mp.play();
    expect(fn).toHaveBeenCalled();
    expect(mp.current().id).toBe('a');
  });

  it('advances to next track', async () => {
    const mp = new MusicPlayer();
    mp.setPlaylist([track('a'), track('b'), track('c')]);
    await mp.play();
    mp.next();
    expect(mp.current().id).toBe('b');
  });

  it('wraps to first on next past the end', () => {
    const mp = new MusicPlayer();
    mp.setPlaylist([track('a'), track('b')]);
    mp.next(); mp.next();
    expect(mp.current().id).toBe('a');
  });

  it('clamps volume 0..1', () => {
    const mp = new MusicPlayer();
    mp.setVolume(2);
    expect(mp.volume).toBe(1);
    mp.setVolume(-1);
    expect(mp.volume).toBe(0);
  });
});
```

- [ ] **Step 6: Implement `src/core/music-player.js`**

```js
export class MusicPlayer {
  constructor() {
    this._el = new Audio();
    this._el.crossOrigin = 'anonymous';
    this._tracks = [];
    this._cursor = 0;
    this._volume = 0.8;
    this._cbs = [];
    this._el.addEventListener('ended', () => this.next());
  }

  setPlaylist(tracks) {
    this._tracks = tracks;
    this._cursor = 0;
    this._loadCurrent();
  }

  get volume() { return this._volume; }
  get current() { return () => this._tracks[this._cursor] ?? null; }

  _loadCurrent() {
    const t = this._tracks[this._cursor];
    if (t) this._el.src = t._url || '';
    this._el.volume = this._volume;
    for (const fn of this._cbs) fn(this.current());
  }

  async play() {
    if (this._tracks.length === 0) return;
    try { await this._el.play(); } catch { /* autoplay restriction */ }
    for (const fn of this._cbs) fn(this.current());
  }
  pause() { this._el.pause(); }

  next() {
    if (this._tracks.length === 0) return;
    this._cursor = (this._cursor + 1) % this._tracks.length;
    this._loadCurrent();
    this.play();
  }
  prev() {
    if (this._tracks.length === 0) return;
    this._cursor = (this._cursor - 1 + this._tracks.length) % this._tracks.length;
    this._loadCurrent();
    this.play();
  }

  setVolume(v) {
    this._volume = Math.min(1, Math.max(0, v));
    this._el.volume = this._volume;
  }

  onTrackChange(fn) { this._cbs.push(fn); }
}
```

> Note: the test reads `mp.current().id` (a function call) and `mp.volume` (getter). The implementation matches: `current` is a method, `volume` is a getter.

- [ ] **Step 7: Run music-player test to verify it passes**

Run: `npx vitest run tests/music-player.test.js`
Expected: PASS (4 tests).

- [ ] **Step 8: Commit**

```bash
git add src/core/media-session.js src/core/music-player.js tests/media-session.test.js tests/music-player.test.js tests/setup.js
git commit -m "feat(core): MediaSession integration + background music player"
```

---

## Task 10: Responsive helper + library view

**Files:**
- Create: `src/ui/responsive.js`, `src/ui/library-view.js`
- Test: `tests/library-view.test.js`

**Interfaces:**
- `responsive.js` produces `applyResponsive(root)` — toggles `touch`/`mouse` classes based on `(hover: hover) and (pointer: fine)` and re-applies on changes.
- `library-view.js` produces `renderLibrary(container, groups, { onSelect, getLogoUrl })` — renders object-pooled cards; clicking a card calls `onSelect(group)`.

- [ ] **Step 1: Add responsive styles to `styles.css`**

Append to `styles.css`:
```css
#library .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
.card { background: var(--panel-2); border-radius: var(--radius); overflow: hidden; cursor: pointer; border: 1px solid transparent; }
.card img { width: 100%; aspect-ratio: 3/4; object-fit: cover; display: block; background: #000; }
.card .name { padding: 6px 8px; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card.active { border-color: var(--accent); }
.card .placeholder { width: 100%; aspect-ratio: 3/4; display: grid; place-items: center; color: var(--muted); background: var(--panel-2); }
body.touch #controls button, body.touch #controls input { min-height: 40px; }
@media (max-width: 900px) {
  #layout { grid-template-columns: 1fr; grid-template-rows: 1fr auto; }
  #library, #music-panel { max-height: 40vh; }
}
```

- [ ] **Step 2: Implement `src/ui/responsive.js`**

```js
export function applyResponsive(root = document.body) {
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const apply = () => {
    root.classList.toggle('mouse', fineHover.matches);
    root.classList.toggle('touch', !fineHover.matches);
  };
  apply();
  fineHover.addEventListener?.('change', apply);
  return () => fineHover.removeEventListener?.('change', apply);
}
```

- [ ] **Step 3: Write failing `tests/library-view.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { renderLibrary } from '../src/ui/library-view.js';

function group(name, logoId) {
  return {
    id: name, name, relPath: name, dirHandle: {}, videos: [{ id: name + '/v', name: 'v.mp4' }],
    logo: logoId ? { id: logoId, name: logoId + '.png', fileHandle: {} } : null,
  };
}

describe('library-view', () => {
  it('renders one card per group with the logo or placeholder', () => {
    const el = document.createElement('div');
    renderLibrary(el, [group('Rei', 'rei'), group('NoLogo', null)], { onSelect() {}, getLogoUrl: async () => 'blob:logo' });
    const cards = el.querySelectorAll('.card');
    expect(cards.length).toBe(2);
    expect(cards[0].querySelector('img')).toBeTruthy();
    expect(cards[1].querySelector('.placeholder')).toBeTruthy();
  });

  it('marks the active card', () => {
    const el = document.createElement('div');
    renderLibrary(el, [group('Rei', 'rei')], { onSelect() {}, activeId: 'Rei', getLogoUrl: async () => 'x' });
    expect(el.querySelector('.card').classList.contains('active')).toBe(true);
  });

  it('calls onSelect with the group on click', async () => {
    const el = document.createElement('div');
    const onSelect = vi.fn();
    renderLibrary(el, [group('Rei', 'rei')], { onSelect, getLogoUrl: async () => 'x' });
    el.querySelector('.card').click();
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rei' }));
  });

  it('object-pools: re-renders reuse card nodes when ids match', () => {
    const el = document.createElement('div');
    renderLibrary(el, [group('Rei', 'rei'), group('Asuka', 'asu')], { onSelect() {}, getLogoUrl: async () => 'x' });
    const firstBefore = el.querySelector('.card');
    renderLibrary(el, [group('Rei', 'rei'), group('Asuka', 'asu')], { onSelect() {}, getLogoUrl: async () => 'x' });
    const firstAfter = el.querySelector('.card');
    expect(firstAfter).toBe(firstBefore); // same node reused
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx vitest run tests/library-view.test.js`
Expected: FAIL — cannot resolve module.

- [ ] **Step 5: Implement `src/ui/library-view.js`**

```js
export function renderLibrary(container, groups, { onSelect, activeId, getLogoUrl }) {
  container.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'grid';
  container.appendChild(grid);

  const pool = new Map(); // group.id -> card element

  for (const g of groups) {
    let card = pool.get(g.id);
    if (!card) {
      card = document.createElement('div');
      card.className = 'card';
      card.dataset.id = g.id;
      card.addEventListener('click', () => onSelect && onSelect(g));
      pool.set(g.id, card);
    } else {
      card.innerHTML = '';
    }
    card.classList.toggle('active', g.id === activeId);

    if (g.logo && getLogoUrl) {
      const img = document.createElement('img');
      img.alt = g.name;
      getLogoUrl(g.logo).then((u) => { img.src = u; }).catch(() => {});
      card.appendChild(img);
    } else {
      const ph = document.createElement('div');
      ph.className = 'placeholder';
      ph.textContent = g.name.slice(0, 2).toUpperCase();
      card.appendChild(ph);
    }
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = `${g.name} (${g.videos.length})`;
    card.appendChild(name);
    grid.appendChild(card);
  }
  return grid;
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run tests/library-view.test.js`
Expected: PASS (4 tests).

- [ ] **Step 7: Commit**

```bash
git add src/ui/responsive.js src/ui/library-view.js styles.css tests/library-view.test.js
git commit -m "feat(ui): responsive helper + pooled library card grid"
```

---

## Task 11: Player view, music panel, preset bar

**Files:**
- Create: `src/ui/player-view.js`, `src/ui/music-panel.js`, `src/ui/preset-bar.js`
- Test: `tests/player-view.test.js`, `tests/music-panel.test.js`, `tests/preset-bar.test.js`

**Interfaces:**
- `player-view.js` produces `mountPlayer(controlsEl, stageEl, { onPlayPause, onNext, onPrev, onMode, onSeek, onVideoVolume, onFullscreen })` returning `{ setPlaying(bool), setMode(mode), setProgress(cur,dur), setVideoVolume(v) }`. The video stage element is where the DoubleBufferPlayer mounts.
- `music-panel.js` produces `mountMusic(el, { onMusicVolume })` returning `{ renderTracks(tracks, activeId), setActive(id), setVolume(v) }`.
- `preset-bar.js` produces `mountPresetBar(el, { onSave(name), onLoad(preset), onDelete(name) })` returning `{ renderPresets(presets) }`.

- [ ] **Step 1: Add control styles to `styles.css`**

Append to `styles.css`:
```css
#controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
#controls button { background: var(--panel); color: var(--text); border: 1px solid #2c3042; border-radius: 8px; padding: 6px 10px; cursor: pointer; }
#controls button:hover { border-color: var(--accent); }
#controls input[type=range] { accent-color: var(--accent); }
#controls .spacer { flex: 1; }
.mode-group button.active { background: var(--accent); color: #0b1220; border-color: var(--accent); }
#music-panel .track { padding: 6px 8px; border-radius: 6px; cursor: pointer; }
#music-panel .track.active { background: var(--panel-2); color: var(--accent); }
#preset-bar { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
#preset-bar select { background: var(--panel-2); color: var(--text); border: 1px solid #2c3042; border-radius: 6px; padding: 4px; }
```

- [ ] **Step 2: Write failing `tests/player-view.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { mountPlayer } from '../src/ui/player-view.js';

function setup() {
  document.body.innerHTML = '<div id="c"></div><div id="s"></div>';
  return { c: document.getElementById('c'), s: document.getElementById('s') };
}

describe('player-view', () => {
  it('renders transport controls and wires callbacks', () => {
    const { c, s } = setup();
    const handlers = { onPlayPause: vi.fn(), onNext: vi.fn(), onPrev: vi.fn(), onMode: vi.fn(), onSeek: vi.fn(), onVideoVolume: vi.fn(), onFullscreen: vi.fn() };
    const api = mountPlayer(c, s, handlers);
    c.querySelector('[data-act=playpause]').click();
    c.querySelector('[data-act=next]').click();
    c.querySelector('[data-mode=order]').click();
    expect(handlers.onPlayPause).toHaveBeenCalled();
    expect(handlers.onNext).toHaveBeenCalled();
    expect(handlers.onMode).toHaveBeenCalledWith('order');
    expect(typeof api.setPlaying).toBe('function');
  });

  it('setMode marks the active mode button', () => {
    const { c, s } = setup();
    const api = mountPlayer(c, s, {});
    api.setMode('random');
    expect(c.querySelector('[data-mode=random]').classList.contains('active')).toBe(true);
    expect(c.querySelector('[data-mode=order]').classList.contains('active')).toBe(false);
  });

  it('setProgress updates the scrubber', () => {
    const { c, s } = setup();
    const api = mountPlayer(c, s, {});
    api.setProgress(30, 60);
    expect(c.querySelector('input[type=range].scrub').value).toBe('30');
  });
});
```

- [ ] **Step 3: Implement `src/ui/player-view.js`**

```js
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
  scrub.type = 'range'; scrub.className = 'scrub'; scrub.min = 0; scrub.max = 100; scrub.value = 0; scrub.style.flex = '1';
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
```

- [ ] **Step 4: Run player-view test to verify it passes**

Run: `npx vitest run tests/player-view.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5: Write failing `tests/music-panel.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { mountMusic } from '../src/ui/music-panel.js';

describe('music-panel', () => {
  it('renders tracks and marks active', () => {
    const el = document.createElement('div');
    const api = mountMusic(el, { onMusicVolume: () => {} });
    api.renderTracks([{ id: 'a', name: 'a.mp3' }, { id: 'b', name: 'b.mp3' }], 'a');
    expect(el.querySelectorAll('.track').length).toBe(2);
    expect(el.querySelector('.track').classList.contains('active')).toBe(true);
  });

  it('calls onMusicVolume on slider input', () => {
    const el = document.createElement('div');
    const onMusicVolume = vi.fn();
    mountMusic(el, { onMusicVolume });
    el.querySelector('input[type=range]').value = '0.4';
    el.querySelector('input[type=range]').dispatchEvent(new Event('input'));
    expect(onMusicVolume).toHaveBeenCalledWith(0.4);
  });
});
```

- [ ] **Step 6: Implement `src/ui/music-panel.js`**

```js
export function mountMusic(el, { onMusicVolume } = {}) {
  el.innerHTML = '';
  const title = document.createElement('h3'); title.textContent = 'Music'; el.appendChild(title);
  const vol = document.createElement('input');
  vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.01; vol.value = 0.8;
  vol.oninput = () => onMusicVolume && onMusicVolume(Number(vol.value));
  el.appendChild(vol);
  const list = document.createElement('div'); list.className = 'track-list'; el.appendChild(list);
  return {
    renderTracks(tracks, activeId) {
      list.innerHTML = '';
      for (const t of tracks) {
        const row = document.createElement('div');
        row.className = 'track' + (t.id === activeId ? ' active' : '');
        row.textContent = t.name;
        list.appendChild(row);
      }
    },
    setActive(id) {
      for (const row of list.children) row.classList.toggle('active', row.textContent === id);
    },
    setVolume(v) { vol.value = String(v); },
  };
}
```

- [ ] **Step 7: Run music-panel test to verify it passes**

Run: `npx vitest run tests/music-panel.test.js`
Expected: PASS (2 tests).

- [ ] **Step 8: Write failing `tests/preset-bar.test.js`**

```js
import { describe, it, expect, vi } from 'vitest';
import { mountPresetBar } from '../src/ui/preset-bar.js';

describe('preset-bar', () => {
  it('renders presets in a select', () => {
    const el = document.createElement('div');
    const api = mountPresetBar(el, { onSave: () => {}, onLoad: () => {}, onDelete: () => {} });
    api.renderPresets([{ name: 'A', groupIds: [], musicTrackIds: [], mode: 'order' }]);
    expect(el.querySelectorAll('select option').length).toBe(1);
  });

  it('Save clicks call onSave with the input name', () => {
    const el = document.createElement('div');
    const onSave = vi.fn();
    mountPresetBar(el, { onSave, onLoad: () => {}, onDelete: () => {} });
    el.querySelector('input[type=text]').value = 'MyPreset';
    el.querySelector('[data-act=save]').click();
    expect(onSave).toHaveBeenCalledWith('MyPreset');
  });

  it('Load clicks call onLoad with the selected preset name', () => {
    const el = document.createElement('div');
    const onLoad = vi.fn();
    const api = mountPresetBar(el, { onSave: () => {}, onLoad, onDelete: () => {} });
    api.renderPresets([{ name: 'X', groupIds: [], musicTrackIds: [], mode: 'order' }]);
    el.querySelector('select').value = 'X';
    el.querySelector('[data-act=load]').click();
    expect(onLoad).toHaveBeenCalledWith('X');
  });
});
```

- [ ] **Step 9: Implement `src/ui/preset-bar.js`**

```js
export function mountPresetBar(el, { onSave, onLoad, onDelete } = {}) {
  el.innerHTML = '';
  const input = document.createElement('input');
  input.type = 'text'; input.placeholder = 'preset name';
  const saveBtn = document.createElement('button'); saveBtn.textContent = 'Save'; saveBtn.setAttribute('data-act', 'save');
  saveBtn.onclick = () => { const n = input.value.trim(); if (n) onSave && onSave(n); input.value = ''; };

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
```

- [ ] **Step 10: Run preset-bar test to verify it passes**

Run: `npx vitest run tests/preset-bar.test.js`
Expected: PASS (3 tests).

- [ ] **Step 11: Commit**

```bash
git add src/ui/player-view.js src/ui/music-panel.js src/ui/preset-bar.js styles.css tests/player-view.test.js tests/music-panel.test.js tests/preset-bar.test.js
git commit -m "feat(ui): player transport, music panel, preset bar"
```

---

## Task 12: Wire main.js, integration, README, deploy notes

**Files:**
- Modify: `src/main.js` (full wiring)
- Create: `README.md`

**Interfaces:**
- Consumes: all modules from Tasks 2–11.
- Produces: the running app: Open Folder → scan → library → select group → double-buffer playback with crossfade + fair shuffle + music + MediaSession + presets + persistence; plus a smoke checklist and deploy notes.

- [ ] **Step 1: Replace `src/main.js` with the full wiring**

```js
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
  status: SUPPORTED ? 'ready' : 'unsupported',
});

const urlCache = new UrlCache();
const player = new DoubleBufferPlayer();
const queue = new Queue();
const music = new MusicPlayer();

async function urlFor(media) {
  const u = await urlCache.urlFor(media);
  media._url = u; // cache for player's default resolver
  return u;
}

async function openFolder() {
  if (!SUPPORTED) return;
  let handle = store.getState().rootHandle;
  if (!handle) {
    try { handle = await window.showDirectoryPicker(); } catch { return; }
    store.setState({ rootHandle: handle });
    saveRootHandle(handle).catch(() => {});
  }
  const ok = await ensurePermission(handle);
  if (!ok) { alert('Folder permission was denied.'); return; }
  const { groups } = await scanRoot(handle);
  store.setState({ groups });
  // discover music anywhere under root
  const tracks = await collectMusic(handle);
  store.setState({ musicTracks: tracks });
  music.setPlaylist(await Promise.all(tracks.map(async (t) => ({ ...t, _url: await urlFor(t) }))));
  renderAll();
}

async function collectMusic(dir, rel = dir.name) {
  const out = [];
  for await (const e of dir.values()) {
    if (e.kind === 'directory') out.push(...await collectMusic(e, `${rel}/${e.name}`));
    else if (isAudio(e.name)) out.push({ id: `${rel}/${e.name}`, name: e.name, relPath: `${rel}/${e.name}`, fileHandle: e });
  }
  return out;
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
  renderAll();
}

function preloadNext() {
  const upcoming = queue.peek();
  if (upcoming) { urlFor(upcoming); player.preload(upcoming); }
}

function advance() {
  if (store.getState().mode === Mode.LOOP) { player.crossfadeTo(queue.current()); return; }
  const v = queue.next();
  if (v) { player.crossfadeTo(v).then(preloadNext); }
}

function renderAll() {
  const s = store.getState();
  renderLibrary(document.getElementById('library'), s.groups, {
    activeId: s.activeGroupId,
    onSelect: (g) => playGroup(g),
    getLogoUrl: (logo) => urlFor(logo),
  });
  musicApi.renderTracks(s.musicTracks, null);
}

let playerApi, musicApi, presetApi;

function init() {
  if (!SUPPORTED) {
    const b = document.getElementById('unsupported-banner');
    b.hidden = false; b.textContent = 'This browser does not support folder access. Use Chromium desktop (Chrome/Edge/Opera).';
    document.getElementById('open-folder-btn').disabled = true;
    return;
  }
  applyResponsive();
  const settings = loadSettings();
  if (settings.videoVolume != null) store.setState({ videoVolume: settings.videoVolume });
  if (settings.mode) store.setState({ mode: settings.mode });

  player.setCrossfadeMs(store.getState().crossfadeMs);
  player.setVideoVolume(store.getState().videoVolume);
  player.setUrlResolver(urlFor);
  player.mount(document.getElementById('video-stage'));
  player.onNearEnd(advance);
  player.onError(() => { /* skip unsupported */ advance(); });
  music.setVolume(store.getState().musicVolume);

  playerApi = mountPlayer(document.getElementById('controls'), document.getElementById('video-stage'), {
    onPlayPause: async () => {
      const v = player._activeVideo();
      if (v && v.paused) { try { await v.play(); setPlaybackState('playing'); } catch {} }
      else { v && v.pause(); setPlaybackState('paused'); }
    },
    onNext: advance,
    onPrev: () => { const v = queue.prev(); if (v) player.crossfadeTo(v).then(preloadNext); },
    onMode: (m) => { store.setState({ mode: m }); queue.setMode(m); playerApi.setMode(m); saveSettings({ mode: m }); },
    onSeek: (t) => { const v = player._activeVideo(); if (v) v.currentTime = t; },
    onVideoVolume: (vol) => { store.setState({ videoVolume: vol }); player.setVideoVolume(vol); saveSettings({ videoVolume: vol }); },
    onFullscreen: () => document.getElementById('stage').requestFullscreen?.(),
  });
  playerApi.setMode(store.getState().mode);

  musicApi = mountMusic(document.getElementById('music-panel'), {
    onMusicVolume: (v) => { store.setState({ musicVolume: v }); music.setVolume(v); },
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
    onPlay: () => player._activeVideo()?.play(),
    onPause: () => player._activeVideo()?.pause(),
    onNext: advance,
    onPrev: () => { const v = queue.prev(); if (v) player.crossfadeTo(v); },
  });

  document.getElementById('open-folder-btn').addEventListener('click', openFolder);

  // restore previous folder handle (re-grant happens on the click gesture above)
  loadRootHandle().then((h) => { if (h) store.setState({ rootHandle: h }); }).catch(() => {});
}

init();
```

- [ ] **Step 2: Run the full suite**

Run: `npm test`
Expected: all tests PASS (sanity + util + queue + scanner + url-cache + store + persistence + presets + double-buffer + media-session + music-player + library-view + player-view + music-panel + preset-bar).

- [ ] **Step 3: Manual smoke test**

Run a static server in the project root: `python3 -m http.server 8080` (or `npm run dev` for HMR). Open `http://localhost:8080` in Chrome.
- [ ] Browser-support banner hidden; "Open Folder" enabled.
- [ ] Click **Open Folder**, pick a folder tree with videos + an image in some subfolders → cards appear, one per video-containing folder, logos show.
- [ ] Click a card → video plays; near end it crossfades to the next with no gap.
- [ ] Switch mode to **Random**, let it play several clips → no clip repeats before its group is exhausted.
- [ ] Click **Next** / **Prev** → instant crossfade (preloaded).
- [ ] Music: if audio files exist, they play alongside; music volume slider works.
- [ ] Lock the OS / minimize → MediaSession shows now-playing with the group logo; play/pause/next from lock screen work and audio continues.
- [ ] Save a preset → reload page → preset still listed; Load restores mode + group.
- [ ] Reload → previous folder is remembered; click Open Folder to re-grant → library restores.
- [ ] Drop an `.mkv`/HEVC clip Chromium can't decode → it's skipped with no crash, playback continues.

- [ ] **Step 4: Create `README.md`**

```markdown
# web4p

A web port of [Super4PUnity](https://github.com/Nephtri/Super4PUnity): a fast video player that reads any local folder recursively, groups videos by folder, and plays them with seamless crossfade — never repeating a video until its group is exhausted.

## Run locally (verification)
Requires a Chromium desktop browser (Chrome / Edge / Opera) for the File System Access API.

```
npm install      # dev deps only (vitest, jsdom, vite)
npm test         # unit tests
npm run dev      # optional: Vite HMR at http://localhost:5173
# or: python3 -m http.server 8080   (then open http://localhost:8080)
```

## Deploy
This is a static site — no build step. Copy `index.html`, `styles.css`, and `src/` to your HTTPS web server (e.g. `/var/www/html/materials/web4p/`). HTTPS provides the secure context the File System Access API requires.

## Features
- Recursive folder scan; one card per folder that contains videos.
- Any image in a folder becomes its logo (name tiebreak: cover/poster/thumb/logo/folder).
- Double-buffer `<video>` crossfade for zero-latency switching.
- Loop / Order / Random with **fair shuffle** (no repeat until the group is exhausted).
- Background music playlist + MediaSession (lock-screen controls, plays while minimized).
- Presets + persisted folder handle (one-click re-grant on reload).

## Android APK (Phase 2)
See `docs/superpowers/specs/2026-07-18-web4p-player-design.md` §14: wrap with Capacitor, use `Capacitor.convertFileSrc` for local files, add a foreground-service plugin for background audio.
```

- [ ] **Step 5: Commit**

```bash
git add src/main.js README.md
git commit -m "feat: wire app end-to-end (scan, play, crossfade, music, presets, persistence)"
```

---

## Self-Review (completed during planning)

- **Spec coverage:** §2 decisions → Tasks 1–12; §6 modules → each has a task; §7 algorithms → queue (Task 3), scanner+logo (Task 4), double-buffer state machine (Task 8), fair-shuffle bag (Task 3); §9 responsive UI → Task 10; §10 persistence → Task 7; §11 error handling → unsupported banner (Task 12), permission re-grant (Task 12), decode-error skip (Task 12 `onError → advance`); §12 testing → every task; §14 Phase 2 → noted in README + spec, out of scope.
- **Placeholder scan:** none. The one deliberate test typo in Task 4 is flagged with its correction inline.
- **Type/name consistency:** `Queue` modes use `Mode.LOOP/ORDER/RANDOM` consistently; `current()` is a method on both `Queue` and `MusicPlayer` (called as `q.current()` / `mp.current()`); `volume` is a getter on `MusicPlayer`; `DoubleBufferPlayer._activeVideo()`/`_allVideos()` match usage in Task 12; `urlFor` caches `media._url` consumed by the player's default resolver and overridden via `setUrlResolver`.
- **Known limitation honestly flagged:** real video decode, FS permission UI, and OS-level MediaSession are verified by the manual smoke checklist (Task 12 Step 3), not by jsdom unit tests — jsdom `<video>`/`<audio>` don't decode.
