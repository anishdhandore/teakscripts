import { useEffect, useRef, useState } from 'react';

interface DeleteButtonProps {
  readonly title: string;
  readonly isUpload: boolean;
  readonly onConfirm: () => void;
}

/**
 * Delete asks first, naming the edition, in an in-page dialog (not a browser pop-up).
 * Cancel has focus by default, so Enter or Escape never deletes by accident.
 */
export function DeleteButton({ title, isUpload, onConfirm }: DeleteButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    }
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function confirm() {
    setIsOpen(false);
    onConfirm();
  }

  return (
    <>
      <button type="button" className="tool tool-danger" onClick={() => setIsOpen(true)}>
        Delete
      </button>
      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        aria-labelledby="confirm-delete-title"
        onClose={() => setIsOpen(false)}
        onClick={(e) => {
          // A click on the backdrop (the dialog element itself) cancels.
          if (e.target === e.currentTarget) setIsOpen(false);
        }}
      >
        <h2 id="confirm-delete-title" className="confirm-title">Delete “{title}”?</h2>
        <p className="confirm-body">
          {isUpload
            ? 'This edition and its uploaded files will be removed from your account.'
            : 'This edition will be removed from your account.'}{' '}
          You’ll have a few seconds to undo.
        </p>
        <div className="confirm-actions">
          <button ref={cancelRef} type="button" className="tool" onClick={() => setIsOpen(false)}>
            Cancel
          </button>
          <button type="button" className="tool confirm-danger" onClick={confirm}>
            Delete edition
          </button>
        </div>
      </dialog>
    </>
  );
}
