#!/usr/bin/env node
// bin/mesh-server.mjs - Mesh server main entry point
// Extensible mesh server for MeshCore/Meshtastic devices

import { createTransport, OutgoingMessage } from '../tools/lib/transport.mjs';
import { RuleEngine } from '../tools/lib/rule-engine.mjs';
import { loadConfig } from '../tools/lib/config.mjs';

async function main() {
  const subcmd = process.argv[2];

  switch (subcmd) {
    case 'start':
      await cmdStart();
      break;
    case 'dry-run':
      await cmdDryRun();
      break;
    case 'respond':
      await cmdRespond();
      break;
    case 'install':
      await cmdInstall();
      break;
    case 'uninstall':
      await cmdUninstall();
      break;
    case 'logs':
      await cmdLogs();
      break;
    default:
      console.log('mesh-server — Mesh server for MeshCore/Meshtastic');
      console.log('');
      console.log('Usage:');
      console.log('  mesh-server start [--config CONFIG] [--device DEVICE]');
      console.log('  mesh-server-respond --pattern PATTERN [--response RESPONSE] [--device DEVICE] [--dry-run]');
      console.log('  mesh-server-dry-run --config CONFIG [--device DEVICE]');
      console.log('  mesh-server-install --device DEVICE');
      console.log('  mesh-server-uninstall --device DEVICE');
      console.log('  mesh-server-logs --device DEVICE');
      process.exit(1);
  }
}

async function cmdStart() {
  const configPath = process.argv.find(a => a === '--config') ? process.argv[process.argv.indexOf('--config') + 1] : 'guides/mesh-server.yaml';

  const config = loadConfig(configPath);
  config.server.port = config.server.port || '/dev/ttyUSB0';
  config.server.transport = config.server.transport || 'meshcore';
  config.server.nodeId = config.server.nodeId || '!a1b2c3d4';
  config.server.nodeName = config.server.nodeName || 'mesh-server';

  log(`Starting mesh-server on ${config.server.transport} (${config.server.port})`);
  log(`Node: ${config.server.nodeName} (${config.server.nodeId})`);

  // Create transport
  const transport = await createTransport(config.server.transport, {
    port: config.server.port,
    host: config.server.host,
    tcpPort: config.server.tcpPort
  });

  // Create rule engine with auth config
  const ruleEngine = new RuleEngine(config.rules, config.auth, config.rateLimits);

  // Connect transport
  await transport.connect();

  // Set up message handler
  transport.onMessage(async (ctx) => {
    try {
      const responses = await ruleEngine.process(ctx);
      for (const response of responses) {
        await sendResponse(transport, ctx, response, config.server.nodeId);
      }
    } catch (e) {
      console.error('Error processing message:', e);
    }
  });

  log(`Mesh server started on ${config.server.transport} (${config.server.port})`);
  log('Press Ctrl+C to stop');

  // Handle shutdown
  process.on('SIGINT', async () => {
    log('Shutting down...');
    await transport.disconnect();
    process.exit(0);
  });

  // Keep running
  await new Promise(() => {});
}

async function sendResponse(transport, originalCtx, responseText, _serverNodeId) {
  const response = new OutgoingMessage({
    text: responseText,
    toId: originalCtx.fromId,
    isDm: true
  });
  try {
    await transport.send(response);
    log(`sent response to ${originalCtx.fromId}: ${responseText}`);
  } catch (e) {
    console.error('Failed to send response:', e);
  }
}

async function cmdDryRun() {
  // Dry-run mode - simulate message processing with test cases
  const config = loadConfig('guides/mesh-server.yaml');

  const ruleEngine = new RuleEngine(config.rules, config.auth, config.rateLimits);

  console.log('[dry-run] Mesh server dry-run mode');
  console.log('[dry-run] Testing rule matching with simulated messages...\n');

  // Test cases
  const testMessages = [
    { text: 'PING', isDm: true, fromId: '!test1234', fromName: 'test-node', rssi: -45, snr: 10, hops: 2 },
    { text: 'HELLO', isDm: true, fromId: '!test1234', fromName: 'test-node', rssi: -50, snr: 8, hops: 1 },
    { text: 'PING', isDm: false, fromId: '!test1234', fromName: 'test-node', rssi: -45, snr: 10, hops: 2 },  // not private
    { text: 'RANGE_TEST', isDm: true, fromId: '!a1b2c3d4', fromName: 'bristol-t9', rssi: -60, snr: 5, hops: 3 },
  ];

  const { MessageContext } = await import('../tools/lib/transport.mjs');

  for (const msg of testMessages) {
    const ctx = new MessageContext({
      ...msg,
      timestamp: Date.now()
    });

    console.log(`[dry-run] Input: "${msg.text}" from ${msg.fromId} (DM: ${msg.isDm})`);
    const responses = await ruleEngine.process(ctx);
    if (responses.length > 0) {
      for (const r of responses) {
        console.log(`[dry-run] → Response: ${r}`);
      }
    } else {
      console.log(`[dry-run] → No response (filtered by auth/rules)`);
    }
    console.log('');
  }
}

async function cmdRespond() {
  // Quick inline responder
  const patternIdx = process.argv.indexOf('--pattern');
  const responseIdx = process.argv.indexOf('--response');

  if (patternIdx === -1) {
    console.error('Usage: mesh-server respond --pattern PATTERN [--response RESPONSE] [--dry-run]');
    process.exit(1);
  }

  const pattern = process.argv[patternIdx + 1];
  const response = responseIdx !== -1 ? process.argv[responseIdx + 1] : 'PONG';
  const isDryRun = process.argv.includes('--dry-run');

  if (isDryRun) {
    console.log(`[dry-run] Would respond to pattern "${pattern}" with: ${response}`);
    console.log('[dry-run] (Start the server with `mesh-server start` to actually listen)');
    return;
  }

  // For now, just show the config that would be used
  console.log(`Inline responder not fully implemented yet. Use 'mesh-server start' with a config that has a regex rule.`);
  console.log(`Pattern: ${pattern}`);
  console.log(`Response: ${response}`);
}

async function cmdInstall() {
  console.log('Service installation not yet implemented');
}

async function cmdUninstall() {
  console.log('Service uninstall not yet implemented');
}

async function cmdLogs() {
  console.log('Logs not yet implemented');
}

function log(...msg) {
  if (process.argv.includes('--dry-run')) process.stdout.write('[dry-run] ');
  console.log(...msg);
}

main().catch(e => {
  console.error('Fatal error:', e);
  process.exit(1);
});