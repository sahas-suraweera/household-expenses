"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { FormState } from "@/app/actions";
import { catIcon } from "@/lib/icons";
import { TYPE_LABEL, type TxType } from "@/lib/format";

type Opt = { id: number; name: string };
type Cat = Opt & { kind: string };

export type TxInitial = {
  type: TxType;
  date: string;
  amount: string;
  categoryId: number | null;
  memberId: number | null;
  toMemberId: number | null;
  paymentMethodId: number | null;
  description: string;
  notes: string;
};

const TYPE_BTN: Record<TxType, string> = {
  EXPENSE: "bg-rose-600 text-white",
  INCOME: "bg-emerald-600 text-white",
  TRANSFER: "bg-sky-600 text-white",
};

export default function TransactionForm({
  action,
  members,
  categories,
  paymentMethods,
  currency,
  initial,
  submitLabel = "Save",
  cancelHref,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  members: Opt[];
  categories: Cat[];
  paymentMethods: Opt[];
  currency: string;
  initial: TxInitial;
  submitLabel?: string;
  cancelHref?: string;
}) {
  const [type, setType] = useState<TxType>(initial.type);
  const [categoryId, setCategoryId] = useState<number | null>(initial.categoryId);
  const [memberId, setMemberId] = useState<number | null>(initial.memberId);
  const [toMemberId, setToMemberId] = useState<number | null>(initial.toMemberId);
  const [payId, setPayId] = useState<number | null>(initial.paymentMethodId);
  const [formKey, setFormKey] = useState(0);
  const amountRef = useRef<HTMLInputElement>(null);

  // After a successful "add", clear the amount/description but keep type, person and date for fast entry.
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await action(prev, fd);
    if (res?.ok) {
      setFormKey((k) => k + 1);
      setCategoryId(null);
    }
    return res;
  }, undefined);

  useEffect(() => {
    if (formKey) amountRef.current?.focus();
  }, [formKey]);

  const cats = categories.filter((c) => c.kind === type);
  const chip = (on: boolean) =>
    `rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
      on ? "border-[#1f4e78] bg-[#1f4e78] text-white shadow" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
    }`;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="categoryId" value={categoryId ?? ""} />
      <input type="hidden" name="memberId" value={memberId ?? ""} />
      <input type="hidden" name="toMemberId" value={toMemberId ?? ""} />
      <input type="hidden" name="paymentMethodId" value={payId ?? ""} />

      {/* Type */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
        {(["EXPENSE", "INCOME", "TRANSFER"] as TxType[]).map((t) => (
          <button
            type="button"
            key={t}
            onClick={() => {
              setType(t);
              setCategoryId(null);
            }}
            className={`rounded-xl py-3 text-sm font-semibold transition ${type === t ? TYPE_BTN[t] + " shadow" : "text-slate-600"}`}
          >
            {t === "EXPENSE" ? "Money out" : t === "INCOME" ? "Money in" : "Transfer"}
          </button>
        ))}
      </div>

      {/* Amount */}
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-600">Amount</span>
        <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 focus-within:border-[#1f4e78]">
          <span className="text-lg font-semibold text-slate-400">{currency}</span>
          <input
            key={`amt-${formKey}`}
            ref={amountRef}
            name="amount"
            inputMode="decimal"
            type="number"
            step="0.01"
            min="0"
            required
            defaultValue={initial.amount}
            placeholder="0"
            className="w-full bg-transparent py-4 text-3xl font-bold outline-none"
          />
        </div>
      </label>

      {/* Category */}
      {type !== "TRANSFER" && (
        <div>
          <span className="mb-2 block text-sm font-medium text-slate-600">
            {type === "INCOME" ? "What kind of income?" : "What was it for?"}
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {cats.map((c) => (
              <button type="button" key={c.id} onClick={() => setCategoryId(c.id)} className={`${chip(categoryId === c.id)} text-left`}>
                <span className="mr-1.5">{catIcon(c.name)}</span>
                {c.name}
              </button>
            ))}
          </div>
          {cats.length === 0 && (
            <p className="text-sm text-slate-500">
              No categories yet. <Link className="underline" href="/settings">Add some in Settings</Link>.
            </p>
          )}
        </div>
      )}

      {/* Who */}
      <div>
        <span className="mb-2 block text-sm font-medium text-slate-600">
          {type === "INCOME" ? "Who received it?" : type === "EXPENSE" ? "Who paid?" : "Who gave the money?"}
        </span>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => (
            <button type="button" key={m.id} onClick={() => setMemberId(m.id)} className={chip(memberId === m.id)}>
              {m.name}
            </button>
          ))}
        </div>
      </div>

      {type === "TRANSFER" && (
        <div>
          <span className="mb-2 block text-sm font-medium text-slate-600">Who received it?</span>
          <div className="flex flex-wrap gap-2">
            {members
              .filter((m) => m.id !== memberId)
              .map((m) => (
                <button type="button" key={m.id} onClick={() => setToMemberId(m.id)} className={chip(toMemberId === m.id)}>
                  {m.name}
                </button>
              ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Transfers between family members are recorded but not counted as income or spending.</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-600">Date</span>
          <input
            name="date"
            type="date"
            required
            defaultValue={initial.date}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-[#1f4e78]"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-600">Note (optional)</span>
          <input
            key={`desc-${formKey}`}
            name="description"
            defaultValue={initial.description}
            placeholder={type === "EXPENSE" ? "e.g. Keells weekly shop" : "e.g. November salary"}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-[#1f4e78]"
          />
        </label>
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium text-slate-600">Paid by (optional)</span>
        <div className="flex flex-wrap gap-2">
          {paymentMethods.map((p) => (
            <button type="button" key={p.id} onClick={() => setPayId(payId === p.id ? null : p.id)} className={chip(payId === p.id)}>
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <details className="rounded-xl border border-slate-200 bg-white p-3" open={!!initial.notes}>
        <summary className="cursor-pointer text-sm font-medium text-slate-600">Receipt / extra notes</summary>
        <textarea
          key={`notes-${formKey}`}
          name="notes"
          defaultValue={initial.notes}
          rows={2}
          placeholder="e.g. Electricity Bills/Bills/CEB Nov.pdf"
          className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#1f4e78]"
        />
      </details>

      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{state.error}</p>}
      {state?.ok && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ {state.ok}. Add another, or <Link className="underline" href="/">see the summary</Link>.
        </p>
      )}

      <div className="flex gap-3">
        {cancelHref && (
          <Link href={cancelHref} className="flex-1 rounded-2xl border border-slate-200 bg-white py-4 text-center font-semibold text-slate-700">
            Cancel
          </Link>
        )}
        <button
          disabled={pending}
          className={`flex-[2] rounded-2xl py-4 text-lg font-bold text-white shadow-lg transition disabled:opacity-60 ${TYPE_BTN[type]}`}
        >
          {pending ? "Saving…" : `${submitLabel} ${TYPE_LABEL[type].toLowerCase()}`}
        </button>
      </div>
    </form>
  );
}
