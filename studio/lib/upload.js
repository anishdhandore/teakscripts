import { promises as fs } from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';

// Turn an uploaded payload into a new resume folder at the project root.
// Accepts: a folder (many files with relative paths), a .zip, a single PDF, or a loose .tex.
// Everything is sanitized against path traversal — uploads can only write inside the new folder.

const MAX_ENTRY = 30 * 1024 * 1024;

export async function handleUpload({ root, files, desiredName }) {
  if (!files || files.length === 0) throw new Error('No files received.');

  const zip = files.find((f) => /\.zip$/i.test(nameOf(f)));
  if (zip) return writeFolder(root, await entriesFromZip(zip), desiredName || baseName(nameOf(zip)));

  const foldered = files.some((f) => relOf(f).includes('/'));
  if (foldered) {
    const top = relOf(files.find((f) => relOf(f).includes('/'))).split('/')[0];
    const entries = files.map((f) => ({ rel: stripTop(relOf(f)), buffer: f.buffer }));
    return writeFolder(root, entries.filter((e) => e.rel), desiredName || top);
  }

  // Loose single/multiple files (no folder structure): drop them into one new folder.
  const name = desiredName || baseName(nameOf(files[0]));
  const entries = files.map((f) => ({ rel: safeSegment(nameOf(f)), buffer: f.buffer }));
  return writeFolder(root, entries, name);
}

function nameOf(f) {
  return f.originalname || f.fieldname || 'file';
}
// Folder uploads carry the relative path in the field name (set client-side from webkitRelativePath).
function relOf(f) {
  return (f.fieldname && f.fieldname.includes('/') ? f.fieldname : f.originalname || f.fieldname || '').replaceAll('\\', '/');
}

function stripTop(rel) {
  const parts = rel.split('/').filter(Boolean);
  return parts.slice(1).map(safeSegment).join('/'); // drop the top folder, sanitize the rest
}

async function entriesFromZip(zipFile) {
  const zip = new AdmZip(zipFile.buffer);
  const raw = zip.getEntries().filter((e) => !e.isDirectory);
  // If everything is nested under one top folder, drop it so we don't double-nest.
  const tops = new Set(raw.map((e) => e.entryName.replaceAll('\\', '/').split('/')[0]));
  const single = tops.size === 1;
  return raw.map((e) => {
    const norm = e.entryName.replaceAll('\\', '/');
    const rel = (single ? norm.split('/').slice(1) : norm.split('/')).map(safeSegment).join('/');
    return { rel, buffer: e.getData() };
  }).filter((e) => e.rel);
}

async function writeFolder(root, entries, rawName) {
  if (!entries.length) throw new Error('Upload contained no usable files.');
  const folderName = await uniqueFolder(root, safeSegment(rawName) || 'resume');
  const dest = path.join(root, folderName);
  await fs.mkdir(dest, { recursive: true });

  let wrote = 0;
  let hasTex = false;
  for (const entry of entries) {
    if (!entry.rel || entry.buffer.length > MAX_ENTRY) continue;
    const target = safeJoin(dest, entry.rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, entry.buffer);
    wrote++;
    if (entry.rel.endsWith('.tex')) hasTex = true;
  }
  if (wrote === 0) throw new Error('Nothing was written (files too large or empty).');

  return { folder: folderName, dir: dest, hasTex, fileCount: wrote };
}

// ---- safety helpers ----

function safeSegment(s) {
  return String(s)
    .replace(/[/\\]/g, '_')
    .replace(/[^a-zA-Z0-9._ -]/g, '')
    .replace(/^\.+/, '')
    .trim();
}

// Join a sanitized relative path under base, refusing anything that escapes it.
function safeJoin(base, rel) {
  const cleaned = rel.split('/').map(safeSegment).filter(Boolean).join('/');
  const target = path.normalize(path.join(base, cleaned));
  if (target !== base && !target.startsWith(base + path.sep)) {
    throw new Error('Unsafe path in upload.');
  }
  return target;
}

function baseName(file) {
  return file.replace(/\.[^.]+$/, '');
}

async function uniqueFolder(root, name) {
  let candidate = name;
  let n = 2;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      await fs.access(path.join(root, candidate));
      candidate = `${name}_${n++}`;
    } catch {
      return candidate;
    }
  }
}
