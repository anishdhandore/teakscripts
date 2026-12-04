import { createId } from '../resume/ops';
import type { Resume } from '../resume/types';
import type { Library, LibraryItem, UploadInfo } from './types';

/** Pure, immutable operations on the user's resume library. */

export const EMPTY_LIBRARY: Library = { currentId: null, items: [] };

export function currentItem(library: Library): LibraryItem | null {
  return library.items.find((i) => i.id === library.currentId) ?? null;
}

export function currentResume(library: Library): Resume | null {
  return currentItem(library)?.resume ?? null;
}

function mapItem(library: Library, id: string, fn: (i: LibraryItem) => LibraryItem): Library {
  return { ...library, items: library.items.map((i) => (i.id === id ? fn(i) : i)) };
}

export function addResume(library: Library, title: string, content: Resume, now: number): Library {
  const id = createId();
  const item: LibraryItem = { id, title, favorite: false, updatedAt: now, resume: { ...content, id }, upload: null };
  return { currentId: id, items: [...library.items, item] };
}

/** Adds an uploaded edition (its files are already stored under `id`) and selects it. */
/** The title as given, or "Title 2", "Title 3"... if an edition already has that name. */
export function uniqueTitle(library: Library, title: string): string {
  const taken = new Set(library.items.map((i) => i.title));
  if (!taken.has(title)) return title;
  let n = 2;
  while (taken.has(`${title} ${n}`)) n++;
  return `${title} ${n}`;
}

export function addUpload(library: Library, id: string, title: string, upload: UploadInfo, now: number): Library {
  const item: LibraryItem = { id, title: uniqueTitle(library, title), favorite: false, updatedAt: now, resume: null, upload };
  return { currentId: id, items: [...library.items, item] };
}

function nextCopyTitle(library: Library, title: string): string {
  const taken = new Set(library.items.map((i) => i.title));
  const first = `${title} copy`;
  if (!taken.has(first)) return first;
  let n = 2;
  while (taken.has(`${first} ${n}`)) n++;
  return `${first} ${n}`;
}

export function duplicateResume(library: Library, id: string, now: number): Library {
  const source = library.items.find((i) => i.id === id);
  // Uploads can't be duplicated yet: their files would need copying in storage.
  if (!source?.resume) return library;
  return addResume(library, nextCopyTitle(library, source.title), source.resume, now);
}

export function renameResume(library: Library, id: string, title: string, now: number): Library {
  const clean = title.trim();
  if (!clean) return library;
  return mapItem(library, id, (i) => ({ ...i, title: clean, updatedAt: now }));
}

export function deleteResume(library: Library, id: string): Library {
  const index = library.items.findIndex((i) => i.id === id);
  if (index < 0) return library;
  const items = library.items.filter((i) => i.id !== id);
  if (library.currentId !== id) return { ...library, items };
  const neighbor = items[Math.min(index, items.length - 1)] ?? null;
  return { currentId: neighbor?.id ?? null, items };
}

/** Undo a delete: put the item back where it was and select it. */
export function restoreResume(library: Library, item: LibraryItem, index: number): Library {
  const items = [...library.items];
  items.splice(Math.min(index, items.length), 0, item);
  return { currentId: item.id, items };
}

export function selectResume(library: Library, id: string): Library {
  return library.items.some((i) => i.id === id) ? { ...library, currentId: id } : library;
}

export function toggleFavorite(library: Library, id: string): Library {
  return mapItem(library, id, (i) => ({ ...i, favorite: !i.favorite }));
}

export function updateCurrent(library: Library, update: (r: Resume) => Resume, now: number): Library {
  if (!library.currentId) return library;
  return mapItem(library, library.currentId, (i) =>
    i.resume ? { ...i, resume: update(i.resume), updatedAt: now } : i,
  );
}

/** Favorites first, then the most recently edited. */
export function orderForRail(library: Library): LibraryItem[] {
  return [...library.items].sort((a, b) => {
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function relativeTime(then: number, now: number): string {
  const elapsed = now - then;
  if (elapsed < MINUTE) return 'moments ago';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} min ago`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)} hr ago`;
  return `${Math.floor(elapsed / DAY)} d ago`;
}
