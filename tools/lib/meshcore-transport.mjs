// tools/lib/meshcore-transport.mjs - MeshCore transport adapter
// Uses meshcore-cli via serial/TCP connection

import { spawn } from '../spawn.mjs';
import { selectPort } from '../device.mjs';

/**
 * MeshCore transport adapter
 * Uses meshcore-cli via serial/TCP connection
 */
export class MeshCoreTransport {
  constructor(options = {}) {
    this.options = {
      port: null,           // Serial port (auto-detect if null)
      host: null,           // TCP host
      port: 5000,           // TCP port (default MeshCore port)
      ...options
    };
    this.handler = null;
    this.process = null;
    this.connected = false;
  }

  async connect() {
    if (this.connected) return;

    const port = await this._resolvePort();
    if (!this.options.host && !port) {
      throw new Error('No port specified and no serial port found. Specify --port or connect via TCP.');
    }

    // Build meshcore-cli command
    const args = [];
    if (this.options.host) {
      args.push('-t', `${this.options.host}:${this.options.port}`);
    } else {
      args.push('-s', port);
    }

    // Start meshcore-cli as a persistent process
    // We'll use a Python script that uses meshcore-py or we can use meshcore-cli directly
    // For now, use meshcore-cli with JSON output
    this.process = spawn('meshcore-cli', args, {
      stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
      env: { ...process.env }
    });

    // Parse JSON lines from stdout
    let buffer = '';
    this.process.stdout.on('data', (data) => {
      buffer += data.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop(); // Keep incomplete line in buffer
      for (const line of lines) {
        if (line.trim()) {
          try {
            const msg = JSON.parse(line);
            this._handleMessage(msg);
          } catch (e) {
            // Ignore non-JSON lines
          }
        }
      }
    });

    this.process.stderr.on('data', (data) => {
      console.error('[meshcore stderr]', data.toString());
    });

    this.process.on('close', (code) => {
      this.connected = false;
      if (code !== 0) {
        console.error(`[meshcore] Process exited with code ${code}`);
      }
    });

    // Wait for connection to be established
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('MeshCore connection timeout')), 10000);
      const checkReady = () => {
        if (this.connected) {
          clearTimeout(timeout);
          resolve();
        } else {
          setTimeout(checkReady, 100);
        }
      };
      checkReady();
    });
  }

  async disconnect() {
    if (this.process) {
      this.process.kill('SIGTERM');
      this.process = null;
    }
    this.connected = false;
  }

  onMessage(handler) {
    this.handler = handler;
  }

  async send(message) {
    if (!this.process || !this.connected) {
      throw new Error('Not connected');
    }
    // Send message via meshcore-cli
    // meshcore-cli supports sending messages via stdin JSON
    this.process.stdin.write(`${JSON.stringify({
      type: 'send',
      text: message.text,
      to: message.toId,
      channel: message.channelId,
      dm: message.isDm
    })}\n`);
  }

  _handleMessage(msg) {
    // Parse MeshCore message format
    // MeshCore JSON format varies - normalize to our MessageContext
    const ctx = this._normalizeMessage(msg);
    if (this.handler) {
      this.handler(ctx);
    }
  }

  _normalizeMessage(msg) {
    // MeshCore message format varies - normalize to our MessageContext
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
    return ctx;
  }

  async _resolvePort() {
    if (this.options.port) return this.options.port;
    if (this.options.host) return null; // TCP mode
    return selectPort();
  }
}

export default MeshCoreTransport;