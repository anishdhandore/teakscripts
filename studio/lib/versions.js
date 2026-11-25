import { promises as fs } from 'node:fs';
import path from 'node:path';

// Every folder anywhere in the project that directly contains a .tex is a resume "edition".
// Drop a new LaTeX resume folder in and it appears automatically — no config, no special base.

const PRIMARY_DIR = 'Anish_SDE';
const IGNORE = new Set(['studio', 'node_modules']);
const MAX_DEPTH = 3;

export async function listVersions({ root }) {
  const dirs = await findResumeDirs(root);
  const versions = [];

  for (const dir of dirs) {
    const tex = await pickTex(dir);
    const pdf = tex ? tex.replace(/\.tex$/, '.pdf') : await pickPdf(dir);
    if (!tex && !pdf) continue; // folder has neither — skip
    const rel = path.relative(root, dir);
    const isPrimary = rel === PRIMARY_DIR;
    versions.push(
      await describe({
        id: isPrimary ? 'master' : slug(rel),
        name: await displayName(dir),
        tex,
        pdf,
        isPrimary,
      }),
    );
  }

  // Primary resume first, then alphabetical.
  versions.sort((a, b) =>
    a.isPrimary ? -1 : b.isPrimary ? 1 : a.name.localeCompare(b.name),
  );
  return versions;
}

async function findResumeDirs(root) {
  const found = [];
  async function walk(dir, depth) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    // A folder is an edition if it directly holds a .tex (editable) or a .pdf (view-only upload).
    if (entries.some((e) => e.isFile() && (e.name.endsWith('.tex') || e.name.endsWith('.pdf')))) {
      found.push(dir);
    }
    if (depth >= MAX_DEPTH) return;
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith('.') || IGNORE.has(e.name)) continue;
      await walk(path.join(dir, e.name), depth + 1);
    }
  }
  await walk(root, 0);
  return found;
}

// Prefer resume.tex, then any non-class/style .tex, then whatever .tex exists.
async function pickTex(dir) {
  const texFiles = (await fs.readdir(dir)).filter((f) => f.endsWith('.tex'));
  if (!texFiles.length) return null;
  const choice =
    texFiles.find((f) => f === 'resume.tex') ||
    texFiles.find((f) => !/(cls|sty)/i.test(f)) ||
    texFiles[0];
  return path.join(dir, choice);
}

// For a PDF-only edition (uploaded PDF, no .tex), pick its PDF to display.
async function pickPdf(dir) {
  const pdfs = (await fs.readdir(dir)).filter((f) => f.endsWith('.pdf'));
  if (!pdfs.length) return null;
  const choice = pdfs.find((f) => f === 'resume.pdf') || pdfs[0];
  return path.join(dir, choice);
}

// Display name matches the folder name exactly, so what you see on localhost is what you
// type in /edit-resume. An optional name.txt can override it if you want a custom label.
async function displayName(dir) {
  try {
    const custom = (await fs.readFile(path.join(dir, 'name.txt'), 'utf8')).trim();
    if (custom) return custom;
  } catch {
    // no name.txt — use the folder name
  }
  return path.basename(dir);
}

async function describe({ id, name, tex, pdf, isPrimary }) {
  let mtime = 0;
  try {
    mtime = (await fs.stat(pdf)).mtimeMs;
  } catch {
    // No PDF compiled yet.
  }
  // Detect a two-column layout so the UI can warn before Word/text export (columns interleave).
  // null = unknown (uploaded PDF, no source to inspect).
  let twoColumn = null;
  if (tex) {
    try {
      const src = await fs.readFile(tex, 'utf8');
      twoColumn = /\\begin\{minipage\}|\\begin\{multicols\}|\\columnsep|multicol/.test(src);
    } catch {
      // ignore unreadable source
    }
  }
  // canBuild = has a .tex we can recompile. PDF-only uploads are view-only.
  return { id, name, tex: tex || null, pdf, isPrimary, canBuild: !!tex, twoColumn, hasPdf: mtime > 0, mtime };
}

function slug(rel) {
  return rel.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
}
