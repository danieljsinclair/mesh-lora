#!/usr/bin/env node
// scripts/respond-applet.js - Example CLI applet for mesh-server
// Reads JSON from stdin, outputs response on stdout
// Usage: echo '{"text":"PING","rssi":-45,"snr":10,"hops":2}' | node scripts/respond-applet.js

// Simple responder applet - echoes telemetry for PING messages
// Input: JSON on stdin with { text, rssi, snr, hops, lat, lon, battery, fromId, fromName }
// Output: Response text on stdout

const input = process.stdin.read();
if (!input) {
  console.error('No input received on stdin');
  process.exit(1);
}

try {
  const data = JSON.parse(input.toString());
  const text = (data.text || '').toString().trim().toUpperCase();

  // Simple responder logic
  if (text === 'PING') {
    console.log(`PONG from cheltenham-relay RSSI:${data.rssi ?? 'N/A'} SNR:${data.snr ?? 'N/A'} Hops:${data.hops ?? 'N/A'}`);
  } else if (text === 'RANGE_TEST') {
    console.log(`RANGE_TEST_ACK lat:${data.lat ?? 'N/A'} lon:${data.lon ?? 'N/A'} RSSI:${data.rssi ?? 'N/A'} SNR:${data.snr ?? 'N/A'} Hops:${data.hops ?? 'N/A'}`);
  } else if (text.startsWith('TELEMETRY')) {
    console.log(`Telemetry: RSSI:${data.rssi ?? 'N/A'} SNR:${data.snr ?? 'N/A'} Hops:${data.hops ?? 'N/A'} Lat:${data.lat ?? 'N/A'} Lon:${data.lon ?? 'N/A'} Batt:${data.battery ?? 'N/A'}`);
  } else {
    // Default: echo with telemetry
    console.log(`Echo: ${data.text || ''} | RSSI:${data.rssi ?? 'N/A'} SNR:${data.snr ?? 'N/A'} Hops:${data.hops ?? 'N/A'} Lat:${data.lat ?? 'N/A'} Lon:${data.lon ?? 'N/A'} Batt:${data.battery ?? 'N/A'}`);
  }
} catch (e) {
  console.error('Error processing input:', e.message);
  process.exit(1);
}