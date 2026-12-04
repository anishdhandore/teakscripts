import { del, get } from 'idb-keyval';
import type { LibraryItem } from '../library/types';
import { stableUuid } from '../sync/stableId';
import { isResume } from '../resume/validate';

/**
 * Resumes saved in this browser by earlier, signed-out versions of the app. On first sign-in
 * they are moved into the user's account so nothing is lost.
 */
// Storage keys predate the TeakScripts rename; kept so resumes saved in a browser still import.
const LIBRARY_KEY = 'resumelo:library';
const LEGACY_KEY = 'resumelo:current-resume';

function isItem(v: unknown): v is LibraryItem {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return typeof r.id === 'string' && typeof r.title === 'string' && typeof r.favorite === 'boolean'
    && typeof r.updatedAt === 'number' && isResume(r.resume);
}

/**
 * Local ids can be anything (e.g. "sample"), and the import may run twice. Derive the account id
 * from the user and the local id so a repeat import overwrites the same rows.
 */
async function withAccountId(item: LibraryItem, userId: string): Promise<LibraryItem> {
  const id = await stableUuid(`${userId}:local:${item.id}`);
  return { ...item, id, resume: item.resume ? { ...item.resume, id } : null, upload: null };
}

export async function readLocalResumes(userId: string, now: number): Promise<LibraryItem[]> {
  try {
    const lib: unknown = await get(LIBRARY_KEY);
    if (typeof lib === 'object' && lib !== null && Array.isArray((lib as { items?: unknown }).items)) {
      const items = (lib as { items: unknown[] }).items.filter(isItem);
      return Promise.all(items.map((i) => withAccountId(i, userId)));
    }
    const legacy: unknown = await get(LEGACY_KEY);
    if (isResume(legacy)) {
      return [await withAccountId({ id: legacy.id, title: 'My resume', favorite: false, updatedAt: now, resume: legacy, upload: null }, userId)];
    }
  } catch {
    // Storage blocked or unavailable: nothing to import.
  }
  return [];
}

export async function clearLocalResumes(): Promise<void> {
  await Promise.all([del(LIBRARY_KEY), del(LEGACY_KEY)]);
}
