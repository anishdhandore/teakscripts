import { useRef } from 'react';
import { SelectionCommenter } from '../comments/SelectionCommenter';
import { useZoom } from '../../hooks/useZoom';
import { ZOOM_MAX, ZOOM_MIN } from '../../lib/preview/zoom';
import { Sheet, type EditionPicker, type SheetSource } from './Sheet';
import { ZoomBar } from './ZoomBar';

export interface CompareView {
  readonly right: SheetSource;
  readonly leftPicker: EditionPicker;
  readonly rightPicker: EditionPicker;
}

interface PreviewPaneProps {
  /** Identifies the edition shown on the left; changing it resets any half-made comment. */
  editionId: string;
  source: SheetSource;
  /** When set, two editions are shown side by side, as in the studio's Compare. */
  compare?: CompareView;
  /** When set, selecting text on the (left) page offers "+ Comment". */
  onComment?: (anchorText: string, body: string) => Promise<void>;
}

function errorOf(source: SheetSource | undefined): string | null {
  return source?.kind === 'svg' ? source.preview.error : null;
}

export function PreviewPane({ editionId, source, compare, onComment }: PreviewPaneProps) {
  const deskRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const zoom = useZoom(deskRef, compare ? 2 : 1);
  const error = errorOf(source) ?? errorOf(compare?.right);

  return (
    <section className="desk-wrap" aria-label={compare ? 'Compare editions' : 'Resume preview'}>
      {error && (
        <p className="preview-error" role="alert">
          Couldn't update the preview: {error}
        </p>
      )}
      <div className="desk" ref={deskRef}>
        <div className={`sheets ${compare ? 'is-compare' : ''}`}>
          <Sheet source={source} width={zoom.pageWidth} pageNumber={1} pageRef={pageRef} picker={compare?.leftPicker} />
          {compare && <Sheet source={compare.right} width={zoom.pageWidth} pageNumber={1} picker={compare.rightPicker} />}
        </div>
      </div>
      {onComment && <SelectionCommenter key={editionId} targetRef={pageRef} onSubmit={onComment} />}
      <ZoomBar
        percent={Math.round(zoom.zoom * 100)}
        canZoomIn={zoom.zoom < ZOOM_MAX}
        canZoomOut={zoom.zoom > ZOOM_MIN}
        onZoomIn={zoom.zoomIn}
        onZoomOut={zoom.zoomOut}
        onFit={zoom.fit}
      />
    </section>
  );
}
