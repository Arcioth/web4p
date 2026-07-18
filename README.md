# web4p

> A fast, offline video player that turns any folder of clips into a gapless playlist — on the web and on Android.

![Vanilla JS](https://img.shields.io/badge/Vanilla-JS-f7df1e?logo=javascript&logoColor=000)
![Web](https://img.shields.io/badge/Web-Chromium-4285F4)
![Android](https://img.shields.io/badge/Android-APK-3DDC84)
![Offline](https://img.shields.io/badge/Offline-Yes-22C55E)
![Tests](https://img.shields.io/badge/Tests-83%20passing-22C55E)

web4p is a web + Android port of [Super4PUnity](https://github.com/Nephtri/Super4PUnity). Point it at a folder of videos and it groups them by folder, plays them back-to-back with a crossfade so there's never a visible gap, and never repeats a clip until its whole group has played. Any image found in a folder becomes that folder's card art — no naming conventions, no setup.

> [!NOTE]
> The **web build** needs a Chromium desktop browser (Chrome / Edge / Opera) for the File System Access API, served over HTTPS or `localhost`. The **Android build** is a self-contained, offline APK.

## Features

- **Recursive folder scan** — every folder that contains videos becomes a "character" card; nested folders are traversed automatically.
- **Any image is the logo** — the first image in a folder is its card art (light tiebreak for `cover` / `poster` / `logo` / `folder`). No strict filename matching.
- **Gapless playback** — two `<video>` elements crossfade, so the next clip is decoded and parked at `t = 0` before the current one ends. Zero-latency switching.
- **Two-level modes** — *Character* mode (loop / order / random next character) and *Pose* mode (loop / order / random next clip), each with fair-shuffle so nothing repeats until its group is exhausted.
- **Pose list** — a compact, click-to-jump list of the current character's clips, with the playing one highlighted and scrolled into view.
- **Character density** — switch the card grid between large, small, and compact.
- **Music** — a minimal top bar (now-playing + prev / next + volume) that auto-plays alongside the video.
- **MediaSession** — lock-screen / notification play, pause, and next controls.
- **Presets** — save character + mode combinations; the last folder is remembered (web).
- **Vibrant Dark UI** — Poppins / Righteous typography, Lucide SVG icons, responsive + touch-first, visible focus states.

## Quickstart

### Web

```bash
pnpm install
pnpm test            # vitest + jsdom (83 tests)
pnpm exec vite       # http://localhost:5173 — or any static server
```

Open in Chrome / Edge / Opera → **Open Folder** → pick your library.

### Android

Download the latest APK from [Releases](../../releases), install it, then grant **All files access** (*Settings → Apps → web4p → Permissions → Files and media → All files*). On launch it scans your storage and lists every folder that contains videos as a card — no folder picker, no setup.

> [!TIP]
> The web build ships as static files. Copy `index.html`, `styles.css`, and `src/` to any HTTPS host — no build step required.

## How it works

- **Double-buffer player** — `Player A` is visible while `Player B` preloads the next clip at `currentTime = 0`; a 400 ms opacity flip swaps them.
- **Two-level queue** — a `PlaybackQueue` composes a fair-shuffle queue for characters and one for poses; advancing past the last pose of a character hands off to the character-mode queue.
- **Platform-aware source** — the web build uses the File System Access API; the Android build (detected via the injected `window.Capacitor`) scans storage with `@capacitor/filesystem` and serves each file through `Capacitor.convertFileSrc`. The web app never imports Capacitor, so it stays build-free.

## Project structure

```
src/
  main.js            bootstrap + wiring
  core/              playback-queue, queue-controller, double-buffer-player,
                     fs-scanner, source (platform), media-session, music-player, url-cache
  state/             store, persistence, presets
  ui/                library-view, poses-panel, player-view, music-bar, preset-bar, icons, responsive
  util/              mime, id, shuffle
android/             Capacitor Android project (offline APK)
tests/               vitest unit + integration tests
```

## Tech stack

- **Web:** vanilla JS (ES modules), HTML, CSS — no framework, no production build.
- **Android:** [Capacitor](https://capacitorjs.com/) 8 with `@capacitor/filesystem`.
- **Tests:** [Vitest](https://vitest.dev/) + jsdom.
- **Design:** Vibrant Dark system, [Lucide](https://lucide.dev/) icons.

## Building the APK

```bash
pnpm install
pnpm exec vite build && pnpm exec cap sync android
cd android && JAVA_HOME="$HOME/jdk21" ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

> [!WARNING]
> Gradle 8.14 supports up to Java 24 — a system Java 26 fails with `Unsupported class file major version 70`. Build with **JDK 17 or 21** (e.g. [Temurin 21](https://adoptium.net/)).

## Known limitations

- **Background audio** — audio plays while the app is in the foreground; when the screen locks or the app is backgrounded it may pause (no foreground service yet).
- **Debug-signed APK** — fine for sideloading; sign a release build for distribution.

## Acknowledgements

- [Super4PUnity](https://github.com/Nephtri/Super4PUnity) — the original Unity player this ports.
- [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) — design system.
- [Capacitor](https://capacitorjs.com/), [Lucide](https://lucide.dev/), [Vitest](https://vitest.dev/).
