import type { Library, LibraryItem } from '../library/types';

/**
 * Works out what to send to the server. Library operations are immutable and keep untouched
 * items as the same objects, so "changed" is simply "not the same object as last synced".
 */

export type Snapshot = ReadonlyMap<string, LibraryItem>;

export interface SyncPlan {
  readonly upserts: LibraryItem[];
  readonly deletes: string[];
}

export function snapshotOf(library: Library): Snapshot {
  return new Map(library.items.map((i) => [i.id, i]));
}

export function planSync(synced: Snapshot, library: Library): SyncPlan {
  const upserts = library.items.filter((i) => synced.get(i.id) !== i);
  const current = new Set(library.items.map((i) => i.id));
  const deletes = [...synced.keys()].filter((id) => !current.has(id));
  return { upserts, deletes };
}

export function isEmptyPlan(plan: SyncPlan): boolean {
  return plan.upserts.length === 0 && plan.deletes.length === 0;
}
