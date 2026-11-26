import type { Ref } from 'react';
import type { PreviewState } from '../../hooks/useTypstPreview';
import { svgPage, svgPageCount } from '../../lib/preview/pages';
import { PdfPage } from './PdfPage';
import type { SheetSource } from './sheetSource';

export interface EditionPicker {
  readonly value: string;
  readonly options: readonly { readonly id: string; readonly title: string }[];
  readonly label: string;
  readonly onChange: (id: string) => void;
}


interface SheetProps {
  source: SheetSource;
  width: number;
  pageNumber: number;
  pageRef?: Ref<HTMLDivElement>;
  picker?: EditionPicker;
}

function Placeholder({ children }: { children: React.ReactNode }) {
  return <div className="page page-loading" aria-busy="true"><p>{children}</p></div>;
}

function SvgPage({ preview, pageNumber, pageRef }: { preview: PreviewState; pageNumber: number; pageRef?: Ref<HTMLDivElement> }) {
  if (!preview.svg) {
    return <Placeholder>{preview.status === 'error' ? 'The preview failed to load.' : 'Loading the compiler… (first visit only)'}</Placeholder>;
  }
  // The SVG comes from the Typst renderer, not from user markup: user text reaches Typst as JSON strings.
  return (
    <div
      ref={pageRef}
      className={`page ${preview.status === 'compiling' ? 'is-compiling' : ''}`}
      dangerouslySetInnerHTML={{ __html: svgPageCount(preview.svg) > 1 ? svgPage(preview.svg, pageNumber) : preview.svg }}
    />
  );
}

function UploadPage({ source, pageNumber, width, pageRef }: { source: Extract<SheetSource, { kind: 'pdf' }>; pageNumber: number; width: number; pageRef?: Ref<HTMLDivElement> }) {
  const { pdf, isLatex } = source;
  if (pdf.doc) {
    const page = Math.min(pageNumber, pdf.doc.numPages);
    return <PdfPage doc={pdf.doc} pageNumber={page} width={width} pageRef={pageRef} />;
  }
  if (pdf.status === 'missing') {
    return (
      <Placeholder>
        {isLatex
          ? 'Your LaTeX project is saved. Compiling LaTeX in the browser is coming soon. To preview it now, include the compiled PDF in the upload.'
          : 'No PDF found in this upload.'}
      </Placeholder>
    );
  }
  if (pdf.status === 'error') return <Placeholder>{pdf.error}</Placeholder>;
  return <Placeholder>Loading PDF…</Placeholder>;
}

export function Sheet({ source, width, pageNumber, pageRef, picker }: SheetProps) {
  return (
    <div className="sheet-col" style={{ width }}>
      {picker && (
        <label className="sheet-label">
          <span className="visually-hidden">{picker.label}</span>
          <select className="sheet-pick" value={picker.value} onChange={(e) => picker.onChange(e.target.value)}>
            {picker.options.map((o) => (
              <option key={o.id} value={o.id}>{o.title}</option>
            ))}
          </select>
        </label>
      )}
      {source.kind === 'svg' ? (
        <SvgPage preview={source.preview} pageNumber={pageNumber} pageRef={pageRef} />
      ) : (
        <UploadPage source={source} pageNumber={pageNumber} width={width} pageRef={pageRef} />
      )}
    </div>
  );
}
