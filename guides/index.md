# mesh-lora — TLDR getting started

Offline-first kit to flash, configure, and verify a **ThinkNode M1** (phase 1) and **GAT562 T9** (phase 2) as MeshCore or Meshtastic nodes. You do the flashing; this repo preps everything so you can follow your nose without internet and without AI.

## Phase 1 — ThinkNode M1 (MeshCore client / repeater / room-server, upstream v1.19.0)

```
# 0. Install deps once (while online)
brew bundle
pipx install meshtastic
pipx install meshcore-cli
pipx install adafruit-nrfutil

# 1. Plug the ThinkNode M1 in via USB-C DATA cable (not charge-only)
#    /dev/cu.usbmodem* should appear

# 2. Confirm the port is visible and free
make device-list

# 3. Sync all firmwares into builds/firmwares/ (one-time online; offline after)
make

# 4. Flash MeshCore client to the M1
make flash-m1-client

# 5. Verify it took
make verify-m1

# 6. Set region / power / operating mode (UK: EU_868)
make config-set DEVICE=m1 POWER=22 REGION=EU_868 MODE=client
```

## Panic? Start here

If you're unsure what's connected or how to proceed, run these in order:

```bash
make device-list        # what serial ports exist?  (plug in via USB-C data cable first)
make fw-list            # what firmwares are cached?
cat guides/01-m1-to-meshcore.md   # M1 → MeshCore rehearsal, step by step
cat PLAN.md             # full firmware matrix and device registry
```

Most failures are one of two things:
- **Serial port held by another app** (e.g. Chrome's Meshtastic web client on `/dev/cu.usbmodem2101`) → close that tab, re-run `make device-list`.
- **Firmware not downloaded yet** → run `make` (syncs `builds/firmwares/` from the network; offline after that).

## Commands at a glance

| Goal | Command |
|------|---------|
| List attached devices / ports | `make device-list` |
| Sync / download all firmwares | `make` |
| Flash M1 as MeshCore client | `make flash-m1-client` |
| Flash M1 as MeshCore repeater | `make flash-m1-repeater` |
| Flash M1 as MeshCore room server | `make flash-m1-room-server` |
| Verify a flashed M1 | `make verify-m1` |
| Set region / power / mode | `make config-set DEVICE=m1 POWER=22 REGION=EU_868 MODE=client` |
| Dry-run any flash (no hardware) | `node bin/mesh.mjs flash thinknode_m1 <mode> --usb --dry-run` |
| List cached firmwares | `make fw-list` |
| Erase before switching protocol | `make erase-m1` (then flash target) |

## Offline site

Open `site/index.html` directly in any browser — no server, no CDN, no webfonts. Mirrors these guides plus a curated reference subset.

## Firmware source of truth

`PLAN.md` — kept in the repo, kept up to date. Contains the full firmware matrix and device registry.
