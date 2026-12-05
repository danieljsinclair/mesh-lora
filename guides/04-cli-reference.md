# meshtastic + meshcore CLI cheat sheet

Both CLIs are installed via pipx (see `Brewfile`):

```bash
pipx install meshtastic
pipx install meshcore-cli
pipx install adafruit-nrfutil
```

## meshtastic

```bash
# read device info over serial
meshtastic --port /dev/cu.usbmodem2101 --info

# set region + power
meshtastic --port /dev/cu.usbmodem2101 --set lora.region=EU_868 --set lora.tx_power=22

# enter DFU bootloader
meshtastic --port /dev/cu.usbmodem2101 --enter-dfu

# OTA firmware update over serial
meshtastic --port /dev/cu.usbmodem2101 --ota-update builds/firmwares/thinknode_m1/meshcore-companion-ble-1.19.0.uf2

# export / import config (YAML)
meshtastic --export-config > my_node.yaml
meshtastic --configure my_node.yaml

# quick owner tweak
meshtastic --set-owner "FieldNode1"
```

## meshcore-cli (`meshcli` alias)

```bash
# serial connection at 115200 baud
meshcli -s /dev/tty.usbmodem* info

# BLE (pair first, then -S selects the remembered device)
meshcli -S info

# interactive mode (default when no command)
meshcli
```

Config is stored in `$HOME/.config/meshcore` (default BLE address + history). An `init` script there runs before commands.

## adafruit-nrfutil

```bash
# serial DFU for nRF52840 devices
adafruit-nrfutil --verbose dfu serial --package <firmware.zip> -p /dev/cu.usbmodem2101
```

## Serial port discovery

```bash
make device-list        # lists /dev/cu.usbmodem*
ls /dev/cu.usbmodem*    # raw listing
```
