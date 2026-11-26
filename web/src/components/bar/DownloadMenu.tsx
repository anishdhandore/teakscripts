import { useEffect, useRef, useState } from 'react';
import type { DownloadFormat } from '../../lib/export/download';

interface DownloadMenuProps {
  /** Pre-filled file name (without extension). */
  defaultName: string;
  disabled: boolean;
  /** Formats offered for this edition, in menu order. */
  formats: readonly DownloadFormat[];
  onDownload: (format: DownloadFormat, fileName: string) => void;
}

const FORMATS: readonly { format: DownloadFormat; label: string; hint: string }[] = [
  { format: 'pdf', label: 'PDF', hint: 'the designed original' },
  { format: 'docx', label: 'Word', hint: '.docx — editable text' },
  { format: 'txt', label: 'Plain text', hint: '.txt — paste into ATS boxes' },
  { format: 'zip', label: 'LaTeX source', hint: '.zip — the whole project' },
];

/** The studio's "Download ▾" menu: a file name, then PDF, Word, or plain text. */
export function DownloadMenu({ defaultName, disabled, formats, onDownload }: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Closing the menu (outside click or Escape) also resets the name to the current resume's.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function toggle() {
    if (!open) setName(defaultName);
    setOpen((o) => !o);
  }

  function pick(format: DownloadFormat) {
    setOpen(false);
    onDownload(format, name.trim() || defaultName);
  }

  const options = FORMATS.filter((f) => formats.includes(f.format));

  return (
    <div className="dl-wrap" ref={wrapRef}>
      <button
        type="button"
        className="btn-primary"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled || formats.length === 0}
        onClick={toggle}
      >
        Download <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="dl-menu" role="menu" aria-label="Download as">
          <label className="dl-name">
            File name
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && options[0]) {
                  e.preventDefault();
                  pick(options[0].format);
                }
              }}
            />
          </label>
          {options.map((f) => (
            <button key={f.format} type="button" role="menuitem" onClick={() => pick(f.format)}>
              {f.label}
              <small>{f.hint}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
