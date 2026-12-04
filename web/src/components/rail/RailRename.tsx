import { useEffect, useRef, useState } from 'react';

const MAX_TITLE_LENGTH = 80;

interface RailRenameProps {
  readonly value: string;
  /** The new title, or null when renaming was cancelled or nothing changed. */
  readonly onDone: (title: string | null) => void;
}

/** Rename an edition right in the sidebar. Enter or clicking away saves; Escape cancels. */
export function RailRename({ value, onDone }: RailRenameProps) {
  const [draft, setDraft] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  const finished = useRef(false);

  useEffect(() => {
    input.current?.select();
  }, []);

  function finish(title: string | null) {
    if (finished.current) return;
    finished.current = true;
    const trimmed = title?.trim() ?? '';
    onDone(trimmed && trimmed !== value ? trimmed : null);
  }

  return (
    <input
      ref={input}
      className="rail-rename"
      aria-label="Edition name"
      maxLength={MAX_TITLE_LENGTH}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => finish(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(draft);
        if (e.key === 'Escape') finish(null);
      }}
    />
  );
}
