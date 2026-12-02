"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions";
import { maskNumber, money } from "@/lib/format";

type Member = { id: number; name: string };
const TYPES = [
  { v: "BANK", label: "🏦 Bank account" },
  { v: "CREDIT", label: "💳 Credit card" },
  { v: "FD", label: "🏛️ Fixed deposit" },
  { v: "CASH", label: "💵 Cash" },
];

export type AccountInitial = {
  name: string;
  type: string;
  ownerId: number | null;
  bankName: string;
  number: string;
  balance: number;
  creditLimit: number;
  available: number;
  interestRate: number;
  startDate: string;
  maturityDate: string;
};

/** initial: today's values — balance for cash/bank/FD, limit + available for credit cards. */
export default function AccountForm({
  action,
  members,
  currency,
  initial,
  submitLabel = "Add account",
  owner,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  members: Member[];
  currency: string;
  initial?: AccountInitial;
  submitLabel?: string;
  /** Fixes the owner (form shown under that person). */
  owner?: Member;
}) {
  const [type, setType] = useState(initial?.type ?? "BANK");
  const [ownerId, setOwnerId] = useState<number | null>(owner?.id ?? initial?.ownerId ?? null);
  const [limit, setLimit] = useState(initial?.creditLimit ? String(initial.creditLimit) : "");
  const [available, setAvailable] = useState(initial?.type === "CREDIT" ? String(initial.available) : "");
  const [number, setNumber] = useState(initial?.number ?? "");
  const [fd, setFd] = useState({
    amount: initial?.type === "FD" ? String(initial.balance) : "",
    rate: initial?.interestRate ? String(initial.interestRate) : "",
    start: initial?.startDate ?? "",
    end: initial?.maturityDate ?? "",
  });
  const [key, setKey] = useState(0);
  const [state, formAction, pending] = useActionState(async (prev: FormState, data: FormData) => {
    const r = await action(prev, data);
    if (r?.ok && !initial) {
      setKey((k) => k + 1);
      setLimit("");
      setAvailable("");
      setNumber("");
      setFd({ amount: "", rate: "", start: "", end: "" });
    }
    return r;
  }, undefined);

  const chip = (on: boolean) =>
    `rounded-xl border-2 px-3 py-2 text-sm font-medium ${on ? "border-[#1f4e78] bg-[#1f4e78] text-white" : "border-slate-200 bg-white text-slate-700"}`;
  const input = "w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-slate-400";
  const label = "mb-1 block text-sm font-medium text-slate-600";

  const lim = Number(limit) || 0;
  const avail = available === "" ? lim : Number(available) || 0;
  const owed = Math.max(0, lim - avail);

  const fdAmount = Number(fd.amount) || 0;
  const termDays = fd.start && fd.end ? Math.max(0, Math.round((Date.parse(fd.end) - Date.parse(fd.start)) / 86400000)) : 0;
  const fdInterest = Math.round(((fdAmount * (Number(fd.rate) || 0)) / 100) * (termDays / 365) * 100) / 100;

  const numberLabel = type === "CREDIT" ? "Card number" : type === "FD" ? "FD / certificate number" : "Account number";

  return (
    <form action={formAction} key={key} className="space-y-4">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="ownerId" value={ownerId ?? ""} />
      {!owner && (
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
      )}
      <div className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <button type="button" key={t.v} className={chip(type === t.v)} onClick={() => setType(t.v)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {type !== "CASH" && (
          <label className="block">
            <span className={label}>Bank name</span>
            <input name="bankName" defaultValue={initial?.bankName} placeholder="e.g. BOC, Sampath, HNB, Commercial" className={input} />
          </label>
        )}
        <label className="block">
          <span className={label}>Nickname</span>
          <input
            name="name"
            defaultValue={initial?.name}
            placeholder={type === "CREDIT" ? "e.g. Sampath Visa" : type === "FD" ? "e.g. 1-year FD" : type === "BANK" ? "e.g. Salary account" : "e.g. Wallet"}
            className={input}
          />
        </label>
      </div>

      {type !== "CASH" && (
        <label className="block">
          <span className={label}>
            {numberLabel} <span className="font-normal text-slate-400">(optional, shown as {maskNumber(number || "0000") })</span>
          </span>
          <input
            name="number"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            inputMode="numeric"
            autoComplete="off"
            placeholder="Only the last 4 digits are shown in the app"
            className={input}
          />
        </label>
      )}

      {type === "CREDIT" && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Credit limit ({currency})</span>
              <input name="creditLimit" type="number" min="0" step="any" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="e.g. 100000" className={input} />
            </label>
            <label className="block">
              <span className={label}>Available now ({currency})</span>
              <input
                name="available"
                type="number"
                min="0"
                step="any"
                value={available}
                onChange={(e) => setAvailable(e.target.value)}
                placeholder={lim ? String(lim) : "as shown in your bank app"}
                className={input}
              />
            </label>
          </div>
          {lim > 0 && (
            <div className="rounded-xl bg-amber-50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Used = loan to pay back</span>
                <b className={owed > 0 ? "text-rose-700" : ""}>{money(owed, currency)}</b>
              </div>
              <div className="mt-2 h-2 rounded-full bg-amber-100">
                <div className="h-2 rounded-full bg-amber-500" style={{ width: `${Math.min(100, (owed / lim) * 100)}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Spending on the card adds to the loan and lowers the available amount. Paying the card (Move / pay card) lowers the loan and
                gives the limit back.
              </p>
            </div>
          )}
        </>
      )}

      {type === "FD" && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Deposit amount ({currency})</span>
              <input name="balance" type="number" min="0" step="any" value={fd.amount} onChange={(e) => setFd({ ...fd, amount: e.target.value })} placeholder="e.g. 500000" className={input} />
            </label>
            <label className="block">
              <span className={label}>Interest rate (% per year)</span>
              <input name="interestRate" type="number" min="0" step="any" value={fd.rate} onChange={(e) => setFd({ ...fd, rate: e.target.value })} placeholder="e.g. 9.5" className={input} />
            </label>
            <label className="block">
              <span className={label}>Start date</span>
              <input name="startDate" type="date" value={fd.start} onChange={(e) => setFd({ ...fd, start: e.target.value })} className={input} />
            </label>
            <label className="block">
              <span className={label}>Maturity date</span>
              <input name="maturityDate" type="date" value={fd.end} onChange={(e) => setFd({ ...fd, end: e.target.value })} className={input} />
            </label>
          </div>
          {fdAmount > 0 && termDays > 0 && (
            <div className="rounded-xl bg-violet-50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Expected interest ({termDays} days)</span>
                <b className="text-emerald-700">+ {money(fdInterest, currency)}</b>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-slate-600">At maturity</span>
                <b>{money(fdAmount + fdInterest, currency)}</b>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Estimate using simple interest. When the interest is paid, record it as Money in → Interest &amp; investments.
              </p>
            </div>
          )}
        </>
      )}

      {(type === "BANK" || type === "CASH") && (
        <label className="block">
          <span className={label}>Balance now ({currency})</span>
          <input name="balance" type="number" step="any" defaultValue={initial?.balance || ""} placeholder="0" className={input} />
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
