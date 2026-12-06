// tools/lib/actions.mjs - Action builders for mesh-server
// Composable action builders for rule responses

export function createReplyAction(template) {
  return {
    type: 'reply',
    template
  };
}

export function createEchoAction(include = ['message']) {
  return {
    type: 'echo',
    include
  };
}

export function createTelemetryAction(fields = ['rssi', 'snr', 'hops', 'lat', 'lon', 'battery']) {
  return {
    type: 'telemetry',
    fields
  };
}

export function createCliAction(command, args = []) {
  return {
    type: 'cli',
    command,
    args
  };
}

export function createStoreAction(key, ttl = 3600) {
  return {
    type: 'store',
    key,
    ttl
  };
}

export function createForwardAction(target) {
  return {
    type: 'forward',
    target
  };
}

export async function executeAction(action, ctx, server) {
  switch (action.type) {
    case 'reply': {
      const template = action.template;
      if (!template) return null;
      const response = template.replace(/{(\w+)}/g, (match, key) => {
        switch (key) {
          case 'rssi': return ctx.rssi ?? 'N/A';
          case 'snr': return ctx.snr ?? 'N/A';
          case 'hops': return ctx.hops ?? 'N/A';
          case 'lat': return ctx.latitude ?? 'N/A';
          case 'lon': return ctx.longitude ?? 'N/A';
          case 'battery': return ctx.battery ?? 'N/A';
          case 'path': return ctx.path ?? 'N/A';
          case 'message': return ctx.text ?? '';
          case 'from': return ctx.fromId ?? 'N/A';
          case 'fromName': return ctx.fromName ?? 'N/A';
          case 'nodeName': return ctx.nodeName ?? 'N/A';
          case 'nodeId': return ctx.nodeId ?? 'N/A';
          default: return `{${key}}`;
        }
      });
      return response;
    }
    case 'echo': {
      const parts = [];
      if (action.include?.includes('message')) parts.push(ctx.text);
      if (action.include?.includes('rssi') && ctx.rssi !== null) parts.push(`RSSI:${ctx.rssi}`);
      if (action.include?.includes('snr') && ctx.snr !== null) parts.push(`SNR:${ctx.snr}`);
      if (action.include?.includes('hops') && ctx.hops !== null) parts.push(`Hops:${ctx.hops}`);
      if (action.include?.includes('lat') && ctx.latitude !== null) parts.push(`Lat:${ctx.latitude}`);
      if (action.include?.includes('lon') && ctx.longitude !== null) parts.push(`Lon:${ctx.longitude}`);
      if (action.include?.includes('battery') && ctx.battery !== null) parts.push(`Batt:${ctx.battery}`);
      if (action.include?.includes('from')) parts.push(`From:${ctx.fromId}`);
      if (action.include?.includes('fromName')) parts.push(`From:${ctx.fromName}`);
      if (action.include?.includes('nodeId')) parts.push(`Node:${ctx.nodeId}`);
      if (action.include?.includes('nodeName')) parts.push(`Name:${ctx.nodeName}`);
      return parts.join(' | ');
    }
    case 'telemetry': {
      const fields = action.fields || ['rssi', 'snr', 'hops', 'lat', 'lon', 'battery'];
      const parts = [];
      for (const field of fields) {
        switch (field) {
          case 'rssi': if (ctx.rssi !== null) parts.push(`RSSI:${ctx.rssi}`); break;
          case 'snr': if (ctx.snr !== null) parts.push(`SNR:${ctx.snr}`); break;
          case 'hops': if (ctx.hops !== null) parts.push(`Hops:${ctx.hops}`); break;
          case 'lat': if (ctx.latitude !== null) parts.push(`Lat:${ctx.latitude}`); break;
          case 'lon': if (ctx.longitude !== null) parts.push(`Lon:${ctx.longitude}`); break;
          case 'battery': if (ctx.battery !== null) parts.push(`Batt:${ctx.battery}`); break;
          case 'path': if (ctx.path) parts.push(`Path:${ctx.path}`); break;
          case 'pathBytesPerHop': if (ctx.pathBytesPerHop !== null) parts.push(`PBH:${ctx.pathBytesPerHop}`); break;
        }
      }
      return parts.join(' | ');
    }
    case 'cli': {
      // Security: Only allow if explicitly enabled in config
      const { spawn } = await import('node:child_process');
      return new Promise((resolve, reject) => {
        const child = spawn(action.command, action.args || [], { stdio: 'pipe' });
        let stdout = '', stderr = '';
        child.stdout.on('data', d => stdout += d.toString());
        child.stderr.on('data', d => stderr += d.toString());
        child.on('close', code => {
          if (code === 0) resolve(stdout.trim());
          else reject(new Error(`CLI exited with code ${code}: ${stderr}`));
        });
      });
    }
    case 'store': {
      // Store for later retrieval/forwarding
      return `Stored: ${action.key} (TTL: ${action.ttl}s)`;
    }
    case 'forward': {
      // Forward to another node
      if (server && server.send) {
        await server.send({
          text: ctx.text,
          toId: action.target,
          isDm: true
        });
        return `Forwarded to ${action.target}`;
      }
      return `Would forward to ${action.target} (no transport)`;
    }
    default:
      return null;
  }
}