interface Point { readonly x: number; readonly y: number }
interface Size { readonly width: number; readonly height: number }

const EDGE_MARGIN = 8;

/**
 * Where to place a context menu opened at `point`: at the pointer when it fits, flipped to the
 * left/up when it would run off the right/bottom edge, and always kept inside the window.
 */
export function menuPosition(point: Point, menu: Size, viewport: Size): { left: number; top: number } {
  const fitsRight = point.x + menu.width + EDGE_MARGIN <= viewport.width;
  const fitsBelow = point.y + menu.height + EDGE_MARGIN <= viewport.height;
  const left = fitsRight ? point.x : point.x - menu.width;
  const top = fitsBelow ? point.y : point.y - menu.height;
  const maxLeft = viewport.width - menu.width - EDGE_MARGIN;
  const maxTop = viewport.height - menu.height - EDGE_MARGIN;
  return {
    left: Math.max(EDGE_MARGIN, Math.min(left, maxLeft)),
    top: Math.max(EDGE_MARGIN, Math.min(top, maxTop)),
  };
}
