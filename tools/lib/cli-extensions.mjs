// tools/lib/cli-extensions.mjs - CLI applet runner
// Runs CLI applets that receive stdin JSON and return response on stdout


/**
 * Run a CLI applet with message context
 * Applet receives JSON on stdin, returns response on stdout
 *
 * @param {string} appletPath - Path to applet script
 * @param {Object} context - MessageContext object
 * @returns {Promise<string>} Response text
 */
export async function runApplet(appletPath, context) {
  const { spawn } = await import('node:child_process');

  // Prepare input JSON
  const input = {
    message: {
      text: context.text,
      fromId: context.fromId,
      fromName: context.fromName,
      toId: context.toId,
      channelId: context.channelId,
      channelName: context.channelName,
      isDm: context.isDm,
      isOutgoing: context.isOutgoing
    },
    telemetry: {
      rssi: context.rssi,
      snr: context.snr,
      hops: context.hops,
      path: context.path,
      latitude: context.latitude,
      longitude: context.longitude,
      altitude: context.altitude,
      pathBytesPerHop: context.pathBytesPerHop,
      packetHash: context.packetHash,
      timestamp: context.timestamp,
      senderTimestamp: context.senderTimestamp
    },
    device: {
      nodeId: context.nodeId,
      nodeName: context.nodeName,
      firmwareVersion: context.firmwareVersion,
      hardwareModel: context.hardwareModel
    }
  };

  return new Promise((resolve, reject) => {
    const child = spawn(appletPath, [], {
      stdio: ['pipe', 'pipe', 'pipe']
    });

    const stdout = '';
    const stderr = '';

    child.stdin.write(JSON.stringify(input));
    child.stdin.end();

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      // Log stderr but don't fail
      console.error(`[applet stderr] ${data.toString()}`);
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(`Applet exited with code ${code}: ${stderr}`));
      }
    });

    child.on('error', (err) => {
      reject(new Error(`Failed to spawn applet: ${err.message}`));
    });

    // Timeout after 10 seconds
    setTimeout(() => {
      reject(new Error('Applet timed out after 10s'));
    }, 10000);
  });
}

/**
 * Run applet with just the message text (simplified)
 * @param {string} appletPath
 * @param {string} messageText
 * @param {Object} telemetry - Optional telemetry object
 * @returns {Promise<string>}
 */
export async function runAppletSimple(appletPath, messageText, telemetry = {}) {
  return runApplet(appletPath, {
    text: messageText,
    rssi: telemetry.rssi,
    snr: telemetry.snr,
    hops: telemetry.hops,
    latitude: telemetry.latitude,
    longitude: telemetry.longitude,
    battery: telemetry.battery,
    nodeId: telemetry.nodeId,
    nodeName: telemetry.nodeName
  });
}

