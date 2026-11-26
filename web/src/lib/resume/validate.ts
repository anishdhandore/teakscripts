import type { Entry, Resume, Section } from './types';

/** Runtime checks for resume data coming from storage or the network. Never trust its shape. */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

const isString = (v: unknown): v is string => typeof v === 'string';
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);

function isEntry(v: unknown): v is Entry {
  return isRecord(v) && isString(v.id) && isString(v.title) && isString(v.subtitle)
    && isString(v.meta) && isStringArray(v.bullets);
}

function isSection(v: unknown): v is Section {
  return isRecord(v) && isString(v.id) && isString(v.heading)
    && (v.column === 'main' || v.column === 'side')
    && Array.isArray(v.entries) && v.entries.every(isEntry);
}

export function isResume(v: unknown): v is Resume {
  return isRecord(v) && isString(v.id) && isString(v.name) && isStringArray(v.contact)
    && Array.isArray(v.sections) && v.sections.every(isSection);
}
