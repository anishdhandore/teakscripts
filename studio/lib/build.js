import { spawn } from 'node:child_process';
import path from 'node:path';

const SDE_DIR = 'Anish_SDE';

// Recompile a .tex via the shared build.sh, which runs xelatex from the SDE folder
// (so the .cls and fonts resolve) and writes the PDF next to the source.
export function buildTex({ root, texPath }) {
  const sdeDir = path.join(root, SDE_DIR);
  const buildSh = path.join(sdeDir, 'build.sh');
  const rel = path.relative(sdeDir, texPath);

  return new Promise((resolve) => {
    const proc = spawn('bash', [buildSh, rel], { cwd: sdeDir });
    let log = '';
    proc.stdout.on('data', (d) => (log += d));
    proc.stderr.on('data', (d) => (log += d));
    proc.on('close', (code) => resolve({ ok: code === 0, log }));
    proc.on('error', (err) => resolve({ ok: false, log: String(err) }));
  });
}
