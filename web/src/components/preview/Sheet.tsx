import type { Ref } from 'react';
import type { PreviewState } from '../../hooks/useTypstPreview';

export interface EditionPicker {
  readonly value: string;
  readonly options: readonly { readonly id: string; readonly title: string }[];
  readonly label: string;
  readonly onChange: (id: string) => void;
}

interface SheetProps {
  preview: PreviewState;
  width: number;
  pageRef?: Ref<HTMLDivElement>;
  picker?: EditionPicker;
}

/**
 * One rendered page. The SVG comes from the Typst renderer, not from user markup: user text is
 * passed to Typst as JSON strings and comes out escaped.
 */
export function Sheet({ preview, width, pageRef, picker }: SheetProps) {
  const { svg, status } = preview;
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
      {svg ? (
        <div
          ref={pageRef}
          className={`page ${status === 'compiling' ? 'is-compiling' : ''}`}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="page page-loading" aria-busy="true">
          <p>{status === 'error' ? 'The preview failed to load.' : 'Loading the compiler… (first visit only)'}</p>
        </div>
      )}
    </div>
  );
}
