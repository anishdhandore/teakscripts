import { promises as fs } from 'node:fs';
import { Document, Packer, Paragraph, TextRun } from 'docx';

// Extract text from a compiled PDF using PDF.js (Node legacy build) and reconstruct lines
// by vertical position. Used to produce plain-text and Word exports without external tools.
export async function extractLines(pdfPath) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(await fs.readFile(pdfPath));
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;

  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const rows = new Map();
    for (const item of content.items) {
      if (!item.str) continue;
      const x = item.transform[4];
      const y = item.transform[5];
      const key = Math.round(y / 3); // ~3pt tolerance groups a visual line
      if (!rows.has(key)) rows.set(key, { y, items: [] });
      rows.get(key).items.push({ x, str: item.str });
    }
    const ordered = [...rows.values()].sort((a, b) => b.y - a.y);
    for (const row of ordered) {
      row.items.sort((a, b) => a.x - b.x);
      const text = row.items.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim();
      if (text) lines.push(text);
    }
    if (p < doc.numPages) lines.push('');
  }
  return lines;
}

export async function toText(pdfPath) {
  return (await extractLines(pdfPath)).join('\n');
}

// Build a clean, editable .docx from the extracted text. This is a plain text-faithful
// version (good for ATS / Word edits), not a pixel copy of the PDF's design.
export async function toDocx(pdfPath) {
  const lines = await extractLines(pdfPath);
  const paragraphs = lines.map((line, idx) => {
    if (idx === 0) {
      return new Paragraph({ children: [new TextRun({ text: line, bold: true, size: 34 })], spacing: { after: 80 } });
    }
    const looksHeading = line.length <= 40 && /[A-Za-z]/.test(line) && line === line.toUpperCase();
    return new Paragraph({
      children: [new TextRun({ text: line, bold: looksHeading, size: looksHeading ? 26 : 21 })],
      spacing: { after: looksHeading ? 100 : 40, before: looksHeading ? 80 : 0 },
    });
  });

  const document = new Document({
    sections: [{ properties: {}, children: paragraphs }],
  });
  return Packer.toBuffer(document);
}
