import { describe, expect, test } from 'vitest';
import { SAMPLE_RESUME } from '../resume/sample';
import type { Library } from './types';
import {
  addResume,
  addUpload,
  currentResume,
  deleteResume,
  duplicateResume,
  orderForRail,
  relativeTime,
  renameResume,
  restoreResume,
  selectResume,
  toggleFavorite,
  updateCurrent,
} from './library';

const NOW = 1_700_000_000_000;

function lib(): Library {
  return {
    currentId: 'a',
    items: [
      { id: 'a', title: 'General', favorite: false, updatedAt: NOW - 3000, resume: { ...SAMPLE_RESUME, id: 'a' }, upload: null },
      { id: 'b', title: 'Backend SWE', favorite: false, updatedAt: NOW - 1000, resume: { ...SAMPLE_RESUME, id: 'b' }, upload: null },
    ],
  };
}

describe('library', () => {
  test('currentResume returns the selected item', () => {
    expect(currentResume(lib())?.id).toBe('a');
  });

  test('addResume adds a new item, selects it, and leaves the original library unchanged', () => {
    const before = lib();
    const next = addResume(before, 'New resume', SAMPLE_RESUME, NOW);
    expect(next.items).toHaveLength(3);
    expect(next.currentId).toBe(next.items[2].id);
    expect(next.items[2]).toMatchObject({ title: 'New resume', favorite: false, updatedAt: NOW });
    expect(next.items[2].resume?.id).toBe(next.items[2].id);
    expect(before.items).toHaveLength(2);
  });

  test('duplicateResume copies content under a new id with a "copy" title', () => {
    const next = duplicateResume(lib(), 'b', NOW);
    const copy = next.items.find((i) => i.title === 'Backend SWE copy');
    expect(copy).toBeDefined();
    expect(copy!.id).not.toBe('b');
    expect(copy!.resume?.id).toBe(copy!.id);
    expect(copy!.resume?.sections).toEqual(lib().items[1].resume?.sections);
    expect(next.currentId).toBe(copy!.id);
  });

  test('duplicateResume picks the next free copy name', () => {
    const once = duplicateResume(lib(), 'b', NOW);
    const twice = duplicateResume(once, 'b', NOW);
    expect(twice.items.map((i) => i.title)).toContain('Backend SWE copy 2');
  });

  test('renameResume trims and ignores blank names', () => {
    expect(renameResume(lib(), 'a', '  Data Eng  ', NOW).items[0].title).toBe('Data Eng');
    expect(renameResume(lib(), 'a', '   ', NOW).items[0].title).toBe('General');
  });

  test('deleteResume removes the item and selects a neighbor', () => {
    const next = deleteResume(lib(), 'a');
    expect(next.items.map((i) => i.id)).toEqual(['b']);
    expect(next.currentId).toBe('b');
  });

  test('deleting the last resume leaves an empty library', () => {
    const next = deleteResume(deleteResume(lib(), 'a'), 'b');
    expect(next.items).toHaveLength(0);
    expect(next.currentId).toBeNull();
    expect(currentResume(next)).toBeNull();
  });

  test('restoreResume puts a deleted item back at its old position and selects it', () => {
    const original = lib();
    const removed = original.items[0];
    const next = restoreResume(deleteResume(original, 'a'), removed, 0);
    expect(next.items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(next.currentId).toBe('a');
  });

  test('selectResume ignores unknown ids', () => {
    expect(selectResume(lib(), 'b').currentId).toBe('b');
    expect(selectResume(lib(), 'zzz').currentId).toBe('a');
  });

  test('updateCurrent applies the update to the selected resume and bumps updatedAt', () => {
    const before = lib();
    const next = updateCurrent(before, (r) => ({ ...r, name: 'Sam Lee' }), NOW);
    expect(next.items[0].resume?.name).toBe('Sam Lee');
    expect(next.items[0].updatedAt).toBe(NOW);
    expect(before.items[0].resume?.name).toBe('Jordan Rivera');
    expect(next.items[1]).toBe(before.items[1]);
  });

  test('orderForRail puts favorites first, then most recently edited', () => {
    const fav = toggleFavorite(lib(), 'a');
    expect(orderForRail(lib()).map((i) => i.id)).toEqual(['b', 'a']);
    expect(orderForRail(fav).map((i) => i.id)).toEqual(['a', 'b']);
  });
});

describe('relativeTime', () => {
  test.each([
    [NOW - 10_000, 'moments ago'],
    [NOW - 5 * 60_000, '5 min ago'],
    [NOW - 3 * 3_600_000, '3 hr ago'],
    [NOW - 2 * 86_400_000, '2 d ago'],
  ])('formats %i', (then, label) => {
    expect(relativeTime(then, NOW)).toBe(label);
  });
});

describe('uploads', () => {
  const upload = { kind: 'pdf' as const, files: [{ path: 'cv.pdf', size: 10 }], mainTex: null, pdfPath: 'cv.pdf' };

  test('addUpload adds and selects an upload edition', () => {
    const next = addUpload(lib(), 'u1', 'CV', upload, NOW);
    expect(next.currentId).toBe('u1');
    expect(next.items[2]).toMatchObject({ id: 'u1', title: 'CV', resume: null, upload });
  });

  test('uploads are not duplicated or content-edited', () => {
    const withUpload = addUpload(lib(), 'u1', 'CV', upload, NOW);
    expect(duplicateResume(withUpload, 'u1', NOW)).toBe(withUpload);
    expect(updateCurrent(withUpload, (r) => ({ ...r, name: 'X' }), NOW)).toEqual(withUpload);
  });

  test('addUpload numbers a name that is already taken', () => {
    const once = addUpload(lib(), 'u1', 'CV', upload, NOW);
    const twice = addUpload(once, 'u2', 'CV', upload, NOW);
    const thrice = addUpload(twice, 'u3', 'CV', upload, NOW);
    expect(thrice.items.map((i) => i.title).slice(-3)).toEqual(['CV', 'CV 2', 'CV 3']);
  });
});

