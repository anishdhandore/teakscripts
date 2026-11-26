import { useEffect } from 'react';

interface PagerProps {
  page: number;
  count: number;
  onChange: (page: number) => void;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
}

/** The studio's page switcher (‹ 1 / 2 ›), shown only for multi-page resumes. ← and → also work. */
export function Pager({ page, count, onChange }: PagerProps) {
  useEffect(() => {
    if (count <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft' && page > 1) onChange(page - 1);
      if (e.key === 'ArrowRight' && page < count) onChange(page + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page, count, onChange]);

  if (count <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button type="button" className="page-btn" aria-label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ‹
      </button>
      <span className="page-count" aria-live="polite">
        {page} / {count}
      </span>
      <button type="button" className="page-btn" aria-label="Next page" disabled={page >= count} onClick={() => onChange(page + 1)}>
        ›
      </button>
    </nav>
  );
}
