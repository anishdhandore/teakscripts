import type { Resume } from '../resume/types';

/** One saved resume ("edition") in the user's library. */
export interface LibraryItem {
  readonly id: string;
  /** The edition's name in the sidebar, e.g. "Backend SWE". Not the person's name. */
  readonly title: string;
  readonly favorite: boolean;
  /** Milliseconds since epoch of the last edit. */
  readonly updatedAt: number;
  readonly resume: Resume;
}

export interface Library {
  readonly currentId: string | null;
  readonly items: readonly LibraryItem[];
}
