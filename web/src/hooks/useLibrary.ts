import { useEffect, useRef, useState } from 'react';
import { addResume, EMPTY_LIBRARY } from '../lib/library/library';
import type { Library } from '../lib/library/types';
import { SAMPLE_RESUME } from '../lib/resume/sample';
import { loadLibrary, saveLibrary } from '../lib/storage/libraryStore';

const SAVE_DEBOUNCE_MS = 400;

export type SaveStatus = 'loading' | 'saved' | 'saving' | 'error';

/** The user's resume library, loaded from and autosaved to browser storage. */
export function useLibrary() {
  const [library, setLibrary] = useState<Library>(EMPTY_LIBRARY);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('loading');
  const loaded = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const firstRun = () => addResume(EMPTY_LIBRARY, 'My resume', SAMPLE_RESUME, Date.now());
    loadLibrary(Date.now())
      .then((stored) => {
        if (!cancelled) setLibrary(stored ?? firstRun());
      })
      .catch(() => {
        // Storage can be unavailable (private windows, blocked site data). Editing still works.
        if (!cancelled) setLibrary(firstRun());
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
      saveLibrary(library)
        .then(() => setSaveStatus('saved'))
        .catch(() => setSaveStatus('error'));
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [library]);

  return { library, setLibrary, saveStatus, isLoaded: saveStatus !== 'loading' } as const;
}
