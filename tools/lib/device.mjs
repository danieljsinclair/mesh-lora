// device.mjs — single source of truth for every supported mesh device.
// Adding a future device means one registry entry here; nothing else is copied.
// All paths are absolute or repo-relative; no cwd dependence.

import { existsSync } from 'node:fs';

const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, ''); // repo root (no trailing slash)

// ---------- device registry ----------
// Each device: chip, serial port hint, firmware matrix, erase bundle.
// `firmwares[].url` is the canonical download source (rebuilt by `make`).
// `firmwares[].sha256` is verified on every fetch; empty means "verify not yet pinned".
// `keypad`: 'full' | 'partial' | 'none'. `reset_required`: physical reset double-click needed for USB UF2.

export const DEVICES = {
  thinknode_m1: {
    label: 'ThinkNode M1',
    chip: 'nrf52840',
    serialHint: '/dev/cu.usbmodem*',
    productName: 'elecrow_eink',
    maintainer: 'meshcore-dev / upstream',
    source: 'prebuilt',
    note: 'E-ink node. No per-device Meshtastic uf2 in upstream manifest (generic nrf52840 only).',
    aliases: ['m1'],
    firmwares: [
      {
        name: 'meshcore-companion-ble-1.19.0',
        version: '1.19.0',
        mode: 'client',
        protocol: 'meshcore',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/meshcore-dev/MeshCore/releases/download/companion-v1.19.0/ThinkNode_M1_companion_radio_ble-v1.19.0-a292187.uf2',
        filename: 'meshcore-companion-ble-1.19.0.uf2',
        sha256: 'b68f272b4a4e6982a953245fb03a4528967a734937a607553b2b4fac151b83d7',
        size: 806912,
        keypad: 'none',
        ble: true,
        serial: true,
        reset_required: true,
      },
      {
        name: 'meshcore-companion-usb-1.19.0',
        version: '1.19.0',
        mode: 'client-usb',
        protocol: 'meshcore',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/meshcore-dev/MeshCore/releases/download/companion-v1.19.0/ThinkNode_M1_companion_radio_usb-v1.19.0-a292187.uf2',
        filename: 'meshcore-companion-usb-1.19.0.uf2',
        sha256: '',
        size: 806912,
        keypad: 'none',
        ble: false,
        serial: true,
        reset_required: true,
      },
      {
        name: 'meshcore-repeater-1.19.0',
        version: '1.19.0',
        mode: 'repeater',
        protocol: 'meshcore',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/meshcore-dev/MeshCore/releases/download/repeater-v1.19.0/ThinkNode_M1_repeater-v1.19.0-a292187.uf2',
        filename: 'meshcore-repeater-1.19.0.uf2',
        sha256: '26512a3b01f4fc8055eee5329d011362017bef0ebc45cea263fe85bafb9c174c',
        size: 652800,
        keypad: 'none',
        ble: false,
        serial: true,
        reset_required: true,
      },
      {
        name: 'meshcore-room-server-1.19.0',
        version: '1.19.0',
        mode: 'room-server',
        protocol: 'meshcore',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/meshcore-dev/MeshCore/releases/download/room-server-v1.19.0/ThinkNode_M1_room_server-v1.19.0-a292187.uf2',
        filename: 'meshcore-room-server-1.19.0.uf2',
        sha256: '4106755b4e37510b7b817896af0179f9edb24f8b73373844ac264ca4e3dd9672',
        size: 631808,
        keypad: 'none',
        ble: false,
        serial: true,
        reset_required: true,
      },
      {
        name: 'meshtastic-2.8.3-nrf52840',
        version: '2.8.3',
        mode: 'client',
        protocol: 'meshtastic',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/meshtastic/firmware/releases/download/v2.8.3.65961e2/firmware-nrf52840-2.8.3.65961e2.zip',
        filename: 'meshtastic-2.8.3-nrf52840.zip',
        sha256: '',
        size: 58704384,
        keypad: 'none',
        ble: true,
        serial: true,
        reset_required: true,
        note: 'Generic nrf52840 build, no per-device uf2. Reference only.',
      },
    ],
    erase: {
      name: 'meshtastic-nrf52-factory-erase-v3-s140-7.3.0',
      url: 'https://raw.githubusercontent.com/meshtastic/firmware/develop/bin/Meshtastic_nRF52_factory_erase_v3_S140_7.3.0.uf2',
      filename: 'factory-erase.uf2',
      sha256: '',
      note: 'Flash first when switching Meshtastic <-> MeshCore',
    },
  },
  gat562_t9: {
    label: 'GAT562 T9 (MTools Tec)',
    chip: 'nrf52840',
    serialHint: '/dev/cu.usbmodem*',
    productName: 'GAT562',
    maintainer: 'MTools Tec / GAT-IoT',
    source: 'prebuilt',
    note: 'T9 keyboard device. Supports MeshCore (MishMesh, MeshMesh, WhisperOS) and Meshtastic (MTools Tec build).',
    aliases: ['t9'],
    firmwares: [
      {
        name: 'meshcore-mishmesh-1.19.0',
        version: '1.19.0',
        mode: 'client',
        protocol: 'meshcore',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/burakcan/MeshCore-mishmesh/releases/download/mishmesh-v1.7.0/GAT562_30S_Mesh_Kit_companion_radio_ble_mishmesh_mm-v1.7.0_mc-v1.18.0-1809e67.uf2',
        filename: 'meshcore-mishmesh-1.19.0.uf2',
        sha256: '',
        size: 800000,
        keypad: 'full',
        ble: true,
        serial: true,
        reset_required: true,
      },
      {
        name: 'meshcore-meshmesh-1.19.0',
        version: '1.19.0',
        mode: 'client',
        protocol: 'meshcore',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/IKrasnodymov/meshmesh/releases/download/v1.19.0/GAT562_T9_companion_radio_ble-v1.19.0.uf2',
        filename: 'meshcore-meshmesh-1.19.0.uf2',
        sha256: '',
        size: 800000,
        keypad: 'full',
        ble: true,
        serial: true,
        reset_required: true,
        note: 'MeshMesh build for GAT562 T9 - check GitHub releases for availability (may not be published yet)',
      },
      {
        name: 'meshcore-whisperos-latest',
        version: 'latest',
        mode: 'client',
        protocol: 'meshcore',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/ssaprus/WhisperOS/releases/download/v1.5/gat562_30s_mesh_kit-whisper-1.5-b53db1a-sc-kb.uf2',
        filename: 'meshcore-whisperos-latest.uf2',
        sha256: '',
        size: 800000,
        keypad: 'full',
        ble: true,
        serial: true,
        reset_required: true,
        note: 'WhisperOS build for GAT562 T9 with keypad support - v1.5',
      },
      {
        name: 'meshtastic-mtools-t9-2.8.1',
        version: '2.8.1',
        mode: 'client',
        protocol: 'meshtastic',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://github.com/MToolsTec/firmware/releases/download/v2.8.1/gat562_t9-2.8.1.zip',
        filename: 'meshtastic-mtools-t9-2.8.1.zip',
        sha256: '',
        size: 50000000,
        keypad: 'full',
        ble: true,
        serial: true,
        reset_required: true,
        note: 'MTools Tec Meshtastic build with full T9 keyboard support',
      },
      {
        name: 'meshtastic-gat-iot-t9-2.8.0',
        version: '2.8.0',
        mode: 'client',
        protocol: 'meshtastic',
        chip: 'nrf52840',
        source: 'prebuilt',
        url: 'https://flasher.gat-iot.com/flasher/api/file/MT-GAT562-T9-stable-v2.8.0',
        filename: 'meshtastic-gat-iot-t9-2.8.0.zip',
        sha256: '',
        size: 50000000,
        keypad: 'full',
        ble: true,
        serial: true,
        reset_required: true,
        note: 'GAT-IoT Meshtastic build with full T9 keyboard support',
      },
    ],
    erase: {
      name: 'meshtastic-nrf52-factory-erase-v3-s140-7.3.0',
      url: 'https://raw.githubusercontent.com/meshtastic/firmware/develop/bin/Meshtastic_nRF52_factory_erase_v3_S140_7.3.0.uf2',
      filename: 'factory-erase.uf2',
      sha256: '',
      note: 'Flash first when switching Meshtastic <-> MeshCore',
    },
  },
};

export function listDevices() {
  return Object.entries(DEVICES).map(([id, d]) => ({
    id,
    label: d.label,
    chip: d.chip,
    serialHint: d.serialHint,
    firmwares: d.firmwares.map((f) => ({
      name: f.name,
      version: f.version,
      mode: f.mode,
      protocol: f.protocol,
      keypad: f.keypad,
      size: f.size,
      sha256Pinned: Boolean(f.sha256),
    })),
  }));
}

export function getDevice(id) {
  // Allow aliases
  const ALIASES = {
    m1: 'thinknode_m1',
    t9: 'gat562_t9',
  };
  const canonicalId = ALIASES[id] || id;
  const d = DEVICES[canonicalId];
  if (!d) throw new Error(`unknown device: ${id}. known: ${Object.keys(DEVICES).join(', ')} (aliases: ${Object.keys(ALIASES).join(', ')})`);
  return d;
}

export function getFirmware(deviceId, modeOrName) {
  const d = getDevice(deviceId);
  const f =
    d.firmwares.find((x) => x.mode === modeOrName) ||
    d.firmwares.find((x) => x.name === modeOrName) ||
    d.firmwares.find((x) => x.name.startsWith(`${modeOrName}-`));
  if (!f) {
    const modes = d.firmwares.map((x) => `${x.mode} (${x.name})`).join(', ');
    throw new Error(`device ${deviceId} has no firmware for mode/name "${modeOrName}". available: ${modes}`);
  }
  return { device: d, firmware: f };
}

export function getEraseBundle(deviceId) {
  const d = getDevice(deviceId);
  return d.erase;
}

export function repoPath(...parts) {
  return new URL(parts.join('/'), `file://${ROOT}/`).pathname;
}

export function buildsDir() {
  return repoPath('builds');
}

export function manifestsDir() {
  return repoPath('builds', 'manifests');
}

export function firmwaresDir(deviceId) {
  return repoPath('builds', 'firmwares', deviceId);
}

export function manifestPath(deviceId) {
  return repoPath('builds', 'manifests', `${deviceId}.json`);
}

export function firmwarePath(deviceId, filename) {
  // Resolve alias to canonical ID first
  const ALIASES = {
    m1: 'thinknode_m1',
    t9: 'gat562_t9',
  };
  const canonicalId = ALIASES[deviceId] || deviceId;
  return repoPath('builds', 'firmwares', canonicalId, filename);
}

// Helper: does a firmware file exist on disk with the right name?
export function firmwareExists(deviceId, filename) {
  return existsSync(firmwarePath(deviceId, filename));
}
