"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { quickAddItem, type FormState } from "@/app/actions";
import type { AccountType } from "@/lib/data";
import { money, type TxType } from "@/lib/format";

type Member = { id: number; name: string };
type Item = { id: number; name: string; parentId: number | null };
type Group = { id: number; name: string; kind: string; icon: string; items: Item[] };
type Acc = { id: number; name: string; type: string; ownerId: number | null; balance: number; available: number; owed: number };

export type TxInitial = {
  type: TxType;
  date: string;
  amount: string;
  categoryId: number | null;
  memberId: number | null;
  accountId: number | null;
  toAccountId: number | null;
  description: string;
  notes: string;
};

const ACC_ICON: Record<AccountType, string> = { CASH: "💵", BANK: "🏦", CREDIT: "💳", FD: "🏛️" };

const THEME: Record<TxType, { btn: string; ring: string; label: string; verb: string }> = {
  EXPENSE: { btn: "bg-rose-600", ring: "border-rose-500 bg-rose-50 text-rose-900", label: "Money out", verb: "Save expense" },
  INCOME: { btn: "bg-emerald-600", ring: "border-emerald-500 bg-emerald-50 text-emerald-900", label: "Money in", verb: "Save income" },
  TRANSFER: { btn: "bg-sky-600", ring: "border-sky-500 bg-sky-50 text-sky-900", label: "Move / pay card", verb: "Save transfer" },
};

function localDay(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const LAST_KEY = "familyman-last-account";
function readLast(): number | null {
  try {
    return Number(localStorage.getItem(LAST_KEY)) || null;
  } catch {
    return null;
  }
}
function writeLast(id: number) {
  try {
    localStorage.setItem(LAST_KEY, String(id));
  } catch {
    /* storage unavailable */
  }
}

export default function TransactionForm({
  action,
  members,
  groups: initialGroups,
  accounts,
  currency,
  initial,
  submitLabel,
  cancelHref,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  members: Member[];
  groups: Group[];
  accounts: Acc[];
  currency: string;
  initial: TxInitial;
  submitLabel?: string;
  cancelHref?: string;
}) {
  const [groups, setGroups] = useState(initialGroups);
  const [type, setType] = useState<TxType>(initial.type);
  const initialCat = initialGroups.flatMap((g) => [g, ...g.items]).find((c) => c.id === initial.categoryId) as Item | Group | undefined;
  const [groupId, setGroupId] = useState<number | null>(initialCat ? ((initialCat as Item).parentId ?? initialCat.id) : null);
  const [itemId, setItemId] = useState<number | null>(initialCat && (initialCat as Item).parentId ? initialCat.id : null);
  const [accountId, setAccountId] = useState<number | null>(initial.accountId);
  const [toAccountId, setToAccountId] = useState<number | null>(initial.toAccountId);
  const [memberId, setMemberId] = useState<number | null>(initial.memberId);
  const [date, setDate] = useState(initial.date);
  const [formKey, setFormKey] = useState(0);
  const [newItem, setNewItem] = useState("");
  const [adding, startAdding] = useTransition();
  const amountRef = useRef<HTMLInputElement>(null);

  // Pre-select the account used last time (new entries only).
  useEffect(() => {
    if (initial.accountId) return;
    const last = readLast();
    const acc = accounts.find((a) => a.id === last);
    if (acc) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off read from localStorage after mount
      setAccountId(acc.id);
      setMemberId(acc.ownerId);
    }
  }, [accounts, initial.accountId]);

  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await action(prev, fd);
    if (res?.ok) {
      if (accountId) writeLast(accountId);
      setFormKey((k) => k + 1);
      setItemId(null);
      setGroupId(null);
    }
    return res;
  }, undefined);

  useEffect(() => {
    if (formKey) amountRef.current?.focus();
  }, [formKey]);

  const theme = THEME[type];
  const myGroups = groups.filter((g) => g.kind === type);
  const group = myGroups.find((g) => g.id === groupId);
  const account = accounts.find((a) => a.id === accountId);
  const ownerOfAccount = members.find((m) => m.id === account?.ownerId);
  const showWho = !!account && (!ownerOfAccount || ownerOfAccount.name === "Other" || memberId !== account.ownerId);

  const pickAccount = (a: Acc) => {
    setAccountId(a.id);
    setMemberId(a.ownerId);
  };

  const addNewItem = () => {
    const name = newItem.trim();
    if (!name || !groupId) return;
    startAdding(async () => {
      const item = await quickAddItem(groupId, name);
      if (!item) return;
      setGroups((gs) => gs.map((g) => (g.id === groupId && !g.items.some((i) => i.id === item.id) ? { ...g, items: [...g.items, item] } : g)));
      setItemId(item.id);
      setNewItem("");
    });
  };

  const chip = (on: boolean) =>
    `rounded-xl border-2 px-3 py-2.5 text-sm font-medium transition active:scale-95 ${
      on ? theme.ring + " shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
    }`;

  return (
    <form action={formAction} className="space-y-7">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="categoryId" value={itemId ?? groupId ?? ""} />
      <input type="hidden" name="accountId" value={accountId ?? ""} />
      <input type="hidden" name="toAccountId" value={toAccountId ?? ""} />
      <input type="hidden" name="memberId" value={memberId ?? ""} />
      <input type="hidden" name="date" value={date} />

      {/* 1. Type */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1.5">
        {(["EXPENSE", "INCOME", "TRANSFER"] as TxType[]).map((t) => (
          <button
            type="button"
            key={t}
            onClick={() => {
              setType(t);
              setGroupId(null);
              setItemId(null);
            }}
            className={`rounded-xl py-3 text-sm font-semibold transition ${type === t ? `${THEME[t].btn} text-white shadow` : "text-slate-600"}`}
          >
            {THEME[t].label}
          </button>
        ))}
      </div>

      {/* 2. Amount */}
      <Step n={1} title="How much?">
        <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 focus-within:border-slate-400">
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
      </Step>

      {/* 3. Category + item */}
      {type !== "TRANSFER" && (
        <Step n={2} title={type === "INCOME" ? "Where did it come from?" : "What was it for?"}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
            {myGroups.map((g) => (
              <button
                type="button"
                key={g.id}
                onClick={() => {
                  setGroupId(g.id);
                  setItemId(null);
                }}
                className={`${chip(groupId === g.id)} flex flex-col items-center gap-1 px-1 py-3 text-center text-xs`}
              >
                <span className="text-2xl leading-none">{g.icon || "🏷️"}</span>
                <span className="leading-tight">{g.name}</span>
              </button>
            ))}
          </div>
          {myGroups.length === 0 && (
            <p className="text-sm text-slate-500">
              No categories yet. <Link className="underline" href="/settings#categories">Add some</Link>.
            </p>
          )}

          {group && (
            <div className="mt-4 rounded-2xl bg-slate-50 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {group.icon} {group.name}: which item? <span className="font-normal normal-case">(optional)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {group.items.map((it) => (
                  <button type="button" key={it.id} onClick={() => setItemId(itemId === it.id ? null : it.id)} className={chip(itemId === it.id)}>
                    {it.name}
                  </button>
                ))}
                <div className="flex items-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-white pl-3">
                  <input
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addNewItem();
                      }
                    }}
                    placeholder="+ New item"
                    className="w-28 bg-transparent py-2 text-sm outline-none"
                  />
                  {newItem.trim() && (
                    <button type="button" onClick={addNewItem} disabled={adding} className="px-2 text-sm font-semibold text-[#1f4e78]">
                      {adding ? "…" : "Add"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </Step>
      )}

      {/* 4. Account(s) */}
      <Step n={type === "TRANSFER" ? 2 : 3} title={type === "INCOME" ? "Which account did it go into?" : type === "TRANSFER" ? "Move from" : "Paid from which account?"}>
        <AccountPicker members={members} accounts={accounts} selected={accountId} onPick={pickAccount} chip={chip} currency={currency} />
        {account?.type === "CREDIT" && type === "EXPENSE" && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            💳 Card spending is counted as an expense now and added to what you owe on {account.name} (a loan until you pay it).
          </p>
        )}
      </Step>

      {type === "TRANSFER" && (
        <Step n={3} title="Move to">
          <AccountPicker
            members={members}
            accounts={accounts.filter((a) => a.id !== accountId)}
            selected={toAccountId}
            onPick={(a) => setToAccountId(a.id)}
            chip={chip}
            currency={currency}
          />
          <p className="mt-2 text-xs text-slate-500">
            Use this to pay a credit card from a bank account, withdraw cash, or give money to someone in the family. It isn’t counted as income or
            spending.
          </p>
        </Step>
      )}

      {showWho && (
        <Step n={type === "TRANSFER" ? 4 : 4} title={type === "INCOME" ? "Whose income is it?" : "Who spent it?"}>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <button type="button" key={m.id} onClick={() => setMemberId(m.id)} className={chip(memberId === m.id)}>
                {m.name}
              </button>
            ))}
          </div>
        </Step>
      )}

      {/* 5. Date + note */}
      <Step n={type === "TRANSFER" ? 5 : showWho ? 5 : 4} title="When?">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={chip(date === localDay())} onClick={() => setDate(localDay())}>
            Today
          </button>
          <button type="button" className={chip(date === localDay(-1))} onClick={() => setDate(localDay(-1))}>
            Yesterday
          </button>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className={`${chip(date !== localDay() && date !== localDay(-1))} py-2`}
          />
        </div>
      </Step>

      <div className="space-y-3">
        <input
          key={`desc-${formKey}`}
          name="description"
          defaultValue={initial.description}
          placeholder={type === "EXPENSE" ? "Note, e.g. Keells weekly shop (optional)" : "Note (optional)"}
          className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 outline-none focus:border-slate-400"
        />
        <details className="rounded-xl border border-slate-200 bg-white px-4 py-2" open={!!initial.notes}>
          <summary className="cursor-pointer py-1 text-sm text-slate-500">Receipt / extra notes</summary>
          <textarea
            key={`notes-${formKey}`}
            name="notes"
            defaultValue={initial.notes}
            rows={2}
            placeholder="e.g. Electricity Bills/Bills/CEB Nov.pdf"
            className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none"
          />
        </details>
      </div>

      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">⚠ {state.error}</p>}
      {state?.ok && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ {state.ok}. Add another, or <Link className="underline" href="/">go to Home</Link>.
        </p>
      )}

      <div className="sticky bottom-20 z-10 flex gap-3 md:bottom-4">
        {cancelHref && (
          <Link href={cancelHref} className="flex-1 rounded-2xl border border-slate-200 bg-white py-4 text-center font-semibold text-slate-700 shadow">
            Cancel
          </Link>
        )}
        <button disabled={pending} className={`flex-[2] rounded-2xl py-4 text-lg font-bold text-white shadow-lg transition disabled:opacity-60 ${theme.btn}`}>
          {pending ? "Saving…" : (submitLabel ?? theme.verb)}
        </button>
      </div>
    </form>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-800 text-xs text-white">{n}</span>
        {title}
      </div>
      {children}
    </div>
  );
}

function AccountPicker({
  members,
  accounts,
  selected,
  onPick,
  chip,
  currency,
}: {
  members: Member[];
  accounts: Acc[];
  selected: number | null;
  onPick: (a: Acc) => void;
  chip: (on: boolean) => string;
  currency: string;
}) {
  const owners = members.filter((m) => accounts.some((a) => a.ownerId === m.id));
  if (!accounts.length)
    return (
      <p className="text-sm text-slate-500">
        No accounts yet. <Link className="underline" href="/accounts">Add one</Link>.
      </p>
    );
  return (
    <div className="space-y-3">
      {owners.map((m) => (
        <div key={m.id}>
          <div className="mb-1 text-xs font-semibold text-slate-500">{m.name}</div>
          <div className="flex flex-wrap gap-2">
            {accounts
              .filter((a) => a.ownerId === m.id)
              .map((a) => (
                <button type="button" key={a.id} onClick={() => onPick(a)} className={`${chip(selected === a.id)} text-left`}>
                  <div>
                    {ACC_ICON[a.type as AccountType]} {a.name}
                  </div>
                  <div className={`text-[11px] font-normal ${a.type === "CREDIT" ? "text-amber-700" : "text-slate-500"}`}>
                    {a.type === "CREDIT" ? `${money(a.available, currency)} available` : money(a.balance, currency)}
                  </div>
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
