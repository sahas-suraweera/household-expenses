"use client";

import { useTransition } from "react";

export default function DeleteButton({
  onDelete,
  confirmText = "Delete this entry?",
  label = "Delete",
  className = "",
}: {
  onDelete: () => Promise<void>;
  confirmText?: string;
  label?: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => confirm(confirmText) && start(() => onDelete())}
      className={`rounded-lg px-2 py-1 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50 ${className}`}
    >
      {pending ? "…" : label}
    </button>
  );
}
