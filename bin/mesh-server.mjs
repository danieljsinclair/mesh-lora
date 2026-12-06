#!/usr/bin/env node
// bin/mesh-server.mjs - Mesh server main entry point
// Extensible mesh server for MeshCore/Meshtastic devices

import { createTransport } from '../tools/lib/transport.mjs';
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

  // Create rule engine
  const ruleEngine = new RuleEngine(config.rules);

  // Connect transport
  await transport.connect();

  // Set up message handler
  transport.onMessage(async (ctx) => {
    try {
      const responses = await ruleEngine.process(ctx, server);
      for (const response of responses) {
        await sendResponse(transport, ctx, response);
      }
    } catch (e) {
      console.error('Error processing message:', e);
    }
  });

  // Set up server object for actions
  const server = {
    transport,
    ruleEngine,
    config,
    send: async (_msg) => {
      // Send via transport
      // Implementation depends on transport
    }
  };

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

async function cmdDryRun() {
  // Dry-run mode - simulate without hardware
  console.log('[dry-run] Mesh server dry-run mode');
  // TODO: Implement dry-run
}

async function cmdRespond() {
  // Quick inline responder
  console.log('[dry-run] Would respond with telemetry');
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