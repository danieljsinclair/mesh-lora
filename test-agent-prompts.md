# Test Agent Prompts for No-Button Firmware Flash Scenarios

These prompts are designed to be passed directly to test agents for automated execution.

---

## T1: Meshtastic → MeshCore .uf2 (USB mass storage)

```
Execute test T1: Flash MeshCore repeater firmware (builds/firmwares/thinknode_m1/meshcore-repeater-1.19.0.uf2) from Meshtastic state. 
1) Verify device is on /dev/cu.usbmodem2101 and shows Meshtastic via 'node bin/mesh.mjs device info thinknode_m1'. 
2) Run 'meshtastic --port /dev/cu.usbmodem2101 --enter-dfu' to enter DFU mode. 
3) Wait for ELECROWBOOT volume to mount. 
4) Copy firmware with 'dd if=builds/firmwares/thinknode_m1/meshcore-repeater-1.19.0.uf2 of=/Volumes/ELECROWBOOT/meshcore-repeater-1.19.0.uf2 bs=64k conv=fsync && sync'. 
5) Verify with 'node bin/mesh.mjs verify thinknode_m1'. 
Report pass/fail and any errors.
```

**Tags:** `hardware, usb, no-button, meshtastic-to-meshcore`
**Dry-run:** `node bin/mesh.mjs flash thinknode_m1 meshcore-repeater --usb --dry-run`

---

## T2: Meshtastic → Meshtastic .zip (extract + USB mass storage)

```
Execute test T2: Flash Meshtastic firmware from Meshtastic state. 
1) Verify device is on /dev/cu.usbmodem2101 and shows Meshtastic. 
2) Run 'meshtastic --port /dev/cu.usbmodem2101 --enter-dfu' to enter DFU mode. 
3) Wait for ELECROWBOOT volume. 
4) Extract .uf2 from .zip: 'unzip -p builds/firmwares/thinknode_m1/meshtastic-2.8.3-nrf52840.zip firmware-thinknode_m1-2.8.3.65961e2.uf2 > /tmp/firmware-thinknode_m1-2.8.3.65961e2.uf2'. 
5) Copy with 'dd if=/tmp/firmware-thinknode_m1-2.8.3.65961e2.uf2 of=/Volumes/ELECROWBOOT/firmware-thinknode_m1-2.8.3.65961e2.uf2 bs=64k conv=fsync && sync'. 
6) Verify with 'node bin/mesh.mjs verify thinknode_m1'. 
Report pass/fail.
```

**Tags:** `hardware, usb, no-button, meshtastic-to-meshtastic`
**Dry-run:** `node bin/mesh.mjs flash thinknode_m1 meshtastic --usb --dry-run`

---

## T3: Bootloader → MeshCore .uf2 (direct volume copy)

```
Execute test T3: Flash MeshCore companion firmware from bootloader state. 
PRECONDITION: Device must already be in bootloader mode (ELECROWBOOT volume mounted). 
1) Verify ELECROWBOOT is mounted with 'ls /Volumes/ | grep -i elecrow'. 
2) Test writable with 'touch /Volumes/ELECROWBOOT/.test-write && rm /Volumes/ELECROWBOOT/.test-write'. 
3) Copy firmware with 'dd if=builds/firmwares/thinknode_m1/meshcore-companion-ble-1.19.0.uf2 of=/Volumes/ELECROWBOOT/meshcore-companion-ble-1.19.0.uf2 bs=64k conv=fsync && sync'. 
4) Wait 3s and verify with 'node bin/mesh.mjs verify thinknode_m1'. 
Report pass/fail.
```

**Tags:** `hardware, usb, no-button, bootloader-to-meshcore`
**Dry-run:** `node bin/mesh.mjs flash thinknode_m1 meshcore-companion-ble --usb --dry-run`

---

## T4: Bootloader → Meshtastic .zip (extract + volume copy)

```
Execute test T4: Flash Meshtastic firmware from bootloader state. 
PRECONDITION: Device must already be in bootloader mode (ELECROWBOOT volume mounted). 
1) Verify ELECROWBOOT is mounted and writable. 
2) Extract .uf2: 'unzip -p builds/firmwares/thinknode_m1/meshtastic-2.8.3-nrf52840.zip firmware-thinknode_m1-2.8.3.65961e2.uf2 > /tmp/firmware-thinknode_m1-2.8.3.65961e2.uf2'. 
3) Copy with 'dd if=/tmp/firmware-thinknode_m1-2.8.3.65961e2.uf2 of=/Volumes/ELECROWBOOT/firmware-thinknode_m1-2.8.3.65961e2.uf2 bs=64k conv=fsync && sync'. 
4) Wait 3s and verify with 'node bin/mesh.mjs verify thinknode_m1'. 
Report pass/fail.
```

**Tags:** `hardware, usb, no-button, bootloader-to-meshtastic`
**Dry-run:** `node bin/mesh.mjs flash thinknode_m1 meshtastic --usb --dry-run`

---

## T5: Meshtastic → MeshCore via BLE OTA (OPTIONAL)

```
Execute test T5: Flash MeshCore via BLE OTA from Meshtastic state. 
OPTIONAL - requires BLE hardware and nRF Connect app. 
1) Verify device shows Meshtastic on /dev/cu.usbmodem2101. 
2) Run 'meshtastic --port /dev/cu.usbmodem2101 --enter-dfu' to enter DFU mode. 
3) Use nRF Connect for Mobile app: scan for 'DfuTarg', connect, select 'builds/firmwares/thinknode_m1/meshcore-companion-ble-1.19.0.zip', start DFU. 
4) After DFU completes, verify with 'node bin/mesh.mjs verify thinknode_m1'. 
Report pass/fail and any BLE issues.
```

**Tags:** `hardware, ble, optional, no-button, meshtastic-to-meshcore-ble`
**Dry-run:** `node bin/mesh.mjs flash thinknode_m1 meshcore-companion-ble --bt --dry-run`

---

## T6: Meshtastic → Meshtastic via BLE OTA (OPTIONAL)

```
Execute test T6: Flash Meshtastic via BLE OTA from Meshtastic state. 
OPTIONAL - requires BLE hardware. 
1) Verify device shows Meshtastic on /dev/cu.usbmodem2101. 
2) Run 'meshtastic --port /dev/cu.usbmodem2101 --ota-update --ble builds/firmwares/thinknode_m1/meshtastic-2.8.3-nrf52840.zip' for BLE OTA update. 
3) Wait for completion (device reboots). 
4) Verify with 'node bin/mesh.mjs verify thinknode_m1'. 
Report pass/fail.
```

**Tags:** `hardware, ble, optional, no-button, meshtastic-to-meshtastic-ble`
**Dry-run:** `node bin/mesh.mjs flash thinknode_m1 meshtastic --bt --dry-run`

---

## Recommended Execution Order (CI/Hardware)

```
# 1. Setup: Ensure device is in bootloader state
#    Double-click reset button on ThinkNode M1

# 2. Run T3 (bootloader → MeshCore)
# 3. Put device back in bootloader (double-click reset)
# 4. Run T4 (bootloader → Meshtastic)

# 5. Run T1 (Meshtastic → MeshCore) - requires T4 completed first
# 6. Run T2 (Meshtastic → Meshtastic) - requires T1 or T4 completed first

# 7. Optional: T5, T6 (require BLE hardware)
```

---

## Dry-Run All Tests (CI Safe)

```bash
# All tests support --dry-run for CI
node bin/mesh.mjs flash thinknode_m1 meshcore-repeater --usb --dry-run      # T1
node bin/mesh.mjs flash thinknode_m1 meshtastic --usb --dry-run            # T2
node bin/mesh.mjs flash thinknode_m1 meshcore-companion-ble --usb --dry-run # T3
node bin/mesh.mjs flash thinknode_m1 meshtastic --usb --dry-run            # T4
node bin/mesh.mjs flash thinknode_m1 meshcore-companion-ble --bt --dry-run  # T5
node bin/mesh.mjs flash thinknode_m1 meshtastic --bt --dry-run             # T6
```

---

## Key Files for Implementation

- `/Users/danielsinclair/vscode/mesh-lora/test-contracts.json` - Full structured test contracts
- `/Users/danielsinclair/vscode/mesh-lora/test-agent-prompts.md` - This file (agent prompts)
- `/Users/danielsinclair/vscode/mesh-lora/bin/mesh.mjs` - Main CLI with flash logic
- `/Users/danielsinclair/vscode/mesh-lora/tools/lib/device.mjs` - Device registry and firmware metadata
- `/Users/danielsinclair/vscode/mesh-lora/Makefile` - Build targets and test aliases
