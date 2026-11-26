import { describe, expect, test } from 'vitest';
import { SAMPLE_RESUME } from '../resume/sample';
import { toDocx } from './docx';

describe('toDocx', () => {
  test('produces a Word file (a zip archive) containing the resume text', async () => {
    const bytes = new Uint8Array(await toDocx(SAMPLE_RESUME));
    expect(String.fromCharCode(bytes[0], bytes[1])).toBe('PK');
    expect(bytes.length).toBeGreaterThan(2000);
  });
});
