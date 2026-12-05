# Phase 1 rehearsal — flash ThinkNode M1 to MeshCore (fully offline)

**You do the flashing.** This guide is the rehearsal. Every command is real and copy-pasteable; no AI needed in the field. The ThinkNode M1 is currently known to plug into `/dev/cu.usbmodem2101` on this Mac, but confirm with `make device-list`.

## Prerequisites (do once, while online)

```bash
brew bundle
pipx install meshtastic
pipx install meshcore-cli
pipx install adafruit-nrfutil
```

`brew bundle` installs node, just, python, pipx, uv (see `Brewfile`). The Python CLIs (meshtastic, meshcore-cli, adafruit-nrfutil) are not in homebrew, so they go through pipx.

## Step 1 — Plug in and confirm the port

Use a **USB-C data cable** (charge-only cables won't mount the serial port).

```bash
make device-list
```

Expected output:

```
attached serial ports:
  /dev/cu.usbmodem2101

device registry:
  thinknode_m1 (ThinkNode M1, nrf52840)
    - meshcore-companion-ble-1.19.0  v1.19.0  meshcore/client  none keypad  sha256:pinned
    ...
```

If you see `(none found)`, the port is held by another app (e.g. Chrome's Meshtastic web client). Close that tab and re-run `make device-list`.

## Step 2 — Sync firmwares into `builds/firmwares/` (one-time online)

```bash
make
```

This downloads every Phase 1 firmware into `builds/firmwares/thinknode_m1/` and verifies each sha256:

```
meshcore-companion-ble-1.19.0.uf2  v1.19.0  meshcore/client  verified ✔
meshcore-repeater-1.19.0.uf2       v1.19.0  meshcore/repeater verified ✔
meshcore-room-server-1.19.0.uf2    v1.19.0  meshcore/room-server verified ✔
```

After this, everything is offline-ready. `make` is a no-op next time (all files are real build outputs).

## Step 3 — Flash MeshCore client to the M1

Two paths. Pick the one that works for your setup.

### USB serial path (recommended when the port is free)

```bash
make flash-m1-client
```

This runs `meshtastic --ota-update` over `/dev/cu.usbmodem2101`. The M1 must NOT be in DFU/bootloader mode for this — it should be running its current firmware.

### USB mass-storage path (fallback; needs the reset button)

If serial flashing fails, do it manually:

1. Double-click the M1's reset button → it mounts as a USB drive (`ELECROWBOOT`).
2. Drag `builds/firmwares/thinknode_m1/meshcore-companion-ble-1.19.0.uf2` onto the drive.
3. The M1 reboots into MeshCore.

### BLE OTA path (phone; no cable)

Use **nRF Connect for Mobile** or the **Meshtastic app** on your phone with the downloaded `.zip`:

```
builds/firmwares/thinknode_m1/meshcore-companion-ble-1.19.0.zip
```

Bluetooth DFU cannot be scripted from this CLI — use the phone app.

## Step 4 — Verify it took

```bash
make verify-m1
```

Expected output includes firmware version `1.19.0`, region, and node id, ending with:

```
verify: device reachable ✔
```

If it can't reach the device, check `make device-list` — the port may be held by another app.

## Step 5 — Set region / power / operating mode (UK)

```bash
make config-set DEVICE=m1 POWER=22 REGION=EU_868 MODE=client
```

This sets `lora.region=EU_868` and `lora.tx_power=22` (max legal for EU868) via the meshtastic CLI, then confirms the config applied. `MODE=client` is the default; use `MODE=repeater` for a standalone repeater.

## Switching Meshtastic ↔ MeshCore

Whenever you switch protocol, flash the **factory erase** `.uf2` first so leftover flash partitions don't cause boot loops:

```bash
make erase-m1          # copies factory-erase.uf2; then drag it to the mounted USB drive
make flash-m1-client   # then flash the target firmware
```

The erase bundle lives in `builds/firmwares/thinknode_m1/` (downloaded by `make`).

## Rehearsal without touching hardware

```bash
node bin/mesh.mjs flash thinknode_m1 meshcore-companion-ble --usb --dry-run
```

Exercises the full flash path (fetch, sha256 verify, UF2 header check) without writing to the device.

## If something fails

| Symptom | Fix |
|---------|-----|
| `no serial port found` | Plug in via USB-C **data** cable; re-run `make device-list` |
| port held by another app | Close Chrome's Meshtastic web tab; re-run `make device-list` |
| `sha256 mismatch` | Re-run `make` to re-download; the file may be corrupt |
| `not a valid UF2 file` | Don't flash it — delete `builds/firmwares/` and re-run `make` |
