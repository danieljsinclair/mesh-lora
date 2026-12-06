// tools/lib/config.mjs - Configuration loader and validator
// Loads and validates YAML config for mesh-server

import { readFileSync } from 'node:fs';

/**
 * Meshtastic role enum
 */
export const MESHTASTIC_ROLES = [
  'CLIENT',
  'CLIENT_MUTE',
  'ROUTER',
  'ROUTER_CLIENT',
  'SENSOR',
  'TRACKER'
];

/**
 * Validate a Meshtastic role string
 */
export function validMeshtasticRole(role) {
  return MESHTASTIC_ROLES.includes(role);
}

/**
 * Resolve config for mesh.mjs config-set
 */
export function resolveConfig({ mode = 'client', region = 'EU_868', power = 22, role } = {}) {
  const validModes = ['client', 'repeater', 'roomServer', 'clientMute', 'sensor', 'tracker', 'router', 'routerClient'];
  const validRegions = ['EU_868', 'US_915'];

  if (!validModes.includes(mode)) throw new Error(`invalid mode "${mode}". available: ${validModes.join(', ')}`);
  if (!validRegions.includes(region)) throw new Error(`invalid region "${region}". available: ${validRegions.join(', ')}`);
  const n = Number(power);
  if (!Number.isInteger(n) || n < 0 || n > 30) throw new Error(`invalid power "${power}". integer 0–30 dBm`);
  if (role && !validMeshtasticRole(role)) throw new Error(`invalid Meshtastic role "${role}". available: ${MESHTASTIC_ROLES.join(', ')}`);
  return { mode, region, power: Number(power), role };
}

/**
 * Default configuration
 */
export const DEFAULT_CONFIG = {
  server: {
    nodeId: '!a1b2c3d4',
    nodeName: 'mesh-server',
    transport: 'meshcore',
    port: '/dev/ttyUSB0'
  },
  auth: {
    allowlist: [],
    allowAnonymous: true,
    requirePrivate: true
  },
  rules: [],
  rateLimits: {
    global: 10,    // per minute
    perNode: 5     // per minute per node
  }
};

/**
 * Load and validate configuration from YAML file
 * @param {string} configPath - Path to YAML config file
 * @returns {Object} Validated configuration
 */
export function loadConfig(configPath) {
  try {
    const content = readFileSync(configPath, 'utf8');
    const config = parseYaml(content);
    return validateConfig(mergeConfig(DEFAULT_CONFIG, config));
  } catch (e) {
    if (e.code === 'ENOENT') {
      throw new Error(`Config file not found: ${configPath}`);
    }
    throw new Error(`Failed to load config: ${e.message}`);
  }
}

/**
 * Simple YAML parser (subset for our needs)
 * For production, consider using js-yaml
 * @param {string} yaml - YAML content
 * @returns {Object} Parsed object
 */
function parseYaml(yaml) {
  const lines = yaml.split('\n');
  const result = {};
  const stack = [{ obj: result, indent: -1 }];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = line.length - line.trimStart().length;
    const content = line.trim();

    // Handle array items (starting with -)
    if (content.startsWith('- ')) {
      const val = content.slice(2).trim();
      const current = stack[stack.length - 1].obj;
      const key = Object.keys(current).pop();
      if (Array.isArray(current[key])) {
        current[key].push(parseValue(val));
      } else {
        current[key] = [parseValue(val)];
      }
      continue;
    }

    // Handle key: value
    const colonIndex = content.indexOf(':');
    if (colonIndex > 0) {
      const key = content.slice(0, colonIndex).trim();
      const val = content.slice(colonIndex + 1).trim();

      // Pop stack to correct indent level
      while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
        stack.pop();
      }

      const parent = stack[stack.length - 1].obj;
      parent[key] = parseValue(val);

      // If value is object, push to stack
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        stack.push({ obj: parent[key], indent });
      }
    }
  }

  return result;
}

function parseValue(value) {
  value = value.trim();
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value === 'null' || value === '~') return null;
  if (/^\d+$/.test(value)) return parseInt(value, 10);
  if (/^\d*\.\d+$/.test(value)) return parseFloat(value);
  if (value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1);
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1);
  return value;
}

function mergeConfig(defaults, override) {
  const result = { ...defaults };
  for (const [key, value] of Object.entries(override)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && !value.constructor?.name === 'Date') {
      result[key] = mergeConfig(defaults[key] || {}, value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function validateConfig(config) {
  // Validate required fields
  if (!config.server) throw new Error('Missing server config');
  if (!config.server.nodeId) throw new Error('Missing server.nodeId');
  if (!config.server.transport) throw new Error('Missing server.transport');
  if (!['meshtastic', 'meshcore'].includes(config.server.transport)) {
    throw new Error('server.transport must be "meshtastic" or "meshcore"');
  }
  if (!config.server.port) throw new Error('Missing server.port');

  if (!config.auth) config.auth = { allowlist: [], allowAnonymous: true, requirePrivate: true };
  if (!config.rules) config.rules = [];
  if (!config.rateLimits) config.rateLimits = { global: 10, perNode: 5 };

  // Validate rules
  for (const rule of config.rules) {
    if (!rule.name) throw new Error('Rule missing name');
    if (!rule.matchers || !Array.isArray(rule.matchers)) {
      throw new Error(`Rule ${rule.name} missing matchers`);
    }
    if (!rule.actions || !Array.isArray(rule.actions)) {
      throw new Error(`Rule ${rule.name} missing actions`);
    }
    for (const matcher of rule.matchers) {
      if (!matcher.type) throw new Error('Matcher missing type');
    }
    for (const action of rule.actions) {
      if (!action.type) throw new Error('Action missing type');
    }
  }

  return config;
}