import { useCallback, useEffect, useState } from 'react';
import type { Resume } from '../lib/resume/types';

export interface EditSession {
  /** The resume being edited, or null when not in edit mode. */
  readonly draft: Resume | null;
  readonly isEditing: boolean;
  /** True once the draft differs from the saved resume. */
  readonly isDirty: boolean;
  readonly start: () => void;
  /** Start editing a resume that's being opened in the same step (it isn't `saved` yet). */
  readonly startWith: (resume: Resume) => void;
  readonly update: (change: (r: Resume) => Resume) => void;
  readonly save: () => void;
  readonly cancel: () => void;
}

/**
 * Edit mode, as in the original studio: edits go to a draft until Save; Cancel discards them.
 * Shortcuts: Cmd/Ctrl+S saves, Escape cancels when there's nothing to lose.
 * Closing the tab with unsaved changes asks for confirmation.
 */
export function useEditSession(saved: Resume | null, commit: (draft: Resume) => void): EditSession {
  const [draft, setDraft] = useState<Resume | null>(null);
  const isEditing = draft !== null;
  // Updates always create new objects, so "changed" is simply "not the saved object".
  const isDirty = draft !== null && draft !== saved;

  const start = useCallback(() => {
    if (saved) setDraft(saved);
  }, [saved]);

  const startWith = useCallback((resume: Resume) => setDraft(resume), []);

  const update = useCallback((change: (r: Resume) => Resume) => {
    setDraft((d) => (d ? change(d) : d));
  }, []);

  const save = useCallback(() => {
    if (draft && draft !== saved) commit(draft);
    setDraft(null);
  }, [draft, saved, commit]);

  const cancel = useCallback(() => setDraft(null), []);

  useEffect(() => {
    if (!isEditing) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      } else if (e.key === 'Escape' && !isDirty) {
        cancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isEditing, isDirty, save, cancel]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  return { draft, isEditing, isDirty, start, startWith, update, save, cancel };
}
