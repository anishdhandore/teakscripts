import { useEffect, useRef } from 'react';
import './confirm.css';

interface ConfirmDeleteDialogProps {
  /** The edition to delete; null keeps the dialog closed. */
  readonly target: { readonly title: string; readonly isUpload: boolean } | null;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

/**
 * "Delete <name>?" asked in an in-page dialog (not a browser pop-up).
 * Cancel has focus by default, so Enter or Escape never deletes by accident.
 */
export function ConfirmDeleteDialog({ target, onCancel, onConfirm }: ConfirmDeleteDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const isOpen = target !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    }
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby="confirm-delete-title"
      onClose={onCancel}
      onClick={(e) => {
        // A click on the backdrop (the dialog element itself) cancels.
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      {target && (
        <>
          <h2 id="confirm-delete-title" className="confirm-title">Delete “{target.title}”?</h2>
          <p className="confirm-body">
            {target.isUpload
              ? 'This edition and its uploaded files will be removed from your account.'
              : 'This edition will be removed from your account.'}{' '}
            You’ll have a few seconds to undo.
          </p>
          <div className="confirm-actions">
            <button ref={cancelRef} type="button" className="tool" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className="tool confirm-danger" onClick={onConfirm}>
              Delete edition
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
