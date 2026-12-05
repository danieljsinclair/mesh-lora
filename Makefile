# mesh-lora Makefile — KISS.
#
# git clone && make && make flash-m1-meshcore-client
#
# Every cached firmware file and every prerequisite install is a real output.
# No .PHONY (except help). No imperative logic — all logic in bin/mesh.mjs.
#
# Flash target naming: flash-<device>-<protocol>-<mode>
#   flash-m1-meshcore-client        ThinkNode M1 -> MeshCore client (companion)
#   flash-m1-meshcore-repeater      ThinkNode M1 -> MeshCore repeater
#   flash-m1-meshcore-room-server   ThinkNode M1 -> MeshCore room server
#   flash-m1-meshtastic-client      ThinkNode M1 -> Meshtastic client
#   flash-t9-meshcore-client        GAT562 T9 -> MeshCore client   (phase 2)
#   flash-t9-meshcore-repeater      GAT562 T9 -> MeshCore repeater (phase 2)
#   flash-t9-meshtastic-client      GAT562 T9 -> Meshtastic client (phase 2)
#
# Flashing firmware built for a different device is rejected by the JS CLI
# (device registry lookup), so you can't brick an M1 with T9 firmware.

ROOT   := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))
BIN    := $(ROOT)bin/mesh.mjs
BUILDS := $(ROOT)builds
STAMPS := $(BUILDS)/.stamps
MANIFESTS := $(BUILDS)/manifests
FIRMWARES := $(BUILDS)/firmwares

.PHONY: help

# ---------------- default target ----------------

all: help

help:
	@echo "mesh-lora — offline mesh comms kit"
	@echo ""
	@echo "Workflow:"
	@echo "  git clone <repo> mesh-lora && cd mesh-lora"
	@echo "  make                            # install prereqs + download + verify all firmware"
	@echo "  make flash-m1-meshcore-client   # flash ThinkNode M1 to MeshCore client"
	@echo "  make verify-device DEVICE=m1    # confirm firmware / region / node id"
	@echo ""
	@echo "Flash targets (flash-<device>-<protocol>-<mode>):"
	@echo "  M1 -> MeshCore (client/repeater/room-server):   .uf2 via USB mass storage"
	@echo "    make flash-m1-meshcore-client"
	@echo "    make flash-m1-meshcore-repeater"
	@echo "    make flash-m1-meshcore-room-server"
	@echo "  M1 -> Meshtastic client:   .zip via BLE/serial DFU (not OTA)"
	@echo "    make erase-device DEVICE=m1           # factory-erase first (REQUIRED when switching)"
	@echo "    meshtastic --port <port> --enter-dfu  # enter DFU mode"
	@echo "    nRF Connect for Mobile + .zip         # BLE DFU, OR"
	@echo "    adafruit-nrfutil dfu serial ...       # serial DFU"
	@echo "  T9 targets (phase 2):"
	@echo "    flash-t9-meshcore-client / -repeater"
	@echo "    flash-t9-meshtastic-client"
	@echo ""
	@echo "Utility targets:"
	@echo "  make list-devices              # list attached serial ports"
	@echo "  make list-fw                   # list cached firmwares (table)"
	@echo "  make verify-device DEVICE=m1   # verify device after flashing"
	@echo "  make set-config DEVICE=m1 POWER=22 REGION=EU_868 MODE=client"
	@echo "  make erase-device DEVICE=m1    # factory-erase before switching protocol"
	@echo "  make meshtastic-role-client DEVICE=m1       # normal client"
	@echo "  make meshtastic-role-client-mute DEVICE=m1  # receive-only"
	@echo "  make meshtastic-role-router DEVICE=m1       # routes only"
	@echo "  make meshtastic-role-router-client DEVICE=m1 # routes + client"
	@echo "  make meshtastic-role-sensor DEVICE=m1       # low-power sensor"
	@echo "  make meshtastic-role-tracker DEVICE=m1      # GPS tracker"
	@echo ""
	@echo "Work offline after first 'make': firmware cached in builds/firmwares/"

# ---------------- prerequisite stamps (real outputs, installed by make) ----------------

$(STAMPS)/deps-brew: | $(STAMPS)
	@command -v brew >/dev/null 2>&1 || { echo "ERROR: brew not found"; exit 1; }
	@brew bundle >/dev/null 2>&1 || { echo "ERROR: brew bundle failed"; exit 1; }
	@touch $@

$(STAMPS)/deps-pipx: $(STAMPS)/deps-brew | $(STAMPS)
	@command -v pipx >/dev/null 2>&1 || { echo "ERROR: pipx not found"; exit 1; }
	@pipx install meshtastic >/dev/null 2>&1 || true
	@pipx install meshcore-cli >/dev/null 2>&1 || true
	@pipx install adafruit-nrfutil >/dev/null 2>&1 || true
	@touch $@

$(STAMPS)/deps-meshtastic: $(STAMPS)/deps-pipx | $(STAMPS)
	@command -v meshtastic >/dev/null 2>&1 || { echo "ERROR: meshtastic CLI not found"; exit 1; }
	@touch $@

$(STAMPS)/deps-meshcore-cli: $(STAMPS)/deps-pipx | $(STAMPS)
	@command -v meshcore-cli >/dev/null 2>&1 || { echo "ERROR: meshcore-cli not found"; exit 1; }
	@touch $@

$(STAMPS)/deps-adafruit-nrfutil: $(STAMPS)/deps-pipx | $(STAMPS)
	@command -v adafruit-nrfutil >/dev/null 2>&1 || { echo "ERROR: adafruit-nrfutil not found"; exit 1; }
	@touch $@

# ---------------- manifest + firmware downloads (real outputs) ----------------

$(MANIFESTS)/thinknode_m1.json: | $(MANIFESTS)
	@mkdir -p $(MANIFESTS)
	node $(BIN) manifest refresh thinknode_m1

M1_COMMON_DEP := $(MANIFESTS)/thinknode_m1.json

$(FIRMWARES)/thinknode_m1/meshcore-companion-ble-1.19.0.uf2: $(M1_COMMON_DEP) | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	node $(BIN) fw fetch thinknode_m1 meshcore-companion-ble

$(FIRMWARES)/thinknode_m1/meshcore-repeater-1.19.0.uf2: $(M1_COMMON_DEP) | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	node $(BIN) fw fetch thinknode_m1 meshcore-repeater

$(FIRMWARES)/thinknode_m1/meshcore-room-server-1.19.0.uf2: $(M1_COMMON_DEP) | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	node $(BIN) fw fetch thinknode_m1 meshcore-room-server

$(FIRMWARES)/thinknode_m1/meshtastic-2.8.3-nrf52840.zip: $(M1_COMMON_DEP) | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	node $(BIN) fw fetch thinknode_m1 meshtastic

$(STAMPS)/firmware-synced: $(FIRMWARES)/thinknode_m1/meshcore-companion-ble-1.19.0.uf2 \
                        $(FIRMWARES)/thinknode_m1/meshcore-repeater-1.19.0.uf2 \
                        $(FIRMWARES)/thinknode_m1/meshcore-room-server-1.19.0.uf2 \
                        $(FIRMWARES)/thinknode_m1/meshtastic-2.8.3-nrf52840.zip | $(STAMPS)
	@touch $@

# ---------------- default target: sync everything ----------------

fw-sync: $(STAMPS)/deps-brew \
         $(STAMPS)/deps-meshtastic \
         $(STAMPS)/deps-meshcore-cli \
         $(STAMPS)/deps-adafruit-nrfutil \
         $(STAMPS)/firmware-synced
	@echo "=== offline-ready ==="

# ---------------- flash targets (depend on real firmware files) ----------------
# flash-<device>-<protocol>-<mode> — wrong device firmware is rejected by CLI

flash-m1-meshcore-client: $(FIRMWARES)/thinknode_m1/meshcore-companion-ble-1.19.0.uf2
	@node $(BIN) flash thinknode_m1 meshcore-companion-ble $(DRY)

flash-m1-meshcore-repeater: $(FIRMWARES)/thinknode_m1/meshcore-repeater-1.19.0.uf2
	@node $(BIN) flash thinknode_m1 meshcore-repeater $(DRY)

flash-m1-meshcore-room-server: $(FIRMWARES)/thinknode_m1/meshcore-room-server-1.19.0.uf2
	@node $(BIN) flash thinknode_m1 meshcore-room-server $(DRY)

flash-m1-meshtastic-client: $(FIRMWARES)/thinknode_m1/meshtastic-2.8.3-nrf52840.zip
	@node $(BIN) flash thinknode_m1 meshtastic $(DRY)

# ---------------- utility targets ----------------

list-devices:
	@node $(BIN) device list

list-fw:
	@node $(BIN) fw list --table

verify-device:
	@test -n "$(DEVICE)" || (echo "usage: make verify-device DEVICE=<device>"; exit 1)
	@node $(BIN) verify $(DEVICE)

set-config:
	@test -n "$(DEVICE)" || (echo "usage: make set-config DEVICE=<device> POWER=<N> REGION=<REG> MODE=<mode>"; exit 1)
	@node $(BIN) config-set $(DEVICE) power=$(POWER) region=$(REGION) mode=$(MODE) $(DRY)

erase-device:
	@test -n "$(DEVICE)" || (echo "usage: make erase-device DEVICE=<device>"; exit 1)
	@node $(BIN) erase $(DEVICE) $(DRY)

# Meshtastic role targets (run AFTER flashing Meshtastic firmware)
meshtastic-set-role:
	@node $(BIN) role-set $(DEVICE) $(ROLE) $(DRY)

# Shortcuts for common roles
meshtastic-role-client: meshtastic-set-role
	@$(MAKE) meshtastic-set-role DEVICE=$(DEVICE) ROLE=CLIENT
meshtastic-role-client-mute: meshtastic-set-role
	@$(MAKE) meshtastic-set-role DEVICE=$(DEVICE) ROLE=CLIENT_MUTE
meshtastic-role-router: meshtastic-set-role
	@$(MAKE) meshtastic-set-role DEVICE=$(DEVICE) ROLE=ROUTER
meshtastic-role-router-client: meshtastic-set-role
	@$(MAKE) meshtastic-set-role DEVICE=$(DEVICE) ROLE=ROUTER_CLIENT
meshtastic-role-sensor: meshtastic-set-role
	@$(MAKE) meshtastic-set-role DEVICE=$(DEVICE) ROLE=SENSOR
meshtastic-role-tracker: meshtastic-role-tracker
	@$(MAKE) meshtastic-set-role DEVICE=$(DEVICE) ROLE=TRACKER

# ---------------- directory creation ----------------

$(STAMPS) $(MANIFESTS) $(FIRMWARES)/thinknode_m1:
	@mkdir -p $@

# ---------------- cleanup ----------------

clean:
	rm -rf $(BUILDS)
