import { useCallback, useState } from 'react';
import { TopBar } from '../../components/bar/TopBar';
import { ResumeEditor } from '../../components/editor/ResumeEditor';
import { PreviewPane } from '../../components/preview/PreviewPane';
import { Rail } from '../../components/rail/Rail';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useCloudLibrary } from '../../hooks/useCloudLibrary';
import { useEditSession } from '../../hooks/useEditSession';
import { useComments } from '../../hooks/useComments';
import { useCompare } from '../../hooks/useCompare';
import { CommentsPanel } from '../../components/comments/CommentsPanel';
import { AccountMenu } from '../../components/account/AccountMenu';
import { useNow } from '../../hooks/useNow';
import { useTypstPreview } from '../../hooks/useTypstPreview';
import {
  addResume,
  currentItem,
  orderForRail,
  deleteResume,
  duplicateResume,
  renameResume,
  restoreResume,
  selectResume,
  toggleFavorite,
  updateCurrent,
} from '../../lib/library/library';
import type { Resume } from '../../lib/resume/types';
import { toTemplateInput } from '../../lib/resume/ops';
import { SAMPLE_RESUME } from '../../lib/resume/sample';
import { compilePdf, describeCompileError } from '../../lib/typst/compiler';
import classicTemplate from '../../templates/classic.typ?raw';

function downloadBytes(bytes: Uint8Array, filename: string): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fileNameFor(name: string): string {
  const base = name.trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');
  return `${base || 'Resume'}_Resume.pdf`;
}

let toastSeq = 0;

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
  const showError = useCallback((text: string) => showToast({ kind: 'error', text }), [showToast]);
  const [commentsOpen, setCommentsOpen] = useState(false);

  const item = currentItem(library);
  const commitDraft = useCallback(
    (draft: Resume) => setLibrary((l) => updateCurrent(l, () => draft, Date.now())),
    [setLibrary],
  );
  const edit = useEditSession(item?.resume ?? null, commitDraft);
  // In edit mode the preview shows the draft; downloads always use the saved version.
  const shown = edit.draft ?? item?.resume ?? null;
  const data = shown ? toTemplateInput(shown) : '';
  const savedData = item ? toTemplateInput(item.resume) : '';
  const preview = useTypstPreview(classicTemplate, data);
  const comments = useComments(item?.id ?? null, showError);
  const compare = useCompare(library);
  const comparing = compare.isComparing && !edit.isEditing;
  const rightData = comparing && compare.rightItem ? toTemplateInput(compare.rightItem.resume) : '';
  const rightPreview = useTypstPreview(classicTemplate, rightData);
  const editionOptions = orderForRail(library).map((i) => ({ id: i.id, title: i.title }));

  function startEditing() {
    compare.stop();
    edit.start();
  }

  async function addComment(anchorText: string, body: string) {
    await comments.add(anchorText, body, 1);
    setCommentsOpen(true);
    showToast({ kind: 'info', text: 'Comment added.' });
  }

  function selectOther(id: string) {
    if (id === library.currentId) return;
    if (edit.isDirty) {
      showToast({ kind: 'info', text: 'Save or discard your changes first.' });
      return;
    }
    edit.cancel();
    setLibrary((l) => selectResume(l, id));
  }

  const newResume = () => {
    if (edit.isDirty) {
      showToast({ kind: 'info', text: 'Save or discard your changes first.' });
      return;
    }
    edit.cancel();
    setLibrary((l) => addResume(l, 'Untitled resume', SAMPLE_RESUME, Date.now()));
  };

  function handleDelete() {
    if (!item) return;
    const index = library.items.findIndex((i) => i.id === item.id);
    setLibrary((l) => deleteResume(l, item.id));
    showToast({
      kind: 'info',
      text: `Deleted “${item.title}”.`,
      action: { label: 'Undo', run: () => setLibrary((l) => restoreResume(l, item, index)) },
    });
  }

  async function handleDownload() {
    if (!item) return;
    try {
      downloadBytes(await compilePdf({ template: classicTemplate, data: savedData }), fileNameFor(item.resume.name));
    } catch (error: unknown) {
      showToast({ kind: 'error', text: `Download failed: ${describeCompileError(error)}` });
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
        account={<AccountMenu email={email} resumeCount={library.items.length} />}
      />
      <main className="stage">
        {item ? (
          <>
            <TopBar
              item={item}
              comments={{ count: comments.comments.length, isOpen: commentsOpen, onToggle: () => setCommentsOpen((o) => !o) }}
              compare={{ isOpen: comparing, onToggle: compare.toggle }}
              now={now}
              preview={preview}
              edit={{
                isEditing: edit.isEditing,
                isDirty: edit.isDirty,
                onEdit: startEditing,
                onSave: edit.save,
                onCancel: edit.cancel,
              }}
              onRename={(title) => setLibrary((l) => renameResume(l, item.id, title, Date.now()))}
              onDuplicate={() => setLibrary((l) => duplicateResume(l, item.id, Date.now()))}
              onDelete={handleDelete}
              onDownload={handleDownload}
            />
            <div className={`workspace ${edit.draft ? 'is-editing' : ''}`}>
              {edit.draft && (
                <div className="editor-pane">
                  <ResumeEditor key={item.id} resume={edit.draft} onChange={edit.update} />
                </div>
              )}
              <PreviewPane
                preview={preview}
                onComment={addComment}
                compare={
                  comparing && compare.rightItem
                    ? {
                        right: rightPreview,
                        leftPicker: { value: item.id, options: editionOptions, label: 'Left edition', onChange: selectOther },
                        rightPicker: {
                          value: compare.rightItem.id,
                          options: editionOptions,
                          label: 'Right edition',
                          onChange: compare.setRightId,
                        },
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
          (
            <section className="empty" aria-labelledby="empty-heading">
              <h1 id="empty-heading">No resumes yet</h1>
              <p>Start one from our template. It's saved to your account.</p>
              <button type="button" className="btn-primary" onClick={newResume}>
                New resume
              </button>
            </section>
          )
        )}
      </main>
      {item && commentsOpen && (
        <CommentsPanel
          comments={comments.comments}
          onDelete={(id) => void comments.remove(id)}
          onClear={() => void comments.clear()}
          onClose={() => setCommentsOpen(false)}
        />
      )}
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
