import { useEffect, useState } from 'react';
import type { ResumeComment } from '../../lib/comments/comments';

interface CommentsPanelProps {
  comments: readonly ResumeComment[];
  onDelete: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}

const CONFIRM_MS = 4000;

/** The studio's "Review comments" panel. "Clear all" asks for a second click instead of a pop-up. */
export function CommentsPanel({ comments, onDelete, onClear, onClose }: CommentsPanelProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    if (!confirmingClear) return;
    const timer = setTimeout(() => setConfirmingClear(false), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [confirmingClear]);

  return (
    <aside className="comments-panel" aria-labelledby="comments-heading">
      <header className="cp-head">
        <h2 id="comments-heading">Review comments</h2>
        <button type="button" className="cp-close" aria-label="Close comments" onClick={onClose}>×</button>
      </header>
      <p className="cp-hint">
        Select text on the resume, then click <strong>+ Comment</strong>. Use them as a to-do list while you edit.
        <span className="cp-soon"> Applying them automatically with AI is coming soon.</span>
      </p>

      <div className="cp-list">
        {comments.length === 0 ? (
          <p className="cp-empty">No comments yet.<br />Select text on the resume to add one.</p>
        ) : (
          comments.map((c) => (
            <article key={c.id} className="cp-item">
              {c.anchorText && <div className="cp-anchor">“{c.anchorText}”</div>}
              <p className="cp-body">{c.body}</p>
              <button type="button" className="cp-del" aria-label="Delete comment" title="Delete" onClick={() => onDelete(c.id)}>
                ×
              </button>
            </article>
          ))
        )}
      </div>

      {comments.length > 0 && (
        <footer className="cp-foot">
          <button
            type="button"
            className={`cp-clear ${confirmingClear ? 'is-confirming' : ''}`}
            onClick={() => {
              if (!confirmingClear) return setConfirmingClear(true);
              setConfirmingClear(false);
              onClear();
            }}
          >
            {confirmingClear ? `Click again to delete all ${comments.length}` : 'Clear all'}
          </button>
        </footer>
      )}
    </aside>
  );
}
