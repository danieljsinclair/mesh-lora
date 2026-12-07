// spawn.mjs — run shell tools (meshtastic / meshcore-cli / adafruit-nrfutil / platformio).
// Thin wrapper; real logic stays in the callers. All commands run with cwd = repo root.

import { execFile } from 'node:child_process';
import { repoPath } from './device.mjs';

const ROOT = repoPath('/');

export async function run(cmd, args = [], opts = {}) {
  const options = { cwd: ROOT, ...opts };
  // Allow suppressing stderr output for commands we intentionally try/catch
  const suppressStderr = opts.suppressStderr === true;
  return new Promise((resolve, reject) => {
    const child = execFile(cmd, args, options, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        error.cmd = `${cmd} ${args.join(' ')}`;
        reject(error);
        return;
      }
      resolve({ stdout: stdout || '', stderr: stderr || '' });
    });
    // forward live output so the user sees progress on long operations
    if (child.stdout) child.stdout.pipe(process.stdout);
    if (child.stderr && !suppressStderr) child.stderr.pipe(process.stderr);
  });
}

export async function which(cmd) {
  try {
    await run(cmd, ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}
