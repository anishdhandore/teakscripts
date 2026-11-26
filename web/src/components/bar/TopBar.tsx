import type { PreviewState, PreviewStatus } from '../../hooks/useTypstPreview';
import { relativeTime } from '../../lib/library/library';
import type { LibraryItem } from '../../lib/library/types';
import { EditableTitle } from './EditableTitle';

interface TopBarProps {
  item: LibraryItem;
  now: number;
  preview: PreviewState;
  onRename: (title: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDownload: () => void;
}

const PREVIEW_LABEL: Record<PreviewStatus, string> = {
  loading: 'Loading compiler',
  compiling: 'Updating',
  ready: 'Up to date',
  error: 'Preview error',
};

export function TopBar({ item, now, preview, onRename, onDuplicate, onDelete, onDownload }: TopBarProps) {
  return (
    <header className="bar">
      <div className="bar-title">
        <EditableTitle value={item.title} onRename={onRename} />
        <p className="bar-meta" aria-live="polite">
          <span>edited {relativeTime(item.updatedAt, now)}</span>
          <span className="bar-sep" aria-hidden="true">·</span>
          <span className={`dot dot-${preview.status}`} aria-hidden="true" />
          {PREVIEW_LABEL[preview.status]}
          {preview.status === 'ready' && preview.lastCompileMs !== null && ` in ${Math.round(preview.lastCompileMs)} ms`}
        </p>
      </div>
      <div className="tools">
        <button type="button" className="tool" onClick={onDuplicate} title="Make a copy, e.g. to tailor for one job">
          Duplicate
        </button>
        <button type="button" className="tool tool-danger" onClick={onDelete}>
          Delete
        </button>
        <button type="button" className="btn-primary" onClick={onDownload} disabled={!preview.svg}>
          Download PDF
        </button>
      </div>
    </header>
  );
}
