import { describe, expect, test } from 'vitest';
import type { Resume } from './types';
import {
  addEntry,
  removeEntry,
  setBulletsFromText,
  toTemplateInput,
  updateEntryField,
  updateResumeField,
} from './ops';

const base: Resume = {
  id: 'r1',
  name: 'Jordan Rivera',
  contact: ['jordan@example.com'],
  sections: [
    {
      id: 's1',
      heading: 'Experience',
      column: 'main',
      entries: [{ id: 'e1', title: 'Acme', subtitle: 'Engineer', meta: '2024', bullets: ['Built things'] }],
    },
  ],
};

describe('resume ops are immutable', () => {
  test('updateResumeField returns a new resume and leaves the original untouched', () => {
    const next = updateResumeField(base, 'name', 'Sam Lee');
    expect(next.name).toBe('Sam Lee');
    expect(base.name).toBe('Jordan Rivera');
    expect(next).not.toBe(base);
  });

  test('updateEntryField changes only the targeted entry', () => {
    const next = updateEntryField(base, 's1', 'e1', 'title', 'Globex');
    expect(next.sections[0].entries[0].title).toBe('Globex');
    expect(base.sections[0].entries[0].title).toBe('Acme');
  });

  test('setBulletsFromText splits lines and keeps the original intact', () => {
    const next = setBulletsFromText(base, 's1', 'e1', 'One\nTwo\n');
    expect(next.sections[0].entries[0].bullets).toEqual(['One', 'Two', '']);
    expect(base.sections[0].entries[0].bullets).toEqual(['Built things']);
  });

  test('addEntry appends a blank entry with a unique id', () => {
    const next = addEntry(base, 's1');
    const entries = next.sections[0].entries;
    expect(entries).toHaveLength(2);
    expect(entries[1].id).not.toBe('e1');
    expect(entries[1]).toMatchObject({ title: '', subtitle: '', meta: '', bullets: [] });
    expect(base.sections[0].entries).toHaveLength(1);
  });

  test('removeEntry drops the entry by id', () => {
    const next = removeEntry(base, 's1', 'e1');
    expect(next.sections[0].entries).toHaveLength(0);
    expect(base.sections[0].entries).toHaveLength(1);
  });

  test('ops on an unknown section return an equal resume', () => {
    expect(updateEntryField(base, 'nope', 'e1', 'title', 'X')).toEqual(base);
  });
});

describe('toTemplateInput', () => {
  test('trims text and drops empty bullets, contact lines, and entries', () => {
    const messy: Resume = {
      ...base,
      name: '  Jordan Rivera ',
      contact: [' a@b.com ', '   '],
      sections: [
        {
          ...base.sections[0],
          entries: [
            { id: 'e1', title: ' Acme ', subtitle: '', meta: '', bullets: [' Did X ', '', '  '] },
            { id: 'e2', title: '', subtitle: '', meta: '', bullets: [''] },
          ],
        },
      ],
    };
    const json = JSON.parse(toTemplateInput(messy));
    expect(json.name).toBe('Jordan Rivera');
    expect(json.contact).toEqual(['a@b.com']);
    expect(json.contactLinks).toEqual(['mailto:a@b.com']);
    expect(json.sections[0].entries).toEqual([
      { title: 'Acme', subtitle: '', meta: '', bullets: ['Did X'] },
    ]);
  });

  test('passes Typst-special characters through unchanged as data', () => {
    const tricky = updateEntryField(base, 's1', 'e1', 'title', 'C# & ~25% *bold* $x$ #let [a] <b> @c // d');
    const json = JSON.parse(toTemplateInput(tricky));
    expect(json.sections[0].entries[0].title).toBe('C# & ~25% *bold* $x$ #let [a] <b> @c // d');
  });
});
