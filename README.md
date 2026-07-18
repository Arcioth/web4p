# web4p

A web port of [Super4PUnity](https://github.com/Nephtri/Super4PUnity): a fast video player that reads any local folder recursively, groups videos by folder, and plays them with seamless crossfade — **never repeating a video until its group is exhausted**.

Vanilla JS (native ES modules), HTML, CSS. No framework, no production build.

## Features

- **Recursive folder scan** — one card per folder that directly contains videos; nested folders are traversed automatically.
- **Any image is a logo** — the first image in a folder becomes that folder's card art, with a light name tiebreak (`cover`/`poster`/`thumb`/`logo`/`folder`/`<folderName>`). No strict filename matching.
- **Double-buffer playback** — two `<video>` elements crossfade for zero-latency switching (next clip is preloaded and parked at t=0).
- **Loop / Order / Random** with **fair shuffle** — in Random, a clip never replays until every other clip in its group has played once.
- **Background music** — separate playlist layered under the video, independent volume.
- **MediaSession** — lock-screen / notification controls (play, pause, next, prev) and playback survives tab-minimize.
- **Presets** — save group + mode combos; the last folder handle is remembered (one-click re-grant on reload).

## Run locally (verification)

Requires a **Chromium desktop browser** (Chrome / Edge / Opera) for the File System Access API, served over HTTP(S) (not `file://`).

```bash
# tests (Vitest + jsdom)
pnpm install
pnpm test

# serve the app for local verification (any static server works)
pnpm dev            # Vite HMR at http://localhost:5173
# or:  python3 -m http.server 8080   →  open http://localhost:8080
```

> `npm install` / `npm test` work too on machines with a working npm.

## Deploy

Static site — no build step. Copy `index.html`, `styles.css`, and `src/` to your HTTPS web server (e.g. `/var/www/html/materials/web4p/`). HTTPS provides the secure context the File System Access API requires.

## Project layout

```
src/
  main.js              bootstrap + wiring + "Open Folder" handler
  util/                mime.js, id.js, shuffle.js
  core/                queue-controller, fs-scanner, media-url-cache,
                       double-buffer-player, media-session, music-player
  state/               store, persistence, presets
  ui/                  responsive, library-view, player-view, music-panel, preset-bar
tests/                 Vitest unit + integration tests (dev-only, not deployed)
```

## Android APK (Phase 2)

See `docs/superpowers/specs/2026-07-18-web4p-player-design.md` §14: wrap with **Capacitor**, bridge local files via `Capacitor.convertFileSrc` (its localhost server supports HTTP Range, so the double-buffer logic ports over), and add a foreground-service plugin so background audio survives Huawei's battery optimizer. MediaSession stays for lock-screen metadata.
