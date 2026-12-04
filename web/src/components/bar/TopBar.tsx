import type { PreviewState, PreviewStatus } from '../../hooks/useTypstPreview';
import { relativeTime } from '../../lib/library/library';
import type { LibraryItem } from '../../lib/library/types';
import { EditableTitle } from './EditableTitle';
import { DownloadMenu } from './DownloadMenu';
import { DeleteButton } from './DeleteButton';
import type { DownloadFormat } from '../../lib/export/download';

interface EditControls {
  isEditing: boolean;
  isDirty: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
}

interface CommentControls {
  count: number;
  isOpen: boolean;
  onToggle: () => void;
}

interface CompareControls {
  isOpen: boolean;
  onToggle: () => void;
}

interface TopBarProps {
  item: LibraryItem;
  comments: CommentControls;
  compare: CompareControls;
  now: number;
  preview: PreviewState;
  edit: EditControls;
  onRename: (title: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  downloadName: string;
  downloadFormats: readonly DownloadFormat[];
  onDownload: (format: DownloadFormat, fileName: string) => void;
}

const PREVIEW_LABEL: Record<PreviewStatus, string> = {
  loading: 'Loading compiler',
  compiling: 'Updating',
  ready: 'Up to date',
  error: 'Preview error',
};

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function TopBar({ item, comments, compare, now, preview, edit, onRename, onDuplicate, onDelete, downloadName, downloadFormats, onDownload }: TopBarProps) {
  return (
    <header className={`bar ${edit.isEditing ? 'bar-editing' : ''}`}>
      <div className="bar-title">
        {compare.isOpen ? <h1 className="title">Compare</h1> : <EditableTitle value={item.title} onRename={onRename} />}
        <p className="bar-meta" aria-live="polite">
          {edit.isEditing ? (
            <span className="edit-flag">{edit.isDirty ? 'Edit mode · unsaved changes' : 'Edit mode'}</span>
          ) : (
            <span>edited {relativeTime(item.updatedAt, now)}</span>
          )}
          <span className="bar-sep" aria-hidden="true">·</span>
          {item.upload ? (
            <span>{item.upload.kind === 'latex' ? 'uploaded LaTeX project · view-only' : 'uploaded PDF · view-only'}</span>
          ) : (
            <>
              <span className={`dot dot-${preview.status}`} aria-hidden="true" />
              {PREVIEW_LABEL[preview.status]}
              {preview.status === 'ready' && preview.lastCompileMs !== null && ` in ${Math.round(preview.lastCompileMs)} ms`}
            </>
          )}
        </p>
      </div>

      {edit.isEditing ? (
        <div className="tools">
          <button type="button" className="tool" onClick={edit.onCancel}>
            {edit.isDirty ? 'Discard changes' : 'Cancel'}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={edit.onSave}
            title={`Save (${IS_MAC ? '⌘' : 'Ctrl+'}S)`}
          >
            Save
          </button>
        </div>
      ) : (
        <div className="tools">
          <button type="button" className="tool tool-accent" onClick={edit.onEdit}>
            Edit
          </button>
          <button type="button" className="tool" aria-pressed={comments.isOpen} onClick={comments.onToggle} title="Review comments">
            Comments
            {comments.count > 0 && <span className="count-badge">{comments.count}</span>}
          </button>
          <button type="button" className="tool" aria-pressed={compare.isOpen} onClick={compare.onToggle} title="Compare two editions side by side">
            Compare
          </button>
          <button
            type="button"
            className="tool"
            onClick={onDuplicate}
            disabled={!!item.upload}
            title={item.upload ? 'Uploads can\u2019t be duplicated yet' : 'Make a copy, e.g. to tailor for one job'}
          >
            Duplicate
          </button>
          <DeleteButton key={`delete-${item.id}`} title={item.title} isUpload={!!item.upload} onConfirm={onDelete} />
          <DownloadMenu
            key={item.id}
            defaultName={downloadName}
            disabled={!item.upload && !preview.svg}
            formats={downloadFormats}
            onDownload={onDownload}
          />
        </div>
      )}
    </header>
  );
}
