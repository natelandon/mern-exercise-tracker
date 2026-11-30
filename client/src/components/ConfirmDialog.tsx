import { useEffect, useId, useRef, type ReactNode } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Native modal <dialog>: the browser makes the page inert, traps focus, closes on Esc / back gesture,
 * and returns focus to the button that opened it. Cancel gets initial focus because the action is destructive.
 */
export function ConfirmDialog({ open, title, children, confirmLabel, busy, onConfirm, onClose }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Start on the safe choice. (React's autoFocus focuses at mount, before the dialog is shown.)
      cancelRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby={titleId}
      onClose={() => {
        const choice = ref.current?.returnValue;
        if (ref.current) ref.current.returnValue = '';
        if (choice === 'confirm') onConfirm();
        else onClose();
      }}
    >
      <h1 id={titleId} className="confirm-title">
        {title}
      </h1>
      <div className="confirm-body">{children}</div>
      <form method="dialog" className="button-row">
        <button ref={cancelRef} type="submit" value="cancel" className="button button-ghost">
          Cancel
        </button>
        <button type="submit" value="confirm" className="button button-danger" disabled={busy}>
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
