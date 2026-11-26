import { useEffect, useRef, useState, type Ref } from 'react';
import type { PdfDocument, PdfLink } from '../../lib/pdf/pdf';

interface PdfPageProps {
  doc: PdfDocument;
  pageNumber: number;
  width: number;
  pageRef?: Ref<HTMLDivElement>;
}

const RERENDER_DELAY_MS = 80;

/** One page of an uploaded PDF, redrawn sharply whenever the zoom changes. */
export function PdfPage({ doc, pageNumber, width, pageRef }: PdfPageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [links, setLinks] = useState<readonly PdfLink[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0) return;
    let cancel: (() => void) | null = null;
    let stale = false;
    // Wait briefly so a burst of zoom steps renders once.
    const timer = setTimeout(async () => {
      try {
        const { renderPdfPage } = await import('../../lib/pdf/pdf');
        if (stale) return;
        const job = await renderPdfPage(doc, pageNumber, canvas, textRef.current, width);
        cancel = job.cancel;
        const found = await job.done;
        if (!stale) {
          setLinks(found);
          setFailed(null);
        }
      } catch (e: unknown) {
        const name = e instanceof Error ? e.name : '';
        if (!stale && name !== 'RenderingCancelledException') setFailed('This page couldn’t be drawn.');
      }
    }, RERENDER_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
      cancel?.();
    };
  }, [doc, pageNumber, width]);

  return (
    <div ref={pageRef} className="page pdf-page">
      <canvas ref={canvasRef} />
      <div ref={textRef} className="textLayer" />
      <div className="linklayer">
        {links.map((l, i) => (
          <a
            key={`${l.url}-${i}`}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            title={l.url}
            style={{ left: l.left, top: l.top, width: l.width, height: l.height }}
          >
            <span className="visually-hidden">{l.url}</span>
          </a>
        ))}
      </div>
      {failed && <p className="pdf-failed">{failed}</p>}
    </div>
  );
}
