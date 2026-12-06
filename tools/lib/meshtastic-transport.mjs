// tools/lib/meshtastic-transport.mjs - Meshtastic transport adapter
// Uses meshtastic Python package via serial/TCP connection

import { spawn } from '../spawn.mjs';
import { selectPort } from '../device.mjs';

/**
 * Meshtastic transport adapter
 * Uses meshtastic Python package via serial/TCP connection
 */
export class MeshtasticTransport {
  constructor(options = {}) {
    this.options = {
      port: null,           // Serial port (auto-detect if null)
      host: null,           // TCP host (for TCP connection)
      port: 4403,           // TCP port (default Meshtastic port)
      ble: false,           // Use BLE
      bleAddress: null,     // BLE MAC address
      ...options
    };
    this.handler = null;
    this.interface = null;
    this.connected = false;
    this.pythonProcess = null;
  }

  async connect() {
    if (this.connected) return;

    const port = await this._resolvePort();
    if (!this.options.host && !this.options.ble && !port) {
      throw new Error('No port specified and no serial port found. Specify --port or connect via TCP/BLE.');
    }

    // Build meshtastic command
    const args = ['--port', port || this.options.port];
    if (this.options.host) {
      args.unshift('--host', this.options.host);
      args.shift(); // remove --port
    }
    if (this.options.ble) {
      if (this.options.bleAddress) {
        args.push('--ble', this.options.bleAddress);
      } else {
        args.push('--ble');
      }
    }

    // Start meshtastic Python interface as a persistent process
    // We'll use a Python script that uses the meshtastic library directly
    const pythonScript = this._getPythonScript();

    this.pythonProcess = spawn('python3', ['-c', pythonScript], {
      stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
      env: {
        ...process.env,
        MESHTASTIC_PORT: this.options.port || '',
        MESHTASTIC_HOST: this.options.host || '',
        MESHTASTIC_BLE: this.options.ble ? '1' : '0',
        MESHTASTIC_BLE_ADDRESS: this.options.bleAddress || '',
        MESHTASTIC_PORT_DEVICE: port || ''
      }
    });

    // Set up message handling
    this.pythonProcess.stdout.on('data', (data) => {
      try {
        const lines = data.toString().trim().split('\n').filter(Boolean);
        for (const line of lines) {
          try {
            const msg = JSON.parse(line);
            if (msg.type === 'message') {
              this._handleMessage(msg);
            } else if (msg.type === 'log') {
              // Log from Python side
              console.error('[meshtastic]', msg.message);
            } else if (msg.type === 'ready') {
              this.connected = true;
            } else if (msg.type === 'error') {
              console.error('[meshtastic] Error:', msg.message);
            }
          } catch (e) {
            // Ignore non-JSON lines
          }
        }
      } catch (e) {
        // Ignore parse errors
      }
    });

    this.pythonProcess.stderr.on('data', (data) => {
      console.error('[meshtastic stderr]', data.toString());
    });

    this.pythonProcess.on('close', (code) => {
      this.connected = false;
      if (code !== 0) {
        console.error(`[meshtastic] Process exited with code ${code}`);
      }
    });

    // Wait for ready signal
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Meshtastic connection timeout')), 10000);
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

  _getPythonScript() {
    return `
import sys
import json
import time
import meshtastic.serial_interface
import meshtastic.tcp_interface
import meshtastic.ble_interface
from pubsub import pub

# Read config from environment
import os
port = os.environ.get('MESHTASTIC_PORT_DEVICE', '')
host = os.environ.get('MESHTASTIC_HOST', '')
ble = os.environ.get('MESHTASTIC_BLE', '0') == '1'
ble_address = os.environ.get('MESHTASTIC_BLE_ADDRESS', '')
port = os.environ.get('MESHTASTIC_PORT', '4403')

def log(msg):
    print(json.dumps({'type': 'log', 'message': msg}), flush=True)

def send_ready():
    print(json.dumps({'type': 'ready'}), flush=True)

def send_message(packet):
    try:
        if 'decoded' in packet and packet['decoded']['portnum'] == 'TEXT_MESSAGE_APP':
            message_bytes = packet['decoded']['payload']
            message_string = message_bytes.decode('utf-8')
            from_id = packet.get('fromId', '')
            from_name = packet.get('fromName', '')
            to_id = packet.get('toId', '')
            channel = packet.get('channel', 0)
            channel_name = packet.get('channelName', '')
            is_dm = packet.get('toId') is not None and packet.get('toId') != '^all'
            rssi = packet.get('rxRssi')
            snr = packet.get('rxSnr')
            hops = packet.get('hopLimit', 0) - packet.get('hopStart', 0) if packet.get('hopLimit') and packet.get('hopStart') else None
            path = packet.get('path', '')
            if isinstance(path, list):
                path = ''.join(f'{hop:02x}' for hop in path)
            latitude = packet.get('latitude')
            longitude = packet.get('longitude')
            altitude = packet.get('altitude')
            hop_limit = packet.get('hopLimit')
            hop_start = packet.get('hopStart')
            if hop_limit and hop_start:
                hops = hop_limit - hop_start
            else:
                hops = None
            packet_hash = packet.get('packetHash')
            latitude = packet.get('latitude')
            longitude = packet.get('longitude')
            altitude = packet.get('altitude')

            msg = {
                'type': 'message',
                'text': message_string,
                'fromId': from_id,
                'fromName': from_name,
                'toId': to_id if to_id != '^all' else None,
                'channelId': str(channel) if channel else None,
                'channelName': channel_name,
                'isDm': is_dm,
                'rssi': rssi,
                'snr': snr,
                'hops': hops,
                'path': path,
                'latitude': latitude,
                'longitude': longitude,
                'altitude': altitude,
                'packetHash': packet_hash
            }
            print(json.dumps(msg), flush=True)
    except Exception as e:
        log(f'Error processing message: {e}')

def on_receive(packet, interface):
    send_message(packet)

if __name__ == '__main__':
    import json
    import sys

    try:
        if ble:
            if ble_address:
                interface = meshtastic.ble_interface.BLEInterface(ble_address)
            else:
                interface = meshtastic.ble_interface.BLEInterface()
        elif host:
            interface = meshtastic.tcp_interface.TCPInterface(host, port=int(port))
        else:
            # Auto-detect serial port
            if port:
                interface = meshtastic.serial_interface.SerialInterface(port)
            else:
                # Auto-detect
                interface = meshtastic.serial_interface.SerialInterface()

        pub.subscribe(on_receive, 'meshtastic.receive')
        send_ready()

        # Keep running
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            pass
        finally:
            interface.close()
    `;
  }

  async disconnect() {
    if (this.pythonProcess) {
      this.pythonProcess.kill('SIGTERM');
      this.pythonProcess = null;
    }
    this.connected = false;
  }

  onMessage(handler) {
    this.handler = handler;
  }

  async send(message) {
    if (!this.pythonProcess || !this.connected) {
      throw new Error('Not connected');
    }
    // Send message via Python process stdin
    this.pythonProcess.stdin.write(`${JSON.stringify({
      type: 'send',
      text: message.text,
      toId: message.toId,
      channelId: message.channelId,
      isDm: message.isDm
    })}\n`);
  }

  _handleMessage(msg) {
    const ctx = {
      text: msg.text,
      rawPacket: msg.rawPacket || {},
      fromId: msg.fromId,
      fromName: msg.fromName,
      toId: msg.toId,
      channelId: msg.channelId,
      channelName: msg.channelName,
      isDm: msg.isDm,
      isOutgoing: msg.isOutgoing || false,
      rssi: msg.rssi,
      snr: msg.snr,
      hops: msg.hops,
      path: msg.path,
      latitude: msg.latitude,
      longitude: msg.longitude,
      altitude: msg.altitude,
      nodeId: msg.fromId,
      nodeName: msg.fromName,
      packetHash: msg.packetHash,
      region: msg.region,
      scoped: msg.scoped,
      transportCode: msg.transportCode,
      timestamp: Date.now(),
      senderTimestamp: msg.senderTimestamp
    };
    if (this.handler) {
      this.handler(ctx);
    }
  }

  async _resolvePort() {
    if (this.options.port) return this.options.port;
    if (this.options.host) return null; // TCP mode
    if (this.options.ble) return null; // BLE mode
    return selectPort();
  }
}

export default MeshtasticTransport;