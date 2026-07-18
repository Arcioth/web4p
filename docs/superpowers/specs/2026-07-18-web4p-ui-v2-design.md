# web4p UI v2 — Design Spec

- **Date:** 2026-07-18
- **Status:** Draft, pending user review
- **Predecessor:** `2026-07-18-web4p-player-design.md` (v1, deployed & working)
- **Design guidance applied:** [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) skill (Vibrant Dark system)

---

## 1. Goal

Address user feedback on the working v1 player: add **video/pose selection**, make **Loop/Order/Random apply to characters as well as videos**, build a **proper control bar**, denser cards, and **polish the UI** per the ui-ux-pro-max skill. Done before the Phase-2 Android APK.

## 2. Locked decisions

| Area | Decision |
|---|---|
| Modes | **Two toggles**: Character mode (Loop/Order/Random across groups) **and** Video mode (Loop/Order/Random within a group). Both reuse the fair-shuffle engine. |
| Selection | **Click-to-play, modes cycle all.** Clicking a character card starts there; Order cycles through every group, Random jumps between groups, Loop stays on the current group. No multi-select UI. |
| Video list | **Right-side poses panel**: compact scrollable list of the active group's videos; click to jump; current highlighted. |
| Controls | **Bigger, always-visible bar**, bigger **Lucide SVG** buttons (no emoji), drag-to-seek scrubber + time readout, volume/mute, the two mode toggles, fullscreen, keyboard shortcuts. |
| Cards | **Smaller / denser** library grid (more characters visible). |
| Aesthetic | **Vibrant Dark** (skill pick): slate bg, pink primary, blue accent, Poppins + Righteous, Lucide icons, focus rings, reduced-motion, responsive breakpoints. |

## 3. Scope

**In:** two-level playback queue, poses panel, redesigned control bar + shortcuts, denser cards, full visual restyle (palette, typography, icons, spacing, motion, responsive, a11y).

**Out (YAGNI for v2):** playback-speed control, multi-character subset selection, drag reorder, subtitles, playlists beyond presets. (Speed + multi-select can come later if wanted.)

## 4. Architecture changes

New / changed modules (existing v1 modules kept unless noted):

| Module | Change |
|---|---|
| `core/playback-queue.js` | **NEW.** Two-level queue composing the existing `Queue`: group ordering (Character mode) + per-group video ordering (Video mode). Single source of playback position. |
| `core/queue-controller.js` | **Minor additive helper** (e.g. `isLast()`) so PlaybackQueue can detect group-exhaustion and advance the character. Existing API + tests stay green. |
| `ui/icons.js` | **NEW.** Inline Lucide SVG icon helpers (`play`, `pause`, `prev`, `next`, `shuffle`, `repeat`, `list`, `volume`, `volumeMute`, `fullscreen`, `charTag`, `videoTag`). Returns SVG markup strings. |
| `ui/poses-panel.js` | **NEW.** Compact list of the active group's videos; click → `onSelect(video)`; highlights current; updates when group changes. |
| `ui/player-view.js` | **Rewrite.** Bigger bar, SVG buttons, drag-seek scrubber + time, volume/mute, two mode-toggle groups (Character/Video), fullscreen. Returns the same kind of control API plus `setCharacterMode`, `setVideoMode`, `setTime`. |
| `ui/library-view.js` | **Update.** Smaller cards, SVG play affordance on hover, click-to-play (no selection state), active highlight, compact count. Keep object-pooling. |
| `state/store.js` | Add `characterMode`, `videoMode`, `activeVideoId`. |
| `main.js` | Wire PlaybackQueue, poses panel, two modes, keyboard shortcuts, `jumpToVideo`. |
| `styles.css` | **Full restyle.** Vibrant Dark tokens, Poppins/Righteous, control bar, denser cards, poses panel, focus rings, reduced-motion, breakpoints. |
| `index.html` | Add Google Fonts link (Poppins + Righteous), poses-panel container, structural tweaks. |

## 5. Two-level queue model (`PlaybackQueue`)

State: an ordered list of **groups** (Character mode) and, for the active group, an ordered list of **videos** (Video mode). A cursor is `(groupPos, videoPos)`.

**Construct:** `setLibrary(groups, characterMode, videoMode)` — builds the group order (Order = sorted by name; Random = fair-shuffle bag; Loop = the single starting group repeated) and activates the first group, building its video order.

**On video end (auto-advance):**
- Video mode = **Loop** → replay the same video.
- else → `videoPos++`.
  - If `videoPos` exceeds the active group's video count → **advance group** per Character mode:
    - Order → next group (wrap to first).
    - Random → next group from the group fair-shuffle bag (refill when empty; no group repeats until all played).
    - Loop → stay on the current group.
  - Then `videoPos = 0` (first video of the new group, per Video mode).

**Manual Next** → force the same advance as a non-Loop video end (crosses group boundary per Character mode).
**Manual Prev** → `videoPos--`; if `< 0`, go to the previous group's last video (per Character mode order).
**peek()** → the video `next()` would produce, **without consuming** (used to preload the standby `<video>`).
**current()** → the active `{ group, video }`.
**jumpToVideo(videoId)** → locate the video's group, activate that group, set `videoPos` to it (resets that group's Random bag position to keep it fair).
**jumpToGroup(groupId)** → activate group, `videoPos = 0`.
**setCharacterMode(mode)** / **setVideoMode(mode)** → re-order at that level; keep current item playing where sensible.

**No-repeat guarantee:** fair-shuffle at each level independently — no video repeats before its group is exhausted; no group repeats before all groups have played (Order wraps deterministically; Random via bag).

## 6. UI components

### 6.1 Control bar (`player-view` v2)
Left→right: **prev · play/pause · next** (big, 48px), **scrubber** (flex-1, drag-to-seek, elapsed / total `m:ss`), **volume icon + slider** (collapses to mute toggle), **Character mode toggle group** (Loop/Order/Random with icons), **Video mode toggle group**, **fullscreen**. Always visible (no auto-hide). 44×44px min touch targets; visible focus rings; `aria-labels` on every icon button.

### 6.2 Poses panel (`poses-panel`)
Header "Now Playing: <group>" + compact scrollable list (`<button>` rows, ~32px tall) of the active group's videos, filename only, current video highlighted with the pink primary. Click → `onSelect(video)`. Updates when the active group changes. Object-pooled rows.

### 6.3 Library (`library-view` v2)
Denser grid (`repeat(auto-fill, minmax(120px, 1fr))`), smaller cards (logo `aspect-ratio: 3/4`, name + count on one line, ellipsized). Pink ring on the active group. Lucide `play` glyph fades in on hover (mouse mode only). Click → `onSelect(group)` (start playback there).

## 7. Aesthetic system (ui-ux-pro-max · Vibrant Dark)

- **Tokens (`:root`):**
  - `--bg:#0F172A; --panel:#1E293B; --panel-2:#273449; --text:#F8FAFC; --muted:#94A3B8;`
  - `--primary:#EC4899; --primary-ink:#0F172A; --accent:#2563EB; --border:rgba(255,255,255,0.08); --ring:#EC4899;`
- **Type:** Poppins (300–700) body; Righteous for the brand wordmark + section headers. Google Fonts `<link>` in `index.html`; `system-ui` fallback (so the offline APK degrades gracefully; Phase 2 may bundle fonts).
- **Icons:** inline Lucide SVGs (stroke `currentColor`, 24px) via `ui/icons.js`. **No emoji.**
- **Motion:** 200–300ms transitions on hover/active/opacity; crossfade unchanged (400ms). Respect `@media (prefers-reduced-motion: reduce)` (drop to instant/instant-fade).
- **A11y:** contrast ≥ 4.5:1 (pink/blue on slate pass); visible focus-visible rings; full keyboard operability.
- **Responsive:** breakpoints 375 / 768 / 1024 / 1440. Layout: 3-column desktop → stacked on `<1024` (library and poses collapse to drawers/tabs); control bar wraps.

## 8. Controls & keyboard

| Key | Action |
|---|---|
| `Space` / `K` | play / pause |
| `→` / `←` | seek ±5s |
| `N` / `P` | next / prev video |
| `M` | mute toggle |
| `F` | fullscreen toggle |
| `1` / `2` / `3` | Character mode Loop / Order / Random |
| `Q` / `W` / `E` | Video mode Loop / Order / Random |

Shortcuts ignored when the focused element is an `<input>`/`<select>`/`<textarea>`.

## 9. Testing

Dev-only (Vitest + jsdom):
- `playback-queue.test.js` — two-level ordering; Video=Loop replays; group advance on exhaustion per each Character mode; manual Next crosses group boundary; Prev crosses back; `peek` non-consuming; `jumpToVideo`/`jumpToGroup`; fair-shuffle no-repeat at **both** levels.
- `poses-panel.test.js` — renders active group's videos, highlights current, click → onSelect, updates on group change.
- `player-view` v2 tests — renders SVG controls, two mode groups, scrubber drag → onSeek, time readout, `setCharacterMode`/`setVideoMode` highlight.
- `library-view` v2 tests — denser render, click → onSelect, active highlight, pooling still works.
- `icons.test.js` — each helper returns an `<svg …>` string with the expected `aria-hidden`.

Browser-only (manual smoke): real seek drag, real crossfade across a group boundary, Random mixing groups, lock-screen still works, responsive at the four breakpoints, keyboard shortcuts, reduced-motion.

## 10. Project structure (additions)

```
src/
  core/playback-queue.js        (new)
  ui/icons.js                   (new)
  ui/poses-panel.js             (new)
  ui/player-view.js             (rewrite)
  ui/library-view.js            (update)
  state/store.js, main.js       (update)
styles.css                      (rewrite)
index.html                      (fonts + poses container)
tests/playback-queue.test.js, poses-panel.test.js, icons.test.js (new); player-view/library-view tests updated
```

## 11. Out of scope / future

- Phase-2 Capacitor APK (unchanged plan; fonts may need bundling for offline).
- Playback speed, multi-character subset selection, subtitles — explicitly deferred.
