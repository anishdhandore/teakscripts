import { AlignmentType, BorderStyle, Document, Packer, Paragraph, TextRun } from 'docx';
import type { Resume } from '../resume/types';
import { exportModel } from './export';

/**
 * An editable Word version of the resume, built from the structured data: one clean column
 * (good for ATS uploads and Word edits), not a pixel copy of the PDF design.
 */
const FONT = 'Calibri';
const SIZE = { name: 40, heading: 24, title: 22, body: 21, meta: 19 } as const; // half-points

function sectionHeading(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 240, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999', space: 2 } },
    children: [new TextRun({ text: text.toUpperCase(), bold: true, size: SIZE.heading, font: FONT })],
  });
}

export async function toDocx(resume: Resume): Promise<ArrayBuffer> {
  const model = exportModel(resume);
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [new TextRun({ text: model.name, size: SIZE.name, font: FONT })],
    }),
  ];
  if (model.contact) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [new TextRun({ text: model.contact, size: SIZE.meta, color: '555555', font: FONT })],
      }),
    );
  }

  for (const section of model.sections) {
    children.push(sectionHeading(section.heading));
    for (const e of section.entries) {
      if (e.heading) {
        children.push(
          new Paragraph({
            spacing: { before: 100 },
            children: [new TextRun({ text: e.heading, bold: true, size: SIZE.title, font: FONT })],
          }),
        );
      }
      if (e.meta) {
        children.push(
          new Paragraph({ children: [new TextRun({ text: e.meta, italics: true, size: SIZE.meta, color: '666666', font: FONT })] }),
        );
      }
      for (const line of e.lines) {
        children.push(
          new Paragraph({
            bullet: e.bulleted ? { level: 0 } : undefined,
            spacing: { after: 20 },
            children: [new TextRun({ text: line, size: SIZE.body, font: FONT })],
          }),
        );
      }
    }
  }

  const document = new Document({
    creator: 'TeakScripts',
    title: `${model.name} Resume`,
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 900, right: 900 } } }, children }],
  });
  return Packer.toArrayBuffer(document);
}
