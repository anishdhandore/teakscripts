import { contactLink } from '../preview/pages';
import type { Entry, EntryTextField, Resume, Section } from './types';

/** Pure, immutable updates to a resume. Every function returns a new object. */

export function createId(): string {
  return crypto.randomUUID();
}

export function updateResumeField(resume: Resume, field: 'name', value: string): Resume {
  return { ...resume, [field]: value };
}

export function setContactFromText(resume: Resume, text: string): Resume {
  return { ...resume, contact: text.split('\n') };
}

function mapSection(resume: Resume, sectionId: string, fn: (s: Section) => Section): Resume {
  return { ...resume, sections: resume.sections.map((s) => (s.id === sectionId ? fn(s) : s)) };
}

function mapEntry(resume: Resume, sectionId: string, entryId: string, fn: (e: Entry) => Entry): Resume {
  return mapSection(resume, sectionId, (s) => ({
    ...s,
    entries: s.entries.map((e) => (e.id === entryId ? fn(e) : e)),
  }));
}

export function updateSectionHeading(resume: Resume, sectionId: string, heading: string): Resume {
  return mapSection(resume, sectionId, (s) => ({ ...s, heading }));
}

export function updateEntryField(
  resume: Resume,
  sectionId: string,
  entryId: string,
  field: EntryTextField,
  value: string,
): Resume {
  return mapEntry(resume, sectionId, entryId, (e) => ({ ...e, [field]: value }));
}

/** Bullets are edited as one textarea, one bullet per line. Empty lines are kept while typing. */
export function setBulletsFromText(resume: Resume, sectionId: string, entryId: string, text: string): Resume {
  return mapEntry(resume, sectionId, entryId, (e) => ({ ...e, bullets: text.split('\n') }));
}

export function addEntry(resume: Resume, sectionId: string): Resume {
  const blank: Entry = { id: createId(), title: '', subtitle: '', meta: '', bullets: [] };
  return mapSection(resume, sectionId, (s) => ({ ...s, entries: [...s.entries, blank] }));
}

export function removeEntry(resume: Resume, sectionId: string, entryId: string): Resume {
  return mapSection(resume, sectionId, (s) => ({ ...s, entries: s.entries.filter((e) => e.id !== entryId) }));
}

const clean = (lines: readonly string[]): string[] => lines.map((l) => l.trim()).filter(Boolean);

function isEmptyEntry(e: Entry): boolean {
  return !e.title.trim() && !e.subtitle.trim() && !e.meta.trim() && clean(e.bullets).length === 0;
}

/**
 * Serialize the resume for a Typst template, which reads it via `sys.inputs.resume`.
 * User text travels as JSON data, never as Typst markup, so characters like `#`, `*`, `~`, `$`
 * can't break or inject into the template.
 */
export function toTemplateInput(resume: Resume): string {
  const contact = clean(resume.contact);
  return JSON.stringify({
    name: resume.name.trim(),
    contact,
    // Parallel to `contact`: a safe mailto:/tel:/https: link, or "" when the line isn't one.
    contactLinks: contact.map((c) => contactLink(c) ?? ''),
    sections: resume.sections.map((s) => ({
      heading: s.heading.trim(),
      column: s.column,
      entries: s.entries
        .filter((e) => !isEmptyEntry(e))
        .map((e) => ({
          title: e.title.trim(),
          subtitle: e.subtitle.trim(),
          meta: e.meta.trim(),
          bullets: clean(e.bullets),
        })),
    })),
  });
}
