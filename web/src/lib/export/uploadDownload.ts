import { zipSync } from 'fflate';
import type { LibraryItem } from '../library/types';
import { downloadFile } from '../supabase/fileStorage';
import { save, type DownloadFormat } from './download';

/** Downloads for uploaded editions: the stored PDF, or the whole LaTeX project as a .zip. */
export async function downloadUpload(userId: string, item: LibraryItem, format: DownloadFormat, fileName: string) {
  const upload = item.upload;
  if (!upload) throw new Error('This edition has no uploaded files.');
  if (format === 'pdf') {
    if (!upload.pdfPath) throw new Error('This upload has no PDF yet.');
    return save((await downloadFile(userId, item.id, upload.pdfPath)) as BlobPart, 'pdf', fileName);
  }
  if (format === 'zip') {
    const entries: Record<string, Uint8Array> = {};
    for (const file of upload.files) entries[file.path] = await downloadFile(userId, item.id, file.path);
    return save(zipSync(entries) as BlobPart, 'zip', fileName);
  }
  throw new Error('That format isn\u2019t available for uploads.');
}

export function uploadFormats(item: LibraryItem): DownloadFormat[] {
  const formats: DownloadFormat[] = [];
  if (item.upload?.pdfPath) formats.push('pdf');
  if (item.upload?.kind === 'latex') formats.push('zip');
  return formats;
}
