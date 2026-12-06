// tools/lib/matchers.mjs - Rule matchers for mesh-server
// Pluggable matchers for rule conditions

/**
 * Matcher functions - each returns a function that tests a MessageContext
 */

// Private/DM message matcher
export function createPrivateMatcher() {
  return (ctx) => ctx.isDm === true;
}

// Allowlist matcher - checks if sender is in allowlist
export function createAllowlistMatcher(allowlist = []) {
  const allowed = new Set(allowlist);
  return (ctx) => allowed.has(ctx.fromId);
}

// Regex matcher - matches message text against pattern
export function createRegexMatcher(pattern, flags = '') {
  const regex = new RegExp(pattern, flags);
  return (ctx) => regex.test(ctx.text);
}

// Channel matcher - matches channel ID or name
export function createChannelMatcher(channelId = null, channelName = null) {
  return (ctx) => {
    if (channelId && ctx.channelId === channelId) return true;
    if (channelName && ctx.channelName === channelName) return true;
    return false;
  };
}

// Direct message matcher - message sent directly to this node
export function createDirectMatcher() {
  return (ctx) => ctx.isDirect();
}

// Named matcher - matches sender name
export function createNamedMatcher(name) {
  return (ctx) => ctx.fromName === name;
}

// Public key matcher - matches sender public key
export function createPublicKeyMatcher(key) {
  return (ctx) => ctx.fromId === key;
}

// Composite matchers
export function createAndMatcher(matchers) {
  return (ctx) => matchers.every(m => m(ctx));
}

export function createOrMatcher(matchers) {
  return (ctx) => matchers.some(m => m(ctx));
}

export function createNotMatcher(matcher) {
  return (ctx) => !matcher(ctx);
}

// Factory function to create matcher from spec
export function createMatcher(spec) {
  if (!spec || !spec.type) {
    throw new Error('Matcher spec must have a type');
  }

  switch (spec.type) {
    case 'private':
      return createPrivateMatcher();
    case 'allowlist':
      return createAllowlistMatcher(spec.allowlist || []);
    case 'regex':
      return createRegexMatcher(spec.pattern, spec.flags || '');
    case 'channel':
      return createChannelMatcher(spec.channelId, spec.channelName);
    case 'direct':
      return createDirectMatcher();
    case 'named':
      return createNamedMatcher(spec.name);
    case 'publicKey':
      return createPublicKeyMatcher(spec.key);
    case 'and':
      if (!spec.matchers || !Array.isArray(spec.matchers)) {
        throw new Error('AND matcher requires matchers array');
      }
      return createAndMatcher(spec.matchers.map(createMatcher));
    case 'or':
      if (!spec.matchers || !Array.isArray(spec.matchers)) {
        throw new Error('OR matcher requires matchers array');
      }
      return createOrMatcher(spec.matchers.map(createMatcher));
    case 'not':
      if (!spec.matcher) {
        throw new Error('NOT matcher requires a matcher');
      }
      return createNotMatcher(createMatcher(spec.matcher));
    default:
      throw new Error(`Unknown matcher type: ${spec.type}`);
  }
}

