import { useEffect, useRef, useState } from 'react';

interface AddMenuProps {
  disabled: boolean;
  onNew: () => void;
  onFiles: (files: FileList) => void;
}

/**
 * The studio's "+" menu: start from the template, upload a file (PDF, .zip, or .tex),
 * or upload a whole LaTeX folder.
 */
export function AddMenu({ disabled, onNew, onFiles }: AddMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function choose(action: () => void) {
    setOpen(false);
    action();
  }

  function picked(input: HTMLInputElement) {
    if (input.files?.length) onFiles(input.files);
    input.value = '';
  }

  return (
    <div className="add-wrap" ref={wrapRef}>
      <button
        type="button"
        className="add-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Add a resume"
        title="Add a resume"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        +
      </button>
      {open && (
        <div className="add-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => choose(onNew)}>
            New resume<small>start from our template</small>
          </button>
          <button type="button" role="menuitem" onClick={() => choose(() => fileInput.current?.click())}>
            Upload a file<small>PDF · .zip · .tex</small>
          </button>
          <button type="button" role="menuitem" onClick={() => choose(() => folderInput.current?.click())}>
            Upload a LaTeX folder<small>a whole project folder</small>
          </button>
        </div>
      )}
      <input ref={fileInput} type="file" hidden multiple accept=".pdf,.zip,.tex" onChange={(e) => picked(e.currentTarget)} />
      <input
        ref={folderInput}
        type="file"
        hidden
        multiple
        // Folder picking isn't in React's input typings yet.
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        onChange={(e) => picked(e.currentTarget)}
      />
    </div>
  );
}
