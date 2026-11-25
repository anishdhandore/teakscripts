import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Review comments live in each edition's own folder as comments.json, so the notes travel
// with the resume and the /edit-resume skill can read them straight from the terminal.

const MAX_BODY = 600;
const MAX_ANCHOR = 400;
const MAX_COMMENTS = 300;

function fileFor(version) {
  const dir = path.dirname(version.tex || version.pdf);
  return path.join(dir, 'comments.json');
}

export async function listComments(version) {
  try {
    const arr = JSON.parse(await fs.readFile(fileFor(version), 'utf8'));
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export async function addComment(version, input) {
  const comments = await listComments(version);
  if (comments.length >= MAX_COMMENTS) throw new Error('Comment limit reached.');
  const body = String(input?.body ?? '').trim().slice(0, MAX_BODY);
  if (!body) throw new Error('Empty comment.');
  const comment = {
    id: crypto.randomUUID(),
    anchorText: String(input?.anchorText ?? '').trim().slice(0, MAX_ANCHOR),
    body,
    page: Number(input?.page) || 1,
    resolved: false,
    createdAt: Date.now(),
  };
  comments.push(comment);
  await write(version, comments);
  return comment;
}

export async function deleteComment(version, id) {
  await write(version, (await listComments(version)).filter((c) => c.id !== id));
}

// Clear all, or only the ones already resolved.
export async function clearComments(version, { onlyResolved = false } = {}) {
  const kept = onlyResolved ? (await listComments(version)).filter((c) => !c.resolved) : [];
  await write(version, kept);
}

async function write(version, comments) {
  await fs.writeFile(fileFor(version), JSON.stringify(comments, null, 2), 'utf8');
}
