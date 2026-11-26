import type { IncomingFile } from '../upload/classify';
import { supabase } from './client';

/**
 * Uploaded resume files, in the private "resume-files" bucket under `{userId}/{resumeId}/`.
 * Storage policies only allow a user to touch their own folder.
 */
const BUCKET = 'resume-files';
const PARALLEL_UPLOADS = 4;
const LIST_PAGE = 1000;

const folderOf = (userId: string, resumeId: string) => `${userId}/${resumeId}`;

/** Encodes each path segment so names with spaces or accents are valid storage keys. */
function objectKey(userId: string, resumeId: string, path: string): string {
  return `${folderOf(userId, resumeId)}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export async function uploadFiles(
  userId: string,
  resumeId: string,
  files: readonly IncomingFile[],
  onProgress: (done: number, total: number) => void,
): Promise<void> {
  let done = 0;
  const queue = [...files];
  async function worker() {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(objectKey(userId, resumeId, file.path), new Blob([file.bytes as BlobPart]), { upsert: true });
      if (error) throw new Error(`Couldn't upload “${file.path}”: ${error.message}`);
      onProgress(++done, files.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL_UPLOADS, files.length) }, worker));
}

export async function downloadFile(userId: string, resumeId: string, path: string): Promise<Uint8Array> {
  const { data, error } = await supabase.storage.from(BUCKET).download(objectKey(userId, resumeId, path));
  if (error || !data) throw new Error(`Couldn't load “${path}”: ${error?.message ?? 'not found'}`);
  return new Uint8Array(await data.arrayBuffer());
}

/** Lists every object key under a folder, walking into subfolders. */
async function listKeys(prefix: string): Promise<string[]> {
  const keys: string[] = [];
  for (let offset = 0; ; offset += LIST_PAGE) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: LIST_PAGE, offset });
    if (error) throw new Error(`Couldn't list files: ${error.message}`);
    for (const entry of data) {
      const key = `${prefix}/${entry.name}`;
      // Folders come back without an id.
      if (entry.id === null) keys.push(...(await listKeys(key)));
      else keys.push(key);
    }
    if (data.length < LIST_PAGE) return keys;
  }
}

async function removeKeys(keys: string[]): Promise<void> {
  for (let i = 0; i < keys.length; i += LIST_PAGE) {
    const { error } = await supabase.storage.from(BUCKET).remove(keys.slice(i, i + LIST_PAGE));
    if (error) throw new Error(`Couldn't delete files: ${error.message}`);
  }
}

export async function deleteResumeFiles(userId: string, resumeId: string): Promise<void> {
  await removeKeys(await listKeys(folderOf(userId, resumeId)));
}

/** Removes every file a user has uploaded (used before deleting the account). */
export async function deleteAllUserFiles(userId: string): Promise<void> {
  await removeKeys(await listKeys(userId));
}
