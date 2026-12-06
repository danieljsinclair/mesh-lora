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

$(FIRMWARES)/thinknode_m1/meshcore-companion-usb-1.19.0.uf2: $(MANIFESTS)/thinknode_m1.json | $(FIRMWARES)/thinknode_m1
	@mkdir -p $(FIRMWARES)/thinknode_m1
	@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch meshcore-companion-usb-1.19.0.uf2"; else node $(BIN) fw fetch thinknode_m1 meshcore-companion-usb-1.19.0; fi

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

# ---------------- flash targets (depend on real firmware files) ----------------

flash-m1-meshcore-companion-ble-1.19.0: $(FIRMWARES)/thinknode_m1/meshcore-companion-ble-1.19.0.uf2
	@node $(BIN) flash thinknode_m1 meshcore-companion-ble-1.19.0 $(DRY)

flash-m1-meshcore-companion-usb-1.19.0: $(FIRMWARES)/thinknode_m1/meshcore-companion-usb-1.19.0.uf2
	@node $(BIN) flash thinknode_m1 meshcore-companion-usb-1.19.0 $(DRY)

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

