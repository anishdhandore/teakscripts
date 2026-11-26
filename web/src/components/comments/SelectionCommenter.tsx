import { useEffect, useRef, useState, type RefObject } from 'react';
import { cleanAnchor } from '../../lib/comments/comments';

interface SelectionCommenterProps {
  /** The element whose selected text can be commented on (the rendered page). */
  targetRef: RefObject<HTMLElement | null>;
  onSubmit: (anchorText: string, body: string) => Promise<void>;
}

interface Pending {
  readonly anchor: string;
  readonly rect: DOMRect;
}

const COMPOSER_WIDTH = 300;
const EDGE = 12;

/**
 * As in the studio: select text on the resume, click "+ Comment", type a note.
 * Cmd/Ctrl+Enter saves, Escape cancels.
 */
export function SelectionCommenter({ targetRef, onSubmit }: SelectionCommenterProps) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [composing, setComposing] = useState(false);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const composerRef = useRef<HTMLDivElement>(null);

  // Listen on the document: the page element is replaced whenever the preview re-renders.
  useEffect(() => {
    if (composing) return;
    const onMouseUp = () => {
      const target = targetRef.current;
      const sel = window.getSelection();
      const text = sel && !sel.isCollapsed ? cleanAnchor(sel.toString()) : '';
      if (!target || !text || !sel?.anchorNode || !target.contains(sel.anchorNode)) {
        setPending(null);
        return;
      }
      setPending({ anchor: text, rect: sel.getRangeAt(0).getBoundingClientRect() });
    };
    document.addEventListener('mouseup', onMouseUp);
    return () => document.removeEventListener('mouseup', onMouseUp);
  }, [targetRef, composing]);

  // Clicking outside the composer closes it.
  useEffect(() => {
    if (!composing) return;
    const onDown = (e: MouseEvent) => {
      if (composerRef.current && !composerRef.current.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [composing]);

  function close() {
    setComposing(false);
    setPending(null);
    setBody('');
    setError(null);
  }

  async function save() {
    if (!pending || !body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(pending.anchor, body);
      window.getSelection()?.removeAllRanges();
      close();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Couldn’t add the comment.');
    } finally {
      setBusy(false);
    }
  }

  if (!pending) return null;
  const { rect } = pending;

  if (!composing) {
    return (
      <button
        type="button"
        className="add-comment-fab"
        style={{ left: rect.left + rect.width / 2, top: rect.bottom + 8 }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setComposing(true)}
      >
        + Comment
      </button>
    );
  }

  return (
    <div
      ref={composerRef}
      className="composer"
      role="dialog"
      aria-label="Add a comment"
      style={{
        left: Math.min(Math.max(EDGE, rect.left), window.innerWidth - COMPOSER_WIDTH - EDGE),
        top: Math.min(rect.bottom + 8, window.innerHeight - 180),
      }}
    >
      <div className="composer-anchor">“{pending.anchor}”</div>
      <textarea
        rows={2}
        autoFocus
        placeholder="e.g. change end date to May 2024"
        aria-label="Comment"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void save();
          if (e.key === 'Escape') close();
        }}
      />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="composer-actions">
        <button type="button" className="composer-cancel" onClick={close}>Cancel</button>
        <button type="button" className="composer-save" disabled={busy || !body.trim()} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Comment'}
        </button>
      </div>
    </div>
  );
}
