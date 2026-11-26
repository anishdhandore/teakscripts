import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy } from 'pdfjs-dist';
import { safeLinkUrl } from '../preview/pages';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

/**
 * pdf.js, as used by the studio, for uploaded PDFs. Loaded lazily (this module is imported only
 * when an uploaded edition is shown). The worker is served from our own origin.
 */
GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfDocument = PDFDocumentProxy;

/** A clickable link on a rendered page, in CSS pixels relative to the page's top-left corner. */
export interface PdfLink {
  readonly url: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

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
): Promise<{ cancel: () => void; done: Promise<PdfLink[]> }> {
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
  const cssViewport = page.getViewport({ scale });
  const done = (async () => {
    await task.promise;
    const links = await pageLinks(page, cssViewport);
    if (!textLayerEl) return links;
    textLayerEl.replaceChildren();
    textLayerEl.style.setProperty('--scale-factor', String(scale));
    textLayer = new TextLayer({
      textContentSource: page.streamTextContent(),
      container: textLayerEl,
      viewport: cssViewport,
    });
    await textLayer.render();
    return links;
  })();

  return {
    cancel: () => {
      task.cancel();
      textLayer?.cancel();
    },
    done,
  };
}

type PdfPage = Awaited<ReturnType<PdfDocument['getPage']>>;
type PdfViewport = ReturnType<PdfPage['getViewport']>;

/** The page's link annotations, as the studio's link layer showed them. Only safe schemes are kept. */
async function pageLinks(page: PdfPage, viewport: PdfViewport): Promise<PdfLink[]> {
  const annotations: { subtype?: string; url?: string; rect?: number[] }[] = await page.getAnnotations();
  return annotations.flatMap((a) => {
    const url = a.subtype === 'Link' && a.url ? safeLinkUrl(a.url) : null;
    if (!url || !a.rect) return [];
    const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(a.rect);
    return [{ url, left: Math.min(x1, x2), top: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }];
  });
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
