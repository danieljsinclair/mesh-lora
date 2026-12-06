// tools/lib/transport.mjs - Transport abstraction layer for mesh-server
// Base interface and factory for transport adapters

/**
 * Base transport interface - all transport adapters must implement this
 */
export class TransportAdapter {
  constructor(options = {}) {
    this.options = options;
    this.handler = null;
  }

  /**
   * Connect to the device/transport
   * @returns {Promise<void>}
   */
  async connect() {
    throw new Error('connect() must be implemented by subclass');
  }

  /**
   * Disconnect from the device/transport
   * @returns {Promise<void>}
   */
  async disconnect() {
    throw new Error('disconnect() must be implemented by subclass');
  }

  /**
   * Register a message handler
   * @param {Function} handler - Called with (ctx: MessageContext) for each message
   */
  onMessage(handler) {
    this.handler = handler;
  }

  /**
   * Send a message
   * @param {OutgoingMessage} _message
   * @returns {Promise<void>}
   */
  async send(_message) {
    throw new Error('send() must be implemented by subclass');
  }

  /**
   * Called when a message is received - subclasses should call this
   * @param {MessageContext} ctx
   * @protected
   */
  _emitMessage(ctx) {
    if (this.handler) {
      this.handler(ctx);
    }
  }
}

/**
 * Normalized message context - abstracts away transport differences
 */
export class MessageContext {
  constructor(data = {}) {
    // Message content
    this.text = data.text || '';
    this.rawPacket = data.rawPacket || null;

    // Addressing
    this.fromId = data.fromId || '';
    this.fromName = data.fromName || '';
    this.toId = data.toId || null;
    this.channelId = data.channelId || '';
    this.channelName = data.channelName || '';
    this.isDm = data.isDm || false;
    this.isOutgoing = data.isOutgoing || false;

    // Telemetry
    this.rssi = data.rssi ?? null;
    this.snr = data.snr ?? null;
    this.hops = data.hops ?? null;
    this.path = data.path || '';
    this.pathBytesPerHop = data.pathBytesPerHop ?? null;
    this.packetHash = data.packetHash || '';

    // Location
    this.latitude = data.latitude ?? null;
    this.longitude = data.longitude ?? null;
    this.altitude = data.altitude ?? null;

    // Device info
    this.nodeId = data.nodeId || '';
    this.nodeName = data.nodeName || '';
    this.firmwareVersion = data.firmwareVersion || '';
    this.hardwareModel = data.hardwareModel || '';

    // Region/scoping
    this.region = data.region || '';
    this.scoped = data.scoped ?? false;
    this.transportCode = data.transportCode ?? null;

    // Timing
    this.timestamp = data.timestamp ?? Date.now();
    this.senderTimestamp = data.senderTimestamp ?? null;
  }

  // Helpers
  isDirect() {
    return this.isDm === true;
  }

  isBroadcast() {
    return !this.isDm && !this.channelId;
  }

  isChannel() {
    return !this.isDm && !!this.channelId;
  }

  isChannelNamed(name) {
    return this.channelName === name;
  }

  matchesPublicKey(key) {
    return this.fromId === key;
  }

  // Convert to plain object for serialization
  toJSON() {
    return {
      text: this.text,
      fromId: this.fromId,
      fromName: this.fromName,
      toId: this.toId,
      channelId: this.channelId,
      channelName: this.channelName,
      isDm: this.isDm,
      isOutgoing: this.isOutgoing,
      rssi: this.rssi,
      snr: this.snr,
      hops: this.hops,
      path: this.path,
      pathBytesPerHop: this.pathBytesPerHop,
      packetHash: this.packetHash,
      latitude: this.latitude,
      longitude: this.longitude,
      altitude: this.altitude,
      nodeId: this.nodeId,
      nodeName: this.nodeName,
      firmwareVersion: this.firmwareVersion,
      hardwareModel: this.hardwareModel,
      region: this.region,
      scoped: this.scoped,
      transportCode: this.transportCode,
      timestamp: this.timestamp,
      senderTimestamp: this.senderTimestamp
    };
  }
}

/**
 * Outgoing message structure
 */
export class OutgoingMessage {
  constructor(data = {}) {
    this.text = data.text || '';
    this.toId = data.toId || null;
    this.channelId = data.channelId || '';
    this.channelName = data.channelName || '';
    this.isDm = data.isDm ?? false;
    this.region = data.region || '';
    this.scoped = data.scoped ?? false;
  }
}

/**
 * Transport factory - creates appropriate transport adapter
 * @param {string} type - 'meshtastic' or 'meshcore'
 * @param {Object} options
 * @returns {Promise<TransportAdapter>}
 */
export async function createTransport(type, options = {}) {
  switch (type) {
    case 'meshtastic': {
      const { MeshtasticTransport } = await import('./meshtastic-transport.mjs');
      return new MeshtasticTransport(options);
    }
    case 'meshcore': {
      const { MeshCoreTransport } = await import('./meshcore-transport.mjs');
      return new MeshCoreTransport(options);
    }
    default:
      throw new Error(`Unknown transport type: ${type}`);
  }
}

