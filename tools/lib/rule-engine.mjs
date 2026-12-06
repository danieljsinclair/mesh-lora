// tools/lib/rule-engine.mjs - Simple priority-based rule engine
// Matches messages against rules and executes actions

import {
  createAllowlistMatcher,
  createRegexMatcher,
  createChannelMatcher,
  createDirectMatcher,
  createNamedMatcher,
  createPublicKeyMatcher
} from './matchers.mjs';
import { executeAction } from './actions.mjs';

/**
 * Rule engine - matches messages against rules and executes actions
 */
export class RuleEngine {
  constructor(rules = [], authConfig = {}, rateLimits = {}) {
    this.rules = rules || [];
    this.authConfig = authConfig;
    this.rateLimits = rateLimits;
    this.rateLimitCounters = { global: 0, perNode: new Map() };
    this.lastRateLimitReset = Date.now();
  }

  /**
   * Check if message passes auth checks
   */
  _checkAuth(ctx) {
    const { allowlist = [], allowAnonymous = true, requirePrivate = true } = this.authConfig;

    // Check private message requirement
    if (requirePrivate && !ctx.isDm) {
      return false;
    }

    // Check allowlist
    if (!allowAnonymous && allowlist.length > 0) {
      if (!allowlist.includes(ctx.fromId)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Check and update rate limits
   */
  _checkRateLimit(ctx) {
    const now = Date.now();
    const { global = 10, perNode = 5 } = this.rateLimits;

    // Reset counters every minute
    if (now - this.lastRateLimitReset > 60000) {
      this.rateLimitCounters.global = 0;
      this.rateLimitCounters.perNode.clear();
      this.lastRateLimitReset = now;
    }

    // Check global limit
    if (this.rateLimitCounters.global >= global) {
      return false;
    }

    // Check per-node limit
    const nodeCount = this.rateLimitCounters.perNode.get(ctx.fromId) || 0;
    if (nodeCount >= perNode) {
      return false;
    }

    // Increment counters
    this.rateLimitCounters.global++;
    this.rateLimitCounters.perNode.set(ctx.fromId, nodeCount + 1);

    return true;
  }

  /**
   * Add a rule to the engine
   * @param {Object} rule - Rule object
   */
  addRule(rule) {
    this.rules.push(rule);
    // Sort by priority (higher first)
    this.rules.sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }

  /**
   * Remove a rule by name
   * @param {string} name - Rule name
   */
  removeRule(name) {
    this.rules = this.rules.filter(r => r.name !== name);
  }

  /**
   * Process a message through the rule engine
   * @param {MessageContext} ctx - Message context
   * @param {Object} server - Server instance (for sending responses)
   * @returns {Promise<string[]>} Array of response strings
   */
  async process(ctx, server = null) {
    const responses = [];

    // Auth checks
    if (!this._checkAuth(ctx)) {
      return responses; // Auth failed, no response
    }

    // Rate limiting
    if (!this._checkRateLimit(ctx)) {
      return responses; // Rate limited, no response
    }

    // Sort rules by priority (highest first)
    const sortedRules = [...this.rules].sort((a, b) => (b.priority || 0) - (a.priority || 0));

    for (const rule of sortedRules) {
      if (!rule.enabled) continue;

      // Check all matchers
      let matches = true;
      for (const matcherSpec of rule.matchers || []) {
        const matcher = this._createMatcher(matcherSpec);
        if (!matcher(ctx)) {
          matches = false;
          break;
        }
      }

      if (matches) {
        // Execute actions in order
        for (const action of rule.actions || []) {
          try {
            const response = await executeAction(action, ctx, server);
            if (response !== null && response !== undefined) {
              if (Array.isArray(response)) {
                responses.push(...response);
              } else if (response !== null && response !== '') {
                responses.push(response);
              }
            }
          } catch (e) {
            console.error(`Error executing action ${action.type}:`, e);
          }
        }
      }
    }

    return responses;
  }

  /**
   * Create a matcher function from a matcher spec
   * @param {Object} spec - Matcher specification
   * @returns {Function} Matcher function
   * @private
   */
  _createMatcher(spec) {
    if (!spec || !spec.type) {
      throw new Error('Matcher spec must have a type');
    }

    switch (spec.type) {
      case 'private':
        return (ctx) => ctx.isDm === true;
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
      case 'and': {
        if (!spec.matchers || !Array.isArray(spec.matchers)) {
          throw new Error('AND matcher requires matchers array');
        }
        const andMatchers = spec.matchers.map(m => this._createMatcher(m));
        return (ctx) => andMatchers.every(m => m(ctx));
      }
      case 'or': {
        if (!spec.matchers || !Array.isArray(spec.matchers)) {
          throw new Error('OR matcher requires matchers array');
        }
        const orMatchers = spec.matchers.map(m => this._createMatcher(m));
        return (ctx) => orMatchers.some(m => m(ctx));
      }
      case 'not': {
        if (!spec.matcher) {
          throw new Error('NOT matcher requires a matcher');
        }
        const notMatcher = this._createMatcher(spec.matcher);
        return (ctx) => !notMatcher(ctx);
      }
      default:
        throw new Error(`Unknown matcher type: ${spec.type}`);
    }
  }
}

