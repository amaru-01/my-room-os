# Amaru Room OS

A control surface for one bedroom, styled as a neumorphic dashboard. It controls a WLED light strip, the desk/PC setup, two 3D printers and the room audio, on a phone and a desktop browser.

**Status:** Phase 1 is in progress. Devices are simulated, so the app runs with `npm run dev` and no backend. Phase 2 adds a Rust hub that talks to the real hardware.

## Quick start

You need Node 22 or newer. No Rust or native toolchain is required.

```bash
npm install
npm run dev       # dev server at http://localhost:5173
npm test          # unit and component tests (Vitest)
npm run build     # type-check and production build into dist/
npm run preview   # serve the production build
```

## What it does

- **Hero dial** sets the WLED strip brightness. Drag it, flick it (it coasts to a stop), scroll over it, or use the +/− buttons.
- **Device cards:**
  - WLED strip: power, effects (Solid, Aurora, Breathe, Chase), colour.
  - Desk: power and a bias-light slider.
  - Printers: status of both printers and a safety power cutoff.
  - Audio: volume and scenes.
- **Scenes** set several devices in one tap.
- **Mood engine:** five accent presets plus a custom colour picker. The accent drives every glow in the UI, and can optionally sync to the LED strip.
- **Light and dark mode:** a toggle under Settings → Appearance. The app follows the OS setting until you choose.
- **Motion levels:** Settings → Motion offers Full, Calm and Off. If the OS asks for reduced motion, the app won't go above Calm.

## Project docs

| File | What's in it |
|---|---|
| [DESIGN.md](DESIGN.md) | Design spec, the source of truth: colour tokens sampled from the reference image, the elevation (shadow) system, type scale, components, layout, motion choreography and accessibility. |
| [PLAN.md](PLAN.md) | Phase 1 implementation plan: 13 test-first tasks, the file tree and a Playwright checklist at 390×844 and 1440×900. |
| [ROADMAP-RUST.md](ROADMAP-RUST.md) | Phase 2: axum/tokio hub, WLED WebSocket bridge, Cloudflare Pages and Zero Trust tunnel. |

## Stack

React 19, TypeScript (strict), Vite, Tailwind CSS v4 (configured in CSS with `@theme`), Motion, NumberFlow, Lucide icons, and Plus Jakarta Sans (self-hosted). Tests use Vitest, Testing Library and jsdom.

## How it fits together

- **Device state** sits behind a `RoomTransport` interface. Phase 1 uses a mock transport. Phase 2 swaps in a WebSocket transport, and the UI doesn't change. Components read state only through `useRoomState()`.
- **Theme:** colours are CSS variables. Scheme tokens are selected by `<html data-scheme="dark|light">`. Accent variables are derived from the current mood at runtime and saved in `localStorage` under `amaru-room-os:appearance:v1`.
- **Shadows** come from a single CSS variable, `--elev`, which runs from −1 (inset) to +1 (raised). Because both shadow sets are always declared, a control can morph smoothly between raised and pressed. Use the `neu-raised`, `neu-raised-sm`, `neu-flush` and `neu-inset` utilities. Don't write raw shadows.
- **Animation:** all per-frame work runs through one shared frame loop.

## Design fidelity

The look is matched to a reference image, `design-refs/obsidian-home.jpeg`. That folder is git-ignored, so keep a local copy. `scripts/fidelity.py` prints the averaged colour at each reference sample point. Run it on the reference and on a screenshot, then compare the two against the DESIGN.md §1 table.

```bash
pip install pillow
python scripts/fidelity.py design-refs/obsidian-home.jpeg
python scripts/fidelity.py <screenshot.png>
```

Scale screenshots to 511×1023 first, so the sample coordinates line up.

## Roadmap

- **Phase 1 (now):** the UI with simulated devices, light and dark modes, and the full motion system.
- **Phase 2:** a Rust hub connected to WLED over `ws://<ESP32_IP>/ws`, plug-based printer power cutoff, a live LED preview stream, and deployment behind Cloudflare Access.
