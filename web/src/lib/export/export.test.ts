import { describe, expect, test } from 'vitest';
import type { Resume } from '../resume/types';
import { readingOrder, safeFileName, toPlainText } from './export';

const resume: Resume = {
  id: 'r',
  name: ' Jordan Rivera ',
  contact: ['jordan@example.com', '', '+1 555'],
  sections: [
    {
      id: 'skills',
      heading: 'Skills',
      column: 'side',
      entries: [{ id: 's', title: 'Languages', subtitle: '', meta: '', bullets: ['TypeScript • Go'] }],
    },
    {
      id: 'exp',
      heading: 'Experience',
      column: 'main',
      entries: [
        { id: 'e', title: 'Acme', subtitle: 'Engineer', meta: '2024 – Present', bullets: ['Built X', '  ', 'Led Y'] },
        { id: 'blank', title: '', subtitle: '', meta: '', bullets: [] },
      ],
    },
  ],
};

describe('readingOrder', () => {
  test('puts the main column before the side column, keeping order within each', () => {
    expect(readingOrder(resume).map((s) => s.heading)).toEqual(['Experience', 'Skills']);
  });
});

describe('toPlainText', () => {
  test('writes a clean, single-column version for ATS boxes', () => {
    expect(toPlainText(resume)).toBe(
      [
        'JORDAN RIVERA',
        'jordan@example.com | +1 555',
        '',
        'EXPERIENCE',
        'Acme | Engineer',
        '2024 – Present',
        '- Built X',
        '- Led Y',
        '',
        'SKILLS',
        'Languages',
        'TypeScript • Go',
        '',
      ].join('\n'),
    );
  });
});

describe('safeFileName', () => {
  test('keeps letters, digits, dashes and underscores', () => {
    expect(safeFileName('  Jordan Rivera / Résumé (v2) ')).toBe('Jordan_Rivera_Résumé_v2');
  });
  test('falls back when nothing usable is left', () => {
    expect(safeFileName('///')).toBe('Resume');
  });
});
