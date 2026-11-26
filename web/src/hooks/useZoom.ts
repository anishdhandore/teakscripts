import { useCallback, useEffect, useState, type RefObject } from 'react';
import { clampZoom, columnBox, fitScale, ZOOM_STEP, type Size } from '../lib/preview/zoom';

/** US Letter in points, the size of the Typst page. */
const PAGE: Size = { width: 612, height: 792 };
/** Must match `.sheets` gap and `.sheet-label` height in preview.css. */
const COLUMN_GAP = 24;
const LABEL_HEIGHT = 44;

export interface ZoomControls {
  readonly zoom: number;
  /** Rendered page width in CSS pixels. */
  readonly pageWidth: number;
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly fit: () => void;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
}

/**
 * Zoom for the preview desk, matching the studio: 100% fits the whole page, buttons step by 20%,
 * + / - / 0 keys (when not typing), and trackpad pinch or Cmd/Ctrl + scroll.
 */
export function useZoom(deskRef: RefObject<HTMLElement | null>, columns = 1): ZoomControls {
  const [zoom, setZoom] = useState(1);
  const [box, setBox] = useState<Size>({ width: PAGE.width, height: PAGE.height });

  const change = useCallback((delta: number) => setZoom((z) => clampZoom(z + delta)), []);
  const zoomIn = useCallback(() => change(ZOOM_STEP), [change]);
  const zoomOut = useCallback(() => change(-ZOOM_STEP), [change]);
  const fit = useCallback(() => setZoom(1), []);

  useEffect(() => {
    const desk = deskRef.current;
    if (!desk) return;
    const observer = new ResizeObserver(([entry]) => {
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(desk);
    return () => observer.disconnect();
  }, [deskRef]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') zoomIn();
      else if (e.key === '-' || e.key === '_') zoomOut();
      else if (e.key === '0') fit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomIn, zoomOut, fit]);

  // Trackpad pinch arrives as wheel + ctrlKey; Cmd/Ctrl + scroll works the same way.
  useEffect(() => {
    const desk = deskRef.current;
    if (!desk) return;
    let queued = false;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (queued) return;
      queued = true;
      const delta = e.deltaY < 0 ? ZOOM_STEP / 2 : -ZOOM_STEP / 2;
      requestAnimationFrame(() => {
        queued = false;
        change(delta);
      });
    };
    desk.addEventListener('wheel', onWheel, { passive: false });
    return () => desk.removeEventListener('wheel', onWheel);
  }, [deskRef, change]);

  const space = columns > 1 ? columnBox(box, columns, COLUMN_GAP, LABEL_HEIGHT) : box;
  const pageWidth = Math.round(PAGE.width * fitScale(space, PAGE, 0) * zoom);
  return { zoom, pageWidth, zoomIn, zoomOut, fit };
}
