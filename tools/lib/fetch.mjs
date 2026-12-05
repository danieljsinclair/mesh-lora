// fetch.mjs — download + sha256 verify + cache management.
// Firmware files are build artifacts: fetched into builds/firmwares/, never committed.
// If a file already exists and its sha256 matches the manifest, it's reused (offline).

import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { firmwarePath, manifestPath, repoPath } from './device.mjs';

const CHUNK = 64 * 1024;

export async function sha256OfFile(filePath) {
  const hash = createHash('sha256');
  const stream = createReadStream(filePath, { highWaterMark: CHUNK });
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest('hex');
}

export async function download(url, dest) {
  mkdirSync(fileURLToPath(new URL('..', dest)), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed ${res.status} ${res.statusText} for ${url}`);
  if (!res.body) throw new Error(`no body for ${url}`);
  const file = createWriteStream(fileURLToPath(dest));
  await pipeline(res.body, file);
  return dest;
}

export async function verifyOrFetch(deviceId, mode) {
  const { firmware } = await importFirmware(deviceId, mode);
  const dest = new URL(firmwarePath(deviceId, firmware.filename), `file://${  repoPath('/')}`);
  const exists = existsSync(fileURLToPath(dest));

  if (exists) {
    const actual = await sha256OfFile(fileURLToPath(dest));
    const pinned = firmware.sha256;
    if (pinned && actual === pinned) {
      return { path: fileURLToPath(dest), firmware, fetched: false, reason: 'already cached and verified' };
    }
    if (!pinned) {
      // sha256 not pinned yet — trust existing file, record hash
      return { path: fileURLToPath(dest), firmware, fetched: false, reason: 'already cached (sha256 not pinned)' };
    }
    // hash mismatch — re-download
  }

  await download(firmware.url, dest);
  const actual = await sha256OfFile(fileURLToPath(dest));
  const pinned = firmware.sha256;
  if (pinned && actual !== pinned) {
    throw new Error(
      `sha256 mismatch for ${firmware.filename}:\n  expected ${pinned}\n  actual   ${actual}`
    );
  }
  return { path: fileURLToPath(dest), firmware, fetched: true, reason: 'downloaded and verified' };
}

// Import helper (device.mjs exports aren't directly usable as named imports here due to ESM graph)
// re-export what we need by importing dynamically
async function importFirmware(deviceId, modeOrName) {
  const { getDevice, getFirmware } = await import('./device.mjs');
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

export async function listCachedFirmwares(deviceId) {
  const { getDevice, firmwarePath } = await import('./device.mjs');
  const d = getDevice(deviceId);
  const dir = repoPath('builds', 'firmwares', deviceId);
  const results = [];
  for (const f of d.firmwares) {
    const full = firmwarePath(deviceId, f.filename);
    const exists = existsSync(full);
    let actual = null;
    if (exists) {
      try { actual = await sha256OfFile(full); } catch { actual = 'unreadable'; }
    }
    results.push({ ...f, exists, actualSha256: actual, verified: pinnedMatches(f, actual) });
  }
  return results;
}

function pinnedMatches(f, actual) {
  if (!f.sha256) return null;
  if (!actual) return false;
  return f.sha256 === actual;
}

export async function refreshManifest(deviceId) {
  // Regenerate builds/manifests/<device>.json from the device registry.
  // This is the "download everything once" step — run while online.
  const { getDevice } = await import('./device.mjs');
  const d = getDevice(deviceId);
  const manifest = {
    device: d.id,
    chip: d.chip,
    maintainer: d.maintainer,
    source: d.source,
    generated: new Date().toISOString(),
    note: d.note,
    firmwares: d.firmwares.map((f) => ({
      name: f.name,
      version: f.version,
      mode: f.mode,
      protocol: f.protocol,
      chip: f.chip,
      source: f.source,
      url: f.url,
      filename: f.filename,
      sha256: f.sha256,
      size: f.size,
      keypad: f.keypad,
      ble: f.ble,
      serial: f.serial,
      reset_required: f.reset_required,
      note: f.note,
    })),
    erase: d.erase,
  };
  const mp = manifestPath(deviceId);
  mkdirSync(repoPath('builds', 'manifests'), { recursive: true });
  const text = `${JSON.stringify(manifest, null, 2)  }\n`;
  const fs = await import('node:fs');
  fs.writeFileSync(mp, text);
  return mp;
}
