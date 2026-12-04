import { useCallback, useState } from 'react';
import { createId } from '../lib/resume/ops';
import type { UploadInfo } from '../lib/library/types';
import { uploadFiles } from '../lib/supabase/fileStorage';
import { classifyUpload, type IncomingFile } from '../lib/upload/classify';

export interface UploadProgress {
  readonly label: string;
  readonly done: number;
  readonly total: number;
}

export interface UploadedEdition {
  readonly id: string;
  readonly title: string;
  readonly upload: UploadInfo;
}

export interface UploadResult {
  readonly added: readonly UploadedEdition[];
  /** One message per upload that was rejected or failed. */
  readonly failed: readonly string[];
}

/**
 * Stores uploads as new editions: classify each one's files, send them to storage, then hand back
 * the editions for the library. An edition is only added once all of its files are stored; one
 * failing upload doesn't stop the others.
 */
export function useUpload(userId: string) {
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  const uploadOne = useCallback(
    async (incoming: IncomingFile[], position: string): Promise<UploadedEdition> => {
      const classified = classifyUpload(incoming);
      if (!classified.ok) throw new Error(classified.error);
      const id = createId();
      const label = `Uploading “${classified.title}”${position}…`;
      setProgress({ label, done: 0, total: classified.files.length });
      await uploadFiles(userId, id, classified.files, (done, total) => setProgress({ label, done, total }));
      return {
        id,
        title: classified.title.slice(0, 80),
        upload: {
          kind: classified.kind,
          files: classified.files.map((f) => ({ path: f.path, size: f.bytes.length })),
          mainTex: classified.mainTex,
          pdfPath: classified.pdfPath,
        },
      };
    },
    [userId],
  );

  const upload = useCallback(
    async (read: () => Promise<IncomingFile[][]>): Promise<UploadResult> => {
      setProgress({ label: 'Reading files…', done: 0, total: 0 });
      try {
        const groups = await read();
        if (groups.length === 0) return { added: [], failed: ['Nothing to upload. Choose a PDF, a .tex or .zip, or a LaTeX folder.'] };
        const added: UploadedEdition[] = [];
        const failed: string[] = [];
        for (const [index, group] of groups.entries()) {
          const position = groups.length > 1 ? ` (${index + 1} of ${groups.length})` : '';
          try {
            added.push(await uploadOne(group, position));
          } catch (e: unknown) {
            failed.push(e instanceof Error ? e.message : 'Something went wrong.');
          }
        }
        return { added, failed };
      } finally {
        setProgress(null);
      }
    },
    [uploadOne],
  );

  return { upload, progress } as const;
}
