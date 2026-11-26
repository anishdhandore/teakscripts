interface ZoomBarProps {
  percent: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
}

/** Floating zoom control, as in the studio: − / Fit / percentage / +. */
export function ZoomBar({ percent, canZoomIn, canZoomOut, onZoomIn, onZoomOut, onFit }: ZoomBarProps) {
  return (
    <div className="zoombar" role="group" aria-label="Zoom">
      <button type="button" className="zoom-btn" onClick={onZoomOut} disabled={!canZoomOut} aria-label="Zoom out" title="Zoom out (−)">
        −
      </button>
      <button type="button" className="zoom-fit" onClick={onFit} title="Fit to screen (0)">
        Fit
      </button>
      <span className="zoom-pct" aria-live="polite">{percent}%</span>
      <button type="button" className="zoom-btn" onClick={onZoomIn} disabled={!canZoomIn} aria-label="Zoom in" title="Zoom in (+)">
        +
      </button>
    </div>
  );
}
