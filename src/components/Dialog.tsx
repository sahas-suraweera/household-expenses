"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";

const DialogCtx = createContext<{ close: () => void } | null>(null);

/** Inside a dialog, returns its close(); outside, null. */
export function useDialog() {
  return useContext(DialogCtx);
}

const SIZES = {
  md: "sm:w-[min(36rem,94vw)]",
  lg: "sm:w-[min(56rem,94vw)]",
  xl: "sm:w-[min(72rem,96vw)]",
} as const;

/**
 * A pop-up window (native <dialog>): full screen on phones, centred and wide on larger screens.
 * Content is only mounted while open, so forms start fresh each time.
 */
export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  size = "lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  size?: keyof typeof SIZES;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className={`m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-slate-900/50 backdrop:backdrop-blur-[2px] sm:m-auto sm:h-auto sm:max-h-[92dvh] ${SIZES[size]}`}
    >
      {open && (
        <DialogCtx.Provider value={{ close: onClose }}>
          <div className="flex h-dvh flex-col overflow-hidden bg-[#f6f7fb] shadow-2xl sm:h-auto sm:max-h-[92dvh] sm:rounded-3xl">
            <div className="flex items-start gap-3 border-b border-slate-200 bg-white px-5 py-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-slate-900">{title}</h2>
                {subtitle && <div className="mt-0.5 text-sm text-slate-500">{subtitle}</div>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
          </div>
        </DialogCtx.Provider>
      )}
    </dialog>
  );
}

/** A button that opens a dialog with the given content. */
export function DialogButton({
  label,
  className = "",
  title,
  subtitle,
  size,
  children,
}: {
  label: React.ReactNode;
  className?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  size?: keyof typeof SIZES;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} subtitle={subtitle} size={size}>
        {children}
      </Dialog>
    </>
  );
}

/** A plain server-action form that closes its dialog once saved. */
export function DialogForm({
  action,
  className,
  children,
  keepOpen = false,
}: {
  action: (fd: FormData) => Promise<void>;
  className?: string;
  children: React.ReactNode;
  keepOpen?: boolean;
}) {
  const dialog = useDialog();
  return (
    <form
      className={className}
      action={async (fd) => {
        await action(fd);
        if (!keepOpen) dialog?.close();
      }}
    >
      {children}
    </form>
  );
}
