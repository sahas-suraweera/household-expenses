"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { addTransaction, updateTransaction } from "@/app/actions";
import { todayInput, type TxType } from "@/lib/format";
import type { Me } from "@/lib/perm";
import { Dialog } from "./Dialog";
import TransactionForm, { type Acc, type Group, type Member, type TransferMode, type TxInitial } from "./TransactionForm";

export type EntryData = {
  members: Member[];
  groups: Group[];
  accounts: (Acc & { archived: boolean })[];
  currency: string;
  payees: string[];
  me: Me | null;
};

export type EntryPreset = { type?: TxType; mode?: TransferMode; from?: number; to?: number };
export type EditEntry = TxInitial & { id: number };

type Open = { kind: "add"; preset: EntryPreset } | { kind: "edit"; tx: EditEntry } | null;

const Ctx = createContext<{ openAdd: (p?: EntryPreset) => void; openEdit: (tx: EditEntry) => void; notify: (msg: string) => void } | null>(null);

export function useEntry() {
  return useContext(Ctx);
}

const MeCtx = createContext<Me | null>(null);
/** Who is signed in (and whether admin mode is on), for showing or hiding edit buttons. */
export function useMe() {
  return useContext(MeCtx);
}

/** Holds the one "Add / edit entry" dialog used across the app, plus a small "Saved" message. */
export function EntryProvider({ data, children }: { data: EntryData; children: React.ReactNode }) {
  const [open, setOpen] = useState<Open>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const value = useMemo(
    () => ({
      openAdd: (preset: EntryPreset = {}) => setOpen({ kind: "add", preset }),
      openEdit: (tx: EditEntry) => setOpen({ kind: "edit", tx }),
      notify: (msg: string) => setToast(msg),
    }),
    [],
  );
  const close = useCallback(() => setOpen(null), []);
  const saved = useCallback((msg: string) => {
    setOpen(null);
    setToast(msg);
  }, []);

  let body: React.ReactNode = null;
  let title = "";
  if (open?.kind === "add") {
    const p = open.preset;
    title = "Add an entry";
    body = (
      <TransactionForm
        action={addTransaction}
        members={data.members}
        groups={data.groups}
        accounts={data.accounts.filter((a) => !a.archived)}
        currency={data.currency}
        payees={data.payees}
        me={data.me}
        onSaved={saved}
        initial={{
          type: p.type ?? "EXPENSE",
          mode: p.mode ?? "MOVE",
          date: todayInput(),
          amount: "",
          categoryId: null,
          memberId: null,
          accountId: p.from ?? null,
          toAccountId: p.to ?? null,
          description: "",
          payee: "",
          notes: "",
        }}
      />
    );
  } else if (open?.kind === "edit") {
    const tx = open.tx;
    title = "Edit entry";
    body = (
      <TransactionForm
        action={updateTransaction.bind(null, tx.id)}
        members={data.members}
        groups={data.groups}
        accounts={data.accounts.filter((a) => !a.archived || a.id === tx.accountId || a.id === tx.toAccountId)}
        currency={data.currency}
        payees={data.payees}
        me={data.me}
        onSaved={saved}
        submitLabel="Save changes"
        allowSplit={false}
        initial={tx}
      />
    );
  }

  return (
    <Ctx.Provider value={value}>
      <MeCtx.Provider value={data.me}>{children}</MeCtx.Provider>
      <Dialog open={!!open} onClose={close} title={title} size="xl">
        {body}
      </Dialog>
      {toast && (
        <div role="status" className="fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-6">
          <div className="rounded-full bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-xl">✓ {toast}</div>
        </div>
      )}
    </Ctx.Provider>
  );
}

/** Opens the Add entry dialog (optionally pre-set to a type, transfer mode or account). */
export function AddEntryButton({ preset, className, children, ariaLabel }: { preset?: EntryPreset; className?: string; children: React.ReactNode; ariaLabel?: string }) {
  const entry = useEntry();
  return (
    <button type="button" aria-label={ariaLabel} className={className} onClick={() => entry?.openAdd(preset)}>
      {children}
    </button>
  );
}

/** Opens an existing entry in the edit dialog. */
export function EditEntryButton({ tx, className, children }: { tx: EditEntry; className?: string; children: React.ReactNode }) {
  const entry = useEntry();
  return (
    <button type="button" className={className} onClick={() => entry?.openEdit(tx)}>
      {children}
    </button>
  );
}
