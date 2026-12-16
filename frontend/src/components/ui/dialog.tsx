import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

type Props = {
  title: string;
  children: ReactNode;
  onClose: () => void;
  variant?: "picker" | "sheet" | "search" | "form";
  busy?: boolean;
  closeOnEscape?: boolean;
};

export function Dialog({ title, onClose, variant = "picker", busy = false, closeOnEscape = true, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // Close while the node is still attached, so the native focus trap is
  // released before React removes the dialog.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>("input[type=search], [data-initial-focus]")?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      aria-busy={busy}
      className={"os-dialog os-dialog-" + variant}
      onKeyDown={event => {
        // Search fields can consume Escape to clear their value before the
        // browser dispatches the dialog's cancel event.
        if (event.key === "Escape" && !event.nativeEvent.isComposing &&
            event.target instanceof HTMLInputElement && event.target.type === "search") {
          event.preventDefault();
          if (!busy && closeOnEscape) onClose();
        }
      }}
      onCancel={event => { event.preventDefault(); if (!busy && closeOnEscape) onClose(); }}
      onClick={e => { if (!busy && e.target === e.currentTarget) onClose(); }}
    >
      <div>
        <div className="os-dialog-head">
          <h2>{title}</h2>
          <button type="button" className="os-icon" aria-label="Fechar" disabled={busy} onClick={onClose}><X size={19} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
