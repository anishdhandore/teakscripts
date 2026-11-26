import { useRef } from 'react';
import { SelectionCommenter } from '../comments/SelectionCommenter';
import type { PreviewState } from '../../hooks/useTypstPreview';
import { useZoom } from '../../hooks/useZoom';
import { ZOOM_MAX, ZOOM_MIN } from '../../lib/preview/zoom';
import { ZoomBar } from './ZoomBar';

interface PreviewPaneProps {
  preview: PreviewState;
  /** When set, selecting text on the page offers "+ Comment". */
  onComment?: (anchorText: string, body: string) => Promise<void>;
}

/**
 * Shows the compiled page. The SVG is produced by the Typst renderer from data, not from
 * user-supplied markup: user text is passed to Typst as JSON strings and comes out escaped.
 */
export function PreviewPane({ preview, onComment }: PreviewPaneProps) {
  const { svg, status, error } = preview;
  const deskRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const zoom = useZoom(deskRef);

  return (
    <section className="desk-wrap" aria-label="Resume preview">
      {error && (
        <p className="preview-error" role="alert">
          Couldn't update the preview: {error}
        </p>
      )}
      <div className="desk" ref={deskRef}>
        {svg ? (
          <div
            ref={pageRef}
            className={`page ${status === 'compiling' ? 'is-compiling' : ''}`}
            style={{ width: zoom.pageWidth }}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="page page-loading" style={{ width: zoom.pageWidth }} aria-busy="true">
            <p>{status === 'error' ? 'The preview failed to load.' : 'Loading the compiler… (first visit only)'}</p>
          </div>
        )}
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
