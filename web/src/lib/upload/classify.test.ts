import { describe, expect, test } from 'vitest';
import { classifyUpload, safePath, type IncomingFile } from './classify';

const text = (s: string) => new TextEncoder().encode(s);
const file = (path: string, content = 'x'): IncomingFile => ({ path, bytes: text(content) });
const DOC = '\\documentclass{article}\\begin{document}Hi\\end{document}';

describe('safePath', () => {
  test('strips leading slashes, dot segments and backslashes', () => {
    expect(safePath('/a/./b\\c.tex')).toBe('a/b/c.tex');
  });
  test('rejects parent-directory escapes and hidden junk', () => {
    expect(safePath('../etc/passwd')).toBeNull();
    expect(safePath('__MACOSX/._resume.tex')).toBeNull();
    expect(safePath('folder/.DS_Store')).toBeNull();
  });
});

describe('classifyUpload', () => {
  test('a single PDF becomes a PDF edition named after the file', () => {
    const result = classifyUpload([file('Jordan Resume.pdf', '%PDF-1.7')]);
    expect(result).toMatchObject({ ok: true, kind: 'pdf', title: 'Jordan Resume', pdfPath: 'Jordan Resume.pdf' });
  });

  test('a LaTeX folder: shared top folder is removed, main .tex and its PDF are found', () => {
    const result = classifyUpload([
      file('Anish_SDE/resume.cls'),
      file('Anish_SDE/fonts/Lato.ttf'),
      file('Anish_SDE/deedy_resume.tex', DOC),
      file('Anish_SDE/deedy_resume.pdf', '%PDF'),
      file('Anish_SDE/notes.tex', 'just notes'),
    ]);
    expect(result).toMatchObject({
      ok: true,
      kind: 'latex',
      title: 'Anish_SDE',
      mainTex: 'deedy_resume.tex',
      pdfPath: 'deedy_resume.pdf',
    });
    if (result.ok) expect(result.files.map((f) => f.path)).toContain('fonts/Lato.ttf');
  });

  test('a loose .tex with no PDF is still a LaTeX edition', () => {
    expect(classifyUpload([file('cv.tex', DOC)])).toMatchObject({ ok: true, kind: 'latex', mainTex: 'cv.tex', pdfPath: null });
  });

  test('rejects uploads with nothing usable', () => {
    expect(classifyUpload([file('photo.png')])).toMatchObject({ ok: false });
    expect(classifyUpload([])).toMatchObject({ ok: false });
  });

  test('rejects uploads over the size limit', () => {
    const big: IncomingFile = { path: 'big.pdf', bytes: new Uint8Array(51 * 1024 * 1024) };
    expect(classifyUpload([big])).toMatchObject({ ok: false });
  });
});
