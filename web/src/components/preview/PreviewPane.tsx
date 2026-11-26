import { useRef } from 'react';
import { SelectionCommenter } from '../comments/SelectionCommenter';
import type { PreviewState } from '../../hooks/useTypstPreview';
import { useZoom } from '../../hooks/useZoom';
import { ZOOM_MAX, ZOOM_MIN } from '../../lib/preview/zoom';
import { Sheet, type EditionPicker } from './Sheet';
import { ZoomBar } from './ZoomBar';

export interface CompareView {
  readonly right: PreviewState;
  readonly leftPicker: EditionPicker;
  readonly rightPicker: EditionPicker;
}

interface PreviewPaneProps {
  preview: PreviewState;
  /** When set, two editions are shown side by side, as in the studio's Compare. */
  compare?: CompareView;
  /** When set, selecting text on the (left) page offers "+ Comment". */
  onComment?: (anchorText: string, body: string) => Promise<void>;
}

export function PreviewPane({ preview, compare, onComment }: PreviewPaneProps) {
  const deskRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const zoom = useZoom(deskRef, compare ? 2 : 1);
  const errors = [preview.error, compare?.right.error].filter(Boolean);

  return (
    <section className="desk-wrap" aria-label={compare ? 'Compare editions' : 'Resume preview'}>
      {errors.length > 0 && (
        <p className="preview-error" role="alert">
          Couldn't update the preview: {errors[0]}
        </p>
      )}
      <div className="desk" ref={deskRef}>
        <div className={`sheets ${compare ? 'is-compare' : ''}`}>
          <Sheet preview={preview} width={zoom.pageWidth} pageRef={pageRef} picker={compare?.leftPicker} />
          {compare && <Sheet preview={compare.right} width={zoom.pageWidth} picker={compare.rightPicker} />}
        </div>
      </div>
      {onComment && <SelectionCommenter targetRef={pageRef} onSubmit={onComment} />}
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
