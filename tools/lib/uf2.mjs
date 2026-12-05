// uf2.mjs — UF2 parse/inspect. Verify a .uf2 header before flashing.
// UF2 format: 512-byte blocks, magic0 0x0A324655, magic1 0x9E5D5157.
// Flag 0x00002000 = has family ID.

import { createReadStream } from 'node:fs';
import { readFileSync } from 'node:fs';

const MAGIC0 = 0x0a324655;
const MAGIC1 = 0x9e5d5157;
const FLAG_FAMILY_ID = 0x00002000;
const BLOCK = 512;

export function parseUf2(filePath) {
  const buf = readFileSync(filePath);
  if (buf.length < BLOCK) throw new Error(`file too small for a UF2 block: ${filePath}`);

  const m0 = buf.readUInt32LE(0);
  const m1 = buf.readUInt32LE(4);
  if (m0 !== MAGIC0 || m1 !== MAGIC1) {
    throw new Error(`not a valid UF2 file (bad magic: 0x${m0.toString(16)} 0x${m1.toString(16)}): ${filePath}`);
  }

  const blocks = [];
  let familyId = null;
  let addrMin = Infinity;
  let addrMax = 0;

  const n = Math.floor(buf.length / BLOCK);
  for (let i = 0; i < n; i++) {
    const b = buf.subarray(i * BLOCK, (i + 1) * BLOCK);
    const mm0 = b.readUInt32LE(0);
    const mm1 = b.readUInt32LE(4);
    if (mm0 !== MAGIC0 || mm1 !== MAGIC1) continue; // skip non-UF2 padding

    const flags = b.readUInt32LE(8);
    const payloadSize = b.readUInt32LE(12);
    const addr = b.readUInt32LE(16);
    const blockNo = b.readUInt32LE(20);
    const totalBlocks = b.readUInt32LE(24);

    if (flags & FLAG_FAMILY_ID) {
      familyId = b.readUInt32LE(28);
    }

    if (payloadSize > 0 && payloadSize <= 476) {
      addrMin = Math.min(addrMin, addr);
      addrMax = Math.max(addrMax, addr + payloadSize);
    }

    blocks.push({ flags, payloadSize, addr, blockNo, totalBlocks, familyId });
  }

  const validBlocks = blocks.filter((b) => b.flags === undefined || true); // all parsed blocks
  const first = blocks[0] || {};

  return {
    valid: blocks.length > 0,
    blockCount: blocks.length,
    firstBlockAddr: first.addr,
    familyId: familyId ? `0x${familyId.toString(16)}` : null,
    addrRange: addrMax > addrMin ? `0x${addrMin.toString(16)}–0x${addrMax.toString(16)}` : null,
    blocks: validBlocks,
  };
}

export function isValidUf2(filePath) {
  try {
    const p = parseUf2(filePath);
    return { valid: p.valid, blockCount: p.blockCount, familyId: p.familyId, addrRange: p.addrRange };
  } catch (e) {
    return { valid: false, error: e.message };
  }
}

export async function streamUf2Blocks(filePath, onBlock) {
  const stream = createReadStream(filePath, { highWaterMark: BLOCK * 64 });
  let leftover = Buffer.alloc(0);
  let index = 0;
  for await (const chunk of stream) {
    const data = leftover.length ? Buffer.concat([leftover, chunk]) : chunk;
    leftover = Buffer.alloc(0);
    const full = Math.floor(data.length / BLOCK) * BLOCK;
    for (let off = 0; off < full; off += BLOCK) {
      await onBlock(data.subarray(off, off + BLOCK), index++);
    }
    leftover = data.subarray(full);
  }
}
