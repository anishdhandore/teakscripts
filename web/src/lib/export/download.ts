import type { Resume } from '../resume/types';
import { toTemplateInput } from '../resume/ops';
import { compilePdf } from '../typst/compiler';
import { safeFileName, toPlainText } from './export';

export type DownloadFormat = 'pdf' | 'docx' | 'txt' | 'zip';

const MIME: Record<DownloadFormat, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain;charset=utf-8',
  zip: 'application/zip',
};

export function save(data: BlobPart, format: DownloadFormat, fileName: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: MIME[format] }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${safeFileName(fileName)}.${format}` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Builds the file in the browser and starts the download. The Word library loads only when needed. */
export async function downloadResume(resume: Resume, template: string, format: DownloadFormat, fileName: string) {
  if (format === 'pdf') {
    const pdf = await compilePdf({ template, data: toTemplateInput(resume) });
    return save(pdf as BlobPart, format, fileName);
  }
  if (format === 'zip') throw new Error('Template resumes download as PDF, Word, or text.');
  if (format === 'docx') {
    const { toDocx } = await import('./docx');
    return save(await toDocx(resume), format, fileName);
  }
  return save(toPlainText(resume), format, fileName);
}

export function defaultFileName(resume: Resume): string {
  return `${safeFileName(resume.name)}_Resume`;
}
