import { del, get, set } from 'idb-keyval';
import type { Library, LibraryItem } from '../library/types';
import type { Resume } from '../resume/types';

/** The library lives in the user's browser (IndexedDB). Nothing is sent to a server. */
const LIBRARY_KEY = 'resumelo:library';
/** Written by the first version of the app, which kept a single resume. */
const LEGACY_KEY = 'resumelo:current-resume';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function isResume(v: unknown): v is Resume {
  return isRecord(v) && typeof v.id === 'string' && typeof v.name === 'string'
    && Array.isArray(v.contact) && Array.isArray(v.sections);
}

function isItem(v: unknown): v is LibraryItem {
  return isRecord(v) && typeof v.id === 'string' && typeof v.title === 'string'
    && typeof v.favorite === 'boolean' && typeof v.updatedAt === 'number' && isResume(v.resume);
}

function isLibrary(v: unknown): v is Library {
  return isRecord(v) && (v.currentId === null || typeof v.currentId === 'string')
    && Array.isArray(v.items) && v.items.every(isItem);
}

/** Returns the saved library, or null when nothing (valid) has been saved yet. */
export async function loadLibrary(now: number): Promise<Library | null> {
  const stored: unknown = await get(LIBRARY_KEY);
  if (isLibrary(stored)) return stored;

  const legacy: unknown = await get(LEGACY_KEY);
  if (!isResume(legacy)) return null;
  const item: LibraryItem = { id: legacy.id, title: 'My resume', favorite: false, updatedAt: now, resume: legacy };
  const migrated: Library = { currentId: item.id, items: [item] };
  await set(LIBRARY_KEY, migrated);
  await del(LEGACY_KEY);
  return migrated;
}

export function saveLibrary(library: Library): Promise<void> {
  return set(LIBRARY_KEY, library);
}
