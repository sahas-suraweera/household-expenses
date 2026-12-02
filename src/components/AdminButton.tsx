"use client";

import { useActionState, useEffect, useTransition } from "react";
import { lockAdmin, unlockAdmin } from "@/app/actions";
import { DialogButton, useDialog } from "./Dialog";
import { useEntry, useMe } from "./EntryDialog";

/** "🔒 Admin" opens a password box; while admin mode is on it shows "🔓 Admin on" (tap to lock again). */
export default function AdminButton({ compact = false, label }: { compact?: boolean; label?: string }) {
  const me = useMe();
  const [locking, startLock] = useTransition();
  if (!me) return null;

  if (me.admin)
    return (
      <button
        type="button"
        disabled={locking}
        onClick={() => startLock(() => lockAdmin())}
        title="Admin mode is on: you can change anyone's accounts, entries and settings. Tap to lock."
        className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-200"
      >
        🔓 {compact ? "Admin" : locking ? "Locking…" : "Admin on · Lock"}
      </button>
    );

  return (
    <DialogButton
      label={label ?? (compact ? "🔒" : "🔒 Admin")}
      className={
        label
          ? "rounded-full bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow"
          : "rounded-full px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
      }
      title="🔒 Admin mode"
      subtitle="Lets you change anyone's accounts and entries, and the settings, for 30 minutes."
      size="md"
    >
      <UnlockForm />
    </DialogButton>
  );
}

function UnlockForm() {
  const [state, action, pending] = useActionState(unlockAdmin, undefined);
  const dialog = useDialog();
  const entry = useEntry();
  useEffect(() => {
    if (state?.ok) {
      dialog?.close();
      entry?.notify(state.ok);
    }
  }, [state, dialog, entry]);

  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-slate-700">Admin password</span>
        <input
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="off"
          className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 outline-none focus:border-slate-400"
        />
      </label>
      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">⚠ {state.error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => dialog?.close()} className="flex-1 rounded-2xl border border-slate-200 bg-white py-3 font-semibold text-slate-600">
          Cancel
        </button>
        <button disabled={pending} className="flex-[2] rounded-2xl bg-amber-600 py-3 font-semibold text-white shadow disabled:opacity-60">
          {pending ? "Checking…" : "Unlock"}
        </button>
      </div>
    </form>
  );
}
