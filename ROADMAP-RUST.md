# Amaru Room OS — Phase 2 Roadmap: Rust Hub + ESP32 WLED

Status: **Deferred.** Start after the Mini PC is purchased (Ubuntu Server 24.04 LTS + Cloudflare Tunnel). Phase 1 must keep building with **no** Rust toolchain. Nothing in this document adds a dependency to the frontend repo until Milestone 4.

---

## 1. Goal and shape

Replace `createMockTransport()` with `createWsTransport(url)`. Leave every React component untouched. A small Rust hub on the Mini PC becomes the single source of truth for room state. It talks to the ESP32 WLED controller on the LAN and serves browsers locally and through Cloudflare.

```
 Browser (phone / desktop)
   │  wss://room.<domain>/ws        (Cloudflare Pages UI + Access-protected API)
   ▼
 Cloudflare edge ── Zero Trust Access (identity check) ── Tunnel (cloudflared, outbound-only)
                                                             │
                                                     Mini PC · Ubuntu Server
                                                     ┌────────────────────────────┐
                                                     │ room-hub  (axum + tokio)    │
                                                     │  ├ /ws        browser fan-out│
                                                     │  ├ /api/*     REST mirror    │
                                                     │  ├ RoomActor  state + reducer│
                                                     │  ├ WledLink   tungstenite ⇄ │──► ws://<ESP32_IP>/ws
                                                     │  └ PlugLink   (printers)    │──► http://<plug_ip>/…
                                                     └────────────────────────────┘
```

Why a hub instead of browsers talking to the ESP32 directly:
- WLED's WebSocket accepts at most **8 clients on ESP32** (3 on ESP8266) and closes the oldest one when that is exceeded. Only **one** client at a time can receive the live LED stream. The hub holds one upstream connection and fans state and LED frames out to any number of browsers.
- The ESP32 is not exposed to the internet. Only the hub is, and only through the tunnel.
- Printers, desk, and audio are not WLED. The hub unifies them behind the same `RoomCommand` protocol the UI already speaks.

---

## 2. Protocol contract (the seam Phase 1 already defined)

The JSON wire format equals the TypeScript types in `src/room/types.ts`:

| Direction | Message |
|---|---|
| server → client | `{ "t": "snapshot", "state": RoomState, "rev": u64 }` on connect and after every change |
| client → server | `{ "t": "cmd", "id": "<uuid>", "cmd": RoomCommand }` |
| server → client | `{ "t": "ack", "id": "<uuid>", "rev": u64 }` or `{ "t": "nack", "id", "reason": "device_offline" \| "invalid" \| "forbidden" }` |
| server → client | `{ "t": "status", "devices": { "wled": "online" \| "offline", "p1": …, "p2": … } }` |
| server → client | **binary** frame: WLED `lv` LED frame, passed through unchanged (`'L'`, version, RGB…) |

Rules:
- The server applies commands **in arrival order** through the same reducer semantics as `src/room/reducer.ts`. Port it to Rust and share its test vectors as JSON fixtures in `contracts/fixtures/*.json`, run by both Vitest and `cargo test`.
- `rev` increases monotonically. The client drops snapshots with `rev` ≤ last seen.
- The client stays optimistic: it applies locally, then reconciles on the next snapshot.
- Generate TS types from Rust with **`ts-rs`** (or `typeshare`), which makes Rust the source of truth. Milestone 4 switches the frontend to import the generated file.

---

## 3. Rust crate layout

```
room-hub/
  Cargo.toml
  src/
    main.rs            config load, tracing, spawn actors, axum serve
    config.rs          ROOM_HUB_BIND, WLED_HOST, PLUG_*_URL, ACCESS_AUD, ACCESS_TEAM
    model/
      room.rs          RoomState, RoomCommand (serde, ts-rs)
      wled.rs          WledState, WledSeg, WledInfo, WledEnvelope
    reducer.rs         apply_command(&RoomState, &RoomCommand) -> RoomState
    actor.rs           RoomActor: owns state, mpsc in, broadcast out
    wled_link.rs       upstream ws client with reconnect + mapping
    plug_link.rs       printer smart-plug polling + cutoff enforcement
    http/
      ws.rs            browser WebSocket handler
      api.rs           GET /api/state, POST /api/cmd, GET /healthz
      access.rs        Cloudflare Access JWT verification layer
  tests/
    reducer_fixtures.rs
    wled_mapping.rs
```

**Crates:** `axum` (feature `ws`), `tokio` (`full`), `tokio-tungstenite` (+ `rustls-tls-native-roots` only if WLED is ever reached over TLS, which it is not on the LAN), `futures-util`, `serde`, `serde_json`, `tower-http` (`cors`, `trace`, `fs`), `tracing`, `tracing-subscriber`, `reqwest` (`rustls-tls`, `json`), `jsonwebtoken`, `ts-rs`, `thiserror`, `anyhow`, `uuid`.

### 3.1 Concurrency model

- **RoomActor** (one task): `mpsc::Receiver<Input>`, where `Input = Cmd(RoomCommand, Reply) | Wled(WledEnvelope) | Plug(PlugReading) | LinkStatus(..)`. It owns `RoomState` and `rev`. After each change it publishes `Arc<Snapshot>` on `tokio::sync::watch` (latest-value semantics, so a slow client skips frames instead of buffering them).
- **WledLink** (one task): keeps one `tokio-tungstenite` connection open. It translates domain commands to WLED JSON and WLED pushes to `Input::Wled`.
- **Browser sockets** (one task each): subscribe to `watch` and forward `cmd` to the actor via `mpsc`. Ping every 20s. Close on 2 missed pongs.

### 3.2 WledLink behaviour

Facts below are checked against kno.wled.ge (JSON API and WebSocket pages, read 2026-12-04).

- Connect `ws://{WLED_HOST}/ws`. There is no `wss` on the device, which is one more reason it stays LAN-only. On open WLED sends `{ "state": …, "info": … }` (the same as `/json/si`). It **broadcasts** the same object after any change from any source (app, button, preset), but **coalesced to about 1 per second**. Fold these into `RoomState.wled` as the authoritative view.
- Because the broadcast is coalesced, do not wait for it to confirm a user command. Apply optimistically in the actor. Send commands as plain state JSON (`{"on":true,"bri":128}`). The device replies to the sender only, with full state or `{"success":true}`. The next broadcast reconciles.
- Send `{"v":true}` to pull a full state (after reconnect, or if a reconcile is overdue by more than 3s).
- **Heartbeat:** send the text frame `p` every 20s and expect `pong`. Two misses mean reconnect.
- **Error replies:** `{"error":3}` (out of JSON buffers) → retry after 100ms, up to 3 times. `{"error":9}` (message too large) → split the payload.
- **Frame limit:** one message must fit in **1428 bytes** on ESP32 (528 on ESP8266). WLED does not reassemble fragments. Assert the size before sending, and split segment updates if needed.
- On startup, `GET /json/eff` and resolve effect **IDs by name** (`"Solid"`, `"Aurora"`, `"Breathe"`, `"Chase"`). Skip entries named `"RSVD"` or `"-"`, which are reserved placeholders. Also `GET /json/fxdata`: entry N is `params;colors;palette;flags;defaults` (e.g. Aurora `!,!;;!;1;sx=24,pal=50`). Use it to know whether the effect uses speed (`sx`). If it does not, the UI greys out the FX speed slider. Do not hard-code IDs, since they vary between WLED versions.
- **Live LED preview:** after connecting, send `{"lv":true}`. WLED then streams **binary** frames at most every 40ms:
  - byte 0 = `'L'`
  - byte 1 = version (1 strip, 2 matrix; v2 adds width and height in bytes 2–3)
  - then R,G,B per LED, with white folded in
  - strips over 1024 LEDs are downsampled

  The hub is the single `lv` client. It forwards frames to browsers as binary WebSocket messages, so the Phase 1 `LedStrip` canvas switches from the simulated `renderEffect()` to real pixels. Send `{"lv":false}` on shutdown.
- `/json/info` fields used: `ver`, `vid`, `name`, `arch`, `mac`, `ip`, `leds.count`, `leds.pwr` (estimated mA, shown as strip power in the UI), `leds.maxpwr`, `wifi.signal` (0–100, shown on the WLED card in Devices view), `freeheap` (warn below 10k), `uptime`, and `ws` (connected WS clients; warn at ≥ 7 of 8).
- **Reconnect:** exponential backoff 0.5s → 30s with jitter. Set status `offline`. While offline the actor **nacks** WLED commands with `device_offline` (the UI shows it in the status badge). They are not queued, because stale light commands replayed later surprise people.
- **Rate limit:** coalesce outbound brightness and colour to at most **one frame per 40ms**, keeping only the latest pending. This is our own safety margin: the docs give no command rate, but the ESP32 has limited JSON buffers (see `error 3`).

### 3.3 WLED schema mapping (`model/wled.rs`)

Fields modelled from `/json/state` (all `Option<…>` + `#[serde(default)]`, plus `#[serde(flatten)] extra: Map<String, Value>` so unknown fields survive):

```rust
struct WledState {
    on: Option<bool>,
    bri: Option<u8>,            // 0–255
    transition: Option<u16>,    // ×100ms
    ps: Option<i16>,            // preset, -1 = none
    nl: Option<Nightlight>,     // { on, dur, mode, tbri }
    lor: Option<u8>,            // live override
    mainseg: Option<u8>,
    seg: Option<Vec<WledSeg>>,
}
struct WledSeg {
    id: Option<u8>, start: Option<u16>, stop: Option<u16>, len: Option<u16>,
    on: Option<bool>, bri: Option<u8>,
    col: Option<Vec<Vec<u8>>>,  // up to 3 colours, each [r,g,b] or [r,g,b,w]
    fx: Option<u8>, sx: Option<u8>, ix: Option<u8>, pal: Option<u8>,
    sel: Option<bool>, rev: Option<bool>, mi: Option<bool>,
}
struct WledInfo {
    ver: String, vid: u32, name: String, arch: String, mac: String, ip: Option<String>,
    leds: LedsInfo,             // { count, pwr (mA), fps, maxpwr, maxseg, rgbw, wv, cct }
    wifi: WifiInfo,             // { bssid, rssi, signal, channel }
    freeheap: u32, uptime: u32, live: bool,
}
```

Domain → WLED:

| RoomCommand | WLED JSON sent |
|---|---|
| `wled/setPower {on}` | `{"on":on}` |
| `wled/setBrightness {value}` | `value==0 → {"on":false}` · else `{"on":true,"bri":round(value*255/100).max(1)}` |
| `wled/setEffect {effect}` | `{"seg":[{"id":mainseg,"fx":<id from /json/eff>}]}` |
| `wled/setColor {color}` | `{"seg":[{"id":mainseg,"col":["RRGGBB"]}]}` (WLED accepts hex strings; shorter frame than `[[r,g,b]]`) |
| `wled/setSpeed {value}` | `{"seg":[{"id":mainseg,"sx":round(value*255/100)}]}` |
| `scene/apply` | one merged object (`on`, `bri`, `seg`) with `"transition":7` |

WLED → domain: `brightness = on ? round(bri*100/255) : 0` (WLED never reports `bri` 0; off is `on:false`), `on`, `effect = name_of(seg[mainseg].fx)` or `solid` if unknown, `color = hex(seg[mainseg].col[0])`, `speed = round(sx*100/255)`. Round-trip tests must hold: `pct → bri → pct` is the identity for all 0–100.

### 3.4 Printers and cutoff (`plug_link.rs`)

The printers sit on metering smart plugs. Pick Tasmota or Shelly Plug S Gen3 and choose one before Milestone 3. The hub polls each plug's power endpoint every 2s and feeds `printer/telemetry`. Enforcement lives **in the hub, not the browser**: when the cutoff is armed and watts exceed `limitW` for 2 consecutive reads, the hub switches the plug off, sets `tripped`, and logs a `warn`. It never powers a printer back on automatically.

Desk power uses another plug. Audio needs its own decision later (Snapcast, a Bluetooth relay, or out of scope); until then the hub keeps the audio slice hub-local, so the UI works.

---

## 4. Security and deployment

### 4.1 Mini PC host

- Ubuntu Server 24.04 LTS. Create a user `roomhub` with no shell login. Build with `cargo build --release` (or cross-compile in CI).
- systemd unit `room-hub.service`: `ExecStart=/opt/room-hub/room-hub`, `EnvironmentFile=/etc/room-hub.env`, `Restart=on-failure`, `DynamicUser=yes` or `User=roomhub`, `NoNewPrivileges=yes`, `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`.
- Bind to `127.0.0.1:8080` only. The tunnel is the sole external path. LAN clients can use a second bind on the LAN interface, or `cloudflared` access.
- Give the ESP32 a static IP or DHCP reservation, and put it on an IoT VLAN if the router supports that.

### 4.2 Cloudflare

1. **Pages:** the frontend repo deploys on push (`npm run build`, output `dist/`). Set the env var `VITE_ROOM_WS_URL=wss://room-api.<domain>/ws`. With no env var, the app falls back to the mock transport, so preview deploys still work.
2. **Tunnel:** `cloudflared tunnel create room-hub`. Its config `ingress` maps `room-api.<domain>` → `http://localhost:8080`, with a 404 catch-all. Run it as a systemd service. WebSockets work through the tunnel with no extra config.
3. **Zero Trust Access:** create a self-hosted application covering **both** `room.<domain>` (Pages) and `room-api.<domain>`. The policy allows only your identity (email OTP or GitHub). Same-parent-domain cookies let the browser's WebSocket carry the `CF_Authorization` cookie.
4. **Defence in depth in the hub:** `access.rs` verifies `Cf-Access-Jwt-Assertion` on every HTTP request and on the WS upgrade. It checks the signature against `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs` (cached, refreshed hourly), `aud == ACCESS_AUD`, and `exp`. A request that fails gets 401. A LAN bind (if enabled) skips this check only for RFC1918 source addresses.
5. CORS allows only `https://room.<domain>` and `http://localhost:5173` (dev).

---

## 5. Frontend changes (only Milestone 4 touches the UI repo)

- Add `src/room/wsTransport.ts` with `createWsTransport(url: string): RoomTransport`. It implements the same interface as the mock: optimistic `send`, `rev` gating, `getStatus()` from the socket state, and a reconnect with backoff of 0.5s → 15s.
- `main.tsx`: `const transport = import.meta.env.VITE_ROOM_WS_URL ? createWsTransport(...) : createMockTransport();`
- Map `nack` to a toast and revert via the next snapshot. A `status` message for a device feeds the card `StatusBadge` ("Offline").
- Binary `lv` frames feed `LedStrip` and `AmbientSpill` through a `subscribeLeds(cb: (rgb: Uint8Array) => void)` method. It is **optional** on `RoomTransport`: the mock omits it, so the components keep using `renderEffect()`. Add the optional method to the interface in Phase 1 (Task 5), so this stays an interface-level change only.
- **Zero component changes.** If any component needs editing, the seam leaked. Fix the seam, not the component.

---

## 6. Milestones

| # | Milestone | Done when |
|---|---|---|
| 0 | Hardware ready | Mini PC on Ubuntu, ESP32 WLED on a reserved IP, `curl http://<ESP32_IP>/json/info` works from the Mini PC |
| 1 | Hub skeleton | axum `/healthz`, `/ws` serving a fixed snapshot; `room-hub` runs under systemd |
| 2 | WLED live | WledLink mirrors strip changes both ways; mapping round-trip tests pass; reconnect survives an ESP32 power-cycle |
| 3 | Plugs + cutoff | Real wattage in the UI; cutoff trips a plug in a bench test (hair dryer on the plug) |
| 4 | Frontend switch | `wsTransport` merged; contract fixtures pass in Vitest and cargo; mock still used when the env var is absent |
| 5 | Remote access | Pages + Tunnel + Access live; hub rejects requests without a valid Access JWT; phone on LTE controls the strip |
| 6 | Mood ↔ strip | "Match WLED strip to mood" drives the real strip; strip colour changed in the WLED app shows in the UI |

## 7. Open decisions (answer before the matching milestone)

1. Printer plug brand: Tasmota or Shelly (M3).
2. Audio backend, or drop audio controls to UI-only (M3).
3. Domain name and Access identity provider (M5).
4. Will mood sync ever push **from** the strip to the UI theme (two-way) or only UI → strip (M6)?
