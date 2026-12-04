# Amaru Room OS — Design Spec

Status: **Draft v2 for review** · Phase 1 (UI only, simulated devices) · Reference: `design-refs/obsidian-home.jpeg`

Changes in v2:
- Tokens re-derived from **pixel samples** of the reference (§1).
- **Light / Dark scheme** toggle (§2.4).
- **Motion system** rewritten for heavy, choreographed animation (§6).
- **Motion intensity** setting (§6.1).

---

## 0. Product context (stands in for PRODUCT.md)

| | |
|---|---|
| **What** | A personal control surface for one bedroom: WLED strip, desk/PC setup, two 3D printers, room audio. |
| **Who** | One owner (Amaru), on a phone (in bed, at the printer) and a desktop browser (at the desk). |
| **Mode** | *Operate*, with an **expressive motion layer**. The owner asked for heavy, complex animation, so motion is a first-class feature. It must never slow an input. Every animation is interruptible and every control works mid-animation. |
| **Tone** | Calm, tactile, nocturnal. Machined objects lit by one soft emissive accent; the room's own light spills onto the UI. |
| **Non-goals (Phase 1)** | Multi-room, users/auth, real network I/O. |

Assumptions (inferred, not interviewed): single user; English; no i18n; no PWA install in Phase 1.

---

## 1. Lighting model (sampled from the reference)

Sampled with Pillow at 511×1023 (3×3 averages). The values below are the measured ground truth for dark mode.

| Sample | Measured | Reading |
|---|---|---|
| Canvas beside the cards | `#1C202B` | The canvas is almost the **same colour as the card face**, which is classic neumorphism. Depth comes only from shadow and rim. |
| Canvas in 14px gaps between cards | `#0F1219` → `#0B0E15` at the edge | Not the canvas colour but **pooled drop shadow** from the cards. |
| Card face, centre | `#1D212C` | |
| Card face, top band | `#252935` | The face is lighter toward the top. |
| Card face, top-left corner | `#353B4B` | A broad soft **bevel catchlight** in the top-left corner. |
| Card face, bottom-right | `#171A23` | |
| Card top edge, 1px | `#3E424D` | A crisp **rim catchlight**. |
| Slider track (unfilled) | `#13161F` | Recessed. |
| Dial groove | `#141622` | Recessed. |
| Toggle track when ON | `#211E46` | **Inset tinted by the accent**: the LED light leaks into the channel. |
| Dock active well | `#1F2037` | Same tint effect. |
| Accent: thumb / slider fill / name text | `#8C6BF9` / `#9D7AF6` / `#9B7EEB` | Primary violet. |
| Accent: toggle knob / knob highlight | `#C9B4FE` / `#E5E0F9` | **Light accent**: knobs are lavender, not primary. |
| Accent: arc core | `#F0ECFD` → `#D5C7FB` | **White-hot core** wrapped in violet glow. |
| Active segmented pill | `#7960B9` | Muted primary (pill is a translucent fill over the inset). |
| Status dot "Cooling Active" | `#60C8FA` | Secondary: sky cyan. |
| Status dot "All Secure" | `#58F3D3` | Success: mint. |
| Dock face | `#1B1D29` | |

Hue family: everything neutral sits at **hue ≈ 225°** (cool blue-slate), low chroma. Never use warm or pure greys.

### 1.1 Surface tokens (per scheme)

Defined as raw vars per `[data-scheme]` and bridged to Tailwind with `@theme inline`.

| Token | Dark | Light | Use |
|---|---|---|---|
| `--canvas` | `#1C202B` | `#E4E8F0` | Page background |
| `--canvas-pool` | `#0F1219` | `#CDD3DF` | Vignette at page edges and bottom |
| `--surface` | `#1D212C` | `#E6EAF1` | Card face (centre) |
| `--surface-hi` | `#252935` | `#F3F5F9` | Face gradient top |
| `--surface-bevel` | `#353B4B` | `#FFFFFF` | Top-left bevel catchlight |
| `--surface-lo` | `#171A23` | `#D9DEE8` | Face gradient bottom-right |
| `--rim` | `rgb(255 255 255 / 0.13)` | `rgb(255 255 255 / 0.95)` | 1px top/left inner edge |
| `--inset` | `#13161F` | `#D6DBE5` | Tracks, groove, wells |
| `--shade` | `rgb(4 6 11 / 0.78)` | `rgb(140 152 178 / 0.55)` | Dark drop (down-right) |
| `--shine` | `rgb(52 58 76 / 0.35)` | `rgb(255 255 255 / 0.92)` | Light drop (up-left) |
| `--hairline` | `rgb(255 255 255 / 0.06)` | `rgb(30 40 70 / 0.08)` | Dividers, dial ticks |
| `--text-1` | `#ECEEF4` | `#1C2030` | Primary text |
| `--text-2` | `#A4A9BA` | `#475066` | Secondary |
| `--text-3` | `#8A90A2` | `#5E6579` | Tertiary floor (≥ 4.5:1 on surface) |

### 1.2 Face recipe

Every raised surface paints three layers, in this order:

```css
background:
  radial-gradient(120% 90% at 0% 0%, color-mix(in oklch, var(--surface-bevel) 55%, transparent) 0%, transparent 38%),
  linear-gradient(160deg, var(--surface-hi) 0%, var(--surface) 42%, var(--surface-lo) 100%);
```

### 1.3 Elevation (one continuous variable)

Elevation is a registered number `--elev` (`@property --elev { syntax: '<number>'; inherits: false; initial-value: 1 }`). It runs from **−1 (inset)** through **0 (flush with canvas)** to **+1 (raised)**, and up to +1.4 when lifted. Both outer and inset layers are always declared, with alpha and offset scaled by `--elev`. This lets **raised ⇄ pressed ⇄ inset morph continuously** (a plain `box-shadow` cannot interpolate between `inset` and outer layers).

```css
.neu {
  --up: max(var(--elev), 0);          /* 0..1.4 */
  --down: max(calc(var(--elev) * -1), 0); /* 0..1 */
  box-shadow:
    calc(-8px * var(--up)) calc(-8px * var(--up)) calc(18px * var(--up)) var(--shine),
    calc(10px * var(--up)) calc(14px * var(--up)) calc(28px * var(--up)) var(--shade),
    inset 0 calc(1px * var(--up)) 0 var(--rim),
    inset calc(1px * var(--up)) 0 0 var(--rim),
    inset calc(5px * var(--down)) calc(5px * var(--down)) calc(10px * var(--down)) var(--shade),
    inset calc(-3px * var(--down)) calc(-3px * var(--down)) calc(8px * var(--down)) var(--shine);
  transition: --elev 220ms cubic-bezier(.2,.8,.2,1);
}
```

Presets (Tailwind `@utility`): `neu-raised` (elev 1), `neu-raised-sm` (elev 0.55, for buttons, thumbs, dock), `neu-flush` (0), `neu-inset` (−1, and the background switches to `--inset`).

Rule: never put raised on raised without an inset or flush layer between them.

### 1.4 Radii and spacing

| Token | Value | Use |
|---|---|---|
| `--radius-card` | `30px` | Device cards, hero card, dock (ref ≈ 30px at 390w) |
| `--radius-inner` | `18px` | Wells, segmented |
| pill | `9999px` | Tracks, toggles |
| Round buttons | `56px` hero · `48px` bell · `44px` card | |

4pt scale. Gutter **16px** on mobile and **32px** on desktop. Card padding **18px** / **22px**. Grid gap **16px** / **20px** (ref gap ≈ 22px at 511w → 16px at 390w).

---

## 2. Colour: mood engine and scheme

### 2.1 Runtime accent variables (the only accent source)

`ThemeContext` writes these on `<html>` from `deriveTokens(mood, scheme)`. Components never use a raw accent hex.

| Variable | Derivation | Matches ref |
|---|---|---|
| `--accent-primary` | mood.primary | `#8C6BF9` thumb, slider fill |
| `--accent-light` | OKLCH mix primary → white 52%, primary hue held | `#C9B4FE` toggle knob |
| `--accent-hot` | OKLCH mix primary → white 88% | `#F0ECFD` arc core |
| `--accent-secondary` | mood.secondary, else primary hue −55° (ref: violet 254° → sky 199°) | `#60C8FA` status |
| `--accent-glow` | `color-mix(in oklch, primary {glow×100}%, transparent)` | arc and knob halo |
| `--accent-tint` | OKLCH mix primary 22% into `--inset`, primary hue held | `#211E46` ON track, `#1F2037` dock well |
| `--accent-pill` | OKLCH mix primary 78% into `--inset`, primary hue held | `#7960B9` active segment |
| `--accent-text` | primary, lightness moved until ≥ 4.5:1 on `--surface` (lighter in dark, darker in light) | `#9B7EEB` name |
| `--accent-on` | `#0B0B10` or `#FFFFFF`, whichever has more contrast on `--accent-pill` | segment label |

"Primary hue held" means only lightness and chroma are interpolated in OKLCH; the hue stays the primary's. An accent lighting a neutral surface keeps its own hue. Plain `color-mix(in oklch)` drifts toward the inset's blue, which the reference does not show. These ratios measure ΔE(OKLab) ≤ 0.04 against the sampled tones (tint 0.037, pill 0.035, light 0.018). `deriveTokens()` resolves all of them to hex, so CSS never re-mixes them.
| `--accent-soft` | `color-mix(in oklch, primary 14%, transparent)` | hover wash |

Tailwind bridge: `@theme inline { --color-accent: var(--accent-primary); --color-accent-light: var(--accent-light); … }` for every variable above.

### 2.2 Presets

| id | Name | primary | secondary | glow |
|---|---|---|---|---|
| `obsidian-violet` | Obsidian Violet *(default, ref)* | `#8C6BF9` | `#60C8FA` | 0.60 |
| `cyber-cyan` | Cyber Cyan | `#22D3EE` | `#F472B6` | 0.55 |
| `warm-amber` | Warm Amber / Night | `#F59E0B` | `#FB7185` | 0.32 |
| `emerald-focus` | Emerald Focus | `#10B981` | `#38BDF8` | 0.45 |
| `crimson-synth` | Crimson Synth | `#F43F5E` | `#A855F7` | 0.50 |

Custom mood: native colour input, a hex field (16px font), Hue/Saturation/Lightness sliders, Glow strength (0.2–0.8), and an optional secondary colour.

### 2.3 Semantic colours (mood-independent)

| Role | Dark | Light |
|---|---|---|
| success | `#58F3D3` (ref mint) | `#0E9F83` |
| warning | `#FBBF24` | `#B45309` |
| danger | `#F87171` | `#C2283B` |

Status always pairs colour with text or an icon.

### 2.4 Light / Dark scheme

- The scheme lives on `<html data-scheme="dark|light">` and selects the §1.1 tokens.
- **Settings → Appearance → "Light mode"** is a Toggle: off = dark, the default.
- On first visit with nothing stored, the app follows `prefers-color-scheme`. After the first toggle the choice is stored and wins.
- Light mode is the same lighting model with a white rim and blue-grey shade. Glow strength is multiplied by **0.55**, since emission reads weaker on light surfaces, and `--accent-text` is darkened for contrast. Light mode reads as **frosted porcelain**: LEDs still glow, just softer.
- The switch animation is a **circular reveal** from the toggle's centre. See §6.3, choreography C1.
- The `color-scheme` property is set to match, so native controls such as the colour input and scrollbars follow.

### 2.5 Persistence

Key `amaru-room-os:appearance:v1` → `{ v: 1, mood: Mood, linkStrip: boolean, scheme: 'dark'|'light'|null, motion: 'full'|'calm'|'off' }`. Invalid data falls back to defaults (`obsidian-violet`, `linkStrip:false`, `scheme:null` = follow OS, `motion:'full'`). An inline pre-paint script in `index.html` applies `data-scheme` and the accent variables before first paint. It is built from the same TS source (a Vite plugin) so the two cannot drift.

---

## 3. Typography

**Plus Jakarta Sans Variable**, self-hosted (`@fontsource-variable/plus-jakarta-sans`). The reference's geometric sans is a near match. `tabular-nums` on every changing value; all numerals animate via NumberFlow (§6).

| Role | Size / line | Weight | Tracking | Example |
|---|---|---|---|---|
| `eyebrow` | 11 / 16 | 600 | 0.28em upper | `— AMARU ROOM OS` (accent dash 20×3, `--accent-primary`) |
| `display` | 30 / 36 (lg 36 / 42) | 650 | −0.01em | "Good evening, **Amaru**" (name `--accent-text`) |
| `dial-value` | 56 / 56 (lg 64) | 600 | −0.02em | `72%` (unit 0.45em, superscript like ref °C) |
| `title` | 17 / 24 | 600 | 0 | "WLED Strip" |
| `body` | 15 / 22 | 500 | 0 | "Aurora · 72%" |
| `label` | 13 / 18 | 500 | 0.01em | Pills, slider % |
| `caption` | 12 / 16 | 500 | 0.02em | Dock labels, printer state |

---

## 4. Component specs

### 4.1 Hero Rotary Dial (master WLED brightness)

Geometry: SVG `viewBox 0 0 320 320`. The sweep is **270°**, from 135° clockwise to 405°, with the gap at the bottom.

Layers, from outside in, matching the reference:
1. **Outer groove** (r 150, stroke 16) in `--inset`, with an SVG inner-shadow filter. A faint unlit arc shows the full track.
2. **Arc glow** (r 150, stroke 12, `--accent-primary`, `feGaussianBlur` 7, opacity 0.85 × glow).
3. **Arc core** (r 150, stroke 4, round caps). Gradient along the sweep from `--accent-light` at the start to `--accent-hot` near the thumb. This is the ref's white-hot core.
4. **Thumb bead**: a 24px `neu-raised-sm` disc with a 3px `--accent-primary` ring and a `--accent-glow` halo (24px blur).
5. **Tick ring** (r 124): 72 ticks in `--hairline`, a major tick every 9th. Ticks inside the lit sweep take `--accent-light` at 30%. Ticks within ±12° of the thumb brighten by proximity.
6. **Inner disc** (r 106): `neu-raised` plus a 1.5px rim stroke of `--accent-primary` at 45%. It holds the value (NumberFlow), the current effect icon, and the label.

Below the dial: "WLED Strip ⌄" and a status line ("● Aurora · on", dot `--accent-secondary`). Side buttons (56px, `neu-raised-sm`): Effect at left top. `+`, `−`, and Power at right, matching the ref column.

Interaction:
- **Drag:** `touch-action:none` and pointer capture. Angle maps to value. No wrap through the gap: it clamps at 0 or 100.
- **Flick:** on release with angular velocity > 120°/s, the value coasts with **inertia** (Motion `inertia`, power 0.35, timeConstant 260), clamped with a bounce of stiffness 400 and damping 30.
- **Wheel on hover:** an event with `|deltaY| ≥ 40` is one notch; smaller trackpad deltas accumulate to 40. Notch = ±1, Shift = ±5. A non-passive listener stops page scroll only over the dial.
- **`+`/`−`:** ±5, with hold-to-repeat (400ms delay, then every 120ms).
- **Keyboard:** `role="slider"`, arrows ±1, PageUp/PageDown ±10, Home/End.
- **Haptics:** `navigator.vibrate(4)` on each 10% detent where supported, Full motion only.
- **Commit:** throttled to one per 50ms during drag, plus one on release.

### 4.2 Toggle (matches ref)

Track 54×30 in `--inset` with `neu-inset`. When ON, the track fill animates to `--accent-tint`. Knob 24px. OFF: `--surface-hi` + `neu-raised-sm`. ON: radial `--accent-hot` → `--accent-light` + 18px `--accent-glow` halo. It is `<button role="switch" aria-checked>` with a 44×44 hit area.

### 4.3 Slider

Track 8px `neu-inset`. Fill gradient `--accent-primary` → `color-mix(primary, light 30%)`, with a half-strength glow. Thumb 20px `neu-raised-sm` with a 2px accent ring. Native `<input type=range>` underneath, so keyboard and screen readers work for free. Value via NumberFlow.

### 4.4 Segmented / pills

Well in `--inset` with `neu-inset`. The active pill is `--accent-pill` with `--accent-on` text and a soft glow. WLED effects in the compact card use a **2×2** grid.

### 4.5 Round icon button

`neu-raised-sm`. On press `--elev` morphs 0.55 → −0.6 (button sinks into the slab), with scale 0.97. Focus ring: 2px `--accent-text`, 3px offset.

### 4.6 Device card

`neu-raised`, `--radius-card`, face recipe. Icon well: 52px `neu-inset` circle. When the device is on, the icon takes `--accent-light` with a glow, and for lights an **emitted light cone** spills below the icon (the ref's lamp). Primary control at top-right. All cards in a row share height.

### 4.7 Navigation

- **Mobile dock:** a floating `neu-raised` pill with 16px insets and bottom offset `max(16px, env(safe-area-inset-bottom))`, height 78. The active item sits in a 54px `--accent-tint` inset well (matches ref `#1F2037`), with the icon in `--accent-primary` + glow and a 4px dot below.
- **Desktop rail (≥1024):** 76px wide, sticky. Icons with tooltips, and the same active treatment.
- **Routes:** `#/`, `#/devices`, `#/scenes`, `#/settings`, in the order Home, Devices, Scenes, Settings (matches the reference dock). Icons (lucide): `House`, `MonitorSmartphone`, `Sparkles`, `Settings`. Labels are always visible.
- **Fault dot:** while any printer is tripped, the Devices item shows a 6px `--danger` dot at the icon's top-right, and its accessible name becomes "Devices, 1 fault" ("N faults" for more). The dot is not the only signal: the Devices view and the Home subline also name the fault (§7, §8).

### 4.8 Status badge

8px dot plus caption. Tones: live (`--accent-secondary`), ok (success), warn, fault (danger), muted.

### 4.9 LED strip preview (new)

A `<canvas>` showing 60 simulated LEDs as 6px rounded beads, each with an additive bloom pass. It renders the current effect, colour, brightness, and speed live. It appears in the WLED card (inset well, full width) and drives the ambient spill (§6.3, C4). In Phase 2 it switches to real frames from the hub (WLED `{"lv":true}` stream).

---

## 5. Layout

| Range | Layout |
|---|---|
| `< 768px` | Single column. Header → hero dial card → quick-scene chips (scroll-snap) → 2×2 device grid → floating dock. |
| `768–1023px` | Same as mobile, centred at max-width 640, gutter 24. |
| `≥ 1024px` | **Bento command deck**, max-width **1200**, `grid-template-columns: 76px 380px 1fr`, gap 20. Col 1 is the rail. Col 2 is **sticky** (`top:32px`) with the dial card and a vertical scene list. Col 3 holds the header and the 2×2 grid. Non-Home routes replace col 3 only. |

Use `min-h-dvh`. There must be no horizontal scroll at 320px.

---

## 6. Motion system

Library: **Motion** (`motion`, imported from `motion/react`) for springs, gestures, inertia, layout and `layoutId`. **NumberFlow** (`@number-flow/react`) for every animated number. Native **View Transitions API** for whole-page recolours (scheme and mood). Plain **canvas 2D** for LED and ambient light. No GSAP.

Division of labour (do not mix within one element):
- **Motion** handles component state, gestures, layout and shared-element morphs.
- **View Transitions** handle *only* full-document recolours (C1, C2).
- **CSS `@property`** handles shadow and elevation, plus continuous colour variables.
- **Canvas** handles per-frame light simulation (C4, C5).

### 6.1 Motion intensity (Settings → Appearance)

| Level | What runs |
|---|---|
| **Full** (default) | Everything in §6.3. |
| **Calm** | No ambient loops (C4 spill static, LED preview at 15fps), no tilt, no packets, no comet trail, no haptics. Springs and short fades stay. |
| **Off** | Instant state changes; NumberFlow off; LED preview shows a static frame. |

`prefers-reduced-motion: reduce` caps the level at **Calm**. The user can lower it further but not raise it above Calm.

### 6.2 Tokens

| Token | Value | Use |
|---|---|---|
| `snappy` | spring 520 / 34 | Knobs, pills, dock indicator |
| `soft` | spring 260 / 28 | Cards, views |
| `dial` | spring 300 / 30, mass 0.8 | Dial follow |
| `heavy` | spring 140 / 22, mass 1.4 | Boot extrusion, scene packets |
| `ease-light` | `cubic-bezier(.2,.8,.2,1)` | Glow and colour |
| `ease-power-down` | `cubic-bezier(.6,0,.9,.4)` | Glow drain |

### 6.3 Choreographies

Each entry lists trigger, sequence, and what it becomes under Calm (C) or Off (O).

**C1: Scheme reveal (light ⇄ dark).** Trigger: the Light mode toggle. `document.startViewTransition()` flips `data-scheme` inside `flushSync`. `::view-transition-new(root)` animates `clip-path: circle(0 at x y)` → `circle(hypot(vw,vh) at x y)` over 700ms `ease-light`, from the toggle's centre. The old snapshot scales to 0.985 and dims by 10%. While the transition runs, the toggle knob morphs sun ⇄ moon (rotate 180°, crater mask). Fallback when the API is missing, and under C: 300ms cross-fade via the `@property` colour vars. O: instant.

**C2: Mood ripple.** Trigger: picking a mood tile. The same circular reveal from the tile centre, 600ms. Afterwards the accent glow on the dial "re-ignites": glow opacity 0 → 1.2 → 1 over 500ms. C: 400ms `@property` cross-fade. O: instant.

**C3: Boot extrusion.** Trigger: first mount.
1. The canvas fades from `--canvas-pool` to `--canvas`, 300ms.
2. Cards start flush (`--elev: 0`, invisible against the canvas) and **extrude** to 1 with the `heavy` spring. The stagger radiates outward from the dial centre, 45ms per ring.
3. Dial **ignition** starts once the hero card reaches elev 0.8:
   - The groove fades in.
   - Ticks light one by one up to the value (6ms apart).
   - The arc draws from 0 with the `dial` spring.
   - The thumb pops in (scale 0 → 1.15 → 1) with a bloom flash.
   - The value counts up through NumberFlow.
4. The header greeting splits into characters, which rise and unblur with an 18ms stagger. The eyebrow dash draws from 0 to 20px.
5. The dock rises from below and its active well fills.

Total ≤ 1.4s. Every control is interactive from frame 1. C: a 300ms fade-up of all of it. O: no animation.

**C4: Ambient light spill.** Always running. Behind the hero card sits a blurred radial field in the **strip colour × brightness**, like the room's light reflecting on the screen.
- Solid: static.
- Aurora: two blobs drift on Lissajous paths and hue-shift ±25° over 9s.
- Breathe: opacity `0.35 + 0.65·sin²(πt/T)`, where T follows speed (2–8s).
- Chase: the card rim catchlight becomes a conic highlight orbiting the card (`@property --rim-angle`) at a speed-linked rate.

Strip off: the spill drains over 600ms with `ease-power-down`. Light mode: spill opacity × 0.4 with `mix-blend-mode: multiply`. Values pass through Motion values into CSS vars, so there are **no React re-renders per frame**. C: static spill at the current colour. O: none.

**C5: LED strip preview.** A canvas running the same effect maths as C4 (§4.9), 60fps when Full, 15fps when Calm.

**C6: Dial interaction.**
- While dragging: thumb scale 1.2, halo ×1.4, and a **comet trail** of 3 ghost beads following on springs of stiffness 600/350/200, opacity 0.5/0.3/0.15. Nearby ticks light up by proximity.
- **External jump** (scene, ± button, other device): a crest of light spreads from the disc centre (a radial gradient mask, 1.2s). At 35% through, the arc sweeps to the new value (700ms ease-out) while NumberFlow rolls the digits.
- **Power down** (value 0 or strip off): the arc retracts into the thumb, the glow drains, and the disc rim fades to 10%.
- **Power up:** reverse, with a bloom flash.

C: no trail, crest or flash; the arc follows the spring. O: instant.

**C7: Toggle.**
- The knob travels on the `snappy` spring with squash and stretch (scaleX 1.22 / scaleY 0.86 at mid-travel, keyed to velocity).
- The ON track tint sweeps in from the knob side (clip-path inset, 260ms).
- The knob ignites: halo from 0 to 18px, then a 1.2× overshoot.
- The card's icon well lights, and for lamps the **light cone** fades in over 400ms.

OFF reverses with `ease-power-down`. C: spring only. O: instant.

**C8: Press physics.** Every raised control: `--elev` → −0.6 (sinks) + scale 0.97 on pointerdown, spring back on release. Desktop cards with Full motion: **pointer tilt** ±3° (rotateX/Y on the `soft` spring) and a specular sheen radial at the pointer (opacity 0.05 dark / 0.35 light). The light source stays fixed, so the sheen only moves within the bevel quadrant.

**C9: Liquid navigation.**
- The dock's active well is one `layoutId` element that moves on the `snappy` spring. During travel it stretches along the motion axis (scaleX up to 1.35) and a gooey SVG filter (`feGaussianBlur 6` + `feColorMatrix` alpha 18 −7) melts it into neighbouring wells.
- The selected icon does a 1-frame squash (scale 0.85), then springs to 1.08 and settles at 1.
- **Route transitions are direction-aware.** Moving to a higher index enters from the right with x 24px, scale 0.98 and blur 6px → 0. Exit takes 60% of the enter time.
- **Shared element:** tapping a Home device card morphs it into its Devices-view expanded card (`layoutId={device}`).

C: cross-fade 180ms. O: instant.

**C10: Scene cascade.** Trigger: applying a scene.
1. The scene chip charges: a radial fill plus a ring sweep, 280ms.
2. **Signal packets** (glowing 8px accent dots with 3-step trails) fly along curved Bézier paths from the chip to each affected card. They use the `heavy` spring, 90ms stagger, and are drawn in an overlay SVG.
3. When a packet lands, that card's rim flashes, its controls animate to their new values, and the dial plays C6 (external jump).

Under 1.3s total. Any user input on a card cancels its pending packet and applies the state instantly. C: chip fill plus controls spring to their values. O: instant.

**C11: Printer telemetry.**
- Watts and progress roll via NumberFlow.
- A 60-sample **sparkline** for each printer redraws its path on every tick (path morph, 400ms).
- Printing: a shimmer runs along the progress bar (2.4s loop).
- **Trip:** the card shakes x ±4px three times in 320ms, a danger ring pulses twice, the wattage rolls to 0, the status badge flips (rotateX) to "Tripped", and the glow drains.

C: values update, no shake or shimmer, the ring shows once. O: instant.

**C12: Audio.** A 12-bar spectrum (simulated band noise scaled by volume) under the title, on a canvas at 30fps. With Light sync on, the C4 spill and C5 strip pulse with the bass band. C: static bars at the volume level. O: none.

**C13: Mood/settings micro.** Each preset tile shows a mini arc preview that sweeps when it enters view. The custom picker's swatch has a liquid fill as the hue changes. The hex field shakes once on an invalid value. C/O: static.

### 6.4 Performance budget

- **One shared frame loop** (`useFrame` scheduler). Every canvas and ambient effect registers with it. No component starts its own rAF.
- Loops pause when the tab is hidden, the element is offscreen (IntersectionObserver), or the intensity is below the effect's minimum.
- Canvas DPR is capped at 2, and the ambient canvas renders at 0.5 scale behind a CSS blur.
- Per-frame JS ≤ 6ms on a mid phone, with no long animation frames during interaction (`PerformanceObserver('long-animation-frame')` stays quiet in dev).
- INP ≤ 100ms. Pointer handlers never await animation.
- Animate only `transform`, `opacity`, `clip-path`, `filter` on small elements, registered `@property` vars, and SVG stroke. **Never animate width or height.**
- `will-change` goes on only during active gestures.

---

## 7. Copy

- Greeting by local time: "Good morning" 05–12, "Good afternoon" 12–17, "Good evening" 17–22, "Late night" 22–05. Then ", Amaru".
- Subline: "Your room is in harmony." when nothing is faulted. Otherwise name the first fault, e.g. "Printer 2 tripped its safety cutoff."
- Printer states: Idle · Printing 42% · Paused · Tripped · Off. Units: `%`, `W`.

---

## 8. Accessibility floor

- Contrast per §1.1 and §2.1 in **both schemes**.
- `:focus-visible` rings on everything (2px `--accent-text`, 3px offset).
- Every drag has a button and keyboard alternative.
- Icon-only buttons have `aria-label`. Decorative icons and canvases have `aria-hidden`; the LED preview has an adjacent text summary ("Aurora, violet, 72%").
- A single polite live region announces device changes, debounced 500ms.
- The dock and rail are `<nav aria-label="Primary">` with `aria-current`.
- Motion never carries meaning alone: a trip shows "Tripped" text, and a scene shows "Scene applied: Night".
- §6.1 governs reduced motion.
