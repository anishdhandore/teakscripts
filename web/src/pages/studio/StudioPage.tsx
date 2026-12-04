import { useCallback, useRef, useState } from 'react';
import { AccountMenu } from '../../components/account/AccountMenu';
import { TopBar } from '../../components/bar/TopBar';
import { CommentsPanel } from '../../components/comments/CommentsPanel';
import { ResumeEditor } from '../../components/editor/ResumeEditor';
import { PreviewPane } from '../../components/preview/PreviewPane';
import type { SheetSource } from '../../components/preview/sheetSource';
import type { EditionMenuAction } from '../../components/rail/EditionMenu';
import { Rail } from '../../components/rail/Rail';
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { DropZone } from '../../components/upload/DropZone';
import { useCloudLibrary } from '../../hooks/useCloudLibrary';
import { useComments } from '../../hooks/useComments';
import { useCompare } from '../../hooks/useCompare';
import { useEditSession } from '../../hooks/useEditSession';
import { useNow } from '../../hooks/useNow';
import { usePdfDocument, type PdfState } from '../../hooks/usePdfDocument';
import { useThumbnails } from '../../hooks/useThumbnails';
import { useTypstPreview, type PreviewState } from '../../hooks/useTypstPreview';
import { useUpload, type UploadResult } from '../../hooks/useUpload';
import { defaultFileName, downloadResume, type DownloadFormat } from '../../lib/export/download';
import { safeFileName } from '../../lib/export/export';
import { downloadUpload, uploadFormats } from '../../lib/export/uploadDownload';
import {
  addResume,
  addUpload,
  currentItem,
  deleteResume,
  duplicateResume,
  orderForRail,
  renameResume,
  restoreResume,
  selectResume,
  toggleFavorite,
  uniqueTitle,
  updateCurrent,
} from '../../lib/library/library';
import type { LibraryItem } from '../../lib/library/types';
import { toTemplateInput } from '../../lib/resume/ops';
import { SAMPLE_RESUME } from '../../lib/resume/sample';
import type { Resume } from '../../lib/resume/types';
import { deleteResumeFiles } from '../../lib/supabase/fileStorage';
import { describeCompileError } from '../../lib/typst/compiler';
import type { IncomingFile } from '../../lib/upload/classify';
import { readDroppedItems, readPickedFiles } from '../../lib/upload/readFiles';
import classicTemplate from '../../templates/classic.typ?raw';

let toastSeq = 0;
/** Files of a deleted upload are removed once the Undo window (8 s) has passed. */
const FILE_DELETE_DELAY_MS = 9000;
const FORMATS_STRUCTURED: readonly DownloadFormat[] = ['pdf', 'docx', 'txt'];

function sourceFor(item: LibraryItem | null, preview: PreviewState, pdf: PdfState): SheetSource {
  if (item?.upload) return { kind: 'pdf', pdf, isLatex: item.upload.kind === 'latex' };
  return { kind: 'svg', preview };
}

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

interface StudioPageProps {
  userId: string;
  email: string;
}

export function StudioPage({ userId, email }: StudioPageProps) {
  const { library, setLibrary, saveStatus, loadError, isLoaded } = useCloudLibrary(userId);
  const now = useNow();
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((t: Omit<ToastMessage, 'id'>) => setToast({ ...t, id: ++toastSeq }), []);
  const showInfo = (text: string) => showToast({ kind: 'info', text });
  const showError = useCallback((text: string) => showToast({ kind: 'error', text }), [showToast]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const pendingFileDeletes = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [deleteTarget, setDeleteTarget] = useState<LibraryItem | null>(null);

  const item = currentItem(library);
  const commitDraft = useCallback(
    (draft: Resume) => setLibrary((l) => updateCurrent(l, () => draft, Date.now())),
    [setLibrary],
  );
  const edit = useEditSession(item?.resume ?? null, commitDraft);
  // In edit mode the preview shows the draft; downloads always use the saved version.
  const shown = edit.draft ?? item?.resume ?? null;
  const preview = useTypstPreview(classicTemplate, shown ? toTemplateInput(shown) : '');
  const pdf = usePdfDocument(userId, item);
  const comments = useComments(item?.id ?? null, showError);

  const compare = useCompare(library);
  const comparing = compare.isComparing && !edit.isEditing;
  const right = comparing ? compare.rightItem : null;
  const rightPreview = useTypstPreview(classicTemplate, right?.resume ? toTemplateInput(right.resume) : '');
  const rightPdf = usePdfDocument(userId, right);
  const editionOptions = orderForRail(library).map((i) => ({ id: i.id, title: i.title, kind: i.upload?.kind ?? null }));

  // Thumbnails render only once the main view is up, so they never delay it.
  const mainReady = item?.upload ? pdf.status !== 'loading' : preview.status === 'ready';
  const thumbnails = useThumbnails(library.items, mainReady, classicTemplate, userId);
  const uploader = useUpload(userId);

  function blockedByUnsavedEdits(): boolean {
    if (!edit.isDirty) return false;
    showInfo('Save or discard your changes first.');
    return true;
  }

  function startEditing() {
    if (item?.upload) {
      showInfo(
        item.upload.kind === 'latex'
          ? 'LaTeX editing in the browser is coming soon. For now, edit it on your computer and upload it again.'
          : 'This edition is an uploaded PDF. There’s nothing to edit.',
      );
      return;
    }
    compare.stop();
    edit.start();
  }

  async function addComment(anchorText: string, body: string, page: number) {
    await comments.add(anchorText, body, page);
    setCommentsOpen(true);
    showInfo('Comment added.');
  }

  /** Right-click "Edit": open the edition (if it isn't already) and go straight into edit mode. */
  function editEdition(target: LibraryItem) {
    if (target.id === item?.id) return startEditing();
    if (!target.resume || blockedByUnsavedEdits()) return;
    compare.stop();
    setLibrary((l) => selectResume(l, target.id));
    edit.startWith(target.resume);
  }

  function menuActionsFor(target: LibraryItem, startRename: () => void): EditionMenuAction[] {
    const uploadHint = target.upload ? 'Not available for uploads yet' : undefined;
    return [
      { label: 'Open', onSelect: () => selectOther(target.id), disabled: target.id === item?.id },
      { label: 'Edit', onSelect: () => editEdition(target), disabled: !!target.upload, hint: uploadHint },
      { label: 'Rename', onSelect: startRename },
      {
        label: 'Duplicate',
        onSelect: () => setLibrary((l) => duplicateResume(l, target.id, Date.now())),
        disabled: !!target.upload,
        hint: uploadHint,
      },
      { label: target.favorite ? 'Unpin' : 'Pin to top', onSelect: () => setLibrary((l) => toggleFavorite(l, target.id)) },
      { label: 'Delete…', onSelect: () => requestDelete(target), isDanger: true },
    ];
  }

  function selectOther(id: string) {
    if (id === library.currentId || blockedByUnsavedEdits()) return;
    edit.cancel();
    setLibrary((l) => selectResume(l, id));
  }

  function newResume() {
    if (blockedByUnsavedEdits()) return;
    edit.cancel();
    setLibrary((l) => addResume(l, 'Untitled resume', SAMPLE_RESUME, Date.now()));
  }

  async function handleUpload(read: () => Promise<IncomingFile[][]>) {
    if (blockedByUnsavedEdits()) return;
    let result: UploadResult;
    try {
      result = await uploader.upload(read);
    } catch (e: unknown) {
      showError(`Upload failed: ${message(e, 'something went wrong.')}`);
      return;
    }
    const { added, failed } = result;
    if (added.length > 0) {
      edit.cancel();
      const now = Date.now();
      setLibrary((l) => added.reduce((lib, a) => addUpload(lib, a.id, a.title, a.upload, now), l));
    }
    if (failed.length > 0) {
      const what = added.length > 0 ? `Added ${added.length}, but ${failed.length} failed. ` : failed.length > 1 ? `${failed.length} uploads failed. ` : '';
      showError(`${what || 'Upload failed: '}${failed[0]}`);
    } else if (added.length === 1) {
      showInfo(`Added “${uniqueTitle(library, added[0].title)}”.`);
    } else if (added.length > 1) {
      showInfo(`Added ${added.length} editions.`);
    }
  }

  function requestDelete(target: LibraryItem) {
    if (target.id === item?.id && blockedByUnsavedEdits()) return;
    setDeleteTarget(target);
  }

  function handleDelete(target: LibraryItem) {
    const item = target;
    if (item.id === library.currentId) edit.cancel();
    const index = library.items.findIndex((i) => i.id === item.id);
    setLibrary((l) => deleteResume(l, item.id));
    if (item.upload) {
      const timer = setTimeout(() => {
        pendingFileDeletes.current.delete(item.id);
        deleteResumeFiles(userId, item.id).catch(() => {
          // Leftover files are harmless: they're private and no edition points at them.
        });
      }, FILE_DELETE_DELAY_MS);
      pendingFileDeletes.current.set(item.id, timer);
    }
    showToast({
      kind: 'info',
      text: `Deleted “${item.title}”.`,
      action: {
        label: 'Undo',
        run: () => {
          clearTimeout(pendingFileDeletes.current.get(item.id));
          pendingFileDeletes.current.delete(item.id);
          setLibrary((l) => restoreResume(l, item, index));
        },
      },
    });
  }

  async function handleDownload(format: DownloadFormat, fileName: string) {
    if (!item) return;
    try {
      if (item.resume) await downloadResume(item.resume, classicTemplate, format, fileName);
      else await downloadUpload(userId, item, format, fileName);
    } catch (e: unknown) {
      showError(`Download failed: ${describeCompileError(e)}`);
    }
  }

  return (
    <div className={`app ${item && commentsOpen ? 'has-panel' : ''}`}>
      <Rail
        library={library}
        now={now}
        saveStatus={saveStatus}
        onSelect={selectOther}
        onToggleFavorite={(id) => setLibrary((l) => toggleFavorite(l, id))}
        onNew={newResume}
        onUpload={(files, isFolder) => void handleUpload(() => readPickedFiles(files, isFolder))}
        isUploading={uploader.progress !== null}
        account={<AccountMenu userId={userId} email={email} resumeCount={library.items.length} />}
        thumbnails={thumbnails}
        menuActionsFor={menuActionsFor}
        onRename={(id, title) => setLibrary((l) => renameResume(l, id, title, Date.now()))}
      />
      <ConfirmDeleteDialog
        target={deleteTarget && { title: deleteTarget.title, isUpload: !!deleteTarget.upload }}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) handleDelete(deleteTarget);
          setDeleteTarget(null);
        }}
      />
      <DropZone disabled={!isLoaded || uploader.progress !== null} onDrop={(t) => void handleUpload(() => readDroppedItems(t))}>
        {item ? (
          <>
            <TopBar
              item={item}
              comments={{ count: comments.comments.length, isOpen: commentsOpen, onToggle: () => setCommentsOpen((o) => !o) }}
              compare={{ isOpen: comparing, onToggle: compare.toggle }}
              now={now}
              preview={preview}
              edit={{ isEditing: edit.isEditing, isDirty: edit.isDirty, onEdit: startEditing, onSave: edit.save, onCancel: edit.cancel }}
              onRename={(title) => setLibrary((l) => renameResume(l, item.id, title, Date.now()))}
              onDuplicate={() => setLibrary((l) => duplicateResume(l, item.id, Date.now()))}
              onDelete={() => requestDelete(item)}
              downloadName={item.resume ? defaultFileName(item.resume) : safeFileName(item.title)}
              downloadFormats={item.resume ? FORMATS_STRUCTURED : uploadFormats(item)}
              onDownload={(format, fileName) => void handleDownload(format, fileName)}
            />
            <div className={`workspace ${edit.draft ? 'is-editing' : ''}`}>
              {edit.draft && (
                <div className="editor-pane">
                  <ResumeEditor key={item.id} resume={edit.draft} onChange={edit.update} />
                </div>
              )}
              <PreviewPane
                editionId={item.id}
                source={sourceFor(item, preview, pdf)}
                onComment={addComment}
                compare={
                  right
                    ? {
                        right: sourceFor(right, rightPreview, rightPdf),
                        leftPicker: { value: item.id, options: editionOptions, label: 'Left edition', onChange: selectOther },
                        rightPicker: { value: right.id, options: editionOptions, label: 'Right edition', onChange: compare.setRightId },
                      }
                    : undefined
                }
              />
            </div>
          </>
        ) : loadError ? (
          <section className="empty" aria-labelledby="empty-heading">
            <h1 id="empty-heading">Couldn't load your resumes</h1>
            <p>{loadError}</p>
            <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
              Try again
            </button>
          </section>
        ) : !isLoaded ? (
          <p className="studio-loading" aria-busy="true">Loading your resumes…</p>
        ) : (
          <section className="empty" aria-labelledby="empty-heading">
            <h1 id="empty-heading">No resumes yet</h1>
            <p>Start from our template, or drop a PDF or LaTeX project here.</p>
            <button type="button" className="btn-primary" onClick={newResume}>
              New resume
            </button>
          </section>
        )}
      </DropZone>
      {item && commentsOpen && (
        <CommentsPanel
          comments={comments.comments}
          onDelete={(id) => void comments.remove(id)}
          onClear={() => void comments.clear()}
          onClose={() => setCommentsOpen(false)}
        />
      )}
      {uploader.progress && (
        <div className="upload-progress" role="status" aria-live="polite">
          <span>{uploader.progress.label}</span>
          {uploader.progress.total > 0 && <progress value={uploader.progress.done} max={uploader.progress.total} />}
        </div>
      )}
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
