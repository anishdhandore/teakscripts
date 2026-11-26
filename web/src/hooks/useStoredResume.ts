import { useEffect, useRef, useState } from 'react';
import type { Resume } from '../lib/resume/types';
import { loadCurrentResume, saveCurrentResume } from '../lib/storage/resumeStore';

const SAVE_DEBOUNCE_MS = 400;

export type SaveStatus = 'loading' | 'saved' | 'saving' | 'error';

/** The resume being edited, loaded from and autosaved to browser storage. */
export function useStoredResume(fallback: Resume) {
  const [resume, setResume] = useState<Resume>(fallback);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('loading');
  const loaded = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadCurrentResume()
      .then((stored) => {
        if (!cancelled && stored) setResume(stored);
      })
      .catch(() => {
        // Storage can be unavailable (private windows, blocked site data). Editing still works.
      })
      .finally(() => {
        if (cancelled) return;
        loaded.current = true;
        setSaveStatus('saved');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      saveCurrentResume(resume)
        .then(() => setSaveStatus('saved'))
        .catch(() => setSaveStatus('error'));
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [resume]);

  return { resume, setResume, saveStatus } as const;
}
