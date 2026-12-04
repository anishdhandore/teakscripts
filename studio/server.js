import express from 'express';
import multer from 'multer';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listVersions } from './lib/versions.js';
import { buildTex } from './lib/build.js';
import { startWatcher } from './lib/watch.js';
import { handleUpload } from './lib/upload.js';
import { toText, toDocx } from './lib/download.js';
import { listComments, addComment, deleteComment, clearComments } from './lib/comments.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 4173;

const app = express();
app.use(express.json());
app.use(
  express.static(path.join(__dirname, 'public'), {
    setHeaders(res, filePath) {
      // ES module worker + lib must be served as JS or the dynamic import fails.
      if (filePath.endsWith('.mjs')) res.set('Content-Type', 'text/javascript; charset=utf-8');
    },
  }),
);

// --- Live reload via Server-Sent Events ---
const clients = new Set();
function broadcast(event) {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res); // drop a client whose socket errored
    }
  }
}

app.get('/events', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();
  res.write('retry: 2000\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
});

// --- API ---
app.get('/api/versions', async (_req, res) => {
  res.json(await listVersions({ root: ROOT }));
});

app.get('/pdf/:id', async (req, res) => {
  const versions = await listVersions({ root: ROOT });
  const version = versions.find((v) => v.id === req.params.id);
  if (!version || !version.hasPdf) return res.status(404).send('No PDF compiled yet.');
  res.set('Cache-Control', 'no-store');
  res.sendFile(version.pdf);
});

app.post('/api/build/:id', async (req, res) => {
  const versions = await listVersions({ root: ROOT });
  const version = versions.find((v) => v.id === req.params.id);
  if (!version) return res.status(404).json({ ok: false, log: 'Unknown version.' });
  if (!version.canBuild) return res.json({ ok: false, log: 'This is an uploaded PDF — nothing to compile.' });
  const result = await buildTex({ root: ROOT, texPath: version.tex });
  res.json(result);
});

// Review comments (select-text-to-comment) stored per edition in its comments.json.
async function findVersion(id) {
  return (await listVersions({ root: ROOT })).find((v) => v.id === id);
}
const COMMENT_VALIDATION = new Set(['Empty comment.', 'Comment limit reached.']);
app.get('/api/comments/:id', async (req, res) => {
  try {
    const v = await findVersion(req.params.id);
    if (!v) return res.status(404).json({ error: 'Unknown edition.' });
    res.json(await listComments(v));
  } catch {
    res.status(500).json({ error: 'Could not read comments.' });
  }
});
app.post('/api/comments/:id', async (req, res) => {
  try {
    const v = await findVersion(req.params.id);
    if (!v) return res.status(404).json({ error: 'Unknown edition.' });
    res.json(await addComment(v, req.body || {}));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Bad comment.';
    res.status(COMMENT_VALIDATION.has(msg) ? 400 : 500).json({ error: msg });
  }
});
app.delete('/api/comments/:id/:commentId', async (req, res) => {
  try {
    const v = await findVersion(req.params.id);
    if (!v) return res.status(404).json({ error: 'Unknown edition.' });
    await deleteComment(v, req.params.commentId);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not delete comment.' });
  }
});
app.post('/api/comments/:id/clear', async (req, res) => {
  try {
    const v = await findVersion(req.params.id);
    if (!v) return res.status(404).json({ error: 'Unknown edition.' });
    await clearComments(v, req.body || {});
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not clear comments.' });
  }
});

// Edit mode: read and write an edition's LaTeX source. Writes only to that edition's own .tex
// (path resolved server-side, never from user input), then recompiles.
app.get('/api/source/:id', async (req, res) => {
  try {
    const v = await findVersion(req.params.id);
    if (!v) return res.status(404).json({ error: 'Unknown edition.' });
    if (!v.tex) return res.status(400).json({ error: 'This edition is an uploaded PDF — no editable source.' });
    res.json({ tex: await fs.readFile(v.tex, 'utf8') });
  } catch {
    res.status(500).json({ error: 'Could not read source.' });
  }
});
app.post('/api/source/:id', async (req, res) => {
  try {
    const v = await findVersion(req.params.id);
    if (!v) return res.status(404).json({ error: 'Unknown edition.' });
    if (!v.tex) return res.status(400).json({ error: 'No editable source for this edition.' });
    const tex = req.body && req.body.tex;
    if (typeof tex !== 'string' || tex.length === 0 || tex.length > 300000) {
      return res.status(400).json({ error: 'Invalid source.' });
    }
    await fs.writeFile(v.tex, tex, 'utf8');
    const result = await buildTex({ root: ROOT, texPath: v.tex });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Save failed.' });
  }
});

// Download an edition in a chosen format: pdf (native), tex (source), txt / docx (from the PDF).
app.get('/api/download/:id/:format', async (req, res) => {
  const versions = await listVersions({ root: ROOT });
  const v = versions.find((x) => x.id === req.params.id);
  if (!v) return res.status(404).send('Unknown edition.');
  // Optional custom filename from the download menu; fall back to the edition name.
  const requested = typeof req.query.name === 'string' ? req.query.name : '';
  const safe = (requested || v.name).replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'resume';

  try {
    switch (req.params.format) {
      case 'pdf':
        if (!v.hasPdf) return res.status(404).send('No PDF compiled yet.');
        return res.download(v.pdf, `${safe}.pdf`);
      case 'tex':
        if (!v.tex) return res.status(404).send('This edition is an uploaded PDF — no LaTeX source.');
        return res.download(v.tex, `${safe}.tex`);
      case 'txt': {
        if (!v.hasPdf) return res.status(404).send('No PDF to extract text from.');
        const text = await toText(v.pdf);
        res.set('Content-Type', 'text/plain; charset=utf-8');
        res.set('Content-Disposition', `attachment; filename="${safe}.txt"`);
        return res.send(text);
      }
      case 'docx': {
        if (!v.hasPdf) return res.status(404).send('No PDF to convert.');
        const buf = await toDocx(v.pdf);
        res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        res.set('Content-Disposition', `attachment; filename="${safe}.docx"`);
        return res.send(buf);
      }
      default:
        return res.status(400).send('Unknown format.');
    }
  } catch (err) {
    console.error('Download conversion failed:', err);
    return res.status(500).send('Conversion failed.');
  }
});

// Rename an edition by renaming its folder on disk, so the header title, download name,
// and /edit-resume name all stay in sync (display name == folder name).
app.post('/api/rename/:id', async (req, res) => {
  const versions = await listVersions({ root: ROOT });
  const v = versions.find((x) => x.id === req.params.id);
  if (!v) return res.status(404).json({ ok: false, error: 'Unknown edition.' });
  if (v.isPrimary) return res.status(400).json({ ok: false, error: 'The primary resume can’t be renamed here.' });

  const raw = typeof req.body?.name === 'string' ? req.body.name : '';
  const safe = raw.trim().replace(/[^a-zA-Z0-9_ -]+/g, '').replace(/\s+/g, '_').replace(/^[_-]+|[_-]+$/g, '');
  if (!safe) return res.status(400).json({ ok: false, error: 'Please enter a valid name (letters, numbers, - and _).' });

  const folder = path.dirname(v.tex || v.pdf);
  const parent = path.dirname(folder);
  const target = path.join(parent, safe);
  if (path.dirname(target) !== parent) return res.status(400).json({ ok: false, error: 'Invalid name.' });
  if (target === folder) return res.json({ ok: true, name: safe }); // no change

  try {
    await fs.access(target);
    return res.status(409).json({ ok: false, error: `An edition named "${safe}" already exists.` });
  } catch {
    // target free — proceed
  }
  try {
    await fs.rename(folder, target);
    // Drop any name.txt override so the folder name is the single source of truth.
    await fs.unlink(path.join(target, 'name.txt')).catch(() => {});
    return res.json({ ok: true, name: safe });
  } catch (err) {
    console.error('Rename failed:', err);
    return res.status(500).json({ ok: false, error: 'Rename failed on disk.' });
  }
});

// Upload a resume: a folder, a .zip, a PDF, or a loose .tex. Lands as a new root folder.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 30 * 1024 * 1024, files: 60 } });
app.post('/api/upload', upload.any(), async (req, res) => {
  try {
    const result = await handleUpload({
      root: ROOT,
      files: req.files || [],
      desiredName: (req.body && req.body.name) || '',
    });
    // If a .tex came in, compile it so a preview appears immediately.
    if (result.hasTex) {
      const fresh = await listVersions({ root: ROOT });
      const added = fresh.find((v) => path.resolve(path.dirname(v.tex || '')) === path.resolve(result.dir));
      if (added && added.tex) await buildTex({ root: ROOT, texPath: added.tex });
    }
    broadcast({ type: 'pdf', pdfPath: result.dir });
    res.json({ ok: true, folder: result.folder, hasTex: result.hasTex, files: result.fileCount });
  } catch (err) {
    res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Upload failed.' });
  }
});

// --- Watcher → broadcast ---
startWatcher({
  root: ROOT,
  build: buildTex,
  onRebuilt: ({ texPath, phase, ok, log }) => {
    if (phase === 'start') return broadcast({ type: 'building', texPath });
    broadcast({ type: ok ? 'rebuilt' : 'error', texPath, log: ok ? '' : String(log).slice(-1400) });
  },
  onPdfChanged: (pdfPath) => broadcast({ type: 'pdf', pdfPath }),
});

// Bind to loopback only — this is a personal local tool, not for the network.
app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  ▸ TeakScripts · AI Resume Editor  →  http://localhost:${PORT}\n`);
});
