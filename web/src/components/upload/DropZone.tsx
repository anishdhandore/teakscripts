import { useRef, useState, type ReactNode } from 'react';

interface DropZoneProps {
  disabled: boolean;
  onDrop: (transfer: DataTransfer) => void;
  children: ReactNode;
}

/** As in the studio: drag files or a folder anywhere on the stage to add a resume. */
export function DropZone({ disabled, onDrop, children }: DropZoneProps) {
  const [active, setActive] = useState(false);
  const depth = useRef(0);
  const hasFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files');

  return (
    <main
      className="stage"
      onDragEnter={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.preventDefault();
        depth.current++;
        setActive(true);
      }}
      onDragOver={(e) => {
        if (!disabled && hasFiles(e)) e.preventDefault();
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setActive(false);
      }}
      onDrop={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.preventDefault();
        depth.current = 0;
        setActive(false);
        onDrop(e.dataTransfer);
      }}
    >
      {children}
      {active && (
        <div className="dropzone" aria-hidden="true">
          <div className="dropzone-card">
            Drop to add a resume
            <small>PDF, .zip, .tex, or a folder of files</small>
          </div>
        </div>
      )}
    </main>
  );
}
