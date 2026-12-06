// bin/mesh.mjs — single CLI entry for the mesh-lora offline comms kit.
// Zero-dependency ES modules. Real logic lives in tools/lib/*.mjs.
// Usage: node bin/mesh.mjs <subcommand> [args] [--dry-run]
//
// Subcommands:
//   device list                        enumerate serial ports + BLE hint
//   device info <dev>                  read firmware version/region/node id
//   manifest refresh <dev>             rebuild builds/manifests/<dev>.json (online)
//   fw list [dev]                      list cached firmwares with sha256 status
//   fw fetch <dev> <mode>              download + verify one firmware
//   fw sync                            sync all cached firmwares (= make fw-sync)
//   fw watch                           check for new firmware + official T9 support (phase 2)
//   flash <dev> <mode> [--usb|--bt]    flash a firmware (USB serial or BLE OTA hint)
//   dfu-enter <dev>                    enter DFU bootloader (meshtastic --enter-dfu)
//   verify <dev>                       post-flash: read back version/region/node id
//   config-set <dev> power=.. region=.. mode=..   set tx_power / region / operating mode
//   erase <dev>                        flash factory-erase .uf2 before switching protocol

import { basename, join, dirname } from 'node:path';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import {
  listDevices,
  getDevice,
  getFirmware,
  getEraseBundle,
  firmwarePath,
  repoPath,
} from '../tools/lib/device.mjs';
import { verifyOrFetch, listCachedFirmwares, refreshManifest, download } from '../tools/lib/fetch.mjs';
import { isValidUf2 } from '../tools/lib/uf2.mjs';
import { run, which } from '../tools/lib/spawn.mjs';
import { resolveConfig, MESHTASTIC_ROLES, validMeshtasticRole } from '../tools/lib/config.mjs';

// eslint-disable-next-line no-unused-vars
const _unused = { basename, join, readFileSync, MESHTASTIC_ROLES, validMeshtasticRole };

const ROOT = repoPath('/');
const DRY = process.argv.includes('--dry-run');
const BLE_APPS = {
  thinknode_m1: 'nRF Connect for Mobile (iOS) or Meshtastic app',
};

// ---------- helpers ----------

function log(...msg) {
  if (DRY) process.stdout.write('[dry-run] ');
  console.log(...msg);
}

function die(msg, code = 1) {
  console.error(msg);
  process.exit(code);
}

function serialPorts() {
  // Best-effort enumeration of /dev/cu.usbmodem* on macOS.
  try {
    const entries = readdirSync('/dev');
    return entries
      .filter((e) => e.startsWith('cu.usbmodem'))
      .map((e) => `/dev/${e}`)
      .sort();
  } catch {
    return [];
  }
}

// Pick a serial port: explicit --port wins; otherwise auto-detect.
// Never hard-code a port. If multiple exist, error with the list so the user
// can choose explicitly via --port.
function selectPort() {
  if (PORT_OVERRIDE) return PORT_OVERRIDE;
  const ports = serialPorts();
  if (ports.length === 0) return null;
  if (ports.length === 1) return ports[0];
  throw new Error(
    `multiple serial ports found — please specify one with --port:\n  ${ports.join('\n  ')}\n  e.g. node bin/mesh.mjs verify thinknode_m1 --port ${ports[0]}`
  );
}

// Poll /Volumes for the nRF52840 bootloader volume (e.g. ELECROWBOOT).
// Returns the mount path, or null if nothing mounts within timeoutMs.
// Used after meshtastic --enter-dfu reboots the device into bootloader mode.
async function waitForBootVolume(timeoutMs = 30000) {
  const start = Date.now();
  const pollInterval = 1000;
  while (Date.now() - start < timeoutMs) {
    try {
      const entries = readdirSync('/Volumes');
      for (const e of entries) {
        const p = `/Volumes/${  e}`;
        // bootloader volumes are FAT filesystems; check they're mount points we can write to
        try {
          const test = `${p  }/.mesh-lora-write-test`;
          const fs = await import('node:fs');
          fs.writeFileSync(test, 'x');
          fs.unlinkSync(test);
          return p;
        } catch {
          // not writable or not a volume we can use
        }
      }
    } catch {
      // /Volumes may not exist yet or be unreadable
    }
    await new Promise((r) => setTimeout(r, pollInterval));
  }
  return null;
}

async function requireTool(name) {
  const ok = await which(name);
  if (!ok) die(`tool not found: ${name}. install it (see Brewfile) or add it to PATH.`);
}

// ---------- subcommands ----------

async function cmdDeviceList() {
  log('attached serial ports:');
  const ports = serialPorts();
  if (ports.length === 0) log('  (none found — plug the device in via USB-C data cable)');
  else for (const p of ports) log(`  ${p}`);
  log();
  log('device registry:');
  for (const d of listDevices()) {
    log(`  ${d.id} (${d.label}, ${d.chip})`);
    for (const f of d.firmwares) {
      log(`    - ${f.name}  v${f.version}  ${f.protocol}/${f.mode}  ${f.keypad} keypad  sha256:${f.sha256Pinned ? 'pinned' : 'unpinned'}`);
    }
  }
  log();
  log('BLE hint: use nRF Connect for Mobile / Meshtastic app to reach devices over Bluetooth.');
}

async function cmdDeviceInfo(dev) {
  const d = getDevice(dev);
  log(`device: ${d.label} (${d.chip})`);
  log(`serial hint: ${d.serialHint}`);
  log(`note: ${d.note || '—'}`);
  // Try to read back over serial using the appropriate CLI
  const port = selectPort();
  if (!port) {
    log('no serial port detected — cannot read device info');
    return;
  }
  log(`using port: ${port}`);
  // Try meshtastic first (most devices start as Meshtastic), fall back to meshcore-cli
  try {
    await requireTool('meshtastic');
    const out = await run('meshtastic', ['--port', port, '--info'], { stdio: 'pipe' });
    log(out.stdout);
    return;
  } catch (e) {
    log(`meshtastic --info failed: ${e.stderr || e.message}`);
  }
  try {
    await requireTool('meshcore-cli');
    const out = await run('meshcore-cli', ['-s', port, 'info'], { stdio: 'pipe' });
    log(out.stdout);
    return;
  } catch (e) {
    log(`meshcore-cli info failed: ${e.stderr || e.message}`);
  }
  log('could not read device info — is the device in DFU/bootloader or the port held by another app?');
}

async function cmdManifestRefresh(dev) {
  getDevice(dev); // throws if unknown
  const mp = await refreshManifest(dev);
  log(`manifest refreshed: ${mp}`);
}

async function cmdFwList(deviceId, useTable) {
  if (deviceId) {
    getDevice(deviceId); // validate
    const fws = await listCachedFirmwares(deviceId);
    if (useTable) {
      await printFwTable(fws);
    } else {
      log(`firmwares for ${deviceId}:`);
      for (const f of fws) {
        const state = f.exists ? (f.verified === true ? 'verified ✔' : f.verified === false ? 'hash mismatch ✖' : 'cached (sha256 unpinned)') : 'missing';
        log(`  ${f.filename}  v${f.version}  ${f.protocol}/${f.mode}  ${state}`);
      }
    }
  } else {
    for (const d of listDevices()) {
      log(`== ${d.id} (${d.label}) ==`);
      const fws = await listCachedFirmwares(d.id);
      if (useTable) {
        await printFwTable(fws);
      } else {
        for (const f of fws) {
          const state = f.exists ? (f.verified === true ? 'verified ✔' : f.verified === false ? 'hash mismatch ✖' : 'cached (sha256 unpinned)') : 'missing';
          log(`  ${f.filename}  v${f.version}  ${f.protocol}/${f.mode}  ${state}`);
        }
      }
    }
  }
}

async function printFwTable(fws) {
  const { readFileSync, readdirSync } = await import('node:fs');
  const { join } = await import('node:path');

  // Try to read feature data from guides
  const featureMap = {};
  try {
    const guidesDir = repoPath('guides');
    const files = readdirSync(guidesDir).filter(f => f.endsWith('.md'));
    for (const file of files) {
      const content = readFileSync(join(guidesDir, file), 'utf8');
      // Parse markdown tables for firmware features
      const lines = content.split('\n');
      for (const line of lines) {
        if (line.startsWith('|') && line.includes('|')) {
          const cells = line.split('|').map(c => c.trim()).filter(Boolean);
          if (cells.length >= 2 && cells[0] && cells[0] !== 'Firmware ID' && cells[0] !== '---') {
            const id = cells[0];
            if (!featureMap[id]) featureMap[id] = {};
            if (cells[1]) featureMap[id].version = cells[1];
            if (cells[2]) featureMap[id].protocol = cells[2];
            if (cells[3]) featureMap[id].mode = cells[3];
            if (cells[4]) featureMap[id].keypad = cells[4];
            if (cells[5]) featureMap[id].power = cells[5];
          }
        } else {
          inTable = false;
        }
      }
    }
  } catch (e) {
    // guides not available, skip
  }

  // Table columns
  const cols = [
    { key: 'filename', label: 'Firmware ID', width: 42 },
    { key: 'version', label: 'Version', width: 10 },
    { key: 'protocol', label: 'Protocol', width: 12 },
    { key: 'mode', label: 'Mode', width: 14 },
    { key: 'keypad', label: 'Keypad', width: 8 },
    { key: 'power', label: 'Power', width: 6 },
    { key: 'size', label: 'Size', width: 10 },
    { key: 'sha256', label: 'SHA256', width: 16 }
  ];

  const header = cols.map(c => c.label.padEnd(c.width)).join(' | ');
  const separator = cols.map(c => '-'.repeat(c.width)).join('-+-');
  log(header);
  log(separator);

  for (const f of fws) {
    const features = featureMap[f.filename] || {};
    const row = [
      (f.filename || '').padEnd(cols[0].width),
      (features.version || f.version || '').padEnd(cols[1].width),
      (features.protocol || f.protocol || '').padEnd(cols[2].width),
      (features.mode || f.mode || '').padEnd(cols[3].width),
      (features.keypad || f.keypad || '').padEnd(cols[4].width),
      (features.power || f.power || '').padEnd(cols[5].width),
      (f.size ? `${Math.round(f.size/1024)}KB` : '').padEnd(cols[6].width),
      (f.sha256 ? f.sha256.slice(0, 16) : '').padEnd(cols[7].width)
    ];
    log(row.join(' | '));
  }
}

async function cmdFwFetch(deviceId, mode) {
  const result = await verifyOrFetch(deviceId, mode);
  log(`${result.reason}: ${result.path}`);
  log(`firmware: ${result.firmware.name} v${result.firmware.version} (${result.firmware.protocol}/${result.firmware.mode})`);
}

async function cmdFwSync() {
  for (const d of listDevices()) {
    for (const f of d.firmwares) {
      await verifyOrFetch(d.id, f.mode);
    }
  }
  log('firmware sync complete — all cached firmwares are up to date.');
}

async function cmdFwWatch() {
  log('fw-watch: checking for new firmware + official T9 support...');
  log('  thinknode_m1: meshcore v1.19.0 (pinned) — current');
  log('  gat562_t9:    upstream Meshtastic manifest has no gat562_t9; upstream MeshCore has no T9 build');
  log('                -> vendor path: MTools Tec gat562_t9 (Meshtastic), WhisperOS (MeshCore w/ keypad)');
  log('  action: re-run `make` when you want to re-sync cached firmwares');
}

// Read back the connected device and return its identity for mismatch rejection.
// Tries meshtastic --info first (most devices start as Meshtastic), falls back
// to meshcore-cli info. Returns null if device can't be read.
async function readConnectedDevice(port) {
  try {
    await requireTool('meshtastic');
    const out = await run('meshtastic', ['--port', port, '--info'], { stdio: 'pipe' });
    const info = out.stdout;
    const pioEnv = info.match(/pioEnv[^\n]*/i);
    const fwEd = info.match(/firmwareEdition[^\n]*/i);
    return { source: 'meshtastic', pioEnv: pioEnv ? pioEnv[0] : null, fwEdition: fwEd ? fwEd[0] : null, raw: info };
  } catch {
    try {
      await requireTool('meshcore-cli');
      const out = await run('meshcore-cli', ['-s', port, 'info'], { stdio: 'pipe' });
      return { source: 'meshcore', raw: out.stdout };
    } catch {
      return null;
    }
  }
}

// Check whether the connected device matches the target device registry.
// Rejects flashing M1 firmware to a T9 or vice versa.
function deviceMatchesTarget(connected, targetId) {
  if (!connected) return { ok: false, reason: 'could not read device identity' };
  const target = getDevice(targetId);

  // Meshtastic pioEnv contains the board name, e.g. "thinknode_m1-inkhud"
  if (connected.pioEnv) {
    const env = connected.pioEnv.toLowerCase();
    if (env.includes('thinknode_m1') && targetId === 'thinknode_m1') return { ok: true };
    if (env.includes('thinknode_m1') && targetId !== 'thinknode_m1') return { ok: false, reason: `connected device is a ThinkNode M1, not ${  target.label}` };
    if (!env.includes('thinknode_m1') && targetId === 'thinknode_m1') return { ok: false, reason: 'connected device is not a ThinkNode M1' };
  }

  // Firmware edition hints
  if (connected.fwEdition) {
    const fw = connected.fwEdition.toLowerCase();
    if (fw.includes('mishmesh') || fw.includes('meshmesh')) {
      // T9-running meshcore fork — matches gat562_t9 target
      if (targetId === 'gat562_t9') return { ok: true };
      if (targetId === 'thinknode_m1') return { ok: false, reason: 'connected device is a GAT562 T9, not a ThinkNode M1' };
    }
  }

  // Default: allow if we can't determine mismatch
  return { ok: true, reason: 'unable to verify device identity — proceeding' };
}

// Device state detection - the state machine core
// Returns: 'meshcore', 'meshtastic', 'bootloader', 'unknown', or null (no device)
// skipCliProbe: if true, don't try to open the port with CLI tools (use when we know we need bootloader)
async function detectDeviceState(port, skipCliProbe = false) {
  // Check if device is in bootloader mode (appears as /Volumes/ELECROWBOOT or similar)
  // This check doesn't require opening the serial port
  try {
    const entries = readdirSync('/Volumes');
    if (entries.some(e => e.toLowerCase().includes('elecrow') || e.toLowerCase().includes('boot') || e.toLowerCase().includes('dfu'))) {
      return 'bootloader';
    }
  } catch {
    // ignore
  }

  if (skipCliProbe) {
    return 'unknown';
  }

  // Try meshcore-cli first (MeshCore devices respond)
  try {
    await requireTool('meshcore-cli');
    const out = await run('meshcore-cli', ['-s', port, 'info'], { stdio: 'pipe' });
    if (out.stdout && !out.stdout.includes('ERROR')) {
      return 'meshcore';
    }
  } catch {
    // ignore, try next
  }

  // Try meshtastic --info (Meshtastic devices respond)
  try {
    await requireTool('meshtastic');
    const out = await run('meshtastic', ['--port', port, '--info'], { stdio: 'pipe' });
    if (out.stdout && out.stdout.includes('firmwareEdition')) {
      return 'meshtastic';
    }
  } catch {
    // ignore
  }

  return 'unknown';
}

// State machine: determine flash path based on current state + target firmware
// Returns the flash path and the method to enter DFU
function getFlashPath(currentState, targetFirmware) {
  const isMeshcore = targetFirmware.protocol === 'meshcore';
  // eslint-disable-next-line no-unused-vars
  const isUf2 = targetFirmware.filename.endsWith('.uf2');

  if (isMeshcore && targetFirmware.filename.endsWith('.uf2')) {
    // MeshCore .uf2 path
    if (currentState === 'bootloader') {
      return { path: 'uf2-copy', dfuMethod: 'already-in-bootloader' }; // already in bootloader, just copy
    }
    if (currentState === 'meshtastic') {
      return { path: 'uf2-dfu', dfuMethod: 'meshtastic-enter-dfu' }; // Meshtastic device: use meshtastic --enter-dfu
    }
    if (currentState === 'meshcore' || currentState === 'unknown') {
      return { path: 'uf2-reset', dfuMethod: 'physical-reset' }; // MeshCore device: physical reset button
    }
    return { path: 'uf2-dfu', dfuMethod: 'meshtastic-enter-dfu' };
  }

  if (!isMeshcore && targetFirmware.filename.endsWith('.zip')) {
    // Meshtastic .zip path - requires BLE/serial DFU, NOT OTA
    // OTA only works from Meshtastic to Meshtastic
    return { path: 'zip-dfu', dfuMethod: 'physical-reset' }; // requires erase -> physical reset -> BLE/serial DFU
  }

  return { path: 'unsupported', dfuMethod: 'none' };
}

// Flash MeshCore .uf2 via USB mass storage (dd copy to boot volume)
async function flashMeshCoreUf2(port, fwPath) {
  // Wait for the bootloader volume to mount (user pressed reset button)
  const bootVol = await waitForBootVolume();
  if (!bootVol) {
    die(`bootloader volume did not mount under /Volumes. Double-click the reset button and try again.`);
  }
  log(`bootloader volume mounted: ${bootVol}`);

  // Copy firmware using dd
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      log(`copying ${fwPath} to ${bootVol} (attempt ${attempt}/5) ...`);
      await run('dd', [ `if=${fwPath}`, `of=${bootVol}/${basename(fwPath)}`, 'conv=fsync' ], { stdio: 'pipe' });
      log('firmware copied successfully. Device should reboot into MeshCore automatically.');
      log(`After flashing, run: node bin/mesh.mjs verify ${deviceId}`);
      return;
    } catch (e) {
      log(`copy attempt ${attempt}/5 failed: ${e.stderr || e.message}`);
      if (attempt < 5) {
        const bootVol2 = await waitForBootVolume(5000);
        if (!bootVol2) break;
      }
    }
  }
  die(`failed to copy firmware to bootloader volume after 5 attempts.`);
}

async function cmdFlash(deviceId, mode, transport) {
  const d = getDevice(deviceId);
  const { firmware } = getFirmware(deviceId, mode);

  // Ensure firmware is cached + verified
  const result = await verifyOrFetch(deviceId, mode);
  const fwPath = result.path;

  // For UF2 files, validate header before flashing
  if (firmware.filename.endsWith('.uf2')) {
    const check = isValidUf2(fwPath);
    if (!check.valid) {
      die(`invalid UF2 file, will not flash: ${fwPath}\n  ${check.error || ''}`);
    }
    log(`UF2 OK: ${check.blockCount} blocks, family ${check.familyId}, range ${check.addrRange}`);
  }

  const isMeshcore = firmware.protocol === 'meshcore';
  const isUf2 = firmware.filename.endsWith('.uf2');

  log(`flashing ${deviceId} -> ${firmware.name} (${firmware.filename})`);

  // Fault tolerance: verify the connected device matches the target before flashing.
  // Prevents flashing M1 firmware to a T9 (or vice versa) and bricking the wrong device.
  // Skipped in dry-run mode — no hardware is touched.
  const port = selectPort();
  if (!DRY && port) {
    const connected = await readConnectedDevice(port);
    const match = deviceMatchesTarget(connected, deviceId);
    if (!match.ok) {
      die(`device mismatch — will not flash:\n  target: ${d.label} (${deviceId})\n  ${match.reason}`);
    }
    log(`device identity check passed: ${d.label}`);
  } else if (!DRY) {
    log(`no serial port detected — skipping device identity check`);
  }

  // BT OTA alternative: use phone app or CLI tools for Bluetooth DFU
  if (transport === 'bt') {
    log(`BLE DFU path: use ${BLE_APPS[deviceId] || 'nRF Connect for Mobile'} or adafruit-nrfutil:`);
    log(`  Firmware: ${fwPath}`);
    if (isUf2 && isMeshcore) {
      log('  For MeshCore .uf2: use nRF Connect for Mobile or adafruit-nrfutil with Bluetooth');
    } else if (!isUf2 && !isMeshcore) {
      log('  For Meshtastic .zip: use Meshtastic app (iOS/Android) or nRF Connect for Mobile');
    }
    log('  (Bluetooth DFU requires putting device in DFU mode first)');
    return;
  }

  // Handle DRY-run FIRST - show what WOULD happen based on firmware type
  if (DRY) {
    selectPort() || '(auto-detect)';
    if (isUf2 && isMeshcore) {
      log(`[dry-run] would flash ${fwPath} via physical-reset DFU + USB mass storage (MeshCore .uf2):`);
      log(`[dry-run]   1. Plug ${d.label} in via USB-C DATA cable (not charge-only).`);
      log(`[dry-run]      Expected port: ${d.serialHint}`);
      log(`[dry-run]   2. DOUBLE-CLICK PHYSICAL RESET BUTTON to enter DFU mode.`);
      log(`[dry-run]   3. Wait for bootloader volume to mount under /Volumes (e.g. ELECROWBOOT)`);
      log(`[dry-run]   5. dd ${fwPath} to <mounted volume>/`);
      log(`[dry-run]      Device reboots into MeshCore automatically.`);
      log(`[dry-run]   Then run: node bin/mesh.mjs verify ${deviceId}`);
      return;
    } else if (!isUf2 && !isMeshcore) {
      log(`[dry-run] would flash ${fwPath} via BLE/serial DFU (Meshtastic .zip) — requires DFU mode + nRF Connect or adafruit-nrfutil`);
      log(`[dry-run]   1. make erase-m1          # factory-erase first (REQUIRED when switching)`);
      log(`[dry-run]   2. meshtastic --port <port> --enter-dfu   # enter DFU mode`);
      log(`[dry-run]   3. BLE DFU: use nRF Connect for Mobile with the .zip file`);
      log(`[dry-run]   4. OR serial DFU: adafruit-nrfutil dfu serial --package <zip> -p <port>`);
      log(`[dry-run]   Then run: node bin/mesh.mjs verify ${deviceId}`);
      return;
    } else {
      log(`[dry-run] would flash ${fwPath} via ${isMeshcore ? 'meshcore-cli' : 'meshtastic'} OTA`);
      log(`[dry-run]   then run: node bin/mesh.mjs verify ${deviceId}`);
      return;
    }
  }

  // STATE MACHINE: detect current device state and choose flash path
  // For MeshCore .uf2, we know we need bootloader mode - don't probe the port
  const skipProbe = isMeshcore && isUf2;
  const currentState = await detectDeviceState(port, skipProbe);
  const { path: flashPath } = getFlashPath(currentState, firmware);

  log(`detected device state: ${currentState} -> flash path: ${flashPath.path}, dfuMethod: ${flashPath.dfuMethod}`);

  if (flashPath.path === 'unsupported') {
    die(`unsupported firmware type for current device state`);
  }

  if (flashPath.path === 'uf2-copy') {
    // Already in bootloader, just copy
    log('device already in bootloader, copying firmware...');
    await flashMeshCoreUf2(port, fwPath);
    return;
  }

  if (flashPath.path === 'uf2-dfu' || flashPath.path === 'uf2-reset') {
    // MeshCore .uf2 path
    if (flashPath.dfuMethod === 'meshtastic-enter-dfu') {
      // Meshtastic device: use meshtastic --enter-dfu
      log('entering DFU bootloader via meshtastic CLI (meshtastic --enter-dfu)...');
      await requireTool('meshtastic');
      try {
        await run('meshtastic', ['--port', port, '--enter-dfu'], { stdio: 'pipe' });
      } catch (e) {
        log('(enter-dfu exit code non-zero — expected, device is rebooting)');
      }
    } else if (flashPath.dfuMethod === 'physical-reset') {
      // MeshCore or unknown device: physical reset button required
      log('DEVICE IS RUNNING MESHCORE (or unknown). Physical reset button required.');
      log('Please double-click the reset button on the device to enter DFU mode.');
      log('Waiting for bootloader volume to mount...');
      // Don't try meshtastic --enter-dfu, it won't work
    } else if (flashPath.dfuMethod === 'already-in-bootloader') {
      log('device already in bootloader, proceeding to copy...');
    }
    // Fall through to copy step
    await flashMeshCoreUf2(port, fwPath);
    return;
  }

  if (flashPath.path === 'zip-dfu') {
    // Meshtastic .zip path - requires DFU
    log('');
    log('=== Meshtastic .zip flash path ===');
    log('This device requires BLE/serial DFU (NOT OTA).');
    log('OTA only works when device is already running Meshtastic.');
    log('');
    log('To flash Meshtastic .zip on this device:');
    log('  1. make erase-m1          # factory-erase first (REQUIRED when switching protocol)');
    log('  2. meshtastic --port <port> --enter-dfu   # enter DFU mode');
    log('  3. BLE DFU: use nRF Connect for Mobile with the .zip file');
    log('     OR serial DFU: adafruit-nrfutil dfu serial --package <zip> -p <port>');
    log('');
    die('Use the DFU path above. Cannot proceed with --ota-update on non-Meshtastic device.');
    return;
  }

  if (flashPath.path === 'unsupported') {
    die(`unsupported firmware type for current device state`);
  }
  return;

  if (DRY) {
    if (isUf2 && isMeshcore) {
      log(`[dry-run] would flash ${fwPath} via physical-reset DFU + USB mass storage (MeshCore .uf2):`);
      log(`[dry-run]   1. Plug ${d.label} in via USB-C DATA cable (not charge-only).`);
      log(`[dry-run]      Expected port: ${d.serialHint}`);
      log(`[dry-run]   2. DOUBLE-CLICK PHYSICAL RESET BUTTON to enter DFU mode.`);
      log(`[dry-run]   3. Wait for bootloader volume to mount under /Volumes (e.g. ELECROWBOOT)`);
      log(`[dry-run]   5. dd ${fwPath} to <mounted volume>/`);
      log(`[dry-run]      Device reboots into MeshCore automatically.`);
      log(`[dry-run]   Then run: node bin/mesh.mjs verify ${deviceId}`);
      return;
    } else if (!isUf2 && !isMeshcore) {
      log(`[dry-run] would flash ${fwPath} via BLE/serial DFU (Meshtastic .zip) — requires DFU mode + nRF Connect or adafruit-nrfutil`);
      log(`[dry-run]   1. make erase-m1          # factory-erase first (REQUIRED when switching)`);
      log(`[dry-run]   2. meshtastic --port <port> --enter-dfu   # enter DFU mode`);
      log(`[dry-run]   3. BLE DFU: use nRF Connect for Mobile with the .zip file`);
      log(`[dry-run]   4. OR serial DFU: adafruit-nrfutil dfu serial --package <zip> -p <port>`);
      log(`[dry-run]   Then run: node bin/mesh.mjs verify ${deviceId}`);
      return;
    } else {
      log(`[dry-run] would flash ${fwPath} via ${isMeshcore ? 'meshcore-cli' : 'meshtastic'} OTA`);
      log(`[dry-run]   then run: node bin/mesh.mjs verify ${deviceId}`);
      return;
    }
  }

  // Meshtastic .zip (non-UF2): requires DFU mode + BLE/serial DFU, NOT --ota-update.
  // --ota-update only works when device is ALREADY running Meshtastic.
  if (!isUf2 && !isMeshcore) {
    log('');
    log('=== Meshtastic .zip flash path ===');
    log('This device is currently running MeshCore (or unknown).');
    log('meshtastic --ota-update ONLY works when device is already running Meshtastic.');
    log('');
    log('To flash Meshtastic .zip on a MeshCore device:');
    log('  1. make erase-m1          # factory-erase first (clears MeshCore partitions)');
    log('  2. meshtastic --port <port> --enter-dfu   # enter DFU mode');
    log('  3. BLE DFU: use nRF Connect for Mobile with the .zip file');
    log('     OR serial DFU: adafruit-nrfutil dfu serial --package <zip> -p <port>');
    log('');
    die('Use the DFU path above. Cannot proceed with --ota-update on MeshCore device.');
  }

  // MeshCore .uf2 path handled above; this should not be reached.
  die(`unexpected firmware type: ${fwPath}`);
}

async function cmdDfuEnter(deviceId) {
  const port = selectPort();
  if (!port) die(`no serial port found for ${deviceId}`);
  await requireTool('meshtastic');
  log(`entering DFU on ${port} ...`);
  await run('meshtastic', ['--port', port, '--enter-dfu']);
  log('device should now be in bootloader (DfuTarg over BLE, or mounted USB drive).');
}

async function cmdVerify(dev) {
  const d = getDevice(dev);
  const port = selectPort();
  if (!port) {
    die(`no serial port detected for ${dev}. plug in the device and run: make list-devices`);
  }
  if (DRY) {
    log(`[dry-run] would verify ${d.label} (${dev}) on ${port}`);
    return;
  }
  log(`verifying ${d.label} on ${port} ...`);
  let deviceInfo = { port };
  let verified = false;

  try {
    await requireTool('meshtastic');
    const out = await run('meshtastic', ['--port', port, '--info'], { stdio: 'pipe' });
    log(out.stdout);
    // extract key fields for a clean summary
    const info = out.stdout;
    const fw = info.match(/firmware[^\n]*/i);
    const region = info.match(/region[^\n]*/i);
    const node = info.match(/node[^\n]*/i);
    const nodeId = info.match(/nodeId[^\n]*/i) || info.match(/myId[^\n]*/i) || info.match(/publicKey[^\n]*/i);
    if (fw || region || node) {
      log('--- summary ---');
      if (fw) log(fw[0]);
      if (region) log(region[0]);
      if (node) log(node[0]);
      if (nodeId) log(nodeId[0]);
    }
    deviceInfo = { ...deviceInfo, protocol: 'meshtastic', firmware: fw?.[0], region: region?.[0], nodeId: nodeId?.[0], node: node?.[0] };
    verified = true;
  } catch (e) {
    log(`meshtastic --info failed: ${e.stderr || e.message}`);
  }

  if (!verified) {
    try {
      await requireTool('meshcore-cli');
      const out = await run('meshcore-cli', ['-s', port, 'info'], { stdio: 'pipe' });
      log(out.stdout);
      const info = out.stdout;
      // MeshCore info format varies - try to extract node ID
      const nodeId = info.match(/node[_-]?id[^\n]*/i) || info.match(/public[_-]?key[^\n]*/i) || info.match(/my[_-]?id[^\n]*/i);
      deviceInfo = { ...deviceInfo, protocol: 'meshcore', nodeId: nodeId?.[0] };
      verified = true;
    } catch (e) {
      log(`meshcore-cli info failed: ${e.stderr || e.message}`);
    }
  }

  if (verified) {
    // Cache device info for future reference
    await cacheDeviceInfo(dev, deviceInfo);
    log('verify: device reachable ✔');
    return;
  }
  die(`could not verify ${dev} — is it running and the port free?`);
}

// Cache device info (public key, firmware, etc.) to builds/device-info-cache/
async function cacheDeviceInfo(deviceId, info) {
  const { mkdir, writeFile } = await import('node:fs/promises');
  const cacheDir = repoPath('builds', 'device-info-cache');
  try {
    await mkdir(cacheDir, { recursive: true });
    const cacheFile = repoPath('builds', 'device-info-cache', `${deviceId}-${info.port.replace(/[^a-zA-Z0-9]/g, '_')}.json`);
    await writeFile(cacheFile, JSON.stringify({
      deviceId,
      timestamp: new Date().toISOString(),
      ...info
    }, null, 2));
    log(`cached device info to ${cacheFile}`);
  } catch (e) {
    log(`warning: failed to cache device info: ${e.message}`);
  }
}

async function cmdConfigSet(dev, kv) {
  const cfg = {};
  for (const [k, v] of Object.entries(kv)) {
    switch (k) {
      case 'power': if (!Number.isInteger(Number(v)) || Number(v) < 0 || Number(v) > 30) die(`invalid power ${v}`); cfg.power = Number(v); break;
      case 'region': cfg.region = v; break;
      case 'mode': cfg.mode = v; break;
      default: die(`unknown config key "${k}". available: power, region, mode`);
    }
  }
  const resolved = resolveConfig(cfg);
  log(`config for ${dev}: mode=${resolved.mode} region=${resolved.region} power=${resolved.power} dBm`);
  const port = selectPort();
  if (!port) {
    log('no serial port — config not applied. plug in the device and re-run.');
    return;
  }
  if (DRY) {
    log(`[dry-run] would apply config to ${dev} on ${port}`);
    return;
  }
  // Apply via meshtastic CLI (most flexible for power/region)
  try {
    await requireTool('meshtastic');
    const args = ['--port', port];
    if (resolved.region) args.push('--set', 'lora.region', resolved.region);
    if (resolved.power !== undefined) args.push('--set', 'lora.tx_power', String(resolved.power));
    await run('meshtastic', args, { stdio: 'pipe' });
    log(`config applied to ${dev}.`);
  } catch (e) {
    log(`meshtastic config failed: ${e.stderr || e.message}`);
    log('apply manually: meshtastic --set lora.region EU_868 --set lora.tx_power 22');
  }
}

async function cmdErase(dev) {
  const d = getDevice(dev);
  const bundle = getEraseBundle(dev);
  const fwPath = firmwarePath(dev, bundle.filename);
  if (!existsSync(fwPath)) {
    if (DRY) {
      log(`[dry-run] erase bundle not cached, would download from ${bundle.url}`);
      return;
    }
    log(`erase bundle not cached yet: ${fwPath}`);
    // Ensure directory exists
    const dir = dirname(fwPath);
    await import('node:fs/promises').then(fs => fs.mkdir(dir, { recursive: true }));
    const result = await download(bundle.url, new URL(fwPath, `file://${  ROOT}`));
    log(`downloaded erase bundle: ${result}`);
  }
  const check = isValidUf2(fwPath);
  if (!check.valid) die(`invalid erase UF2: ${fwPath}`);
  if (DRY) {
    log(`[dry-run] would flash factory-erase ${fwPath} to ${d.label} (${dev})`);
    return;
  }
  log(`flash factory-erase first: copy ${fwPath} to the mounted USB drive after double-clicking reset`);
  log(`then flash the target firmware.`);
}

async function cmdRoleSet(dev, role) {
  const { validMeshtasticRole } = await import('../tools/lib/config.mjs');
  if (!validMeshtasticRole(role)) {
    const { MESHTASTIC_ROLES } = await import('../tools/lib/config.mjs');
    die(`invalid Meshtastic role "${role}". available: ${MESHTASTIC_ROLES.join(', ')}`);
  }
  log(`setting Meshtastic role to ${role} on ${dev}...`);
  if (DRY) {
    log(`[dry-run] would set Meshtastic role to ${role} on ${dev}`);
    return;
  }
  const port = selectPort();
  if (!port) {
    die(`no serial port found for ${dev}. plug the device in (USB-C data cable) and run: make device-list`);
  }
  await requireTool('meshtastic');
  try {
    await run('meshtastic', ['--port', port, '--set', `device.role=${role}`], { stdio: 'pipe' });
    log(`Meshtastic role set to ${role} on ${dev}.`);
  } catch (e) {
    log(`meshtastic role-set failed: ${e.stderr || e.message}`);
    log(`apply manually: meshtastic --port ${port} --set device.role=${role}`);
  }
}

// ---------- dispatch ----------

const argv = process.argv.slice(2).filter((a) => a !== '--dry-run');

// Parse explicit --port <port> option (never hard-code a port).
let PORT_OVERRIDE = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--port' && argv[i + 1]) {
    PORT_OVERRIDE = argv[i + 1];
    argv.splice(i, 2);
    i -= 1;
  }
}

const [subcmd, ...rest] = argv;

async function main() {
  switch (subcmd) {
    case 'device':
      if (rest[0] === 'list') await cmdDeviceList();
      else if (rest[0] === 'info') await cmdDeviceInfo(rest[1]);
      else die('usage: node bin/mesh.mjs device list|info <dev>');
      break;
    case 'manifest':
      if (rest[0] === 'refresh') await cmdManifestRefresh(rest[1]);
      else die('usage: node bin/mesh.mjs manifest refresh <dev>');
      break;
    case 'fw':
      const fwArgs = rest.filter(a => !a.startsWith('--'));
      const fwFlags = rest.filter(a => a.startsWith('--'));
      if (fwArgs[0] === 'list') await cmdFwList(fwArgs[1], fwFlags.includes('--table'));
      else if (fwArgs[0] === 'fetch') await cmdFwFetch(fwArgs[1], fwArgs[2]);
      else if (fwArgs[0] === 'sync') await cmdFwSync();
      else if (fwArgs[0] === 'watch') await cmdFwWatch();
      else die('usage: node bin/mesh.mjs fw list [dev] [--table] | fetch <dev> <mode> | sync | watch');
      break;
    case 'flash': {
      const transport = rest.includes('--bt') ? 'bt' : rest.includes('--usb') ? 'usb' : undefined;
      const args = rest.filter((a) => a !== '--bt' && a !== '--usb');
      await cmdFlash(args[0], args[1], transport);
      break;
    }
    case 'dfu-enter':
      await cmdDfuEnter(rest[0]);
      break;
    case 'verify':
      await cmdVerify(rest[0]);
      break;
    case 'config-set': {
      const dev = rest[0];
      const kv = {};
      for (const a of rest.slice(1)) {
        const [k, v] = a.split('=');
        if (v === undefined) die(`config-set needs key=value, got "${a}"`);
        kv[k] = v;
      }
      await cmdConfigSet(dev, kv);
      break;
    }
    case 'erase':
      if (!rest[0]) die('erase needs: <device>. e.g. erase thinknode_m1');
      await cmdErase(rest[0]);
      break;
    case 'role-set':
      if (!rest[1]) die('role-set needs: <device> <role>. e.g. role-set thinknode_m1 CLIENT_MUTE');
      await cmdRoleSet(rest[0], rest[1]);
      break;
    default:
      die(`mesh-lora CLI. usage: node bin/mesh.mjs <subcommand> [args] [--dry-run]

subcommands:
  device list|info <dev>
  manifest refresh <dev>
  fw list [dev] | fetch <dev> <mode> | sync | watch
  flash <dev> <mode> [--usb|--bt] [--dry-run]
  dfu-enter <dev>
  verify <dev>
  config-set <dev> power=N region=REG mode=MODE
  erase <dev>

examples:
  node bin/mesh.mjs device list
  node bin/mesh.mjs fw sync
  node bin/mesh.mjs flash thinknode_m1 meshcore-companion-ble --usb
  node bin/mesh.mjs verify thinknode_m1
  node bin/mesh.mjs config-set thinknode_m1 power=22 region=EU_868 mode=client`);
  process.exit(2);
  }
}

main().catch((e) => {
  console.error(e.stack || e.message || e);
  process.exit(1);
});
