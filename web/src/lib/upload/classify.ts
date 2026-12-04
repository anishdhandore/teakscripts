/**
 * Decides what an upload is (as in the studio: a PDF, a .zip, a .tex, or a whole LaTeX folder)
 * and normalizes it into a safe file list. Pure: no network, no DOM.
 */

export interface IncomingFile {
  readonly path: string;
  readonly bytes: Uint8Array;
}

export type UploadKind = 'pdf' | 'latex';

export type Classified =
  | {
      readonly ok: true;
      readonly kind: UploadKind;
      readonly title: string;
      readonly files: readonly IncomingFile[];
      readonly mainTex: string | null;
      readonly pdfPath: string | null;
    }
  | { readonly ok: false; readonly error: string };

export const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
export const MAX_FILE_BYTES = 30 * 1024 * 1024;
export const MAX_FILES = 300;

const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|\._[^/]*)(\/|$)/;

/** Returns a clean relative path, or null if the path is unsafe or junk. */
export function safePath(raw: string): string | null {
  const parts = raw.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.');
  if (parts.some((p) => p === '..')) return null;
  const path = parts.join('/');
  if (!path || JUNK.test(path)) return null;
  return path;
}

const baseName = (p: string) => p.slice(p.lastIndexOf('/') + 1);
const stem = (p: string) => baseName(p).replace(/\.[^.]+$/, '');
const ext = (p: string) => baseName(p).toLowerCase().split('.').pop() ?? '';

/** If every file sits in one top folder, drop it and use it as the edition's name. */
function stripSharedFolder(files: IncomingFile[]): { files: IncomingFile[]; folder: string | null } {
  const tops = new Set(files.map((f) => (f.path.includes('/') ? f.path.split('/')[0] : '')));
  if (tops.size !== 1 || tops.has('')) return { files, folder: null };
  const [folder] = tops;
  return { files: files.map((f) => ({ ...f, path: f.path.slice(folder.length + 1) })), folder };
}

const PDF_SIGNATURE = '%PDF';
const SIGNATURE_WINDOW = 1024;

/** A real PDF starts with "%PDF" (some tools put a few bytes before it). Catches renamed files. */
function looksLikePdf(bytes: Uint8Array): boolean {
  return new TextDecoder('latin1').decode(bytes.slice(0, SIGNATURE_WINDOW)).includes(PDF_SIGNATURE);
}

const WORD_EXTENSIONS = new Set(['doc', 'docx', 'odt', 'pages', 'rtf']);

function unsupportedMessage(files: readonly IncomingFile[]): string {
  const name = files.length === 1 ? baseName(files[0].path) : null;
  if (name && WORD_EXTENSIONS.has(ext(name))) return `Word files can’t be uploaded yet. Save “${name}” as a PDF and upload that.`;
  if (name) return `“${name}” isn’t a resume file. Upload a PDF, a .tex or .zip, or a LaTeX folder.`;
  return 'No resume found. Upload a PDF, or a LaTeX project with a .tex file.';
}

/**
 * Turns what was picked or dropped (one group per picked file or folder) into separate uploads:
 * several PDFs or .zips become one edition each, but loose LaTeX files picked together (main.tex
 * plus its .cls, fonts, PDF...) stay a single project.
 */
export function groupPicks(picks: readonly (readonly IncomingFile[])[]): IncomingFile[][] {
  const nonEmpty = picks.filter((g) => g.length > 0);
  const hasLooseTex = nonEmpty.some((g) => g.length === 1 && ext(g[0].path) === 'tex' && !g[0].path.includes('/'));
  if (hasLooseTex || nonEmpty.length <= 1) return nonEmpty.length ? [nonEmpty.flat()] : [];
  return nonEmpty.map((g) => [...g]);
}

/** The main document is the .tex that declares \documentclass; prefer the shallowest one. */
function findMainTex(files: readonly IncomingFile[]): string | null {
  const texFiles = files.filter((f) => ext(f.path) === 'tex');
  const decoder = new TextDecoder();
  const withClass = texFiles.filter((f) => /\\documentclass/.test(decoder.decode(f.bytes.slice(0, 200_000))));
  const pool = withClass.length > 0 ? withClass : texFiles;
  const sorted = [...pool].sort((a, b) => a.path.split('/').length - b.path.split('/').length || a.path.length - b.path.length);
  return sorted[0]?.path ?? null;
}

export function classifyUpload(incoming: readonly IncomingFile[]): Classified {
  const cleaned = incoming
    .map((f) => ({ ...f, path: safePath(f.path) }))
    .filter((f): f is IncomingFile => f.path !== null);
  if (cleaned.length === 0) return { ok: false, error: 'Nothing to upload. Choose a PDF, a .tex or .zip, or a LaTeX folder.' };
  if (cleaned.length > MAX_FILES) return { ok: false, error: `Too many files (${cleaned.length}). The limit is ${MAX_FILES}.` };
  const total = cleaned.reduce((n, f) => n + f.bytes.length, 0);
  if (total > MAX_TOTAL_BYTES) return { ok: false, error: 'This upload is larger than 50 MB.' };
  const tooBig = cleaned.find((f) => f.bytes.length > MAX_FILE_BYTES);
  if (tooBig) return { ok: false, error: `“${baseName(tooBig.path)}” is larger than 30 MB.` };

  const { files, folder } = stripSharedFolder(cleaned);
  const mainTex = findMainTex(files);
  const allPdfs = files.filter((f) => ext(f.path) === 'pdf');
  const pdfs = allPdfs.filter((f) => looksLikePdf(f.bytes));

  if (mainTex) {
    const matching = pdfs.find((p) => stem(p.path) === stem(mainTex)) ?? pdfs[0] ?? null;
    return { ok: true, kind: 'latex', title: folder ?? stem(mainTex), files, mainTex, pdfPath: matching?.path ?? null };
  }
  if (allPdfs.length === 1 && files.length === 1 && pdfs.length === 0) {
    return { ok: false, error: `“${baseName(allPdfs[0].path)}” isn’t a valid PDF. Try exporting it again.` };
  }
  if (pdfs.length === 1 && files.length === 1) {
    return { ok: true, kind: 'pdf', title: folder ?? stem(pdfs[0].path), files, mainTex: null, pdfPath: pdfs[0].path };
  }
  return { ok: false, error: unsupportedMessage(files) };
}
