"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions";

type Member = { id: number; name: string };
const TYPES = [
  { v: "CASH", label: "💵 Cash" },
  { v: "BANK", label: "🏦 Bank account" },
  { v: "CREDIT", label: "💳 Credit card" },
];

export default function AccountForm({
  action,
  members,
  currency,
  initial,
  submitLabel = "Add account",
  defaultOwner,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  members: Member[];
  currency: string;
  initial?: { name: string; type: string; ownerId: number | null; opening: number; creditLimit: number };
  submitLabel?: string;
  defaultOwner?: number;
}) {
  const [type, setType] = useState(initial?.type ?? "BANK");
  const [ownerId, setOwnerId] = useState<number | null>(initial?.ownerId ?? defaultOwner ?? null);
  const [key, setKey] = useState(0);
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await action(prev, fd);
    if (r?.ok && !initial) setKey((k) => k + 1);
    return r;
  }, undefined);
  const chip = (on: boolean) =>
    `rounded-xl border-2 px-3 py-2 text-sm font-medium ${on ? "border-[#1f4e78] bg-[#1f4e78] text-white" : "border-slate-200 bg-white text-slate-700"}`;
  const input = "w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-slate-400";

  return (
    <form action={formAction} key={key} className="space-y-4">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="ownerId" value={ownerId ?? ""} />
      <div>
        <div className="mb-1 text-sm font-medium text-slate-600">Whose account?</div>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => (
            <button type="button" key={m.id} className={chip(ownerId === m.id)} onClick={() => setOwnerId(m.id)}>
              {m.name}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1 text-sm font-medium text-slate-600">Type</div>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button type="button" key={t.v} className={chip(type === t.v)} onClick={() => setType(t.v)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-600">Name</span>
        <input
          name="name"
          defaultValue={initial?.name}
          placeholder={type === "CREDIT" ? "e.g. Sampath Visa" : type === "BANK" ? "e.g. BOC Savings" : "e.g. Wallet"}
          className={input}
        />
      </label>
      {type === "CREDIT" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-600">Credit limit ({currency})</span>
            <input name="creditLimit" type="number" min="0" step="any" defaultValue={initial?.creditLimit || ""} className={input} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-600">Already owed today ({currency})</span>
            <input name="opening" type="number" min="0" step="any" defaultValue={initial ? Math.abs(initial.opening) || "" : ""} placeholder="0" className={input} />
          </label>
        </div>
      ) : (
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-600">Balance today ({currency})</span>
          <input name="opening" type="number" step="any" defaultValue={initial?.opening || ""} placeholder="0" className={input} />
        </label>
      )}
      {state?.error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">⚠ {state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">✓ {state.ok}</p>}
      <button disabled={pending} className="w-full rounded-2xl bg-[#1f4e78] py-3 font-semibold text-white shadow disabled:opacity-60">
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
