import { describe, expect, test } from 'vitest';
import type { LibraryItem } from './types';
import { searchEditions } from './search';

function item(id: string, title: string, extra: Partial<LibraryItem> = {}): LibraryItem {
  return { id, title, favorite: false, updatedAt: 0, resume: null, upload: null, ...extra };
}

const backend = item('a', 'Backend SWE', {
  resume: {
    id: 'a',
    name: 'Jordan Rivera',
    contact: ['jordan@example.com'],
    sections: [
      {
        id: 's',
        heading: 'Experience',
        column: 'main',
        entries: [{ id: 'e', title: 'Acme Corp', subtitle: 'Engineer', meta: '2024', bullets: ['Built billing on Stripe'] }],
      },
    ],
  },
});
const keysight = item('b', 'keysight_deployment_engineer', {
  upload: { kind: 'latex', files: [], mainTex: 'resume.tex', pdfPath: 'resume.pdf' },
});
const all = [backend, keysight];

describe('searchEditions', () => {
  test('an empty or blank query keeps every edition in order', () => {
    expect(searchEditions(all, '')).toEqual(all);
    expect(searchEditions(all, '   ')).toEqual(all);
  });
  test('matches titles case-insensitively', () => {
    expect(searchEditions(all, 'KEYSIGHT')).toEqual([keysight]);
  });
  test('treats _ and - in titles like spaces', () => {
    expect(searchEditions(all, 'deployment engineer')).toEqual([keysight]);
  });
  test('matches text inside a resume, not only its title', () => {
    expect(searchEditions(all, 'stripe')).toEqual([backend]);
    expect(searchEditions(all, 'acme')).toEqual([backend]);
  });
  test('every word must match somewhere, in any order', () => {
    expect(searchEditions(all, 'stripe backend')).toEqual([backend]);
    expect(searchEditions(all, 'stripe keysight')).toEqual([]);
  });
  test('ignores accents', () => {
    const resume = item('c', 'Résumé for Zoë');
    expect(searchEditions([resume], 'resume zoe')).toEqual([resume]);
  });
});
