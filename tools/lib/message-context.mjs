// tools/lib/message-context.mjs - Message context normalization
// Normalizes messages from different transports to a common format

import { MessageContext } from './transport.mjs';

/**
 * Normalize a Meshtastic packet to MessageContext
 * @param {Object} packet - Raw Meshtastic packet
 * @returns {MessageContext}
 */
export function normalizeMeshtasticMessage(packet) {
  const ctx = {
    text: '',
    rawPacket: packet,
    fromId: '',
    fromName: '',
    toId: null,
    channelId: '',
    channelName: '',
    isDm: false,
    isOutgoing: false,
    rssi: null,
    snr: null,
    hops: null,
    path: '',
    pathBytesPerHop: null,
    packetHash: '',
    latitude: null,
    longitude: null,
    altitude: null,
    nodeId: '',
    nodeName: '',
    firmwareVersion: '',
    hardwareModel: '',
    region: '',
    scoped: false,
    transportCode: null,
    timestamp: Date.now(),
    senderTimestamp: null
  };

  try {
    // Extract text
    if (packet.decoded && packet.decoded.payload) {
      ctx.text = packet.decoded.payload.toString('utf-8');
    }

    // Addressing
    ctx.fromId = packet.fromId || '';
    ctx.fromName = packet.fromName || '';
    ctx.toId = packet.toId !== '^all' ? packet.toId : null;
    ctx.channelId = packet.channel?.toString() || '';
    ctx.channelName = packet.channelName || '';
    ctx.isDm = packet.toId !== '^all' && packet.toId !== undefined;
    ctx.isOutgoing = packet.outgoing || false;

    // Telemetry
    ctx.rssi = packet.rxRssi ?? null;
    ctx.snr = packet.rxSnr ?? null;
    ctx.hops = (packet.hopLimit && packet.hopStart) ? packet.hopLimit - packet.hopStart : null;
    ctx.path = packet.path ? (Array.isArray(packet.path) ? packet.path.map(h => h.toString(16).padStart(2, '0')).join('') : packet.path) : '';
    ctx.pathBytesPerHop = null; // Not directly available
    ctx.packetHash = packet.packetHash || '';

    // Location
    ctx.latitude = packet.latitude ?? null;
    ctx.longitude = packet.longitude ?? null;
    ctx.altitude = packet.altitude ?? null;

    // Device info
    ctx.nodeId = packet.fromId || '';
    ctx.nodeName = packet.fromName || '';
    ctx.firmwareVersion = packet.firmwareVersion || '';
    ctx.hardwareModel = packet.hardwareModel || '';

    // Region/scoping
    ctx.region = packet.region || '';
    ctx.scoped = packet.scoped || false;
    ctx.transportCode = packet.transportCode || null;

    // Timing
    ctx.timestamp = Date.now();
    ctx.senderTimestamp = packet.senderTimestamp || null;

    return new MessageContext(ctx);
  } catch (e) {
    console.error('[message-context] Error normalizing Meshtastic message:', e);
    return new MessageContext({ text: '', rawPacket: packet });
  }
}

/**
 * Normalize a MeshCore message to MessageContext
 * @param {Object} msg - MeshCore message
 * @returns {MessageContext}
 */
export function normalizeMeshcoreMessage(msg) {
  const ctx = {
    text: msg.text || msg.text || '',
    rawPacket: msg,
    fromId: msg.from_id || msg.from_id || msg.from || '',
    fromName: msg.from_name || msg.fromName || '',
    toId: msg.to_id || msg.to_id || msg.to || null,
    channelId: msg.channel_id || msg.channel_id || msg.channel || '',
    channelName: msg.channel_name || msg.channelName || '',
    isDm: msg.is_dm || msg.is_dm || false,
    isOutgoing: msg.is_outgoing || msg.is_outgoing || false,
    rssi: msg.rssi ?? null,
    snr: msg.snr ?? null,
    hops: msg.hops ?? null,
    path: msg.path || '',
    pathBytesPerHop: msg.path_bytes_per_hop ?? null,
    packetHash: msg.packet_hash || msg.packetHash || '',
    latitude: msg.latitude ?? null,
    longitude: msg.longitude ?? null,
    altitude: msg.altitude ?? null,
    nodeId: msg.from_id || msg.from_id || msg.from || '',
    nodeName: msg.from_name || msg.fromName || '',
    firmwareVersion: msg.firmware_version || msg.firmwareVersion || '',
    hardwareModel: msg.hardware_model || msg.hardwareModel || '',
    region: msg.region || '',
    scoped: msg.scoped ?? false,
    transportCode: msg.transport_code ?? null,
    timestamp: Date.now(),
    senderTimestamp: msg.sender_timestamp ?? null
  };

  return new MessageContext(ctx);
}

export { MessageContext } from './transport.mjs';