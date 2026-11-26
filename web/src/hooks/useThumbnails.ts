import { useEffect, useRef, useState } from 'react';
import type { LibraryItem } from '../lib/library/types';
import { toTemplateInput } from '../lib/resume/ops';
import { compileSvg } from '../lib/typst/compiler';
import { loadPdf } from './usePdfDocument';

const IDLE_DELAY_MS = 600;
const THUMB_WIDTH = 46;

/** Images need standalone, strict SVG; the renderer's interactive script isn't needed (or valid) there. */
function asImageSvg(svg: string): string {
  return svg.replace(/<script[\s\S]*?<\/script>/g, '');
}

interface Rendered {
  readonly data: string;
  readonly url: string;
}

/**
 * Small page images for the sidebar, as in the studio. Each resume is rendered once and again
 * only when its content changes. Work starts after a short idle delay so it never competes with
 * the main preview. Images are shown via object URLs, which keeps the SVG's styles isolated.
 */
/** A cache key that changes whenever the thumbnail would look different. */
function signature(item: LibraryItem): string | null {
  if (item.resume) return toTemplateInput(item.resume);
  if (item.upload?.pdfPath) return `pdf:${item.upload.pdfPath}`;
  return null;
}

async function render(item: LibraryItem, userId: string, template: string, data: string): Promise<string> {
  if (item.resume) {
    const svg = await compileSvg({ template, data });
    return URL.createObjectURL(new Blob([asImageSvg(svg)], { type: 'image/svg+xml' }));
  }
  const { pdfThumbnail } = await import('../lib/pdf/pdf');
  const doc = await loadPdf(userId, item.id, item.upload?.pdfPath ?? '');
  return pdfThumbnail(doc, THUMB_WIDTH);
}

export function useThumbnails(
  items: readonly LibraryItem[],
  enabled: boolean,
  template: string,
  userId: string,
): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const rendered = useRef(new Map<string, Rendered>());

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      for (const item of items) {
        if (cancelled) return;
        const data = signature(item);
        if (!data || rendered.current.get(item.id)?.data === data) continue;
        try {
          const url = await render(item, userId, template, data);
          if (cancelled) return;
          const previous = rendered.current.get(item.id);
          if (previous?.url.startsWith('blob:')) URL.revokeObjectURL(previous.url);
          rendered.current.set(item.id, { data, url });
          setUrls((u) => ({ ...u, [item.id]: url }));
        } catch {
          // A thumbnail that fails to render just stays blank; the main preview reports errors.
        }
      }
    }, IDLE_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [items, enabled, template, userId]);

  // Free every image when the sidebar goes away.
  useEffect(() => {
    const cache = rendered.current;
    return () => {
      for (const { url } of cache.values()) if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      cache.clear();
    };
  }, []);

  return urls;
}
