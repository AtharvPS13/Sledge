import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from './Button';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'wax';
  busy?: boolean;
  busyLabel?: string;
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Native modal confirmation dialog with Escape handling, overscroll containment,
 * and automatic focus restoration to the opening control (§7, WCAG 2.2 AA).
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Keep as is',
  tone = 'primary',
  busy = false,
  busyLabel,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        const active = document.activeElement;
        if (active instanceof HTMLElement) {
          previousFocusRef.current = active;
        }
        dialog.showModal();
      }
      if (!dialog.contains(document.activeElement)) {
        const firstFocusable = dialog.querySelector<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        (firstFocusable ?? dialog).focus();
      }
      return;
    }

    if (dialog.open) {
      dialog.close();
    }
    const trigger = previousFocusRef.current;
    if (trigger && trigger.isConnected) {
      trigger.focus();
    }
    previousFocusRef.current = null;
  }, [open]);

  useEffect(() => {
    return () => {
      const dialog = dialogRef.current;
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          if (!busy) {
            onCancel();
          }
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) {
          onCancel();
        }
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) {
          onCancel();
        }
      }}
      className="m-auto w-[min(calc(100%-2rem),28rem)] overscroll-contain rounded-[12px] border-2 border-pine bg-paper p-0 text-pine shadow-none"
    >
      <div className="flex flex-col gap-4 p-6">
        <div className="flex flex-col gap-2">
          <h2 id={titleId} className="text-[1.375rem] leading-[1.75rem] font-semibold text-balance">
            {title}
          </h2>
          <p id={descId} className="text-base leading-6 text-pretty">
            {description}
          </p>
        </div>

        {children ? <div className="text-base leading-6">{children}</div> : null}

        <div className="sledge-perforated flex flex-col-reverse gap-3 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'wax' ? 'wax' : 'primary'}
            onClick={onConfirm}
            busy={busy}
            busyLabel={busyLabel}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
