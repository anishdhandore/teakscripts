import { get, set } from 'idb-keyval';
import type { Resume } from '../resume/types';

/** Resumes live in the user's browser (IndexedDB). Nothing is sent to a server. */
const CURRENT_KEY = 'resumelo:current-resume';

function isResume(value: unknown): value is Resume {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && typeof v.name === 'string' && Array.isArray(v.contact) && Array.isArray(v.sections);
}

export async function loadCurrentResume(): Promise<Resume | null> {
  const stored: unknown = await get(CURRENT_KEY);
  return isResume(stored) ? stored : null;
}

export function saveCurrentResume(resume: Resume): Promise<void> {
  return set(CURRENT_KEY, resume);
}
