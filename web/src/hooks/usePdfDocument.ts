import { useEffect, useState } from 'react';
import type { LibraryItem } from '../lib/library/types';
import type { PdfDocument } from '../lib/pdf/pdf';
import { downloadFile } from '../lib/supabase/fileStorage';

export interface PdfState {
  readonly doc: PdfDocument | null;
  readonly status: 'idle' | 'loading' | 'ready' | 'missing' | 'error';
  readonly error: string | null;
}

/** Downloaded files are kept for the session, so switching back to an upload is instant. */
const cache = new Map<string, Promise<PdfDocument>>();

export function loadPdf(userId: string, resumeId: string, path: string): Promise<PdfDocument> {
  const key = `${userId}/${resumeId}/${path}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = (async () => {
      const [{ openPdf }, bytes] = await Promise.all([import('../lib/pdf/pdf'), downloadFile(userId, resumeId, path)]);
      return openPdf(bytes);
    })();
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}

/** The PDF to show for an uploaded edition (the uploaded PDF, or one that came with a LaTeX project). */
export function usePdfDocument(userId: string, item: LibraryItem | null): PdfState {
  const path = item?.upload?.pdfPath ?? null;
  const resumeId = item?.id ?? null;
  const [state, setState] = useState<PdfState & { key: string | null }>({ key: null, doc: null, status: 'idle', error: null });
  const key = resumeId && path ? `${resumeId}/${path}` : null;

  useEffect(() => {
    if (!resumeId || !path || !key) return;
    let cancelled = false;
    loadPdf(userId, resumeId, path)
      .then((doc) => {
        if (!cancelled) setState({ key, doc, status: 'ready', error: null });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ key, doc: null, status: 'error', error: e instanceof Error ? e.message : 'Couldn’t open the PDF.' });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, resumeId, path, key]);

  if (!item?.upload) return { doc: null, status: 'idle', error: null };
  if (!path) return { doc: null, status: 'missing', error: null };
  if (state.key !== key) return { doc: null, status: 'loading', error: null };
  return state;
}
