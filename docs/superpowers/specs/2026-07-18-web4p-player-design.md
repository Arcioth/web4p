# web4p — Web Video Player (design spec)

- **Date:** 2026-07-18
- **Status:** Draft, pending user review
- **Source project:** [Super4PUnity](https://github.com/Nephtri/Super4PUnity) (Unity/C# desktop app, "4P" = "Four Pose")

---

## 1. Goal

Port Super4PUnity to the web. Super4PUnity is a desktop video player that plays character "pose" clips organized in folders, with seamless crossfade between clips, background music, presets, and Loop/Order/Random playback.

This port makes three deliberate changes to the original:

1. **Recursive folder reading** instead of the strict `mods/CHAR_*` prefix scan.
2. **Any image found** in a folder becomes that folder's logo, instead of the `ShortName.png` name match.
3. **Any video found** in a folder is playable; **videos never repeat** until every other video in their group has played once (fair shuffle).

Everything else (crossfade playback, music, presets, Loop/Order/Random, volume controls, responsive UI) is ported as-is.

## 2. Confirmed decisions

| Area | Decision |
|---|---|
| File access | **File System Access API** (`showDirectoryPicker`), recursive scan, streamed via `URL.createObjectURL`. |
| Playback engine | **Native double-buffer** — two `<video>` elements that flip opacity. **No Shaka.** |
| Background audio | **MediaSession API** for lock-screen metadata + action handlers. |
| Grouping | Every folder that **directly contains ≥1 video** = one group/card. First image in that folder = its logo. |
| No-repeat | **Fair shuffle per group** (draw without replacement; bag refills after exhaustion). |
| Stack | **Vanilla JS (native ES modules) + HTML + CSS. No framework, no build step.** |
| Deploy | Static files on the user's **HTTPS web server** (HTTPS = secure context required by FS Access API). Vite optional, dev/verification only. |
| Phase 2 (out of scope now) | Wrap in **Capacitor** for an offline Android APK (Huawei). Documented in §14. |

## 3. Scope

**In:** folder picker + recursive scan, responsive card library, double-buffer playback with crossfade, Loop/Order/Random + fair shuffle, separate music playlist, MediaSession, presets, video/music volume controls, fullscreen, responsive PC/touch UI.

**Out (intentionally not ported):** the `CHAR_*` prefix convention, `ShortName.png` name matching, the `BBSa_` music-priority hack, multi-panel *simultaneous* display (we want single-panel crossfade), native platform path logic, Android/iOS native builds (Phase 2).

## 4. Browser support

**Primary:** Chromium desktop (Chrome / Edge / Opera) over HTTPS — required for the File System Access API and persisted directory permissions.

**Other browsers (Firefox / Safari):** no FS Access API → the app shows a clear "unsupported browser" notice and names Chromium desktop as the requirement. Mobile web is explicitly **not** a target (that is the Phase-2 APK).

## 5. Architecture overview

```
                       ┌──────────────┐
  "Open Folder" ─────▶ │ fs-scanner   │ ── async recursive walk ──▶ groups[]
  (user gesture)       └──────────────┘                                   │
                                                                         ▼
                                                              ┌──────────────────┐
                                                              │   state store    │
                                                              └──────────────────┘
                                         ┌───────────────────────│
                                         ▼                       ▼
                                ┌─────────────────┐    ┌────────────────────┐
   user clicks a card ─────────▶│  library-view   │    │   player-view      │
                                └─────────────────┘    │  (double-buffer)   │
                                         │              └────────────────────┘
                                         ▼                       ▲
                                ┌─────────────────┐              │ next/peek
                                │ queue-controller│──────────────┘
                                │ (fair shuffle)  │
                                └─────────────────┘
                                         │
   alongside ─────▶ music-player ◀───────┤
                         │                │
                         └──▶ media-session (lock-screen controls) ◀── metadata/artwork
```

`main.js` bootstraps everything and wires the "Open Folder" button. The store is the single source of truth; UI views subscribe and re-render on change.

## 6. Modules

Each module has one responsibility, a small interface, and no hidden cross-dependencies. Type signatures below are TS-style for clarity; the implementation is vanilla JS (JSDoc-annotated).

### 6.1 `core/fs-scanner.js`
Recursively walks a directory handle. Returns groups. Owns permission requests.
```js
scanRoot(rootHandle: FileSystemDirectoryHandle): Promise<{ groups: Group[], totalVideos: number }>
ensurePermission(handle, { mode: 'read' }): Promise<boolean>
// Extension sets:
VIDEO_EXTS = ['mp4','webm','m4v','mov','ogv']      // mkv included but codec-dependent
IMAGE_EXTS = ['png','jpg','jpeg','gif','webp','avif','bmp']
```
- A folder becomes a group **only if it directly contains ≥1 video**. Empty folders and image-only folders are traversed but emit no group (their images can still serve as logos for child video folders).
- `Group.id` = stable hash of the folder's path relative to root (so presets/index survive re-scans).
- Walks via the async iterator `for await (const entry of dirHandle.values())`.

### 6.2 `core/media-url-cache.js`
Owns `URL.createObjectURL` / `revokeObjectURL` lifecycle.
```js
getUrl(video: VideoFile): string        // create-or-get; ref-counted
retain(video), release(video)           // current + next retained; others revoked to prevent leaks
releaseAll()
```
Prevents the classic "blob URL leak" while keeping the currently-playing and preloaded-next URLs alive.

### 6.3 `core/double-buffer-player.js`
The core engine. Two `<video>` elements stacked absolutely (Player A visible, Player B hidden).
```js
class DoubleBufferPlayer {
  mount(container: HTMLElement): void
  async preload(video: VideoFile): Promise<void>   // hidden player: src, preload='auto', await 'loadeddata', seek to 0, await 'seeked' → ready
  playPreloaded(): void                            // flip opacities (CSS transition), .play(); old player becomes the preloader
  async crossfadeTo(video: VideoFile): Promise<void> // preload → flip (used for manual next/skip)
  setVideoVolume(v: number): void
  onNearEnd(cb): void                              // fires ~crossfadeMs before end → triggers preload of next
  onEnd(cb), onTimeUpdate(cb): void
  setCrossfadeMs(ms: number): void                 // default 400
}
```
- "Zero-latency switch" comes from Player B already being decoded and parked at `currentTime=0` when the flip happens.
- Crossfade is a CSS opacity transition (~0.4s), matching the original's end-of-clip handoff.

### 6.4 `core/queue-controller.js`
Per-group ordering with the fair-shuffle guarantee.
```js
class Queue {
  setGroup(group: Group, mode: Mode): void         // Loop | Order | Random
  next(): VideoFile                                // honours mode + fair-shuffle bag
  prev(): VideoFile
  peek(): VideoFile                                // for preloading the upcoming clip
  setMode(mode: Mode): void
}
```
- **Fair shuffle (Random):** a Fisher–Yates "bag". On group set, build a shuffled copy of the videos; `next()` pops from the bag; when empty, rebuild and reshuffle. Guarantees no video repeats until the whole group has played once.
- **Order:** sequential index, wrapping.
- **Loop:** returns the same current video until the user advances; manual next still cycles.
- `peek()` lets the double-buffer preload the next clip ahead of time.

### 6.5 `core/music-player.js`
Separate `<audio>` playlist layered under the video.
```js
class MusicPlayer {
  setPlaylist(tracks: Track[]): void
  play(), pause(), next(), prev()
  setVolume(v: number): void
  onTrackChange(cb): void
}
```

### 6.6 `core/media-session.js`
Lock-screen / background controls.
```js
setupMediaSession({ onPlay, onPause, onNext, onPrev, onSeekTo }): void
updateMetadata({ title: string, artist?: string, artworkUrl?: string }): void   // artwork = current group logo
setPlaybackState(state: 'none'|'paused'|'playing'): void
```
- A real playing media session + playing audio element is what keeps playback alive on tab switch / minimize in the browser. (Phase-2 Android needs the foreground-service plugin too — see §14.)

### 6.7 `state/store.js`
Minimal reactive store; UI subscribes.
```js
type State = {
  rootHandle, groups, activeGroupId, mode,
  videoVolume, musicVolume, crossfadeMs,
  musicTrackIds, activePresetName, status
}
subscribe(cb), getState(), setState(partial)
```

### 6.8 `state/presets.js` + `state/persistence.js`
- `presets.js`: savePreset / loadPreset / listPresets / deletePreset.
- `persistence.js`:
  - **IndexedDB:** the root `FileSystemDirectoryHandle` (so reload restores the library with one re-grant click) and the scanned group index.
  - **localStorage:** settings (volumes, last mode, last active group, crossfade ms).

### 6.9 UI modules (`ui/*.js`)
- `library-view.js` — responsive card grid (CSS Grid, `auto-fill minmax`), logo + name per card, object-pooling of card DOM nodes for large libraries. Click → set active group + play.
- `player-view.js` — the video stage (double-buffer container) + transport: play/pause, next, prev, mode toggle (Loop/Order/Random), scrubber, video volume, fullscreen. Controls auto-hide.
- `music-panel.js` — music track list + now-playing + music volume.
- `preset-bar.js` — save/load/delete presets.
- `responsive.js` — pointer/hover detection (`@media (hover:hover) and (pointer:fine)` vs `(hover:none)`); swaps control sizing/hit-targets and auto-hide behavior for touch.

## 7. Key algorithms

### 7.1 Recursive scan (pseudo)
```
async function walk(dir, relPath, out):
  videos = [], images = []
  for await entry of dir.values():
    if entry is directory: await walk(entry, relPath/entry.name, out)
    elif ext in VIDEO_EXTS: videos.push(toVideo(entry, relPath))
    elif ext in IMAGE_EXTS: images.push(toImage(entry, relPath))
  if videos.length: out.push({ dir, relPath, videos, logo: pickLogo(images, dir.name) })
```

### 7.2 Logo selection (`pickLogo`)
1. If any image filename matches (case-insensitive) one of `cover, poster, thumb, thumbnail, logo, folder, <folderName>` → use it.
2. Else use the **first image** found (scan order). "Any picture," no strict matching.
3. Else `null` (card shows a default placeholder).

### 7.3 Double-buffer state machine
```
States: { active: <player>, standby: <player> }
preloadNext(v):  standby.src = url(v); await 'loadeddata'; standby.currentTime = 0; await 'seeked' → READY
flip():          standby.opacity→1 (transition), active.opacity→0; standby.play();
                 [active, standby] = [standby, active]; queue.peek() → preloadNext into new standby
onNearEnd():     if standby READY: flip()   else: wait for READY then flip ASAP
```

### 7.4 Fair shuffle bag
```
on setGroup(g, Random): bag = shuffle([...g.videos]); cursor = 0
next(): v = bag[cursor++]; if cursor == bag.length { bag = shuffle([...g.videos]); cursor = 0 } return v
```
(Reshuffle avoids the just-played-last repeating first on refill.)

## 8. Data model

```ts
type Group = {
  id: string;                 // hash of relPath
  name: string;               // folder name
  relPath: string;            // relative to picked root
  dirHandle: FileSystemDirectoryHandle;
  logo: ImageFile | null;
  videos: VideoFile[];
};
type VideoFile = { id: string; name: string; relPath: string; fileHandle: FileSystemFileHandle; ext: string; };
type ImageFile = { id: string; name: string; relPath: string; fileHandle: FileSystemFileHandle; ext: string; };
type Track    = { id: string; name: string; relPath: string; fileHandle: FileSystemFileHandle; ext: string; };
type Mode     = 'loop' | 'order' | 'random';
type Preset   = { name: string; groupIds: string[]; musicTrackIds: string[]; mode: Mode; };
```

## 9. UI / responsiveness

- **Layout (PC):** sidebar library + main player stage, music panel docked.
- **Layout (tablet/touch, `pointer:coarse` / `hover:none`):** library collapses to a drawer; controls get larger hit targets; tap toggles control visibility.
- **Library grid:** CSS Grid `repeat(auto-fill, minmax(160px, 1fr))`. Cards object-pooled.
- **Player stage:** two absolutely-positioned `<video>` elements; container is `aspect-ratio` aware + fullscreen-able.
- **Styling:** plain CSS, CSS custom properties for theming, no preprocessor.

## 10. Persistence

- **IndexedDB:** root directory handle + group index (id/name/relPath/video ids/logo id) so a reload restores the library. File handles re-request permission on first user gesture after reload.
- **localStorage:** volumes, mode, crossfade ms, last active group, preset list.

## 11. Error handling

- **No FS Access API (Firefox/Safari):** gate screen with browser-support message.
- **Permission denied / revoked:** re-prompt on next user gesture; show "re-grant folder access" affordance.
- **Unsupported codec / decode error** (e.g. mkv/HEVC in Chromium): catch on the `<video>` `error` event, toast "Skipped unsupported: <name>", advance the queue without breaking playback.
- **Empty group / unreadable file:** skip + log; never crash the scan.
- **Blob URL pressure:** url-cache revokes aggressively; guard if `createObjectURL` ever throws.

## 12. Testing

Dev-only (Vitest; not deployed):
- `shuffle.test.js` — fair-shuffle no-repeat invariant (no video repeats before the bag empties; full coverage over N runs).
- `scanner.test.js` — recursive grouping + logo selection against a fake async `FileSystemDirectoryHandle` iterator.
- `queue.test.js` — Loop/Order/Random behavior, peek, mode switch.

The double-buffer and MediaSession are exercised by a manual smoke checklist (open folder, play, verify crossfade at clip boundary, manual next, lock screen shows controls, preset round-trip, reload restores library).

## 13. Project structure

```
web4p/
  index.html
  styles.css
  README.md
  src/
    main.js
    core/   fs-scanner.js, media-url-cache.js, double-buffer-player.js,
            queue-controller.js, music-player.js, media-session.js
    state/  store.js, presets.js, persistence.js
    ui/     library-view.js, player-view.js, music-panel.js, preset-bar.js, responsive.js
    util/   mime.js, shuffle.js, id.js
  tests/   shuffle.test.js, scanner.test.js, queue.test.js   (dev-only)
  docs/superpowers/specs/2026-07-18-web4p-player-design.md
```

No `package.json` is required to run the app (it's static files). A minimal `package.json` exists only to run Vitest and (optionally) Vite for local verification.

## 14. Phase 2 — Android APK (Capacitor), documented for later

Triggered only after the web player is complete and verified. Target: Huawei (no GMS), 100% offline.

1. **Wrap:** `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`. `npx cap init`, `npx cap add android`. Build web assets, `npx cap sync`. The WebView runs a local `http://localhost` server — UI loads with no internet.
2. **Local file access (Scoped Storage):** `file:///` is blocked in WebView. Use `@capacitor/filesystem` + `Capacitor.convertFileSrc(nativeUri)` → `http://localhost/_capacitor_file_/...`. This server supports HTTP Range, so the double-buffer preloading ports over directly — replace object URLs with `convertFileSrc` URLs.
3. **Manifest permissions:** `READ_MEDIA_VIDEO`; `READ_EXTERNAL_STORAGE` with `android:maxSdkVersion="32"`.
4. **Background playback:** MediaSession gives lock-screen metadata/buttons but does **not** stop Android killing the process. Add a foreground-service plugin (e.g. `@odion-cloud/capacitor-mediastore`) for a persistent notification so Huawei's battery optimizer leaves audio alone when locked. Keep both MediaSession and the foreground service.
5. **Build APK:** Android Studio → Build > Build APK → `android/app/build/outputs/apk/debug/`. Sideload to device.

## 15. Assumptions / open items

- Pose clips may carry their own audio; the player exposes a **video volume** (and mute) independent of the music volume. If the library is always-muted clips, video volume is simply left at 0.
- Crossfade default **400 ms** (configurable in settings; original used ~0.5s at end-of-clip).
- "No repeat" is **per group**; switching groups resets that group's shuffle bag.
- Fair-shuffle reshuffle on refill avoids the last-played clip immediately repeating.
