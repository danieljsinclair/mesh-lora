# Auto-generated Makefile fragment from device registry
# DO NOT EDIT DIRECTLY - run: node scripts/gen-makefile.mjs > Makefile.frag

$(MANIFESTS)/thinknode_m1.json: | $(MANIFESTS)
	@mkdir -p $(MANIFESTS)
	node $(BIN) manifest refresh thinknode_m1

$(MANIFESTS)/gat562_t9.json: | $(MANIFESTS)
	@mkdir -p $(MANIFESTS)
	node $(BIN) manifest refresh gat562_t9

$(FIRMWARES)/thinknode_m1/meshcore-companion-ble-1.19.0.uf2: $(MANIFESTS)/thinknode_m1.json | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshcore-companion-ble-1.19.0.uf2"; else node $(BIN) fw fetch thinknode_m1 meshcore-companion-ble-1.19.0; fi

$(FIRMWARES)/thinknode_m1/meshcore-repeater-1.19.0.uf2: $(MANIFESTS)/thinknode_m1.json | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshcore-repeater-1.19.0.uf2"; else node $(BIN) fw fetch thinknode_m1 meshcore-repeater-1.19.0; fi

$(FIRMWARES)/thinknode_m1/meshcore-room-server-1.19.0.uf2: $(MANIFESTS)/thinknode_m1.json | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshcore-room-server-1.19.0.uf2"; else node $(BIN) fw fetch thinknode_m1 meshcore-room-server-1.19.0; fi

$(FIRMWARES)/thinknode_m1/meshtastic-2.8.3-nrf52840.zip: $(MANIFESTS)/thinknode_m1.json | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshtastic-2.8.3-nrf52840.zip"; else node $(BIN) fw fetch thinknode_m1 meshtastic-2.8.3-nrf52840; fi

$(FIRMWARES)/gat562_t9/meshcore-mishmesh-1.19.0.uf2: $(MANIFESTS)/gat562_t9.json | $(FIRMWARES)/gat562_t9
	@mkdir -p $(FIRMWARES)/gat562_t9
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshcore-mishmesh-1.19.0.uf2"; else node $(BIN) fw fetch gat562_t9 meshcore-mishmesh-1.19.0; fi

$(FIRMWARES)/gat562_t9/meshcore-meshmesh-1.19.0.uf2: $(MANIFESTS)/gat562_t9.json | $(FIRMWARES)/gat562_t9
	@mkdir -p $(FIRMWARES)/gat562_t9
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshcore-meshmesh-1.19.0.uf2"; else node $(BIN) fw fetch gat562_t9 meshcore-meshmesh-1.19.0; fi

$(FIRMWARES)/gat562_t9/meshcore-whisperos-latest.uf2: $(MANIFESTS)/gat562_t9.json | $(FIRMWARES)/gat562_t9
	@mkdir -p $(FIRMWARES)/gat562_t9
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshcore-whisperos-latest.uf2"; else node $(BIN) fw fetch gat562_t9 meshcore-whisperos-latest; fi

$(FIRMWARES)/gat562_t9/meshtastic-mtools-t9-2.8.1.zip: $(MANIFESTS)/gat562_t9.json | $(FIRMWARES)/gat562_t9
	@mkdir -p $(FIRMWARES)/gat562_t9
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshtastic-mtools-t9-2.8.1.zip"; else node $(BIN) fw fetch gat562_t9 meshtastic-mtools-t9-2.8.1; fi

$(FIRMWARES)/gat562_t9/meshtastic-gat-iot-t9-2.8.0.zip: $(MANIFESTS)/gat562_t9.json | $(FIRMWARES)/gat562_t9
	@mkdir -p $(FIRMWARES)/gat562_t9
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshtastic-gat-iot-t9-2.8.0.zip"; else node $(BIN) fw fetch gat562_t9 meshtastic-gat-iot-t9-2.8.0; fi

$(STAMPS)/firmware-synced: $(FIRMWARES)/thinknode_m1/meshcore-companion-ble-1.19.0.uf2 \\
				$(FIRMWARES)/thinknode_m1/meshcore-repeater-1.19.0.uf2 \\
				$(FIRMWARES)/thinknode_m1/meshcore-room-server-1.19.0.uf2 \\
				$(FIRMWARES)/thinknode_m1/meshtastic-2.8.3-nrf52840.zip \\
				$(FIRMWARES)/gat562_t9/meshcore-mishmesh-1.19.0.uf2 \\
				$(FIRMWARES)/gat562_t9/meshcore-meshmesh-1.19.0.uf2 \\
				$(FIRMWARES)/gat562_t9/meshcore-whisperos-latest.uf2 \\
				$(FIRMWARES)/gat562_t9/meshtastic-mtools-t9-2.8.1.zip \\
				$(FIRMWARES)/gat562_t9/meshtastic-gat-iot-t9-2.8.0.zip | $(STAMPS)
	@touch $@

# ---------------- flash targets (depend on real firmware files) ----------------

flash-m1-meshcore-companion-ble-1.19.0: $(FIRMWARES)/thinknode_m1/meshcore-companion-ble-1.19.0.uf2
	@node $(BIN) flash thinknode_m1 meshcore-companion-ble-1.19.0 $(DRY)

flash-m1-meshcore-repeater-1.19.0: $(FIRMWARES)/thinknode_m1/meshcore-repeater-1.19.0.uf2
	@node $(BIN) flash thinknode_m1 meshcore-repeater-1.19.0 $(DRY)

flash-m1-meshcore-room-server-1.19.0: $(FIRMWARES)/thinknode_m1/meshcore-room-server-1.19.0.uf2
	@node $(BIN) flash thinknode_m1 meshcore-room-server-1.19.0 $(DRY)

flash-m1-meshtastic-2.8.3-nrf52840: $(FIRMWARES)/thinknode_m1/meshtastic-2.8.3-nrf52840.zip
	@node $(BIN) flash thinknode_m1 meshtastic-2.8.3-nrf52840 $(DRY)

flash-t9-meshcore-mishmesh-1.19.0: $(FIRMWARES)/gat562_t9/meshcore-mishmesh-1.19.0.uf2
	@node $(BIN) flash gat562_t9 meshcore-mishmesh-1.19.0 $(DRY)

flash-t9-meshcore-meshmesh-1.19.0: $(FIRMWARES)/gat562_t9/meshcore-meshmesh-1.19.0.uf2
	@node $(BIN) flash gat562_t9 meshcore-meshmesh-1.19.0 $(DRY)

flash-t9-meshcore-whisperos-latest: $(FIRMWARES)/gat562_t9/meshcore-whisperos-latest.uf2
	@node $(BIN) flash gat562_t9 meshcore-whisperos-latest $(DRY)

flash-t9-meshtastic-mtools-t9-2.8.1: $(FIRMWARES)/gat562_t9/meshtastic-mtools-t9-2.8.1.zip
	@node $(BIN) flash gat562_t9 meshtastic-mtools-t9-2.8.1 $(DRY)

flash-t9-meshtastic-gat-iot-t9-2.8.0: $(FIRMWARES)/gat562_t9/meshtastic-gat-iot-t9-2.8.0.zip
	@node $(BIN) flash gat562_t9 meshtastic-gat-iot-t9-2.8.0 $(DRY)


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
meshtastic-role-tracker: meshtastic-set-role
	@$(MAKE) meshtastic-set-role DEVICE=$(DEVICE) ROLE=TRACKER

# ---------------- directory creation ----------------

$(STAMPS) $(MANIFESTS) $(FIRMWARES):
	@mkdir -p $@

# ---------------- cleanup ----------------

clean:
	rm -rf $(BUILDS)

