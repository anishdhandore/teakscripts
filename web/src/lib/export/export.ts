import type { Entry, Resume, Section } from '../resume/types';

/**
 * Exports built from the resume's structured data (not extracted from the PDF), so two-column
 * layouts come out in clean reading order: main column first, then the side column.
 */

const clean = (lines: readonly string[]): string[] => lines.map((l) => l.trim()).filter(Boolean);

function hasContent(e: Entry): boolean {
  return Boolean(e.title.trim() || e.subtitle.trim() || e.meta.trim() || clean(e.bullets).length);
}

export function readingOrder(resume: Resume): Section[] {
  return [...resume.sections.filter((s) => s.column === 'main'), ...resume.sections.filter((s) => s.column === 'side')];
}

export interface ExportEntry {
  readonly heading: string;
  readonly meta: string;
  readonly lines: string[];
  readonly bulleted: boolean;
}

export interface ExportSection {
  readonly heading: string;
  readonly entries: ExportEntry[];
}

/** The resume flattened into what every export format needs. */
export function exportModel(resume: Resume): { name: string; contact: string; sections: ExportSection[] } {
  return {
    name: resume.name.trim(),
    contact: clean(resume.contact).join(' | '),
    sections: readingOrder(resume)
      .map((s) => ({
        heading: s.heading.trim(),
        entries: s.entries.filter(hasContent).map((e) => ({
          heading: [e.title.trim(), e.subtitle.trim()].filter(Boolean).join(' | '),
          meta: e.meta.trim(),
          lines: clean(e.bullets),
          bulleted: s.column === 'main',
        })),
      }))
      .filter((s) => s.entries.length > 0),
  };
}

export function toPlainText(resume: Resume): string {
  const model = exportModel(resume);
  const out: string[] = [model.name.toUpperCase()];
  if (model.contact) out.push(model.contact);
  for (const section of model.sections) {
    out.push('', section.heading.toUpperCase());
    for (const e of section.entries) {
      if (e.heading) out.push(e.heading);
      if (e.meta) out.push(e.meta);
      out.push(...e.lines.map((l) => (e.bulleted ? `- ${l}` : l)));
    }
  }
  return `${out.join('\n')}\n`;
}

export function safeFileName(name: string): string {
  const base = name.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '');
  return base || 'Resume';
}
