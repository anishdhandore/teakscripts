import { describe, expect, test } from 'vitest';
import { addResume, deleteResume, renameResume, toggleFavorite, updateCurrent } from '../library/library';
import type { Library } from '../library/types';
import { SAMPLE_RESUME } from '../resume/sample';
import { planSync, snapshotOf } from './plan';

const NOW = 1_700_000_000_000;

function twoItems(): Library {
  return addResume(addResume({ currentId: null, items: [] }, 'A', SAMPLE_RESUME, NOW), 'B', SAMPLE_RESUME, NOW);
}

describe('planSync', () => {
  test('nothing to do when the library matches the last synced snapshot', () => {
    const lib = twoItems();
    expect(planSync(snapshotOf(lib), lib)).toEqual({ upserts: [], deletes: [] });
  });

  test('selecting a different resume is not a change to save', () => {
    const lib = twoItems();
    const selected = { ...lib, currentId: lib.items[0].id };
    expect(planSync(snapshotOf(lib), selected)).toEqual({ upserts: [], deletes: [] });
  });

  test('an edited resume is upserted, untouched ones are not', () => {
    const lib = twoItems();
    const edited = updateCurrent(lib, (r) => ({ ...r, name: 'Sam' }), NOW + 1);
    const plan = planSync(snapshotOf(lib), edited);
    expect(plan.upserts.map((i) => i.id)).toEqual([lib.currentId]);
    expect(plan.deletes).toEqual([]);
  });

  test('rename and favorite count as changes', () => {
    const lib = twoItems();
    const id = lib.items[0].id;
    expect(planSync(snapshotOf(lib), renameResume(lib, id, 'X', NOW)).upserts).toHaveLength(1);
    expect(planSync(snapshotOf(lib), toggleFavorite(lib, id)).upserts).toHaveLength(1);
  });

  test('new resumes are upserted and removed ones are deleted', () => {
    const lib = twoItems();
    const removedId = lib.items[0].id;
    const next = addResume(deleteResume(lib, removedId), 'C', SAMPLE_RESUME, NOW);
    const plan = planSync(snapshotOf(lib), next);
    expect(plan.upserts.map((i) => i.title)).toEqual(['C']);
    expect(plan.deletes).toEqual([removedId]);
  });

  test('an undone delete is a no-op when the item is identical', () => {
    const lib = twoItems();
    const item = lib.items[0];
    const restored = { ...deleteResume(lib, item.id), items: lib.items };
    expect(planSync(snapshotOf(lib), restored)).toEqual({ upserts: [], deletes: [] });
    expect(item).toBe(restored.items[0]);
  });
});
