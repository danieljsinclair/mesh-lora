#!/usr/bin/env node
// scripts/run-tests.mjs — Test runner for no-button firmware flash scenarios
// Usage: node scripts/run-tests.mjs [testId] [--dry-run]
//        node scripts/run-tests.mjs --list
//        node scripts/run-tests.mjs --dry-run-all

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { run } from '../tools/lib/spawn.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const CONTRACTS = JSON.parse(readFileSync(join(ROOT, 'test-contracts.json'), 'utf8'));
const TESTS = CONTRACTS.tests;

async function runTest(testId, dryRun = false) {
  const test = TESTS.find(t => t.testId === testId);
  if (!test) {
    console.error(`Test ${testId} not found`);
    process.exit(1);
  }

  console.log(`\n=== ${test.testId}: ${test.name} ===`);
  console.log(`Tags: ${test.tags.join(', ')}`);
  console.log(`Dry-run: ${dryRun ? 'YES' : 'NO'}`);

  if (test.tags.includes('optional')) {
    console.log('⚠️  OPTIONAL TEST - requires BLE hardware');
    if (!dryRun) {
      console.log('Skipping optional test in non-dry-run mode. Use --dry-run to simulate.');
      return { testId, skipped: true, reason: 'optional' };
    }
  }

  if (dryRun) {
    console.log('\n--- DRY RUN ---');
    const cmd = test.dryRunCommand.replace('node bin/mesh.mjs', 'node bin/mesh.mjs');
    console.log(`Command: ${cmd}`);
    try {
      const args = cmd.split(' ').slice(1); // remove 'node'
      const result = await run('node', args, { stdio: 'pipe', cwd: ROOT });
      console.log(result.stdout);
      if (result.stderr) console.log('STDERR:', result.stderr);
      console.log('✓ Dry-run completed');
      return { testId, dryRun: true, passed: true };
    } catch (e) {
      console.error('✗ Dry-run failed:', e.message);
      return { testId, dryRun: true, passed: false, error: e.message };
    }
  }

  console.log('\n--- HARDWARE TEST ---');
  console.log('Preconditions:');
  Object.entries(test.preconditions).forEach(([k, v]) => console.log(`  ${k}: ${v}`));

  console.log('\nThis test requires physical hardware. Run steps manually:');
  test.steps.forEach((step, i) => {
    console.log(`\nStep ${step.step}: ${step.action}`);
    console.log(`  Command: ${step.command}`);
    console.log(`  Expected: ${step.expected}`);
  });

  console.log('\nPass Criteria:');
  test.passCriteria.forEach(c => console.log(`  ✓ ${c}`));

  console.log('\nFail Criteria:');
  test.failCriteria.forEach(c => console.log(`  ✗ ${c}`));

  console.log('\nAgent Prompt:');
  console.log(test.agentPrompt);

  return { testId, dryRun: false, manual: true };
}

async function runAllDryRun() {
  console.log('Running all tests in dry-run mode...\n');
  const results = [];
  for (const test of TESTS) {
    const result = await runTest(test.testId, true);
    results.push(result);
  }
  console.log('\n=== SUMMARY ===');
  results.forEach(r => {
    const status = r.passed ? '✓' : r.skipped ? '⊘' : '✗';
    console.log(`${status} ${r.testId} ${r.dryRun ? '(dry-run)' : r.skipped ? '(skipped)' : ''}`);
  });
}

async function listTests() {
  console.log('Available tests:');
  TESTS.forEach(t => {
    const tags = t.tags.join(', ');
    console.log(`  ${t.testId}: ${t.name} [${tags}]`);
  });
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--list') || args.includes('-l')) {
    await listTests();
    return;
  }
  
  if (args.includes('--dry-run-all')) {
    await runAllDryRun();
    return;
  }
  
  const testId = args[0];
  const dryRun = args.includes('--dry-run');
  
  if (!testId) {
    console.error('Usage: node scripts/run-tests.mjs [testId] [--dry-run]');
    console.error('       node scripts/run-tests.mjs --list');
    console.error('       node scripts/run-tests.mjs --dry-run-all');
    process.exit(1);
  }
  
  await runTest(testId, dryRun);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
