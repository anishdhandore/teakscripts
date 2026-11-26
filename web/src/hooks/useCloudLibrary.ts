import { useCallback, useEffect, useRef, useState } from 'react';
import { EMPTY_LIBRARY, orderForRail } from '../lib/library/library';
import type { Library, LibraryItem } from '../lib/library/types';
import { SAMPLE_RESUME } from '../lib/resume/sample';
import { clearLocalResumes, readLocalResumes } from '../lib/storage/libraryStore';
import { deleteResumes, fetchResumes, upsertResumes } from '../lib/supabase/resumeRepository';
import { isEmptyPlan, planSync, snapshotOf, type Snapshot } from '../lib/sync/plan';
import { stableUuid } from '../lib/sync/stableId';

const SAVE_DEBOUNCE_MS = 700;
const RETRY_MS = 5000;

export type SaveStatus = 'loading' | 'saved' | 'saving' | 'error';

/** First visit: bring over resumes saved in this browser, or start with a sample. */
async function initialItems(userId: string, now: number): Promise<{ items: LibraryItem[]; needsUpload: boolean }> {
  const cloud = await fetchResumes();
  if (cloud.length > 0) return { items: cloud, needsUpload: false };
  const local = await readLocalResumes(userId, now);
  if (local.length > 0) return { items: local, needsUpload: true };
  // Stable id: if this runs twice, both writes target the same starter row.
  const id = await stableUuid(`${userId}:starter`);
  const starter: LibraryItem = { id, title: 'My resume', favorite: false, updatedAt: now, resume: { ...SAMPLE_RESUME, id }, upload: null };
  return { items: [starter], needsUpload: true };
}

/**
 * The signed-in user's resumes. Edits apply instantly on screen and are saved to the account
 * shortly after typing stops; only resumes that actually changed are sent.
 */
export function useCloudLibrary(userId: string) {
  const [library, setLibrary] = useState<Library>(EMPTY_LIBRARY);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const synced = useRef<Snapshot | null>(null);
  const latest = useRef(library);
  const inFlight = useRef(false);

  useEffect(() => {
    latest.current = library;
  }, [library]);

  const flush = useCallback(async function run(): Promise<void> {
    if (!synced.current || inFlight.current) return;
    const captured = latest.current;
    const plan = planSync(synced.current, captured);
    if (isEmptyPlan(plan)) {
      setSaveStatus('saved');
      return;
    }
    inFlight.current = true;
    setSaveStatus('saving');
    try {
      await deleteResumes(plan.deletes);
      await upsertResumes(plan.upserts);
      synced.current = snapshotOf(captured);
      const pendingAgain = !isEmptyPlan(planSync(synced.current, latest.current));
      setSaveStatus(pendingAgain ? 'saving' : 'saved');
      inFlight.current = false;
      if (pendingAgain) void run();
    } catch {
      inFlight.current = false;
      setSaveStatus('error');
      setTimeout(() => void run(), RETRY_MS);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const now = Date.now();
    initialItems(userId, now)
      .then(async ({ items, needsUpload }) => {
        if (needsUpload) {
          await upsertResumes(items);
          await clearLocalResumes();
        }
        if (cancelled) return;
        const loaded: Library = { currentId: null, items };
        const first = orderForRail(loaded)[0];
        const ready = { ...loaded, currentId: first?.id ?? null };
        synced.current = snapshotOf(ready);
        latest.current = ready;
        setLibrary(ready);
        setIsLoaded(true);
        setSaveStatus('saved');
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Something went wrong.');
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!synced.current) return;
    if (isEmptyPlan(planSync(synced.current, library))) return;
    setSaveStatus('saving');
    const timer = setTimeout(() => void flush(), SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [library, flush]);

  // Save right away when the tab is hidden or closed, instead of waiting for the debounce.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [flush]);

  return { library, setLibrary, saveStatus, loadError, isLoaded } as const;
}
