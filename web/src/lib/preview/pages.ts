/**
 * Page and link helpers for the preview.
 * Typst renders every page into one SVG, stacked top to bottom; showing a single page (for the
 * studio-style pager) only needs a different viewBox, not a recompile.
 */

interface PageBox {
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const PAGE_TAG = /<g class="typst-page"[^>]*data-page-width="([\d.]+)"[^>]*data-page-height="([\d.]+)"/g;

function pageBoxes(svg: string): PageBox[] {
  const boxes: PageBox[] = [];
  let y = 0;
  for (const match of svg.matchAll(PAGE_TAG)) {
    const width = Number(match[1]);
    const height = Number(match[2]);
    boxes.push({ y, width, height });
    y += height;
  }
  return boxes;
}

export function svgPageCount(svg: string): number {
  return Math.max(1, pageBoxes(svg).length);
}

/** The same SVG, framed to show only page `pageNumber` (1-based). */
export function svgPage(svg: string, pageNumber: number): string {
  const boxes = pageBoxes(svg);
  if (boxes.length === 0) return svg;
  const box = boxes[Math.min(Math.max(pageNumber, 1), boxes.length) - 1];
  // Only the root <svg> tag is rewritten.
  const end = svg.indexOf('>');
  const root = svg
    .slice(0, end)
    .replace(/viewBox="[^"]*"/, `viewBox="0 ${box.y} ${box.width} ${box.height}"`)
    .replace(/\swidth="[^"]*"/, ` width="${box.width}"`)
    .replace(/\sheight="[^"]*"/, ` height="${box.height}"`);
  return root + svg.slice(end);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s().-]{7,}$/;
const WEB = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i;

/** Makes a contact line clickable when it's an email, phone number, or website; otherwise null. */
export function contactLink(text: string): string | null {
  const t = text.trim();
  if (EMAIL.test(t)) return `mailto:${t}`;
  if (PHONE.test(t) && /\d{7,}/.test(t.replace(/\D/g, ''))) return `tel:${t.replace(/[^\d+]/g, '')}`;
  if (WEB.test(t)) return /^https?:\/\//i.test(t) ? t : `https://${t}`;
  return null;
}

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/** Links found in uploaded PDFs are only followed if they're web, email, or phone links. */
export function safeLinkUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return SAFE_PROTOCOLS.has(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}
