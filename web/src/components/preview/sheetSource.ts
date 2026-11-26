import type { PdfState } from '../../hooks/usePdfDocument';
import type { PreviewState } from '../../hooks/useTypstPreview';
import { svgPageCount } from '../../lib/preview/pages';

/** What a sheet shows: a resume built from the template (SVG), or an uploaded PDF. */
export type SheetSource =
  | { readonly kind: 'svg'; readonly preview: PreviewState }
  | { readonly kind: 'pdf'; readonly pdf: PdfState; readonly isLatex: boolean };

/** How many pages a sheet's content has. */
export function pageCountOf(source: SheetSource): number {
  if (source.kind === 'svg') return source.preview.svg ? svgPageCount(source.preview.svg) : 1;
  return source.pdf.doc?.numPages ?? 1;
}
