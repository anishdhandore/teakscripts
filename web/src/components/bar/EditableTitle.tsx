import { useEffect, useRef, useState } from 'react';

interface EditableTitleProps {
  value: string;
  onRename: (title: string) => void;
}

/** The resume's name. Click to rename; Enter or blur saves, Escape cancels. */
export function EditableTitle({ value, onRename }: EditableTitleProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  function start() {
    setDraft(value);
    setEditing(true);
  }

  function commit() {
    setEditing(false);
    if (draft.trim() && draft.trim() !== value) onRename(draft);
  }

  if (!editing) {
    return (
      <h1 className="title">
        <button type="button" className="title-button" onClick={start} title="Rename">
          {value}
        </button>
      </h1>
    );
  }

  return (
    <input
      ref={input}
      className="title title-input"
      aria-label="Resume name"
      value={draft}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') setEditing(false);
      }}
    />
  );
}
