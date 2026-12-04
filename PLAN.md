# Amaru Room OS — Phase 1 Implementation Plan (v2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a responsive neumorphic bedroom dashboard (mobile + desktop, dark + light) that matches `design-refs/obsidian-home.jpeg` and carries a heavy, choreographed motion layer. Devices are simulated behind a swappable transport. It must run with `npm run dev` and need no backend.

**Architecture:** A single Vite SPA. Device state lives in a `RoomTransport` (mock now, WebSocket in Phase 2), read through `useSyncExternalStore`. Pure reducers own all state changes. `ThemeContext` owns mood, scheme, and motion level, and writes CSS variables. A shared frame loop drives every per-frame effect: canvas LEDs, ambient spill, and spectrum. Motion handles component animation. View Transitions handle only whole-page recolours.

**Tech Stack:** React **19.3+**, TypeScript strict, Vite (latest), Tailwind CSS v4 via `@tailwindcss/vite` (CSS-first `@theme`), `motion` (`motion/react`), `@number-flow/react`, `lucide-react`, `@fontsource-variable/plus-jakarta-sans`, Vitest + Testing Library + jsdom.

**Spec:** [DESIGN.md](DESIGN.md) is the source of truth; section refs such as §6.3 C4 point into it. Phase 2 seam: [ROADMAP-RUST.md](ROADMAP-RUST.md).

## Global Constraints

- Node ≥ 22 LTS. `npm run dev`, `npm run build`, and `npm test` work with **zero** Rust or native toolchains.
- No runtime network requests: self-hosted font, no CDNs.
- TypeScript `strict`. No `any` in `src/room/**`, `src/theme/**`, or `src/motion/**`.
- Colours come only from DESIGN §1.1 scheme tokens and §2.1 accent variables. Components contain no raw hex.
- Shadows come only from the `--elev` recipe (DESIGN §1.3) via `neu-*` utilities.
- Breakpoints: `<768` mobile, `768–1023` centred (max-w 640), `≥1024` bento deck (max-w 1200).
- Nav order: Home, Devices, Scenes, Settings (matches the reference dock). Routes `#/`, `#/devices`, `#/scenes`, `#/settings`. Icons (lucide): `House`, `MonitorSmartphone`, `Sparkles`, `Settings`.
- The Devices nav item shows a fault dot while any printer is `tripped`. Its accessible name becomes "Devices, 1 fault" ("N faults" for more).
- Storage key: `amaru-room-os:appearance:v1`.
- Value ranges: brightness, bias, volume, and speed are integers 0–100. Watts are integers ≥ 0.
- UI imports device state only from `src/room/useRoomState.ts`. Only `main.tsx` constructs a transport.
- Per-frame work goes only through `src/motion/frameLoop.ts`. No other `requestAnimationFrame` call is allowed (grep check in Task 13).
- Every animation respects `useMotionLevel()` per DESIGN §6.1, and every control stays operable mid-animation.
- Each task ends with a green `npm test` and `npm run build`.

## Review Focus

1. **Corrupt or old appearance in storage.** Expected: defaults load, no crash, and no flash of the wrong scheme or accent. Owner: Task 3.
2. **Custom colour that is unreadable in either scheme** (`#111111` in dark, `#FFFF00` in light). Expected: `--accent-text` and `--accent-on` stay ≥ 4.5:1. Owner: Task 2.
3. **Dial drag or inertia across the bottom gap.** Expected: clamps at 0 or 100 and never wraps. A flick near the end bounces back inside the range. Owner: Task 9.
4. **Input during a choreography** (tapping a card while scene packets are in flight, or toggling the scheme mid-reveal). Expected: the last user intent wins and the animation is cancelled or retargeted with no stuck state. Owners: Task 11 (cascade), Task 12 (reveal).
5. **Safety cutoff armed while over the limit.** Expected: `tripped` with watts 0 on the next tick, and disarming does not re-power. Owner: Task 4.
6. **Reduced-motion OS setting plus Motion = Full.** Expected: the effective level is Calm, with no ambient loops, tilt, packets, or trail. Owner: Task 6.

---

## File Structure

```
index.html                         <!--appearance-script--> marker, #root
vite.config.ts                     react, tailwind, vitest, appearanceScript plugin
src/
  main.tsx                         transport + providers
  App.tsx                          MotionConfig + AppShell + routed view
  styles/index.css                 tokens (both schemes), @property, neu-* utilities, VT CSS
  theme/
    color.ts                       hex/hsl/oklch, contrast, deriveTokens(mood, scheme)
    moods.ts                       Mood, PRESETS, DEFAULT_MOOD
    storage.ts                     Appearance, loadAppearance(), saveAppearance()
    prepaint.entry.ts              pre-paint script source
    appearanceScript.ts            Vite plugin: inline prepaint bundle
    ThemeContext.tsx               ThemeProvider, useTheme()
  motion/
    springs.ts                     snappy, soft, dial, heavy, easings
    useMotionLevel.ts              effective level (user ∧ OS)
    frameLoop.ts                   shared rAF scheduler, useFrame()
    circularReveal.ts              View Transition reveal + fallback
    useElevation.ts                pointer press → --elev
    useTilt.ts                     pointer tilt + sheen vars
  room/
    types.ts  initialState.ts  reducer.ts  scenes.ts
    transport.ts  mockTransport.ts  RoomProvider.tsx  useRoomState.ts
  light/
    effects.ts                     renderEffect() pure LED maths
    LedStrip.tsx                   canvas preview
    AmbientSpill.tsx               blurred room-light field
  ui/
    Surface.tsx IconButton.tsx Toggle.tsx Slider.tsx Segmented.tsx
    StatusBadge.tsx LiveAnnouncer.tsx Num.tsx (NumberFlow wrapper)
  features/
    dial/dialMath.ts  RotaryDial.tsx  HeroDialCard.tsx  CometTrail.tsx
    devices/DeviceCard.tsx WledCard.tsx DeskCard.tsx PrintersCard.tsx AudioCard.tsx
    devices/Sparkline.tsx Spectrum.tsx
    scenes/SceneStrip.tsx ScenesView.tsx PacketOverlay.tsx useSceneCascade.ts
    settings/SettingsView.tsx MoodPresetGrid.tsx CustomMoodPicker.tsx AppearanceSection.tsx
  shell/
    useHashRoute.ts NavDock.tsx GooFilter.tsx Header.tsx SplitText.tsx greeting.ts AppShell.tsx useBoot.ts
  views/HomeView.tsx DevicesView.tsx
  test/setup.ts
```

---

### Task 1: Scaffold, scheme tokens, elevation recipe ✅

**Files:** `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles/index.css`, `src/test/setup.ts`, `src/App.test.tsx`, `.gitignore`

**Interfaces:**
- Produces: utilities `bg-canvas`, `bg-surface`, `bg-inset`, `text-1`, `text-2`, `text-3`, `neu-face`, `neu-raised`, `neu-raised-sm`, `neu-flush`, `neu-inset`, `rounded-card`, `rounded-inner`, plus `bg-accent`, `text-accent-text`, `text-accent-on`, `bg-accent-pill`, `bg-accent-tint`, `text-accent-light`, `text-accent-2`. Registered `@property` entries for `--elev`, `--rim-angle`, and all `--accent-*` colours. npm scripts `dev`, `build`, `preview`, `test`.

- [x] **Step 1:** `git init`. Run `npm create vite@latest . -- --template react-ts`. Then `npm i react@^19.3 react-dom@^19.3 motion @number-flow/react lucide-react @fontsource-variable/plus-jakarta-sans` and `npm i -D tailwindcss @tailwindcss/vite vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`. Remove the demo assets.
- [x] **Step 2:** Add Vitest config (`environment: 'jsdom'`, `setupFiles`, `css: false`) and the script `"test": "vitest run"`. `setup.ts` stubs `matchMedia`, `setPointerCapture`/`releasePointerCapture`, `IntersectionObserver`, `ResizeObserver`, `HTMLCanvasElement.prototype.getContext` (no-op 2D), and `document.startViewTransition = undefined`.
- [x] **Step 3:** Write `index.css`:
  - `@import "tailwindcss"` and the font import.
  - Raw tokens for `:root[data-scheme=dark]` and `:root[data-scheme=light]`, exactly as DESIGN §1.1.
  - `@theme inline` bridges for every token.
  - The face recipe (§1.2) as `@utility neu-face`.
  - The `.neu` elevation recipe (§1.3) with the four `neu-*` utilities.
  - Canvas background: `--canvas` with a vignette to `--canvas-pool` at the edges and bottom.
  - `color-scheme` per scheme and `:focus-visible` rules.
  - `::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }`
- [x] **Step 4:** Write the failing smoke test: `render(<App/>)` → `getByRole('main')`. Run `npm test` → FAIL.
- [x] **Step 5:** Render a `main` that contains one `neu-face neu-raised rounded-card` block and one `neu-inset` track. Run `npm test` (PASS) and `npm run build` (0). In `npm run dev`, set `document.documentElement.dataset.scheme` to dark, then light, and check both read as neumorphic.
- [x] **Step 6:** Commit `chore: scaffold + scheme tokens + elevation recipe`.

> Done in `73070f8`. What changed from the steps above: `npm test` runs `node scripts/vitest.mjs run`, which fixes the lowercase Windows drive-letter double-load. Vitest globals are off, so tests import `{ expect, test }` from `vitest`.

### Task 2: Colour math and token derivation ✅

**Files:** `src/theme/color.ts`, `src/theme/color.test.ts`

**Interfaces:**
- Produces:
  - `type Hex = \`#${string}\``, `type Scheme = 'dark' | 'light'`
  - `parseHex(s: string): Hex | null`, `hexToHsl(h: Hex)`, `hslToHex(hsl): Hex`, `contrastRatio(a: Hex, b: Hex): number`
  - `mixOklch(a: Hex, b: Hex, t: number): Hex`
  - `ensureContrast(fg: Hex, bg: Hex, min: number, direction: 'lighter' | 'darker'): Hex`
  - `SURFACE: Record<Scheme, Hex> = { dark: '#1d212c', light: '#e6eaf1' }`, `INSET: Record<Scheme, Hex> = { dark: '#13161f', light: '#d6dbe5' }`
  - `deriveTokens(m: Mood, scheme: Scheme): AccentTokens`, which returns the 10 variables of DESIGN §2.1. `--accent-tint` and `--accent-pill` are resolved to hex with `mixOklch` against `INSET[scheme]`, so contrast can be checked. Light scheme multiplies glow by 0.55.

- [x] **Step 1: Write the failing tests**

```ts
test('parseHex', () => {
  expect(parseHex('#ABC')).toBe('#aabbcc');
  expect(parseHex('8b5cf6')).toBeNull();
});
test('black on white = 21', () => expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1));
test('reference violet derives reference tones', () => {
  const t = deriveTokens(PRESETS[0], 'dark');
  expect(contrastRatio(t['--accent-light'] as Hex, '#c9b4fe')).toBeLessThan(1.15); // ≈ ref knob
  expect(hexToHsl(t['--accent-secondary'] as Hex).h).toBeCloseTo(199, -1);       // when unset → −55°
});
test.each([
  ['#111111', 'dark'], ['#2a0a3a', 'dark'], ['#8c6bf9', 'dark'],
  ['#ffff00', 'light'], ['#e0f2fe', 'light'], ['#8c6bf9', 'light'],
] as const)('accent text/on readable: %s in %s', (primary, scheme) => {
  const t = deriveTokens({ id: 'c', name: 'c', primary, glow: 0.5 }, scheme);
  expect(contrastRatio(t['--accent-text'] as Hex, SURFACE[scheme])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(t['--accent-on'] as Hex, t['--accent-pill'] as Hex)).toBeGreaterThanOrEqual(4.5);
});
test('light scheme softens glow', () => {
  expect(deriveTokens({ id: 'c', name: 'c', primary: '#8c6bf9', glow: 0.6 }, 'light')['--accent-glow'])
    .toBe('color-mix(in oklch, #8c6bf9 33%, transparent)');
});
```

Note: the "derived secondary" test uses a mood with `secondary` removed. If `--accent-on` cannot reach 4.5:1 on some pill, darken (dark scheme) or lighten (light scheme) `--accent-pill` in 0.03 L steps until it does.

- [x] **Step 2:** Run `npx vitest run src/theme/color.test.ts` → FAIL.
- [x] **Step 3:** Implement. OKLab/OKLCH conversions are inline (Ottosson). No colour library.
- [x] **Step 4:** Run the same command → PASS.
- [x] **Step 5:** Commit `feat(theme): colour math + scheme-aware accent tokens`.

> Done (uncommitted; the user commits). What changed from the steps above:
> - `Mood`, `PRESETS` and `DEFAULT_MOOD` were created early in `src/theme/moods.ts`, because the Task 2 tests import them. Task 3 extends that file rather than creating it.
> - `mixOklch(a, b, t, hue?)` takes an optional `'keep-a'` mode. Tint, pill and light hold the primary's hue, with ratios retuned to 22 / 78 / 52 % (DESIGN §2.1 updated). Each lands within ΔE(OKLab) 0.04 of the reference.
> - New export: `deltaEOk(a, b)`, for Task 13's fidelity check.
> - When neither label colour reaches 4.5:1, `--accent-pill` moves away from its label colour (darker under white, lighter under near-black) rather than following the scheme direction.

### Task 3: Appearance state, ThemeContext, pre-paint ✅

**Files:** `src/theme/moods.ts` (exists from Task 2; extend), `storage.ts`, `prepaint.entry.ts`, `appearanceScript.ts`, `ThemeContext.tsx`, `storage.test.ts`, `ThemeContext.test.tsx`. Modify `vite.config.ts`, `index.html`, `main.tsx`.

**Interfaces:**
- Consumes: Task 2.
- Produces:
  - `interface Mood { id: string; name: string; primary: Hex; secondary?: Hex; glow: number }`, `PRESETS` (DESIGN §2.2), `DEFAULT_MOOD`
  - `type MotionPref = 'full' | 'calm' | 'off'`
  - `interface Appearance { v: 1; mood: Mood; linkStrip: boolean; scheme: Scheme | null; motion: MotionPref }`, `STORAGE_KEY = 'amaru-room-os:appearance:v1'`
  - `loadAppearance(storage?: Storage): Appearance` (never throws) and `saveAppearance(a, storage?)`
  - `resolveScheme(pref: Scheme | null, mql: { matches: boolean }): Scheme` (`matches` = prefers light)
  - `applyAppearance(el: HTMLElement, a: Appearance, scheme: Scheme): void`, which sets `data-scheme`, `color-scheme`, and the accent vars.
  - `useTheme(): { mood; scheme: Scheme; schemePref: Scheme | null; motionPref: MotionPref; linkStrip; setMood(m); setScheme(s: Scheme); setMotionPref(p); setLinkStrip(b) }`
  - `ThemeProvider({ children, onMoodApplied?: (m: Mood) => void })`, where `onMoodApplied` fires only when `linkStrip` is true.

- [x] **Step 1: Write the failing tests**

```ts
test.each([null, '{bad', '{"v":0}', '{"v":1,"mood":{"primary":"red"}}', '{"v":1,"scheme":"blue"}'])(
  'falls back to defaults for %s', (raw) => {
    expect(loadAppearance(fakeStorage(raw))).toEqual({
      v: 1, mood: DEFAULT_MOOD, linkStrip: false, scheme: null, motion: 'full' });
  });
test('partial valid data keeps valid fields', () => { /* valid scheme 'light' + bad mood → scheme kept */ });
test('glow clamped to 0.2–0.8', ...);
test('resolveScheme: stored wins, else OS', () => {
  expect(resolveScheme(null, { matches: true })).toBe('light');
  expect(resolveScheme('dark', { matches: true })).toBe('dark');
});
test('setScheme writes data-scheme and persists', ...);
test('OS scheme change is followed only while schemePref is null', ...);
```

- [x] **Step 2:** Run `npx vitest run src/theme` → FAIL.
- [x] **Step 3:** Implement storage with per-field validation (keep the valid fields, default the rest). `ThemeProvider` applies in `useLayoutEffect` and listens to the `prefers-color-scheme` media query.
- [x] **Step 4:** Implement the `appearanceScript()` Vite plugin. In `transformIndexHtml` it bundles `prepaint.entry.ts` with `esbuild.build({ bundle: true, minify: true, format: 'iife', write: false })` and replaces `<!--appearance-script-->`.
- [x] **Step 5:** Run `npx vitest run src/theme` → PASS. Run `npm run build`, then `grep -c "amaru-room-os:appearance:v1" dist/index.html` → `1`.
- [x] **Step 6:** Commit `feat(theme): appearance (mood, scheme, motion) + pre-paint`.

> Done (uncommitted; the user commits). What changed from the steps above:
> - `esbuild` is now a dev dependency; Vite 8 bundles with Rolldown and no longer ships it.
> - `appearanceScript.ts` is Node-only: `tsconfig.node.json` type-checks it, and `tsconfig.app.json` excludes it.
> - `applyAppearance`, `resolveScheme`, `PREFERS_LIGHT_QUERY` and `DEFAULT_APPEARANCE` live in `storage.ts` (no React), so the pre-paint bundle shares them.
> - Storage is written only after a user change. A first visit stays on "follow OS" until the toggle is used.
> - `src/test/setup.ts` calls `cleanup()` in `afterEach`, because Testing Library can't register auto-cleanup with Vitest globals off.

### Task 4: Room model, reducer, scenes ✅

**Files:** `src/room/types.ts`, `initialState.ts`, `reducer.ts`, `scenes.ts`, `reducer.test.ts`, `scenes.test.ts`

**Interfaces:**
- Produces:

```ts
type Pct = number;
type WledEffect = 'solid' | 'aurora' | 'breathe' | 'chase';
type PrinterId = 'p1' | 'p2';
type PrinterStatus = 'off' | 'idle' | 'printing' | 'paused' | 'tripped';
interface Printer { id: PrinterId; name: string; status: PrinterStatus; watts: number; progress: Pct | null; history: number[] /* last 60 watts */ }
interface RoomState {
  wled: { on: boolean; brightness: Pct; effect: WledEffect; color: Hex; speed: Pct };
  desk: { on: boolean; bias: Pct };
  printers: { units: [Printer, Printer]; cutoff: { armed: boolean; limitW: number } };
  audio: { on: boolean; volume: Pct; sliderMode: 'volume' | 'speed'; lightSync: boolean; nightMode: boolean };
  activeScene: SceneId | null;
  lastChange: { source: 'user' | 'scene' | 'device'; at: number };   // drives "external jump" visuals
}
type RoomCommand =
  | { type: 'wled/setPower'; on: boolean } | { type: 'wled/setBrightness'; value: Pct }
  | { type: 'wled/nudgeBrightness'; delta: number } | { type: 'wled/setEffect'; effect: WledEffect }
  | { type: 'wled/setColor'; color: Hex } | { type: 'wled/setSpeed'; value: Pct }
  | { type: 'desk/setPower'; on: boolean } | { type: 'desk/setBias'; value: Pct }
  | { type: 'printer/setPower'; id: PrinterId; on: boolean } | { type: 'printer/setCutoff'; armed: boolean }
  | { type: 'printer/telemetry'; id: PrinterId; watts: number; status?: PrinterStatus; progress?: Pct | null }
  | { type: 'audio/setPower'; on: boolean } | { type: 'audio/setVolume'; value: Pct }
  | { type: 'audio/setSliderMode'; mode: 'volume' | 'speed' } | { type: 'audio/setLightSync'; on: boolean }
  | { type: 'audio/setNightMode'; on: boolean } | { type: 'scene/apply'; id: SceneId };
type SceneId = 'focus' | 'chill' | 'night' | 'all-off';
applyCommand(s: RoomState, c: RoomCommand, now?: number): RoomState
SCENES: Record<SceneId, { label: string; icon: string; description: string; commands: RoomCommand[] }>
sceneTargets(id: SceneId): Array<'wled' | 'desk' | 'printers' | 'audio'>   // for packet routing
```

Scene contents:
- **focus:** WLED on, 80%, solid, desk on, bias 60, volume 25.
- **chill:** WLED on, 45%, aurora, bias 30, audio on, volume 40, lightSync on.
- **night:** WLED on, 8%, breathe, desk off, nightMode on, volume 15.
- **all-off:** WLED, desk, and audio off. **Printers are never touched by a scene.**

Initial state: WLED on 72% aurora `#8c6bf9` speed 50. Desk on, bias 70. p1 printing 38% at 142W. p2 idle at 6W. Cutoff armed with limit 300. Audio on, volume 60.

- [x] **Step 1: Write the failing tests**

```ts
test('brightness clamps/rounds', () => { /* 140→100, -3→0, 41.6→42 */ });
test('brightness 0 turns strip off; >0 turns on', ...);
test('no-op returns same reference', ...);
test('telemetry appends history, capped at 60', ...);
test('armed cutoff trips printer over limit', () => { /* p2 310W → tripped, watts 0 */ });
test('arming while over limit trips immediately', ...);
test('disarming does not restore a tripped printer', ...);
test('last intent wins across rapid commands', ...);
test('scene sets activeScene and lastChange.source="scene"; manual command clears activeScene', ...);
test('all-off never touches printers', ...);
test('sceneTargets(night) = [wled, desk, audio]', ...);
```

- [x] **Step 2:** Run `npx vitest run src/room` → FAIL.
- [x] **Step 3:** Implement as a pure reducer.
- [x] **Step 4:** Run the same command → PASS.
- [x] **Step 5:** Commit `feat(room): typed state, reducer, scenes`.

> Done (uncommitted; the user commits). What changed from the steps above:
> - `types.ts` also exports `Scene`, `DeviceKey`, `SliderMode` and `ChangeSource`. `sceneTargets` returns `DeviceKey[]`.
> - A tripped printer is latched. Telemetry and disarming never clear it; only `printer/setPower` on resets it to `idle`. "Over the limit" means watts > `limitW`.
> - `wled/setPower` on at brightness 0 wakes the strip at 50.
> - Non-finite values and invalid hex colours are no-ops, returning the same reference.
> - Device telemetry keeps `activeScene`. Only user commands clear it.
> - `initialState(now?)` is a function returning a fresh object, with 30 seeded history points per printer so sparklines have a shape.

### Task 5: Transport seam and React binding ✅

**Files:** `src/room/transport.ts`, `mockTransport.ts`, `RoomProvider.tsx`, `useRoomState.ts`, `mockTransport.test.ts`, `useRoomState.test.tsx`. Modify `main.tsx`.

**Interfaces:**
- Consumes: Task 4.
- Produces:

```ts
type ConnectionStatus = 'connecting' | 'online' | 'offline';
interface RoomTransport {
  getSnapshot(): RoomState; subscribe(l: () => void): () => void;
  send(cmd: RoomCommand): void;
  getStatus(): ConnectionStatus; subscribeStatus(l: () => void): () => void;
  subscribeLeds?(cb: (rgb: Uint8Array) => void): () => void;   // Phase 2 real WLED frames; mock omits
  dispose(): void;
}
useLedFrames(): ((cb: (rgb: Uint8Array) => void) => () => void) | null
createMockTransport(opts?: { tickMs?: number; random?: () => number; initial?: RoomState }): RoomTransport
useRoomState<T>(select: (s: RoomState) => T): T
useRoomCommand(): (cmd: RoomCommand) => void
useConnection(): ConnectionStatus
```

Mock behaviour:
- `send` applies the command synchronously.
- A tick every `tickMs` (default 2000) emits telemetry: printing 120–260W with progress +1 (at 100 → idle), idle 4–9W, off 0.
- The tick sets `lastChange.source = 'device'`.

- [x] **Step 1: Write the failing tests:** send updates the snapshot and notifies once; the tick advances progress (fake timers); dispose stops timers; a selector re-renders only when its slice changes.
- [x] **Step 2:** Run `npx vitest run src/room` → FAIL.
- [x] **Step 3:** Implement. `main.tsx` creates the transport once and wires `onMoodApplied` → `send({ type: 'wled/setColor', color: mood.primary })`.
- [x] **Step 4:** Run `npm test` → PASS.
- [x] **Step 5:** Commit `feat(room): RoomTransport seam + mock + hooks`.

> Done (uncommitted; the user commits). What changed from the steps above:
> - `createMockTransport` takes one more option, `connectMs` (default 300). Status starts `connecting`, turns `online` after it, and `dispose()` sets `offline`.
> - Each tick applies both printers' telemetry as one batch and notifies once. A no-op `send` does not notify.
> - A paused printer reports the idle range (4–9W). An off or tripped printer reports 0W.
> - `RoomProvider` takes `transport` as a prop. `transport.ts` also exports `LedSubscriber`, the return type of `useLedFrames()`.
> - A `useRoomState` selector must return existing state (a slice or primitive), never a new object.

### Task 6: Motion engine ✅

**Files:** `src/motion/springs.ts`, `useMotionLevel.ts`, `frameLoop.ts`, `circularReveal.ts`, `useElevation.ts`, `useTilt.ts`, `motion.test.ts(x)`

**Interfaces:**
- Consumes: `useTheme().motionPref` (Task 3).
- Produces:
  - `springs = { snappy, soft, dial, heavy }`, `ease = { light, powerDown }` (DESIGN §6.2)
  - `type MotionLevel = 'full' | 'calm' | 'off'`, `resolveMotionLevel(pref: MotionPref, osReduced: boolean): MotionLevel`, `useMotionLevel(): MotionLevel`
  - `frameLoop.add(cb: (t: number, dt: number) => void, opts?: { fps?: number }): () => void`. It is one rAF for the whole app, paused while `document.hidden`. `useFrame(cb, { fps?, enabled? })` adds IntersectionObserver gating when given a ref.
  - `circularReveal(update: () => void, origin: { x: number; y: number }, opts: { level: MotionLevel; durationMs?: number }): Promise<void>`. It uses `document.startViewTransition` and `flushSync(update)` when the API exists and the level is `full`; otherwise it calls `update()` and relies on the `@property` cross-fade. If called while a reveal is running, it skips the running transition (`skipTransition()`) and starts the new one.
  - `useElevation(rest: number, pressed = -0.6): { ref; style }`, which drives `--elev` on pointerdown/up/cancel.
  - `useTilt(ref, { max: 3 }): void`, which sets `--tilt-x`, `--tilt-y`, `--mx`, `--my` through Motion values, only on `full` and only for `(pointer: fine)`.

- [x] **Step 1: Write the failing tests**

```ts
test.each([
  ['full', false, 'full'], ['full', true, 'calm'], ['calm', true, 'calm'],
  ['off', true, 'off'], ['off', false, 'off'], ['calm', false, 'calm'],
])('resolveMotionLevel(%s, os=%s) = %s', (p, os, out) => expect(resolveMotionLevel(p, os)).toBe(out));
test('frameLoop: single rAF for many subscribers, unsubscribes cleanly', ...); // spy on requestAnimationFrame
test('frameLoop: fps option throttles callback rate', ...);
test('frameLoop pauses when document.hidden', ...);
test('circularReveal falls back to sync update without the API', async () => {
  const update = vi.fn(); await circularReveal(update, { x: 0, y: 0 }, { level: 'full' });
  expect(update).toHaveBeenCalledOnce();
});
test('circularReveal skips running transition when re-invoked', ...); // stub startViewTransition
```

- [x] **Step 2:** Run `npx vitest run src/motion` → FAIL.
- [x] **Step 3:** Implement. The reveal animates `document.documentElement.animate({ clipPath: [...] }, { pseudoElement: '::view-transition-new(root)', duration, easing })` after `transition.ready`.
- [x] **Step 4:** Run the same command → PASS.
- [x] **Step 5:** Commit `feat(motion): levels, frame loop, reveal, elevation, tilt`.

> Done (uncommitted; the user commits). What changed from the steps above:
> - `springs` entries are Motion transition objects (`type: 'spring'`). `ease` values are CSS/WAAPI strings.
> - OS reduced motion caps Full at Calm and never raises Off.
> - `frameLoop`: the first call after `add` or after a hidden tab resumes gets `dt = 0`. The fps throttle has 8ms of slack, so 15fps lands on every 4th 60Hz frame.
> - `useFrame(cb, { fps, enabled, ref })` takes the ref in its options. It treats the element as visible until IntersectionObserver reports otherwise.
> - `circularReveal`: below Full, a call still skips any running reveal. The radius reaches the farthest viewport corner. The old snapshot scales to 0.985 and dims to 0.9 (C1). A reveal superseded before `ready` never animates.
> - `useElevation` returns a callback ref. It also releases on `pointerleave` and sets `data-pressed` while pressed, so Task 7 can add the 0.97 scale in CSS.
> - `useTilt` has no test; it is checked visually in Task 7/10.

### Task 7: UI primitives with micro-motion ✅

**Files:** `src/ui/*.tsx`, `src/ui/primitives.test.tsx`

**Interfaces:**
- Consumes: Task 6.
- Produces:
  - `Surface({ as?, depth: 'raised' | 'raised-sm' | 'flush' | 'inset', tilt?: boolean, className?, children })`
  - `IconButton({ label; icon; onPress(); repeat?; size?: 44 | 48 | 56; active? })`, with press physics C8.
  - `Toggle({ label; checked; onChange(v); hideLabel?; iconOn?; iconOff? })` with C7: squash/stretch, tint sweep, ignition. `iconOn`/`iconOff` are used by the scheme toggle.
  - `Slider({ label; value; onChange(v); icon?; min?; max?; step?; format?; disabled? })`
  - `Segmented<T>({ label; value; options; onChange; layout?: 'row' | 'grid-2x2'; layoutId })`, with a liquid pill (layoutId + scaleX stretch).
  - `StatusBadge({ tone; children; pulse? })`
  - `Num({ value; suffix?; className? })` wraps `NumberFlow`. It renders plain text when the level is `off`, and keeps an `sr-only` value for screen readers.
  - `LiveAnnouncerProvider`, `useAnnounce()`

- [x] **Step 1: Write the failing tests (semantics + motion gating)**

```tsx
test('Toggle role=switch toggles', ...);
test('Segmented arrows move selection', ...);
test('Slider exposes role=slider with name and value', ...);
test('IconButton repeat: 1 + floor((1000-400)/120) calls after 1000ms hold', ...);
test('Num renders plain text when motion level is off', ...);
test('StatusBadge pulse disabled unless level=full', ...);
```

- [x] **Step 2:** Run `npx vitest run src/ui` → FAIL.
- [x] **Step 3:** Implement per DESIGN §4.2–4.8 and §6.3 C7/C8.
- [x] **Step 4:** Run the same command → PASS.
- [x] **Step 5:** Commit `feat(ui): neumorphic primitives with micro-motion`.

> Done (uncommitted; the user commits). What changed from the steps above:
> - Every primitive also takes an optional `className`. `Surface` `as` accepts `div | section | article | li | header | aside`.
> - `IconButton`: a hold fires once, repeats every 120ms after a 400ms delay, and stops on release, cancel or leave. The click after a pointer press does not fire again. `active` renders `aria-pressed`.
> - `Toggle`: `iconOn`/`iconOff` are ReactNodes. Calm keeps the spring and a plain fade. Off is instant.
> - `Slider`: the default display and `aria-valuetext` are `${v}%`; `format` overrides both. The fill is clipped with `clip-path` (no width changes).
> - `Segmented`: options are `{ value, label, icon? }`; `T` is inferred from `value`. In `grid-2x2`, Up/Down move by a row. Home/End work and the arrows wrap.
> - `StatusBadge` sets `data-tone` and, when pulsing, `data-pulse`. `LiveAnnouncerProvider` is a single `role="status"` region debounced to 500ms; `useAnnounce` throws outside it. Task 11 must mount it.
> - Task 6 additions: `useTilt(ref, { max, enabled })` and `easeCurve` (cubic-bezier arrays for Motion).
> - Checked visually in the dark scheme at 420px, then the scratch page was deleted.

### Task 8: Light engine (LED preview + ambient spill) ✅

**Files:** `src/light/effects.ts`, `effects.test.ts`, `LedStrip.tsx`, `AmbientSpill.tsx`

**Interfaces:**
- Consumes: `frameLoop`/`useFrame`, `useMotionLevel` (Task 6), `useRoomState` (Task 5).
- Produces:
  - `renderEffect(out: Uint8ClampedArray, p: { effect: WledEffect; color: Hex; brightness: Pct; speed: Pct; on: boolean; t: number; n: number }): void`. It writes RGB for n LEDs.
  - `ambientParams(p: same, t: number): { r: number; g: number; b: number; intensity: number; hueShift: number; rimAngle: number }`
  - `<LedStrip count={60} className? />` is a canvas: beads plus an additive bloom pass. If `useLedFrames()` returns a subscriber, it draws those real frames; otherwise it calls `renderEffect`. Frame rate follows the level (full 60, calm 15, off = a single static frame).
  - `<AmbientSpill />` is a 0.5-scale canvas behind the hero card with CSS blur. It writes `--rim-angle` for chase. No React state per frame.

- [x] **Step 1: Write the failing tests**

```ts
const P = { effect: 'solid', color: '#8c6bf9', brightness: 100, speed: 50, on: true, t: 0, n: 10 } as const;
test('off → all zeros', () => { const o = new Uint8ClampedArray(30); renderEffect(o, { ...P, on: false }); expect(o.every(v => v === 0)).toBe(true); });
test('solid = colour × brightness on every LED', () => { /* brightness 50 → each channel ≈ half */ });
test('breathe is periodic and speed shortens the period', ...);
test('chase head moves forward over time', ...);
test('aurora is deterministic for the same t', ...);
test('ambientParams intensity tracks brightness and drains to 0 when off', ...);
```

- [x] **Step 2:** Run `npx vitest run src/light` → FAIL.
- [x] **Step 3:** Implement. Effect maths are pure functions of `t`, so Phase 2 can swap in real `lv` frames.
- [x] **Step 4:** Run the same command → PASS.
- [x] **Step 5:** Commit `feat(light): LED effect maths, strip preview, ambient spill`.

Done (uncommitted): 10 light tests (6 effect maths + 4 component); full suite 12 files / 136 passed; build 0.

### Task 9: Hero Rotary Dial

**Files:** `src/features/dial/dialMath.ts`, `dialMath.test.ts`, `RotaryDial.tsx`, `RotaryDial.test.tsx`, `CometTrail.tsx`, `HeroDialCard.tsx`

**Interfaces:**
- Consumes: Tasks 5–8.
- Produces:
  - `START_DEG = 135`, `SWEEP_DEG = 270`, `valueToAngle(v)` (0–360), `pointToAngle(cx, cy, x, y)`, `angleToValue(deg): number | null` (null inside the gap), `dragStep(prev, deg)` (rejects jumps > 50 by clamping toward the end nearest `prev`), `arcPath(cx, cy, r, from, to)`, `clampInertiaTarget(v)`
  - `RotaryDial({ value; onChange(v); onCommit(v); label; dimmed?; externalJumpKey?: number })`. A change of `externalJumpKey` triggers the crest + sweep (C6).
  - `HeroDialCard()` wires the dial to `wled`. It bumps `externalJumpKey` when `lastChange.source !== 'user'`, and mounts `AmbientSpill` behind itself.

- [ ] **Step 1: Write the failing tests**

```ts
test('endpoints', () => { expect(valueToAngle(0)).toBe(135); expect(valueToAngle(100)).toBe(45); expect(angleToValue(270)).toBe(50); });
test('gap returns null', () => expect(angleToValue(90)).toBeNull());
test('drag past end clamps, never wraps', () => {
  expect(dragStep(98, 50)).toBe(100); expect(dragStep(98, 100)).toBe(100);
  expect(dragStep(98, 140)).toBe(100); expect(dragStep(2, 40)).toBe(0);
});
```

```tsx
test('keys: arrows ±1, PageUp +10, Home/End', ...);
test('wheel shift deltaY -100 → +5 once and preventDefault', ...);
test('drag commits throttled ≤1/50ms + one on release', ...);
test('flick inertia never leaves 0..100', ...);          // simulate fast pointer moves then up; final value within range
test('externalJumpKey change shows crest only when level=full', ...);
```

- [ ] **Step 2:** Run `npx vitest run src/features/dial` → FAIL.
- [ ] **Step 3:** Implement the math.
- [ ] **Step 4:** Implement `RotaryDial`:
  - The six SVG layers from DESIGN §4.1.
  - Pointer handlers on the `<svg>`, with a native non-passive wheel listener.
  - Inertia via Motion `animate(mv, …, { type: 'inertia', power: 0.35, timeConstant: 260, min: 0, max: 100, bounceStiffness: 400, bounceDamping: 30 })` when release velocity > 120°/s.
  - `CometTrail` only on `full`.
  - Ignition on mount (C3 step 3).
  - Power down/up (C6).
- [ ] **Step 5:** Run the same command → PASS.
- [ ] **Step 6:** Commit `feat(dial): rotary dial with inertia, trail, crest, ignition`.

### Task 10: Device cards

**Files:** `src/features/devices/*.tsx`, `devices.test.tsx`

**Interfaces:**
- Consumes: Tasks 5–8.
- Produces:
  - `DeviceCard({ id: 'wled' | 'desk' | 'printers' | 'audio'; icon; title; subtitle; active; action?; children?; variant: 'compact' | 'expanded'; lightCone?: boolean })`. Its `layoutId={id}` is used for the shared morph, and `data-device={id}` is the packet target.
  - `Sparkline({ values: number[]; max: number })`, `Spectrum({ volume: Pct; on: boolean })`
  - Each card takes `{ variant }`.

Card contents (compact; `+` = expanded only):
- **WledCard:** power, subtitle, 2×2 effects, `LedStrip`. + colour swatches, "Use mood colour", speed slider.
- **DeskCard:** master toggle, bias slider (disabled when off), and a light cone when on.
- **PrintersCard:** two inset rows (name, badge, `Num` watts, `Sparkline`), safety cutoff toggle "Trips at 300 W", and the trip choreography C11. + per-printer power and progress bar with shimmer.
- **AudioCard:** power, Volume/FX-speed segmented driving one slider, a `Spectrum`, and chips for "Light sync" and "Night".

- [ ] **Step 1: Write the failing tests:** an effect pill dispatches; bias is disabled when the desk is off; a tripped printer shows the "Tripped" text; the audio slider follows `sliderMode`; the trip shake runs only on `full` (assert `data-anim="trip"` toggles).
- [ ] **Step 2:** Run `npx vitest run src/features/devices` → FAIL.
- [ ] **Step 3:** Implement per DESIGN §4.6 and §6.3 C7, C11, C12.
- [ ] **Step 4:** Run the same command → PASS.
- [ ] **Step 5:** Commit `feat(devices): cards with telemetry, spectrum, trip choreography`.

### Task 11: Shell, liquid nav, boot sequence, scene cascade

**Files:** `src/shell/*`, `src/features/scenes/*`, `src/views/*`, `shell.test.tsx`, `greeting.test.ts`, `cascade.test.tsx`. Modify `App.tsx`.

**Interfaces:**
- Consumes: all previous tasks.
- Produces:
  - `type Route = 'home' | 'devices' | 'scenes' | 'settings'` (this is the nav order), `useHashRoute(): [Route, (r) => void]` (unknown → home), `routeIndex(r): number`
  - `useFaultCount(): number`: printers with status `tripped`, read through `useRoomState`. `NavDock` shows a `--danger` fault dot on Devices when the count is above 0 and renames it "Devices, N fault(s)".
  - `greetingFor(d: Date)` with boundaries 05/12/17/22
  - `useBoot(): { phase: 'idle' | 'extrude' | 'ignite' | 'done' }`, which runs once per page load and resolves to `done` immediately on `off`.
  - `SplitText({ text; stagger?: 18 })`
  - `useSceneCascade(): (id: SceneId, from: DOMRect) => void`. It sends the scene commands, then on `full` it emits packets to `[data-device]` targets from `sceneTargets`. A pointerdown on a target card cancels that card's packet.
  - `PacketOverlay` (fixed SVG layer, `pointer-events:none`), `NavDock` with `GooFilter`, `SceneStrip({ orientation })`, `AppShell`

Layout per DESIGN §5. One nav element in the DOM, presentation switched by CSS. The dial lives in the sticky column at ≥1024 (all routes) and inside `HomeView` below that, gated by `useMediaQuery('(min-width: 64rem)')`, so only one dial is ever in the DOM. Route views use `AnimatePresence mode="popLayout"` with direction from `routeIndex`. The Home → Devices card morph uses `layoutId`.

- [ ] **Step 1: Write the failing tests**

```ts
test.each([[4,'Late night'],[5,'Good morning'],[12,'Good afternoon'],[17,'Good evening'],[22,'Late night']])(
  'greeting %i', (h, g) => expect(greetingFor(new Date(2026,0,1,h))).toBe(g));
```

```tsx
test('nav: four links in order Home, Devices, Scenes, Settings; aria-current moves', ...);
test('nav: Devices shows a fault dot and "Devices, 1 fault" when a printer trips', ...);
test('#/bogus → home', ...);
test('only one slider named "WLED brightness" at desktop width', ...);
test('scene applies state immediately even while packets animate', ...);   // state asserted before timers advance
test('pointerdown on target card cancels its packet', ...);
test('boot resolves to done immediately when level=off', ...);
```

- [ ] **Step 2:** Run `npx vitest run src/shell src/features/scenes` → FAIL.
- [ ] **Step 3:** Implement C3 (boot), C9 (liquid nav and route transitions), and C10 (cascade). State is applied immediately; the packets are visual only.
- [ ] **Step 4:** Run `npm test` → PASS. Check 390 and 1440 by eye in `npm run dev`.
- [ ] **Step 5:** Commit `feat(shell): bento deck, liquid nav, boot, scene cascade`.

### Task 12: Settings: appearance, mood engine, motion intensity

**Files:** `src/features/settings/*`, `settings.test.tsx`

**Interfaces:**
- Consumes: `useTheme`, `circularReveal`, `PRESETS`, colour helpers, primitives.
- Produces: `SettingsView()`

Sections, top to bottom:
1. **Appearance:**
   - A **"Light mode"** `Toggle` with sun/moon icons. It calls `circularReveal(() => setScheme(next), toggleCentre, { level })` (C1).
   - A **"Motion"** `Segmented` with Full / Calm / Off, and the helper "Your system asks for reduced motion, so Full acts as Calm." shown only when the OS reduces motion.
2. **Mood:** five preset tiles with mini arc previews (C13). Tapping one runs `circularReveal` from the tile centre (C2).
3. **Custom colour:**
   - Swatch, native colour input, and hex field. Validate on blur with the error "Use a hex colour like #8C6BF9".
   - H/S/L sliders and a Glow slider (20–80).
   - An optional secondary colour.
   - Changes persist after a 250ms debounce.
   - "Reset to Obsidian Violet".
4. **Strip:** a "Match WLED strip to mood" toggle with the helper "Sends the mood colour to your light strip when you change it."
5. **About:** "Phase 1 · simulated devices" and the connection status.

- [ ] **Step 1: Write the failing tests:**
  - The Light mode toggle sets `data-scheme=light` and persists.
  - Toggling twice quickly ends on the last intent.
  - The Motion segment persists and the OS-reduced helper appears only when the media query matches.
  - Cyber Cyan applies and persists.
  - Invalid hex shows the error and keeps the last good colour.
  - A hue change yields `mood.id === 'custom'`.
  - `linkStrip` on + a preset → `wled.color` changes.
- [ ] **Step 2:** Run `npx vitest run src/features/settings` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(settings): light/dark toggle, motion intensity, mood engine`.

### Task 13: Fidelity, performance, and verification

**Files:** `docs/verification/*`, plus fixes anywhere.

- [ ] **Step 1: Reference fidelity pass.** At 390×844, dark, Obsidian Violet, screenshot Home. Run `python scripts/fidelity.py <screenshot>` (already in the repo; it uses the same 3×3 sampling that produced DESIGN §1) at the DESIGN §1 sample points. Each sampled point must be within **ΔE(OKLab) ≤ 0.04** of the reference value. Tune tokens in `index.css` only, never in components, and record before/after values in `docs/verification/fidelity.md`.
- [ ] **Step 2:** `grep -rn "requestAnimationFrame" src | grep -v src/motion/frameLoop.ts` returns nothing.
- [ ] **Step 3:** Run the Impeccable detector `impeccable detect --json` over `src/`, then fix or justify each finding.
- [ ] **Step 4:** Run the Playwright MCP checklist below and save screenshots to `docs/verification/`.
- [ ] **Step 5:** Commit `chore: fidelity + perf verification`.

---

## Playwright MCP Verification Checklist

Run against `npm run dev` (`http://localhost:5173`). Each line is pass/fail.

### A. Mobile 390 × 844 (dark)

- [ ] A1 Home screenshot `mobile-home-dark.png` beside the reference. The structure and lighting read the same: canvas equals the face colour, pooled gap shadows, top rim, top-left bevel, white-hot arc core, lavender knobs, tinted ON tracks, and the dock active well.
- [ ] A2 `scrollWidth <= 390`.
- [ ] A3 Dial drag: `aria-valuenow` rises, and dragging into the gap gives 100, not 0. `window.scrollY` is unchanged.
- [ ] A4 Flick the dial fast toward the end and release. The value settles at ≤ 100 after the bounce.
- [ ] A5 `+` ×3 → +15. Holding `+` for 1s repeats.
- [ ] A6 WLED card: "Chase" updates the subtitle, the LED preview runs, and the hero card rim shows an orbiting highlight. Power off: the spill drains and the arc retracts.
- [ ] A7 Printers: wait 2.5s and the watts and progress roll. Arm the cutoff with a forced 310W telemetry (`browser_evaluate` on the dev hook `window.__room.send(...)`, exposed only in dev). The card shakes and shows "Tripped".
- [ ] A8 Scene "Night": packets fly to WLED, Desk and Audio cards, the dial crests to 8%, and "Scene applied: Night" is announced.
- [ ] A9 Dock: the liquid indicator travels, the hash updates, and `aria-current` moves. Route transitions slide in the correct direction.
- [ ] A10 Target sizes: every control ≥ 24×24; dock, dial buttons and toggles ≥ 44×44.

### B. Desktop 1440 × 900

- [ ] B1 Screenshot `desktop-home-dark.png`. Rail, sticky dial column and 2×2 grid are present; the deck is ≤ 1200 wide and centred.
- [ ] B2 Scroll by 600px and the dial card's top stays at 32px.
- [ ] B3 `#/settings`: the dial column persists, and there is exactly one slider named "WLED brightness".
- [ ] B4 Wheel `deltaY -120` ×5 → +5. With Shift → +25. The page does not scroll.
- [ ] B5 Keyboard tab order follows visual order with visible focus (`desktop-focus.png`). Dial keys behave per spec.
- [ ] B6 Card tilt and sheen follow the pointer (Full only).
- [ ] B7 Mid-cascade input: start the "Focus" scene and click the Desk toggle within 200ms. The final desk state equals the click.

### C. Light / Dark

- [ ] C1 Settings → Light mode: the circular reveal starts at the toggle (screenshot mid-transition at about 300ms). The result is `data-scheme="light"`. Screenshots `mobile-home-light.png` and `desktop-home-light.png`.
- [ ] C2 Light mode contrast: `browser_evaluate` computes the contrast of `--text-3` and `--accent-text` on `--surface` and both are ≥ 4.5.
- [ ] C3 Reload in light mode: no dark flash (screenshot right after navigate).
- [ ] C4 Toggle the scheme 4× rapidly. It ends in the expected scheme and no `::view-transition` pseudo-elements remain.
- [ ] C5 Clear storage and `browser_emulate_media colorScheme: light`. First load is light.

### D. Motion and performance

- [ ] D1 `browser_emulate_media reducedMotion: reduce` with Motion = Full: no tilt, no packets, the spill is static, and the helper text is shown.
- [ ] D2 Motion = Off: NumberFlow renders plain text, and scheme and mood switch instantly.
- [ ] D3 `PerformanceObserver({ type: 'long-animation-frame', buffered: true })` during 5s of dial dragging plus an Aurora effect: zero entries over 100ms.
- [ ] D4 Hidden tab (`document.dispatchEvent(new Event('visibilitychange'))` with a `hidden` override): the frame loop callback count stops increasing.
- [ ] D5 Console shows zero errors and warnings on all routes. Network requests are same-origin only.
- [ ] D6 Corrupt storage (`localStorage.setItem('amaru-room-os:appearance:v1','{oops')`) plus a reload: defaults load and there are no errors.
- [ ] D7 At 320px and at landscape 844×390: no horizontal scroll and the dock is usable.

---

## Self-review notes

- Coverage: dial (T9), cards (T10), mood engine + light/dark + motion intensity (T2, T3, T12), responsive deck (T11), transport seam (T5), heavy motion C1–C13 (T6–T12), reference fidelity (T13 step 1), Playwright checklist (T13).
- `window.__room` is a dev-only hook (`import.meta.env.DEV`) for A7. It is stripped from production builds.
- `@number-flow/react` and React 19.3 were checked against current docs (number-flow.barvian.me; react.dev blog 2026-09-09).
