import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

/**
 * pdf.js, as used by the studio, for uploaded PDFs. Loaded lazily (this module is imported only
 * when an uploaded edition is shown). The worker is served from our own origin.
 */
GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfDocument = PDFDocumentProxy;

export async function openPdf(bytes: Uint8Array): Promise<PdfDocument> {
  // pdf.js takes ownership of the buffer, so give it a copy.
  return getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
}

const MAX_PIXEL_RATIO = 2.5;

/**
 * Draws one page into the canvas at the given CSS width, plus a transparent text layer so text
 * can be selected (for comments) just like on the studio's sheets.
 */
export async function renderPdfPage(
  doc: PdfDocument,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  textLayerEl: HTMLDivElement | null,
  cssWidth: number,
): Promise<{ cancel: () => void; done: Promise<void> }> {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const scale = cssWidth / base.width;
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  const viewport = page.getViewport({ scale: scale * ratio });

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = `${Math.floor(viewport.width / ratio)}px`;
  canvas.style.height = `${Math.floor(viewport.height / ratio)}px`;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available.');

  const task = page.render({ canvasContext: context, viewport });
  let textLayer: TextLayer | null = null;
  const done = (async () => {
    await task.promise;
    if (!textLayerEl) return;
    textLayerEl.replaceChildren();
    textLayerEl.style.setProperty('--scale-factor', String(scale));
    textLayer = new TextLayer({
      textContentSource: page.streamTextContent(),
      container: textLayerEl,
      viewport: page.getViewport({ scale }),
    });
    await textLayer.render();
  })();

  return {
    cancel: () => {
      task.cancel();
      textLayer?.cancel();
    },
    done,
  };
}

/** Aspect ratio (height / width) of a page, used to size placeholders. */
export async function pageAspect(doc: PdfDocument, pageNumber: number): Promise<number> {
  const viewport = (await doc.getPage(pageNumber)).getViewport({ scale: 1 });
  return viewport.height / viewport.width;
}

/** A small image of the first page, for the sidebar (as the studio does for its editions). */
export async function pdfThumbnail(doc: PdfDocument, width: number): Promise<string> {
  const page = await doc.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: (width * 2) / base.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available.');
  await page.render({ canvasContext: context, viewport }).promise;
  return canvas.toDataURL('image/png');
}
