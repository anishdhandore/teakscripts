/** Zoom math for the preview. As in the studio, zoom 1 (100%) means "fit the whole page". */

export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 0.2;

const MIN_BOX = { width: 100, height: 140 };

export interface Size {
  readonly width: number;
  readonly height: number;
}

export function clampZoom(zoom: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(zoom * 100) / 100));
}

/** Scale that fits the whole page inside the box, leaving `padding` px of breathing room. */
export function fitScale(box: Size, page: Size, padding: number): number {
  const width = Math.max(MIN_BOX.width, box.width - padding);
  const height = Math.max(MIN_BOX.height, box.height - padding);
  return Math.min(width / page.width, height / page.height);
}

/** The space one page gets when the desk shows `columns` pages side by side (compare mode). */
export function columnBox(box: Size, columns: number, gap: number, labelHeight: number): Size {
  const count = Math.max(1, columns);
  return { width: (box.width - gap * (count - 1)) / count, height: box.height - labelHeight };
}
