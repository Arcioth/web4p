# web4p UI v2 — Design Spec

- **Date:** 2026-07-18
- **Status:** Draft, pending user review (final: minimal top music bar)
- **Predecessor:** `2026-07-18-web4p-player-design.md` (v1, deployed & working)
- **Design guidance:** [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) — Vibrant Dark system

---

## 1. Goal

Make the working v1 player genuinely usable: a **character panel (left)** to pick a character, a **pose list (right)** to see the current pose and skip to any other, **two simple mode toggles** (Character + Pose), a **minimal top music bar** (current track + prev/next + volume), **bigger touch-friendly controls**, and a polished **Vibrant Dark** look. Done before the Phase-2 Android APK. Touch-first throughout (no keyboard shortcuts).

## 2. Locked decisions

| Area | Decision |
|---|---|
| Layout | **Topbar:** brand + minimal music bar + preset bar + Open Folder. **Left:** character panel (cards + density toggle). **Center:** video stage + control bar. **Right:** pose list (compact, names only). |
| Character panel | Card grid with a **density toggle: Large / Small / Compact**. Click a card → switch to that character. Active character highlighted. |
| Pose list | **Always compact, names only.** Shows the active character's poses; current pose highlighted + scrolled into view; click any to jump. |
| Modes | **Two toggles.** Character mode = how the *next character* is chosen (Loop / Order / Random). Pose mode = how poses advance within the active character (Loop / Order / Random). |
| Music bar | **Minimal top bar:** current track name + **prev / next** buttons + **volume slider**. **No play/pause, no track list, no other controls.** Auto-plays alongside the video when playback starts. |
| Controls | **Bigger, always-visible bar**, bigger **Lucide SVG** buttons, drag-to-seek scrubber + time readout, volume/mute, the two mode toggles, fullscreen. **Even bigger on tablet/touch.** No keyboard shortcuts. |
| Aesthetic | **Vibrant Dark** (skill pick): slate bg, pink primary, blue accent, Poppins + Righteous, Lucide icons, focus rings, reduced-motion, responsive breakpoints. |

### Two interpretation points (confirmed)
1. **Pose Random** = a random pose from the *current character's* list (fair shuffle; no repeat until that character's poses are exhausted).
2. **Character switching happens when the active character's poses are exhausted** (Pose mode ≠ Loop); Character mode then picks Loop (stay) / Order (next) / Random (random character, fair across all).

## 3. Scope

**In:** character panel with density toggle, compact pose list with current-indicator + click-to-skip, two mode toggles, minimal top music bar (track + prev/next + volume), redesigned control bar (SVG, drag-seek, bigger on touch), full Vibrant Dark restyle, responsive + a11y.

**Out (YAGNI):** keyboard shortcuts (touch-first APK target), playback-speed, multi-character subset selection, subtitles, drag-reorder, music play/pause + track list.

## 4. Architecture changes

| Module | Change |
|---|---|
| `core/playback-queue.js` | **NEW.** Two-level queue (character + pose) with the simple advancement model in §5. Composes the existing `Queue` engine. |
| `core/queue-controller.js` | **Minor additive helpers** (`isLast()`, `isFirst()`, `jumpTo(id)`) so PlaybackQueue can detect exhaustion and jump. Existing API + tests stay green. |
| `core/music-player.js` | **Unchanged** (wired by main.js for the minimal music bar). |
| `ui/icons.js` | **NEW.** Inline Lucide SVG helpers. |
| `ui/poses-panel.js` | **NEW.** Compact names-only list; current pose highlighted + scrolled into view; click → `onSelect(video)`. |
| `ui/music-bar.js` | **NEW.** Minimal top bar: now-playing name + prev + next + volume slider. No other controls. |
| `ui/library-view.js` | **Update → character panel.** Add density toggle (large/small/compact); click-to-switch; active highlight. Keep object-pooling. |
| `ui/player-view.js` | **Rewrite.** Bigger bar, SVG buttons, drag-seek scrubber + time, volume/mute, the two mode toggle groups, fullscreen. |
| `state/store.js` | Unchanged API; new initial keys (`characterMode`, `poseMode`, `cardDensity`, `activeVideoId`, `musicVolume`) used by main.js. |
| `main.js` | Wire PlaybackQueue, poses panel, density toggle, two modes, minimal music bar. |
| `styles.css` | **Full restyle.** Vibrant Dark tokens, Poppins/Righteous, topbar + music bar, control bar, three card-density variants, poses panel, focus rings, reduced-motion, tablet sizing, breakpoints. |
| `index.html` | Google Fonts link; topbar gains `#music-bar`; three-column layout (library / stage / poses). |

## 5. Playback model (simple)

- Click a character card → it becomes active; its poses fill the right list; the first pose (per Pose mode) plays; **music also starts** (auto-play under that gesture).
- **Pose mode** (within the active character):
  - **Loop** — repeat the current pose.
  - **Order** — play poses in list order, one by one.
  - **Random** — random pose from the active character (fair; no repeat until its poses are exhausted).
- When the active character's poses are exhausted (Pose mode ≠ Loop), **Character mode** picks the next character:
  - **Loop** — stay; restart this character's poses.
  - **Order** — next character in the list.
  - **Random** — random character (fair; no repeat until all characters played).
- **Manual Next** → next pose (crosses to the next character if the current is exhausted, per Character mode). **Manual Prev** → previous pose.
- **Click a pose** in the right list → jump straight to it. **Click a character card** → switch characters.
- The right list always reflects the **active character**, highlights the **current pose**, and scrolls it into view.

No-repeat is fair-shuffle at each level independently (pose-level within a character, character-level across characters).

`PlaybackQueue` interface: `setLibrary(groups, characterMode, poseMode)`, `current()` → `{group, video}|null`, `activeGroup()`, `next()`, `prev()`, `peek()` (next clip for preloading, without consuming), `jumpToPose(videoId)`, `jumpToCharacter(groupId)`, `setCharacterMode(mode)`, `setPoseMode(mode)`.

## 6. UI components

### 6.1 Music bar (top)
Compact bar in the topbar: **prev** button, **now-playing track name** (ellipsized), **next** button, **volume slider**. No play/pause, no list. Updates the label whenever the music track changes.

### 6.2 Character panel (left)
Header with a density toggle (Large / Small / Compact — segmented control) + the card grid. Cards: logo (`aspect-ratio: 3/4`), name + count on one line (ellipsized). Active character gets a pink ring. Lucide `play` glyph on hover (mouse mode only). Click → switch. Three density variants change card min-width and font size.

### 6.3 Pose list (right, always compact)
Header `Poses — <character>` + a scrollable list of pose **names only** (filename, ellipsized, ~32px rows). Current pose highlighted with pink + auto-scrolled into view. Click a row → jump. Object-pooled.

### 6.4 Control bar (bottom of stage)
prev · play/pause · next (big SVG), scrubber (flex-1, drag-to-seek, `m:ss` elapsed / total), volume icon + slider, **Character mode** toggle group (loop/order/random with icons), **Pose mode** toggle group, fullscreen. Always visible. 44×44px min touch targets; bigger still on tablet (`min-width: 768px` bumps button size); visible focus rings; `aria-labels` on every icon button.

## 7. Aesthetic system (ui-ux-pro-max · Vibrant Dark)

- **Tokens (`:root`):**
  `--bg:#0F172A; --panel:#1E293B; --panel-2:#273449; --text:#F8FAFC; --muted:#94A3B8; --primary:#EC4899; --primary-ink:#0F172A; --accent:#2563EB; --border:rgba(255,255,255,0.08); --ring:#EC4899;`
- **Card-density tokens:** `--card-min-lg:200px; --card-min-md:140px; --card-min-sm:104px;`
- **Type:** Poppins (300–700) body; Righteous for brand + section headers. Google Fonts `<link>`; `system-ui` fallback (offline APK degrades gracefully; Phase 2 may bundle fonts).
- **Icons:** inline Lucide SVGs (stroke `currentColor`, 24px) via `ui/icons.js`. **No emoji.**
- **Motion:** 200–300ms transitions; crossfade unchanged (400ms). Respect `prefers-reduced-motion`.
- **A11y:** contrast ≥ 4.5:1; visible focus-visible rings; all controls operable by touch.
- **Responsive:** breakpoints 375 / 768 / 1024 / 1440. 3-column desktop → stacked/drawers `<1024`; control bar wraps; buttons enlarge at `≥768` touch sizing.

## 8. Controls (touch-first)

No keyboard shortcuts. All controls are large tap targets: the top music bar (prev/next/volume), the bottom control bar (§6.4), and the pose list.

## 9. Testing

Dev-only (Vitest + jsdom):
- `playback-queue.test.js` — Pose Loop repeats; Pose Order advances & wraps to next character; Pose Random no-repeat within a character; Character Loop/Order/Random at exhaustion; manual Next crosses character boundary; Prev crosses back; `peek` non-consuming; `jumpToPose` / `jumpToCharacter`.
- `poses-panel.test.js` — renders active character's poses (names only), highlights current, click → onSelect, updates on character change.
- `music-bar.test.js` — prev/next/volume fire callbacks; `setTrack` updates the label.
- `library-view` tests — three density variants render, click → onSelect, active highlight, pooling.
- `player-view` tests — SVG controls render, two mode groups toggle, scrubber drag → onSeek, time readout, mode setters.
- `icons.test.js` — each helper returns an `<svg …>` string.

Browser-only (manual smoke): real seek drag, crossfade across a character boundary, Random mixing, pose-list click-to-skip + current-indicator scroll, density toggle, music bar prev/next/volume + now-playing label, lock-screen video controls still work, responsive at the four breakpoints, reduced-motion, tablet button sizing.

## 10. Project structure (additions)

```
src/
  core/playback-queue.js        (new)
  ui/icons.js                   (new)
  ui/poses-panel.js             (new)
  ui/music-bar.js               (new)
  ui/library-view.js            (update → character panel w/ density)
  ui/player-view.js             (rewrite)
  state/store.js, main.js       (update)
styles.css                      (rewrite)
index.html                      (fonts + topbar music-bar + layout)
tests/playback-queue.test.js, poses-panel.test.js, music-bar.test.js, icons.test.js (new); library-view/player-view tests updated
```

## 11. Out of scope / future

- Phase-2 Capacitor APK (unchanged plan; fonts may need bundling for offline).
- Keyboard shortcuts, playback speed, multi-character subset selection, subtitles, music play/pause + track list — deferred (touch-first).
