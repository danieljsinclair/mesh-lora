# mesh-lora — Offline Mesh Comms Kit

> **Offline-first tooling for flashing, configuring, and verifying LoRa mesh devices (ThinkNode M1, GAT562 T9) with MeshCore and Meshtastic firmware.**

A self-contained, fully offline-capable toolkit for managing nRF52840-based LoRa mesh devices. Designed for field use where internet access is unavailable — everything is cached locally after the first `make`.

## Philosophy

- **Offline-first**: One-time `make` downloads everything; subsequent runs work completely offline
- **State machine**: Detects current device state and chooses the correct flash path automatically
- **Fault tolerant**: Rejects mismatched firmware (won't flash M1 firmware to a T9)
- **KISS**: `git clone && make && make flash-<target>` — that's it
- **DRY**: Single source of truth for device registry, firmware metadata, and flash logic

## Quick Start

```bash
# 1. Clone and enter
git clone <repo> mesh-lora && cd mesh-lora

# 2. One-time setup (online) - installs prereqs, downloads firmware, verifies SHA256
make

# 3. Flash your device (offline-ready)
make flash-m1-meshcore-client   # ThinkNode M1 → MeshCore client (companion)
# or
make flash-m1-meshcore-repeater
make flash-m1-meshcore-room-server
make flash-m1-meshtastic-client  # requires BLE/serial DFU path
```

## Flash Targets

```
make flash-m1-meshcore-client               # ThinkNode M1 → MeshCore client (companion)
make flash-m1-meshcore-repeater             # ThinkNode M1 → MeshCore repeater
make flash-m1-meshcore-room-server          # ThinkNode M1 → MeshCore room server
make flash-m1-meshtastic-client             # M1 → Meshtastic client (BLE/serial DFU)
```

## State Machine (Auto-detects Current State)

| Current State | MeshCore .uf2 Target | Meshtastic .zip Target |
|---------------|---------------------|------------------------|
| `meshcore`    | Physical reset button → DFU → `dd` copy | BLE/serial DFU (erase required) |
| `meshtastic`  | `meshtastic --enter-dfu` → DFU → `dd` copy | OTA update |
| `bootloader`  | Direct `dd` copy | BLE/serial DFU |
| `unknown`     | Physical reset button | BLE/serial DFU |

**The tool auto-detects the current device state and chooses the correct flash path.**

## Utility Targets

```
make list-devices                           # List attached serial ports
make list-fw                                # Show cached firmwares table (version, protocol, mode, keypad, power, size, SHA256)
make verify-device DEVICE=m1                # Confirm firmware / region / node id
make set-config DEVICE=m1 POWER=22 REGION=EU_868 MODE=client
make erase-device DEVICE=m1                 # Factory-erase before switching protocol
make flash-m1-meshcore-client               # Flash M1 → MeshCore client
make flash-m1-meshcore-repeater
make flash-m1-meshcore-room-server
make flash-m1-meshtastic-client
make meshtastic-role-client DEVICE=m1
make meshtastic-role-client-mute DEVICE=m1
make meshtastic-role-router DEVICE=m1
make meshtastic-role-tracker DEVICE=m1
make meshtastic-set-role DEVICE=m1 ROLE=CLIENT_MUTE
make erase-device DEVICE=m1                 # Factory-erase before switching protocol
make clean                                  # Remove all cached builds
```

## Flash Paths

| Firmware Type | Format | Flash Method | Works from MeshCore? |
|---------------|--------|--------------|---------------------|
| MeshCore      | `.uf2` | USB mass storage: physical reset → mount `/Volumes/ELECROWBOOT` → `dd` copy | **Yes** |
| Meshtastic    | `.zip` | BLE/serial DFU: `erase-device` → `enter-dfu` → BLE/serial DFU via nRF Connect or `adafruit-nrfutil` | **No** (requires DFU path) |

**Meshtastic `--ota-update` ONLY works when device is already running Meshtastic.**

## Hardware Support

| Device | Chip | MeshCore | Meshtastic |
|--------|------|----------|------------|
| ThinkNode M1 | nRF52840 | ✅ v1.19.0 (client/repeater/room-server) | ✅ generic nrf52840 .zip |
| GAT562 T9 | nRF52840 | Phase 2 (MishMesh, MeshMesh, WhisperOS) | Phase 2 (MTools Tec, gat-iot) |

## Fault Tolerance

Before flashing, the CLI reads connected device identity via `meshtastic --info` / `meshcore-cli info` and **rejects mismatches** — e.g. if a T9 is plugged in but you run `make flash-m1-meshcore-client`, it exits with a device-mismatch error instead of bricking the wrong device.

## Offline-First Design

- **First run (online)**: `make` installs brew deps, pipx CLIs, downloads firmware, verifies SHA256
- **Subsequent runs (offline)**: All firmware cached in `builds/firmwares/`, fully rebuildable via `make`
- **No internet required** after first run — `builds/` is gitignored and fully rebuildable

## Prerequisites (installed by `make`)

```bash
# System
brew bundle                                 # node, python, pipx, uv, just

# Python CLIs (via pipx)
pipx install meshtastic
pipx install meshcore-cli
pipx install adafruit-nrfutil

# Phone apps (manual, one-time)
# - nRF Connect for Mobile (iOS/Android)
# - Meshtastic app (iOS/Android)
# - MeshCore app (iOS/Android)
```

## Project Structure

```
mesh-lora/
├── Makefile                 # KISS - real dependency rules, no phony
├── Brewfile                 # Contained dependencies
├── .gitignore               # builds/, node_modules/, vendor/, *.bak, *.log
├── PLAN.md                  # Persistent source of truth
├── bin/mesh.mjs             # State machine CLI (zero deps, ES modules)
├── tools/lib/               # DRY libs
│   ├── device.mjs           # Device registry (single source of truth)
│   ├── fetch.mjs            # Download + SHA256 verify + cache
│   ├── uf2.mjs              # UF2 header validation
│   ├── spawn.mjs            # Shell command wrapper
│   ├── config.mjs           # Power/region/mode/role presets
│   └── errors.mjs           # Centralized error messages
├── builds/                  # gitignored - firmware cache (rebuildable)
├── guides/                  # Offline how-tos (markdown source)
├── site/                    # file://-compatible offline site
└── guides/                  # Markdown source for offline docs
```

## DRY Principles

- **Single source of truth**: `tools/lib/device.mjs` device registry drives Makefile targets, CLI help, and flash logic
- **No duplication**: Firmware metadata defined once, used everywhere
- **Pattern-based Makefile**: Targets generated from firmware list, not copy-pasted
- **Docs from source**: `list-fw` parses markdown guides for feature table

## Offline Documentation

Open `site/index.html` directly in any browser — fully `file://` compatible, no CDN, no webfonts.

## License

MIT — see LICENSE for details.

## Contributing

See CONTRIBUTING.md for development guidelines.