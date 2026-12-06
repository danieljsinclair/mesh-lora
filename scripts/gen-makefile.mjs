#!/usr/bin/env node
// gen-makefile.mjs - Generate Makefile fragment from device registry
// Run with: node scripts/gen-makefile.mjs > Makefile.frag

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

// Load device registry
const deviceModule = await import('../tools/lib/device.mjs');
const { DEVICES, listDevices } = deviceModule;

function escapeForMake(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/\$/g, '$$');
}

function generateManifestRules() {
  const lines = [];
  for (const [deviceId, device] of Object.entries(DEVICES)) {
    lines.push(
      `$(MANIFESTS)/${deviceId}.json: | $(MANIFESTS)`,
      `\t@mkdir -p $(MANIFESTS)`,
      `\tnode $(BIN) manifest refresh ${deviceId}`,
      ''
    );
  }
  return lines.join('\n');
}

function generateFirmwareRules() {
  const lines = [];
  for (const [deviceId, device] of Object.entries(DEVICES)) {
    for (const firmware of device.firmwares) {
      const dep = `$(MANIFESTS)/${deviceId}.json`;
      const target = `$(FIRMWARES)/${deviceId}/${firmware.filename}`;
      lines.push(
        `${target}: $(MANIFESTS)/${deviceId}.json | $(FIRMWARES)/${deviceId}`,
        `\t@mkdir -p $(FIRMWARES)/${deviceId}`,
        `\t@if [ "$(DRY)" = "--dry-run" ]; then echo "[dry-run] would fetch ${firmware.filename}"; else node $(BIN) fw fetch ${deviceId} ${firmware.name}; fi`,
        ''
      );
    }
  }
  return lines.join('\n');
}

function generateFirmwareSyncedStamp() {
  const allFirmwareTargets = [];
  for (const [deviceId, device] of Object.entries(DEVICES)) {
    for (const firmware of device.firmwares) {
      allFirmwareTargets.push(`$(FIRMWARES)/${deviceId}/${firmware.filename}`);
    }
  }
  return [
    `$(STAMPS)/firmware-synced: ${allFirmwareTargets.join(' \\\\\n\t\t\t\t') } | $(STAMPS)`,
    '\t@touch $@',
    ''
  ].join('\n');
}

function generateFlashTargets() {
  const lines = ['# ---------------- flash targets (depend on real firmware files) ----------------', ''];

  for (const [deviceId, device] of Object.entries(DEVICES)) {
    const deviceAlias = device.aliases ? device.aliases[0] : deviceId;

    // Group firmwares by protocol-mode to handle duplicates
    const byProtocolMode = {};
    for (const firmware of device.firmwares) {
      const key = `${firmware.protocol}-${firmware.mode}`;
      if (!byProtocolMode[key]) byProtocolMode[key] = [];
      byProtocolMode[key].push(firmware);
    }

    for (const [protoMode, firmwares] of Object.entries(byProtocolMode)) {
      const [protocol, mode] = protoMode.split('-');
      const deviceAlias = device.aliases ? device.aliases[0] : deviceId;

      for (let i = 0; i < firmwares.length; i++) {
        const fw = firmwares[i];
        // Use firmware name for unique target name (e.g., flash-m1-meshcore-companion-ble-1.19.0)
        const target = `flash-${deviceAlias}-${fw.name}`;
        const dep = `$(FIRMWARES)/${deviceId}/${fw.filename}`;
        lines.push(
          `${target}: ${dep}`,
          `\t@node $(BIN) flash ${deviceId} ${fw.name} $(DRY)`,
          ''
        );
      }
    }
  }
  return lines.join('\n');
}

function generateUtilityTargets() {
  return `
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
`;
}

function generateDirectoryRules() {
  return `$(STAMPS) $(MANIFESTS) $(FIRMWARES):
	@mkdir -p $@

# ---------------- cleanup ----------------

clean:
	rm -rf $(BUILDS)
`;
}

function generateCleanup() {
  return `
# ---------------- cleanup ----------------

clean:
	rm -rf $(BUILDS)
`;
}

// Main generation
const output = [
  '# Auto-generated Makefile fragment from device registry',
  '# DO NOT EDIT DIRECTLY - run: node scripts/gen-makefile.mjs > Makefile.frag',
  '',
  generateManifestRules(),
  generateFirmwareRules(),
  generateFirmwareSyncedStamp(),
  generateFlashTargets(),
  generateUtilityTargets(),
  generateDirectoryRules(),
].join('\n');

console.log(output);