import { describe, expect, test } from 'vitest';
import { cleanAnchor, cleanBody, MAX_ANCHOR, MAX_BODY } from './comments';

describe('cleanAnchor', () => {
  test('collapses whitespace from a multi-line selection', () => {
    expect(cleanAnchor('  Built a\n  TypeScript\tservice  ')).toBe('Built a TypeScript service');
  });
  test('caps the length', () => {
    expect(cleanAnchor('x'.repeat(1000))).toHaveLength(MAX_ANCHOR);
  });
});

describe('cleanBody', () => {
  test('trims and returns null for empty notes', () => {
    expect(cleanBody('   ')).toBeNull();
    expect(cleanBody('  change to May 2024 ')).toBe('change to May 2024');
  });
  test('caps the length', () => {
    expect(cleanBody('y'.repeat(2000))).toHaveLength(MAX_BODY);
  });
});
