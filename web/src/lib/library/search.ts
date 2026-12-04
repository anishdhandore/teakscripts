import type { Resume } from '../resume/types';
import type { LibraryItem } from './types';

/** Lowercase, strip accents, and treat _ - / . as spaces, so "backend_swe" matches "backend swe". */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[_\-/.]+/g, ' ');
}

function resumeText(resume: Resume): string {
  const parts = [resume.name, ...resume.contact];
  for (const section of resume.sections) {
    parts.push(section.heading);
    for (const entry of section.entries) parts.push(entry.title, entry.subtitle, entry.meta, ...entry.bullets);
  }
  return parts.join(' ');
}

/**
 * Editions matching every word of `query`, in their original order. Words can match the
 * edition's name or, for resumes made in TeakScripts, any text inside the resume.
 */
export function searchEditions(items: readonly LibraryItem[], query: string): LibraryItem[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...items];
  return items.filter((item) => {
    const haystack = normalize(item.resume ? `${item.title} ${resumeText(item.resume)}` : item.title);
    return words.every((word) => haystack.includes(word));
  });
}
