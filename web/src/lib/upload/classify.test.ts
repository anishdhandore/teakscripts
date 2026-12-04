import { describe, expect, test } from 'vitest';
import { classifyUpload, groupPicks, safePath, type IncomingFile } from './classify';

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

  test('rejects a file named .pdf that is not really a PDF', () => {
    const result = classifyUpload([file('Broken.pdf', 'this is not really a pdf')]);
    expect(result).toEqual({ ok: false, error: '“Broken.pdf” isn’t a valid PDF. Try exporting it again.' });
  });

  test('a LaTeX project ignores a broken PDF instead of showing it', () => {
    const result = classifyUpload([file('cv.tex', DOC), file('cv.pdf', 'garbage')]);
    expect(result).toMatchObject({ ok: true, kind: 'latex', pdfPath: null });
  });

  test('explains Word files and other unsupported types', () => {
    expect(classifyUpload([file('notes.docx')])).toEqual({
      ok: false,
      error: 'Word files can’t be uploaded yet. Save “notes.docx” as a PDF and upload that.',
    });
    expect(classifyUpload([file('photo.png')])).toEqual({
      ok: false,
      error: '“photo.png” isn’t a resume file. Upload a PDF, a .tex or .zip, or a LaTeX folder.',
    });
  });
});

describe('groupPicks', () => {
  const pdf = (name: string) => [file(name, '%PDF-1.7')];

  test('each picked PDF or .zip becomes its own upload', () => {
    const groups = groupPicks([pdf('a.pdf'), pdf('b.pdf'), [file('c/main.tex', DOC)]]);
    expect(groups).toHaveLength(3);
  });

  test('loose LaTeX files picked together stay one project', () => {
    const groups = groupPicks([[file('main.tex', DOC)], [file('main.pdf', '%PDF')], [file('deedy.cls')]]);
    expect(groups).toEqual([[file('main.tex', DOC), file('main.pdf', '%PDF'), file('deedy.cls')]]);
  });

  test('nothing picked gives no uploads', () => {
    expect(groupPicks([])).toEqual([]);
  });
});

