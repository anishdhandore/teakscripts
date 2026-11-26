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

/**
 * Stores an upload as a new edition: classify the files, send them to storage, then hand back
 * the edition for the library. Nothing is added to the library if any file fails to upload.
 */
export function useUpload(userId: string) {
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  const upload = useCallback(
    async (read: () => Promise<IncomingFile[]>): Promise<UploadedEdition> => {
      setProgress({ label: 'Reading files…', done: 0, total: 0 });
      try {
        const classified = classifyUpload(await read());
        if (!classified.ok) throw new Error(classified.error);
        const id = createId();
        setProgress({ label: `Uploading “${classified.title}”…`, done: 0, total: classified.files.length });
        await uploadFiles(userId, id, classified.files, (done, total) =>
          setProgress({ label: `Uploading “${classified.title}”…`, done, total }),
        );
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
      } finally {
        setProgress(null);
      }
    },
    [userId],
  );

  return { upload, progress } as const;
}
