# PLAN — offline mesh-lora comms kit (ThinkNode M1 + GAT562 T9)

**Repo:** `/Users/danielsinclair/vscode/mesh-lora` (empty dir inside the `vscode` git repo — nothing tracked yet; `builds/`, `node_modules/`, `vendor/`, `*.bak`, `*.log`, `.DS_Store` all gitignored)
**Goal:** A self-contained, fully-offline, rehearsable kit to flash/configure/verify a ThinkNode M1 and GAT562 T9 as MeshCore or Meshtastic nodes (client default, repeater optional), wrapped by a Makefile with real dependency rules over zero-dependency JS scripts.
**Constraint you set:** YOU flash the device — I only prep it so you can follow your nose offline, without me.
**You are NOT quitting Chrome** — the USB serial port should be free already. If it isn't, close the Meshtastic web tab (`/dev/cu.usbmodem2101`).

---

## Phase structure

**Phase 1 (DONE):** ThinkNode M1 — MeshCore client / repeater / room-server from upstream `meshcore-dev/MeshCore` v1.19.0, fully implemented: Makefile, Brewfile, zero-dependency JS CLI, offline guides, offline site, firmware cached in `builds/` with verified sha256.
**Phase 2a:** GAT562 T9 vendor firmwares — MTools Tec gat562_t9 Meshtastic (v2.8.1.0dfd97d, active, full keypad) and gat-iot/firmware Meshtastic gat562_t9 (OEM fork, slower updates).
**Phase 2b:** WhisperOS MeshCore — free option for T9 with dedicated standalone texting UI + BLE app pairing, full keypad, built-in GPS/OLED/power-save.
**Phase 3:** Two firmwares (names/URLs to specify) — both require a PR to add full keyboard support; both offer better power support than Whisper.

Everything below scoped to Phase 1 unless marked otherwise.

---

## Firmware matrix (Phase 1: ThinkNode M1)

| Device | Protocol | Build | Source | Notes |
|--------|----------|-------|--------|-------|
| ThinkNode M1 | MeshCore | v1.19.0 companion `.uf2/.zip` | meshcore-dev/MeshCore upstream | BLE companion — pairs with MeshCore phone app |
| ThinkNode M1 | MeshCore | v1.19.0 repeater `.uf2/.zip` | meshcore-dev/MeshCore upstream | Standalone repeater, serial CLI |
| ThinkNode M1 | MeshCore | v1.19.0 room-server `.uf2/.zip` | meshcore-dev/MeshCore upstream | Room server role |
| ThinkNode M1 | Meshtastic | 2.8.3 generic nrf52840 `.zip` | meshtastic/firmware upstream | Generic nrf52840, no per-device uf2 (reference only) |

**Honest gaps:** no Wi-Fi path (nRF52840, no Wi-Fi radio) — USB serial + BLE OTA only. USB UF2 drag-and-drop needs physical reset-button double-click (documented manual step). BLE OTA needs nRF Connect phone app or meshtastic `--ota-update --ble`. Flash Factory Erase `.uf2` first when switching Meshtastic↔MeshCore.

## Phase 3 — two firmwares with keyboard PRs

Two low-power MeshCore firmwares are candidates for Phase 3. Both offer **better power support than WhisperOS**, but **both require a PR to add full keyboard support** to the GAT562 T9 keypad. Both inherit upstream MeshCore's variant structure, so one shared T9 keypad driver can be dropped into both.

Verified sources:

| # | Firmware | Protocol | Repo | Power support | Keyboard | PR required |
|---|----------|----------|------|---------------|----------|-------------|
| 3.1 | MishMesh | MeshCore | https://github.com/burakcan/MeshCore-mishmesh | Better than WhisperOS | Needs PR | Yes |
| 3.2 | MeshMesh | MeshCore | https://github.com/IKrasnodymov/meshmesh | Better than WhisperOS | Needs PR | Yes |

**Variant structure verified:**
- MishMesh: `variants/gat562_30s_mesh_kit/` (GAT562 30S hardware, P1.02 GPS MOSFET, tickless idle sleep)
- MeshMesh: `variants/gat562_30s/` + `boards/meshmesh_gat562_30s.json` (hardware MOSFET GPS shutoff P1.02, poweroff soft-shutdown)

**Plan for Phase 3 implementation:**
1. Add each firmware to the `gat562_t9` device registry entry in `tools/lib/device.mjs` (one entry each, DRY — no copied scripts).
2. Add Makefile dependency rules producing `builds/firmwares/gat562_t9/mishmesh-*.uf2` and `builds/firmwares/gat562_t9/meshmesh-*.uf2` (built from the vendor submodules via platformio, or fetched as prebuilt artifacts).
3. Add `flash-t9-mishmesh` and `flash-t9-meshmesh` convenience wrappers.
4. Add `guides/06-t9-phase3.md` with the flash/verify steps and the shared T9 keypad driver patch notes.

**Do not implement Phase 3 yet** — implement only when you're ready to build/patch these firmwares. Phase 1 (ThinkNode M1 MeshCore) remains fully operational offline regarding.

---

## Phase 1b: Mesh Server (mesh-server) — Extensible Responder/Relay Service (Priority: Soon)

**Goal**: Build an extensible, pluggable, SOLID mesh-server service that runs on MeshCore/Meshtastic devices. Starts with a simple responder that echoes back hops, signal, telemetry, and can be extended with multiple roles (responder, relay, run-operation).

### First Use Case: Range Test Bristol → Cheltenham
- Leave a T9 (Meshtastic) in Bristol and an M1 (MeshCore) in Cheltenham
- Drive from Bristol to Cheltenham
- Send messages from Bristol; device in Cheltenham auto-responds with hops, RSSI, SNR, etc.
- Works over both Meshtastic and MeshCore protocols

### Existing Solutions Surveyed

| Project | Description | Stars | Notes |
|---------|-------------|-------|-------|
| W5DMH/Meshtastic-Autoresponder | Python GUI-based autoresponder | 6 | Tkinter GUI, simple signal matching |
| chrishaef/Hessenbot | Meshtastic bot with Flask portal, roles, MQTT | 2 | Feature-rich but complex |
| jkingsman/Remote-Terminal-for-MeshCore | Full remote terminal with bot framework | 355 | **Most comprehensive** - has bot framework, async execution, region support, DM/channel handling |

**Recommendation**: Adopt/fork patterns from `jkingsman/Remote-Terminal-for-MeshCore` - it has:
- Mature bot framework with async execution, timeout, sandboxing
- Signature inspection for flexible bot function signatures
- Region/scoping support for directed replies
- DM/channel handling, packet deduplication (2s settle)
- Thread pool execution with timeout/semaphore
- Structured reply format with region scoping
- Rate limiting between bot sends

### Phase 1b: Mesh Server Service (mesh-server)

**Goal**: Extensible, pluggable, SOLID mesh-server service. Start with a simple responder that echoes back hops, signal, telemetry. Abstract away device firmware/tools so the service sees all client firmwares uniformly.

#### Core Design Principles

| Principle | Application |
|-----------|-------------|
| **SOLID** | Single responsibility per role, open/closed for new rules/actions, Liskov substitution for device abstraction, interface segregation for rules/actions, dependency inversion for device abstraction |
| **DRY** | Single rule/action definitions, reusable across protocols |
| **Extensible** | Plugin architecture for rules, actions, transport adapters |
| **Offline-first** | All config local, no cloud dependencies |

#### Architecture

```
mesh-server/
├── core/
│   ├── server.ts           # Main server loop, message bus
│   ├── router.ts           # Rule matching, dispatch
│   ├── registry.ts         # Rule/action registry
│   └── context.ts          # Request context (msg, device, telemetry)
├── transports/
│   ├── meshtastic.ts       # Meshtastic transport adapter
│   ├── meshcore.ts         # MeshCore transport adapter
│   └── transport.ts        # Transport interface
├── rules/
│   ├── rule.ts             # Rule interface
│   ├── matchers.ts         # Matchers: channel, recipient, regex, pubkey, direct/named
│   └── registry.ts         # Rule registry
├── actions/
│   ├── action.ts           # Action interface
│   ├── builders.ts         # Builders: static text, template, telemetry, CLI command
│   └── registry.ts         # Action registry
├── rules-engine.ts         # Matches rules, executes actions
└── server.ts               # Main entry, lifecycle
```

#### Rule Matching (Pluggable Matchers)

```typescript
interface RuleMatcher {
  match(ctx: MessageContext): boolean;
}

type MatcherType = 
  | { type: 'channel'; channelId?: string; channelName?: string }
  | { type: 'recipient'; publicKey?: string; channelId?: string }
  | { type: 'regex'; pattern: string; flags?: string }
  | { type: 'direct' }                    // Direct message to this node
  | { type: 'named'; name: string }       // Node name match
  | { type: 'publicKey'; key: string }
  | { type: 'and'; matchers: Matcher[] }  // Composite
  | { type: 'or'; matchers: Matcher[] }
  | { type: 'not'; matcher: Matcher };    // Negation
```

#### Action Builders (Composable)

```typescript
type Action = 
  | { type: 'reply'; template: string }           // Template with {rssi}, {snr}, {hops}, {lat}, {lon}, {message}, {from}
  | { type: 'echo'; include?: string[] }          // Echo message with optional fields
  | { type: 'telemetry'; fields: string[] }       // Include rssi, snr, hops, lat, lon, battery
  | { type: 'cli'; command: string; args: string[] }  // Execute CLI command
  | { type: 'store'; key: string; ttl?: number }  // Store for store-and-forward
  | { type: 'forward'; target: string };          // Relay to another node
```

#### Rule Definition (YAML/JSON)

```yaml
rules:
  - name: "ping-responder"
    enabled: true
    priority: 10
    matchers:
      - type: "regex"
        pattern: "^PING$"
      - type: "channel"
        channelId: "general"
    actions:
      - type: "reply"
        template: "PONG from {node} RSSI:{rssi} SNR:{snr} Hops:{hops}"
      - type: "telemetry"
        fields: ["rssi", "snr", "hops", "lat", "lon", "battery"]

  - name: "range-test-responder"
    enabled: true
    priority: 20
    matchers:
      - type: "regex"
        pattern: "^RANGE_TEST$"
    actions:
      - type: "reply"
        template: "RANGE_TEST_ACK lat:{lat} lon:{lon} rssi:{rssi} snr:{snr} hops:{hops}"
      - type: "telemetry"
        fields: ["lat", "lon", "rssi", "snr", "hops", "battery"]

  - name: "bristol-relay"
    enabled: true
    priority: 5
    matchers:
      - type: "publicKey"
        key: "!a1b2c3d4"
    actions:
      - type: "forward"
        target: "mesh-core-relay"
      - type: "store"
        key: "bristol-relay"
        ttl: 3600
```

#### Action Execution Pipeline

```
Message Received
    ↓
Transport Adapter (normalize to MessageContext)
    ↓
Rule Engine (match matchers in priority order)
    ↓
For each matching rule:
  → Execute actions in sequence
  → Collect responses
    ↓
Transport Adapter (send responses)
```

#### Device Abstraction Layer

```typescript
interface TransportAdapter {
  name: 'meshtastic' | 'meshcore';
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  onMessage(handler: (ctx: MessageContext) => void): void;
  send(message: OutgoingMessage): Promise<void>;
  disconnect(): Promise<void>;
}

interface MessageContext {
  // Message content
  text: string;
  rawPacket: any;
  
  // Addressing
  fromId: string;           // Sender node ID
  fromName?: string;        // Sender name
  toId?: string;            // Recipient (null = broadcast)
  channelId?: string;       // Channel key
  channelName?: string;     // Channel name
  isDm: boolean;            // Direct message
  isOutgoing: boolean;      // Our own message
  
  // Telemetry
  rssi?: number;
  snr?: number;
  hops?: number;
  path?: string;           // Hex routing path
  pathBytesPerHop?: number;
  packetHash?: string;
  
  // Location
  latitude?: number;
  longitude?: number;
  altitude?: number;
  
  // Device info
  nodeId: string;
  nodeName?: string;
  firmwareVersion?: string;
  hardwareModel?: string;
  
  // Region/scoping
  region?: string;
  scoped: boolean;
  transportCode?: number;
  
  // Timing
  timestamp: number;
  senderTimestamp?: number;
  
  // Helpers
  isDirect(): boolean;
  isBroadcast(): boolean;
  isChannel(): boolean;
  isChannelNamed(name: string): boolean;
  matchesPublicKey(key: string): boolean;
}
```

#### Transport Adapters

| Adapter | Firmware | Connection | Key APIs |
|---------|----------|------------|----------|
| `meshtastic.ts` | Meshtastic | Serial/BLE/TCP | `meshtastic.serial_interface`, `pubsub` |
| `meshcore.ts` | MeshCore | Serial/BLE/TCP | `meshcore-cli`, `meshcore-py` |

### Configuration (YAML)

```yaml
server:
  nodeId: "!a1b2c3d4"
  nodeName: "cheltenham-relay"
  transport: "meshtastic"  # or "meshcore"
  port: "/dev/ttyUSB0"     # or "tcp://host:port" or "ble://mac"
  
rules:
  - name: "ping-responder"
    enabled: true
    priority: 10
    matchers:
      - type: "regex"
        pattern: "^PING$"
      - type: "channel"
        channelName: "general"
    actions:
      - type: "reply"
        template: "PONG from {nodeName} RSSI:{rssi} SNR:{snr} Hops:{hops}"
      - type: "telemetry"
        fields: ["rssi", "snr", "hops", "lat", "lon", "battery"]
  
  - name: "range-test-responder"
    enabled: true
    priority: 20
    matchers:
      - type: "regex"
        pattern: "^RANGE_TEST$"
    actions:
      - type: "reply"
        template: "RANGE_TEST_ACK lat:{lat} lon:{lon} rssi:{rssi} snr:{snr} hops:{hops}"
      - type: "telemetry"
        fields: ["lat", "lon", "rssi", "snr", "hops", "battery"]
  
  - name: "bristol-relay"
    enabled: true
    priority: 5
    matchers:
      - type: "publicKey"
        key: "!a1b2c3d4"
    actions:
      - type: "forward"
        target: "mesh-core-relay"
      - type: "store"
        key: "bristol-relay"
        ttl: 3600
  allowlist:
    - "!a1b2c3d4"  # Bristol T9 node ID
  rate_limits:
    global: 10/min
    perNode: 5/min
```

### CLI Commands

```bash
# Start server
make mesh-server-start DEVICE=m1 CONFIG=guides/mesh-server.yaml

# Dry-run with config
make mesh-server-dry-run DEVICE=m1 CONFIG=guides/mesh-server.yaml

# Quick inline responder
make mesh-server-respond DEVICE=m1 PATTERN="^PING$" RESPONSE="PONG from {nodeName} RSSI:{rssi} SNR:{snr}"

# Install as service
make mesh-server-install DEVICE=m1
make mesh-server-uninstall DEVICE=m1

# Logs
make mesh-server-logs DEVICE=m1
```

### Implementation Phases

| Phase | Scope | Target |
|-------|-------|--------|
| **1b.1** | Core: transport abstraction, message context, rule engine | Week 1 |
| **1b.2** | Responder: regex/channel/publicKey matchers, reply/telemetry actions | Week 1-2 |
| **1b.3** | Relay: store-and-forward, allowlist, rate limiting | Week 2 |
| **1b.4** | CLI integration, config validation, systemd service install | Week 2 |
| **1b.5** | Testing: unit, integration, Bristol→Cheltenham dry run | Week 3 |

### Bristol → Cheltenham Test Plan

1. **Setup**: T9 (Meshtastic) in Bristol, M1 (MeshCore) in Cheltenham
2. **Config**: M1 runs mesh-server with responder + relay rules
3. **Test**: Send messages from Bristol, verify auto-responses with telemetry
4. **Log**: Both devices log to SD/flash for post-drive analysis
5. **Metrics**: RSSI, SNR, hops, latency, packet loss over distance

---

## Phase 2: T9 Hardware Support (Phase 2)

```
mesh-lora/
├── PLAN.md                 # this file — persistent, kept in repo, kept up to date
├── Makefile                # dependency rules with REAL outputs; thin veneer over bin/mesh.mjs
├── Brewfile                # contained dependencies (brew bundle)
├── .gitignore              # builds/, node_modules/, vendor/, *.bak, *.log, .DS_Store
├── README.md               # TLDR getting started (offline, file:// readable)
├── bin/
│   └── mesh.mjs            # single CLI entry (zero deps, ES modules)
├── tools/
│   └── lib/                # DRY libs — no copy/paste between devices
│       ├── device.mjs      # device registry (M1 Phase 1; T9 added Phase 2)
│       ├── fetch.mjs       # download + sha256 verify + cache management
│       ├── uf2.mjs         # UF2 parse/inspect (verify .uf2 before flashing)
│       ├── spawn.mjs       # run shell tools (meshtastic/meshcore-cli/nrfutil/pio)
│       ├── config.mjs      # power/region/mode presets (EU_868, tx_power, client/repeater)
│       └── watch.mjs       # check upstream/vendor for new firmware (Phase 2)
├── builds/                 # gitignored — downloaded/built firmware (build artifacts, rebuildable)
│   ├── manifests/
│   │   └── thinknode_m1.json
│   └── firmwares/
│       └── thinknode_m1/
│           ├── meshcore-companion-ble-1.19.0.uf2
│           ├── meshcore-repeater-1.19.0.uf2
│           └── meshcore-room-server-1.19.0.uf2
├── vendor/                 # git submodules — vendor source repos (Phase 2)
│   ├── gat-iot-firmware/   # gat-iot/firmware @ gat-iot branch (Meshtastic gat562_t9)
│   ├── gat-iot-meshcore/   # gat-iot/MeshCore @ main (MeshCore OEM fork)
│   └── whisperos/          # ssaprus/WhisperOS @ main (MeshCore w/ T9 keypad)
├── guides/                 # our own offline how-tos (markdown source of truth)
│   ├── index.md            # TLDR getting started + panic-user onboarding
│   ├── 01-m1-to-meshcore.md# Phase 1 rehearsal: flash M1 to MeshCore, fully offline
│   ├── 02-t9-setup.md      # Phase 2: T9 client/repeater setup (vendor caveats)
│   ├── 03-power-region.md  # set tx_power + EU_868 + client/repeater mode
│   ├── 04-cli-reference.md # meshtastic + meshcore CLI cheat sheet
│   └── 05-firmware-watch.md# check for official T9 support + vendor updates
├── site/                   # offline "Project Nomad"-style site (file:// compatible)
│   ├── index.html
│   ├── assets/style.css    # inlined CSS, no webfonts/CDN
│   ├── guides/*.html       # rendered copies of guides/
│   └── reference/
│       ├── modem-presets.html    # curated upstream subset
│       └── cli-reference.html    # curated upstream subset
└── scripts/
    └── detect-port.sh      # minimal shell: find serial port
```

`builds/` is gitignored and fully rebuildable: `builds/manifests` and `builds/firmwares` are both produced by `make` from network sources while online, then usable offline.

---

## Makefile design (KISS, standard make dependency rules)

Default target is `all` → `help` (shows usage). `fw-sync` installs prereqs + downloads + verifies all firmware.

```
all: help

fw-sync: $(STAMPS)/deps-brew \
         $(STAMPS)/deps-meshtastic \
         $(STAMPS)/deps-meshcore-cli \
         $(STAMPS)/deps-adafruit-nrfutil \
         $(STAMPS)/firmware-synced
```

Flash targets use `flash-<device>-<protocol>-<mode>` naming and depend on real firmware files. The JS CLI rejects flashing firmware built for a different device (fault tolerance — can't brick an M1 with T9 firmware).

**MeshCore (.uf2) — USB mass storage path:**
```
flash-m1-meshcore-client: builds/firmwares/thinknode_m1/meshcore-companion-ble-1.19.0.uf2
	@node bin/mesh.mjs flash thinknode_m1 meshcore-companion-ble
flash-m1-meshcore-repeater: builds/firmwares/thinknode_m1/meshcore-repeater-1.19.0.uf2
	@node bin/mesh.mjs flash thinknode_m1 meshcore-repeater
flash-m1-meshcore-room-server: builds/firmwares/thinknode_m1/meshcore-room-server-1.19.0.uf2
	@node bin/mesh.mjs flash thinknode_m1 meshcore-room-server
```

**Meshtastic (.zip) — BLE/serial DFU path (NOT OTA):**
```
flash-m1-meshtastic-client: builds/firmwares/thinknode_m1/meshtastic-2.8.3-nrf52840.zip
	@node bin/mesh.mjs flash thinknode_m1 meshtastic
```
> **Meshtastic .zip cannot use --ota-update** (only works on Meshtastic devices). To flash Meshtastic .zip on a MeshCore device:
> 1. `make erase-m1` — factory-erase first (REQUIRED when switching protocol)
> 2. `meshtastic --port <port> --enter-dfu` — enter DFU mode
> 3. BLE DFU: nRF Connect for Mobile + .zip file
>    OR serial DFU: `adafruit-nrfutil dfu serial --package <zip> -p <port>`

Flash logic (in `bin/mesh.mjs`):
1. Validate firmware + sha256 against manifest
2. Validate UF2 header before flashing
3. Read connected device identity via `meshtastic --info` / `meshcore-cli info`; reject if device mismatch
4. **MeshCore .uf2 path:** Enter DFU via CLI (`meshtastic --enter-dfu`), poll `/Volumes`, `dd` copy firmware
5. **Meshtastic .zip path:** Rejects OTA (fails on MeshCore); instructs factory-erase → DFU → BLE/serial DFU

Workflow: `git clone && make && make flash-m1-meshcore-client`. `make` handles brew deps, pipx installs, firmware downloads + sha256 verification — all offline after the first run.

Utility targets: `make help`, `make device-list`, `make fw-list`, `make verify-m1`, `make config-set DEVICE=m1 POWER=22 REGION=EU_868 MODE=client`, `make erase-m1`, `make clean`.

---

## JS CLI (`bin/mesh.mjs` + `tools/lib/*.mjs`)

Zero-dependency ES modules. `device.mjs` is the single source of truth for both devices (DRY — adding a future device means one registry entry, not copied scripts).

`device.mjs` registry entries include per-device:
- chip, serial-port-hint
- firmware matrix: `{name, version, url, sha256, mode, source, maintainer}`
- erase-uf2-url (for safe protocol switching)

Subcommands:
- `device list` — enumerate serial ports (`/dev/cu.usbmodem*`) + hint to use nRF Connect for BLE
- `device info <dev>` — read firmware version / region / node id via meshtastic CLI or meshcore-cli
- `manifest refresh <device>` — (online only) regenerate `builds/manifests/<device>.json`
- `fw list` — list cached firmwares with version/mode/source/sha256
- `fw fetch <device> <mode>` — download + sha256 verify one firmware into builds/firmwares/
- `fw sync` — sync all cached firmwares (same as `make fw-sync`)
- `fw watch` — check upstream for new firmware (Phase 2)
- `flash <device> <mode> [--usb|--bt]` — flash via USB serial or BLE OTA hint; verifies .uf2 header first
- `dfu-enter <device>` — `meshtastic --enter-dfu` where supported; T9 needs physical reset double-click
- `verify <device>` — post-flash: read back version/region/node id; exit non-zero if unreachable
- `config-set <device> power=<n> region=EU_868 mode=client|repeater`
- `erase <device>` — flash factory-erase .uf2 first (before switching protocol)

All paths absolute or repo-relative; no cwd dependence. `--dry-run` flag on every mutating subcommand.

---

## Panic-user onboarding (guides/index.md)

If you're panicky about connecting, this is the order:

```
1. Plug the device in via USB-C data cable (not charge-only).
   ThinkNode M1: /dev/cu.usbmodem* should appear.
2. Run: make device-list          # confirms the port is visible and free
3. Run: make                      # syncs all firmwares into builds/firmwares/
4. Run: make flash-m1-client      # flashes MeshCore client to M1 (USB or BLE)
   - USB: double-click reset to mount ELECROWBOOT, drag .uf2 across
   - BLE: use nRF Connect phone app with the pre-downloaded .zip
5. Run: make verify-m1            # confirms version 1.19.0, region EU_868, node id
6. Run: make config-set DEVICE=m1 POWER=22 REGION=EU_868 MODE=client
```

If anything fails, re-run `make device-list` first — most failures are a held serial port or a missing download.

---

## Brewfile + pipx tools (must be installed once while online)

Contained deps, installed once while online:
- `node` (have v24.3.0), `just`, `python`, `pipx`, `uv` — via `brew bundle`
- `meshtastic` CLI — `pipx install meshtastic` (no brew formula)
- `meshcore-cli` — `pipx install meshcore-cli` (no brew formula)
- `adafruit-nrfutil` — `pipx install adafruit-nrfutil` (no brew formula)
- `platformio` via `uv` isolated venv (only needed for vendor submodule builds — optional, Phase 2)

**Important limitation:** `make build` **auto-detects** `meshtastic`/`meshcore-cli`/`adafruit-nrfutil` and gives a clear error if any is missing — but it does **not** install them (they're PyPI packages, and installing PyPI packages offline would break the offline guarantee). You must run the three `pipx install` commands once while online before the grid goes down. After that, `make build` is fully offline.

Phone apps (Meshtastic, MeshCore, nRF Connect, nRF DFU) are App Store installs you do yourself.

---

## Offline site (`site/`)

`file://`-compatible, no external CDN/webfonts, inlined CSS. `guides/*.html` rendered from `guides/*.md` so markdown stays canonical. `reference/` holds a curated upstream subset (modem-presets table, CLI reference) — not a full third-party mirror. Copyable to a nomad server later.

---

## Verification (you, offline)

- `make` exits 0 and all `builds/firmwares/thinknode_m1/*` files exist with correct sha256.
- `node bin/mesh.mjs fw list` shows M1 firmwares with versions.
- `make device-list` shows `/dev/cu.usbmodem2101` when M1 plugged in and port free.
- `make verify-m1` after flash prints firmware/region/node-id, exits 0.

---

## Keeping this plan current

This PLAN.md lives in the repo and is updated whenever the device set, firmware matrix, or make targets change. Treat it as the source of truth for what the kit does.

---

## Next step

Review this plan, then I'll implement starting with Makefile, Brewfile, `.gitignore`, `bin/mesh.mjs`, and `tools/lib/device.mjs`, then the Phase 1 guides and site.