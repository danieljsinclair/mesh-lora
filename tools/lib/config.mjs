// config.mjs — power / region / operating-mode presets.
// DRY: one place for all configurable knobs, reused by bin/mesh.mjs config-set.

export const REGIONS = {
  EU_868: { label: 'EU 868 MHz (UK)', loRaRegion: 'EU_868' },
  US_915: { label: 'US 915 MHz', loRaRegion: 'US_915' },
};

export const MODES = {
  client: { label: 'Client', meshcoreRole: 'companion', meshtasticRole: 'CLIENT' },
  repeater: { label: 'Repeater', meshcoreRole: 'repeater', meshtasticRole: 'ROUTER' },
  roomServer: { label: 'Room Server', meshcoreRole: 'room_server', meshtasticRole: 'ROUTER_CLIENT' },
  clientMute: { label: 'Client Mute (receive-only)', meshcoreRole: 'companion', meshtasticRole: 'CLIENT_MUTE' },
  sensor: { label: 'Sensor', meshcoreRole: 'companion', meshtasticRole: 'SENSOR' },
  tracker: { label: 'Tracker', meshcoreRole: 'companion', meshtasticRole: 'TRACKER' },
  router: { label: 'Router', meshcoreRole: 'repeater', meshtasticRole: 'ROUTER' },
  routerClient: { label: 'Router Client', meshcoreRole: 'companion', meshtasticRole: 'ROUTER_CLIENT' },
};

// Meshtastic role enum
export const MESHTASTIC_ROLES = Object.values(MODES).map(m => m.meshtasticRole);

// Default operating mode
export const DEFAULT_MODE = 'client';
// Default UK region
export const DEFAULT_REGION = 'EU_868';
// Default transmit power (dBm). 22 = max legal for EU868; lower for battery life.
export const DEFAULT_POWER = 22;

// Validate a region string
export function validRegion(region) {
  return Boolean(REGIONS[region]);
}

// Validate a mode string
export function validMode(mode) {
  return Boolean(MODES[mode]);
}

// Validate a Meshtastic role string
export function validMeshtasticRole(role) {
  return MESHTASTIC_ROLES.includes(role);
}

// Validate power (dBm): integer, 0–30
export function validPower(power) {
  const n = Number(power);
  return Number.isInteger(n) && n >= 0 && n <= 30;
}

// Return the resolved config for a device+mode+region+power
export function resolveConfig({ mode = DEFAULT_MODE, region = DEFAULT_REGION, power = DEFAULT_POWER, role } = {}) {
  if (!validMode(mode)) throw new Error(`invalid mode "${mode}". available: ${Object.keys(MODES).join(', ')}`);
  if (!validRegion(region)) throw new Error(`invalid region "${region}". available: ${Object.keys(REGIONS).join(', ')}`);
  if (!validPower(power)) throw new Error(`invalid power "${power}". integer 0–30 dBm`);
  if (role && !validMeshtasticRole(role)) throw new Error(`invalid Meshtastic role "${role}". available: ${MESHTASTIC_ROLES.join(', ')}`);
  return { mode, region, power: Number(power), role, ...MODES[mode], ...REGIONS[region] };
}
