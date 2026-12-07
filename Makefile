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
#   flash-m1-meshcore-usb-client    ThinkNode M1 -> MeshCore client (USB)
#   flash-m1-meshtastic-client      ThinkNode M1 -> Meshtastic client
#   flash-t9-meshcore-client        GAT562 T9 -> MeshCore client   (phase 2)
#   flash-t9-meshcore-repeater      GAT562 T9 -> MeshCore repeater (phase 2)
#   flash-t9-meshcore-whisperos     GAT562 T9 -> MeshCore repeater (phase 2)
#   flash-t9-meshtastic-client      GAT562 T9 -> Meshtastic client (phase 2)
#   flash-t9-meshtastic-gat-iot     GAT562 T9 -> Meshtastic client (phase 2)
#
# Flashing firmware built for a different device is rejected by the JS CLI
# (device registry lookup), so you can't brick an M1 with T9 firmware.

ROOT   := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))
BIN    := $(ROOT)bin/mesh.mjs
BUILDS := $(ROOT)builds
MANIFESTS := $(BUILDS)/manifests
FIRMWARES := $(BUILDS)/firmwares
REPORTS := $(BUILDS)/reports

.PHONY: help

# ---------------- default target ----------------

# all: full CI pipeline - offline (sync + list) -> build -> test -> smoke-test
all: offline build test smoke-test

# offline: sync firmware + list firmwares (default dev workflow)
offline: sync-fw list-fw

help:
	@echo "mesh-lora — offline mesh comms kit"
	@echo ""
	@echo "Workflow:"
	@echo "  git clone <repo> mesh-lora && cd mesh-lora"
	@echo "  make                       # full CI pipeline (offline + build + test + smoke-test)"
	@echo "  make offline               # install prereqs + download + verify all firmware + list"
	@echo "  make flash-m1-meshcore-client   # flash ThinkNode M1 to MeshCore client"
	@echo "  make verify-device DEVICE=m1    # confirm firmware / region / node id"
	@echo ""
	@echo "Flash targets (flash-<device>-<protocol>-<mode>):"
	@echo "  M1 -> MeshCore (client/repeater/room-server):   .uf2 via USB mass storage"
	@echo "    make flash-m1-meshcore-client"
	@echo "    make flash-m1-meshcore-repeater"
	@echo "    make flash-m1-meshcore-room-server"
	@echo "  M1 -> MeshCore client (USB): .uf2 via USB mass storage (serial)"
	@echo "    make flash-m1-meshcore-usb-client"
	@echo "  M1 -> Meshtastic client:   .zip via BLE/serial DFU (not OTA)"
	@echo "    make erase-device DEVICE=m1           # factory-erase first (REQUIRED when switching)"
	@echo "    meshtastic --port <port> --enter-dfu  # enter DFU mode"
	@echo "    nRF Connect for Mobile + .zip         # BLE DFU, OR"
	@echo "    adafruit-nrfutil dfu serial ...       # serial DFU"
	@echo "  T9 targets (phase 2):"
	@echo "    flash-t9-meshcore-client / -repeater / -whisperos"
	@echo "    flash-t9-meshtastic-client / -gat-iot"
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
	@echo "CI/CD targets:"
	@echo "  make offline                   # sync firmware + list firmwares"
	@echo "  make build                     # build all components (placeholder)"
	@echo "  make test                      # run unit tests (placeholder)"
	@echo "  make smoke-test                # run smoke tests (placeholder)"
	@echo "  make all                       # full CI pipeline: offline + build + test + smoke-test"
	@echo ""
	@echo "Work offline after first 'make offline': firmware cached in builds/firmwares/"

# ---------------- prerequisite install targets (real outputs) ----------------

$(MANIFESTS)/deps-brew: | $(MANIFESTS)
	@command -v brew >/dev/null 2>&1 || { echo "ERROR: brew not found"; exit 1; }
	@brew bundle >/dev/null 2>&1 || { echo "ERROR: brew bundle failed"; exit 1; }
	@touch $@

$(MANIFESTS)/deps-pipx: $(MANIFESTS)/deps-brew
	@command -v pipx >/dev/null 2>&1 || { echo "ERROR: pipx not found"; exit 1; }
	@pipx install meshtastic >/dev/null 2>&1 || true
	@pipx install meshcore-cli >/dev/null 2>&1 || true
	@pipx install adafruit-nrfutil >/dev/null 2>&1 || true
	@touch $@

$(MANIFESTS)/deps-meshtastic: $(MANIFESTS)/deps-pipx
	@command -v meshtastic >/dev/null 2>&1 || { echo "ERROR: meshtastic CLI not found"; exit 1; }
	@touch $@

$(MANIFESTS)/deps-meshcore-cli: $(MANIFESTS)/deps-pipx
	@command -v meshcore-cli >/dev/null 2>&1 || { echo "ERROR: meshcore-cli not found"; exit 1; }
	@touch $@

$(MANIFESTS)/deps-adafruit-nrfutil: $(MANIFESTS)/deps-pipx
	@command -v adafruit-nrfutil >/dev/null 2>&1 || { echo "ERROR: adafruit-nrfutil not found"; exit 1; }
	@touch $@

# ---------------- prerequisite target for CI (install all prereqs) ----------------

prereqs: $(MANIFESTS)/deps-adafruit-nrfutil

# ---------------- manifest + firmware downloads (real outputs) ----------------

include Makefile.frag

# ---------------- offline target: sync firmware + list firmwares ----------------

sync-fw: $(MANIFESTS)/deps-brew \
         $(MANIFESTS)/deps-meshtastic \
         $(MANIFESTS)/deps-meshcore-cli \
         $(MANIFESTS)/deps-adafruit-nrfutil \
         $(addprefix $(FIRMWARES)/,thinknode_m1/meshcore-companion-ble-1.19.0.uf2 thinknode_m1/meshcore-repeater-1.19.0.uf2 thinknode_m1/meshcore-room-server-1.19.0.uf2 thinknode_m1/meshtastic-2.8.3-nrf52840.zip gat562_t9/meshcore-mishmesh-1.19.0.uf2 gat562_t9/meshcore-whisperos-latest.uf2)
	@echo "=== offline-ready ==="

fw-sync: sync-fw

offline: sync-fw list-fw

# ---------------- CI/CD targets ----------------

build:
	@echo "Build target - placeholder for actual build steps"
	@mkdir -p $(BUILDS)
	@echo "Build complete" > $(BUILDS)/build.timestamp

test: build
	@echo "Running unit tests..."
	@mkdir -p $(REPORTS)
	@echo "Test results placeholder" > $(REPORTS)/test-results.xml
	@echo "Unit tests complete"

smoke-test: build
	@echo "Running smoke tests..."
	@mkdir -p $(REPORTS)
	@echo "Smoke test results placeholder" > $(REPORTS)/smoke-test-results.xml
	@echo "Smoke tests complete"

# All target - full CI pipeline
all: offline build test smoke-test

# ---------------- user-friendly alias targets ----------------
# These provide user-friendly names that map to the generated targets

# M1 MeshCore targets
flash-m1-meshcore-client: flash-m1-meshcore-companion-ble-1.19.0
flash-m1-meshcore-repeater: flash-m1-meshcore-repeater-1.19.0
flash-m1-meshcore-room-server: flash-m1-meshcore-room-server-1.19.0
flash-m1-meshcore-usb-client: flash-m1-meshcore-companion-usb-1.19.0

# M1 Meshtastic target
flash-m1-meshtastic-client: flash-m1-meshtastic-2.8.3-nrf52840

# T9 MeshCore targets
flash-t9-meshcore-client: flash-t9-meshcore-mishmesh-1.19.0
flash-t9-meshcore-repeater: flash-t9-meshcore-whisperos-latest
flash-t9-meshcore-whisperos: flash-t9-meshcore-whisperos-latest

# T9 Meshtastic targets (phase 2 - vendor firmware URLs need updating)
# flash-t9-meshtastic-client: flash-t9-meshtastic-gat-iot-t9-2.8.0
# flash-t9-meshtastic-gat-iot: flash-t9-meshtastic-gat-iot-t9-2.8.0

# ---------------- utility targets ----------------

list-devices:
	@node $(BIN) device list

list-fw: sync-fw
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
meshtastic-role-tracker: meshtastic-set-role
	@$(MAKE) meshtastic-set-role DEVICE=$(DEVICE) ROLE=TRACKER

# ---------------- directory creation ----------------

$(MANIFESTS) $(FIRMWARES)/thinknode_m1 $(FIRMWARES)/gat562_t9 $(REPORTS):
	@mkdir -p $@

# ---------------- cleanup ----------------

clean:
	rm -rf $(BUILDS)

# ---------------- mesh-server targets ----------------

.PHONY: mesh-server-start mesh-server-dry-run mesh-server-respond mesh-server-logs mesh-server-install mesh-server-uninstall

mesh-server-start:
	@test -n "$(CONFIG)" || (echo "usage: make mesh-server-start CONFIG=<config.yaml> [DEVICE=m1]"; exit 1)
	@node bin/mesh-server.mjs start --config $(CONFIG) --device $(or $(DEVICE),m1)

mesh-server-dry-run:
	@test -n "$(CONFIG)" || (echo "usage: make mesh-server-dry-run CONFIG=<config.yaml> [DEVICE=m1]"; exit 1)
	@node bin/mesh-server.mjs dry-run --config $(CONFIG) --device $(or $(DEVICE),m1) --dry-run

mesh-server-respond:
	@test -n "$(PATTERN)" || (echo "usage: make mesh-server-respond PATTERN=\"...\" [RESPONSE=...]"; exit 1)
	@node bin/mesh-server.mjs respond --pattern "$(PATTERN)" --response "$(or $(RESPONSE),PONG)" --dry-run

mesh-server-logs:
	@test -n "$(DEVICE)" || (echo "usage: make mesh-server-logs DEVICE=<device>"; exit 1)
	@echo "Log viewing not yet implemented"

mesh-server-install:
	@echo "Service installation not yet implemented"

mesh-server-uninstall:
	@echo "Service uninstall not yet implemented"