"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { mayUse, type Me } from "@/lib/perm";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDialog } from "./Dialog";
import { quickAddItem, type FormState } from "@/app/actions";
import { money, type TxType } from "@/lib/format";

export type Member = { id: number; name: string };
export type Item = { id: number; name: string; parentId: number | null };
export type Group = { id: number; name: string; kind: string; icon: string; items: Item[] };
export type Acc = {
  id: number;
  name: string;
  type: string;
  bankName: string;
  number: string;
  counterparty: string;
  ownerId: number | null;
  balance: number;
  available: number;
  owed: number;
};

export type TransferMode = "MOVE" | "PAY" | "GIVE" | "RECEIVE";

export type TxInitial = {
  type: TxType;
  mode?: TransferMode;
  date: string;
  amount: string;
  categoryId: number | null;
  memberId: number | null;
  accountId: number | null;
  toAccountId: number | null;
  description: string;
  payee?: string;
  notes: string;
};

const ACC_ICON: Record<string, string> = { CASH: "💵", BANK: "🏦", CREDIT: "💳", FD: "🏛️", LOAN: "🏦", LENT: "🤝" };

const THEME: Record<TxType, { btn: string; ring: string; label: string; verb: string }> = {
  EXPENSE: { btn: "bg-rose-600", ring: "border-rose-500 bg-rose-50 text-rose-900", label: "Money out", verb: "Save expense" },
  INCOME: { btn: "bg-emerald-600", ring: "border-emerald-500 bg-emerald-50 text-emerald-900", label: "Money in", verb: "Save income" },
  TRANSFER: { btn: "bg-sky-600", ring: "border-sky-500 bg-sky-50 text-sky-900", label: "Transfer & loans", verb: "Save" },
};

// Not offered for now (still shown when editing an entry that already uses it).
const HIDDEN_GROUPS = ["Insurance"];

const MODES: Record<TransferMode, { label: string; from: string[]; to: string[]; fromTitle: string; toTitle: string; verb: string; help: string }> = {
  MOVE: {
    label: "⇄ Move money",
    from: ["CASH", "BANK", "FD"],
    to: ["CASH", "BANK", "FD"],
    fromTitle: "Move from",
    toTitle: "Move to",
    verb: "Save transfer",
    help: "Withdraw cash, move between banks, open an FD, or give money to someone in the family. Not counted as income or spending.",
  },
  PAY: {
    label: "💳 Pay a loan or card",
    from: ["CASH", "BANK"],
    to: ["CREDIT", "LOAN"],
    fromTitle: "Paid from",
    toTitle: "Which loan or card?",
    verb: "Save payment",
    help: "The amount owed goes down, and a card's available limit goes back up.",
  },
  GIVE: {
    label: "🤝 Give a loan",
    from: ["CASH", "BANK"],
    to: ["LENT"],
    fromTitle: "Given from",
    toTitle: "Given to",
    verb: "Save loan",
    help: "Adds to what they owe us. New person? Add them first on the Loans page (Loan we gave).",
  },
  RECEIVE: {
    label: "📥 Repayment received",
    from: ["LENT"],
    to: ["CASH", "BANK"],
    fromTitle: "Who paid us back?",
    toTitle: "Received into",
    verb: "Save repayment",
    help: "What they owe goes down. Any interest they paid (box above) is counted as income.",
  },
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

function last4(n: string) {
  return n.replace(/\s|-/g, "").slice(-4);
}

type SplitRow = { key: number; categoryId: number | null; amount: string };

export default function TransactionForm({
  action,
  members,
  groups: initialGroups,
  accounts,
  currency,
  initial,
  submitLabel,
  cancelHref,
  doneHref,
  onSaved,
  payees = [],
  allowSplit = true,
  me,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  members: Member[];
  groups: Group[];
  accounts: Acc[];
  currency: string;
  initial: TxInitial;
  submitLabel?: string;
  cancelHref?: string;
  /** Where to go after saving (edit page). */
  doneHref?: string;
  /** Called after a successful save (dialogs close themselves). */
  onSaved?: (message: string) => void;
  /** Earlier "paid to" names, offered as suggestions. */
  payees?: string[];
  allowSplit?: boolean;
  /** Who is signed in: money can only come from (or go into) their own accounts unless admin. */
  me?: Me | null;
}) {
  const [groups, setGroups] = useState(initialGroups);
  const [type, setType] = useState<TxType>(initial.type);
  const [mode, setMode] = useState<TransferMode>(initial.mode ?? "MOVE");
  const initialCat = initialGroups.flatMap((g) => [g as Item | Group, ...g.items]).find((c) => c.id === initial.categoryId);
  const [groupId, setGroupId] = useState<number | null>(initialCat ? ((initialCat as Item).parentId ?? initialCat.id) : null);
  const [itemId, setItemId] = useState<number | null>(initialCat && (initialCat as Item).parentId ? initialCat.id : null);
  const [accountId, setAccountId] = useState<number | null>(initial.accountId);
  const [toAccountId, setToAccountId] = useState<number | null>(initial.toAccountId);
  const [memberId, setMemberId] = useState<number | null>(initial.memberId);
  const [date, setDate] = useState(initial.date);
  const [formKey, setFormKey] = useState(0);
  const [newItem, setNewItem] = useState("");
  const [adding, startAdding] = useTransition();
  const [split, setSplit] = useState(false);
  const [rows, setRows] = useState<SplitRow[]>([
    { key: 1, categoryId: null, amount: "" },
    { key: 2, categoryId: null, amount: "" },
  ]);
  const amountRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const dialog = useDialog();
  const inDialog = !!dialog;

  // Pre-select the account used last time (new entries only).
  useEffect(() => {
    if (initial.accountId || initial.type === "TRANSFER") return;
    const last = readLast();
    const acc = accounts.find((a) => a.id === last && ["CASH", "BANK", "CREDIT"].includes(a.type));
    if (acc) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off read from localStorage after mount
      setAccountId(acc.id);
      setMemberId(acc.ownerId);
    }
  }, [accounts, initial.accountId, initial.type]);

  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await action(prev, fd);
    if (res?.ok) {
      if (accountId && type !== "TRANSFER") writeLast(accountId);
      if (onSaved) {
        onSaved(res.ok);
        return res;
      }
      if (doneHref) {
        router.push(doneHref);
        return res;
      }
      setFormKey((k) => k + 1);
      setItemId(null);
      setGroupId(null);
      setRows([
        { key: Date.now(), categoryId: null, amount: "" },
        { key: Date.now() + 1, categoryId: null, amount: "" },
      ]);
    }
    return res;
  }, undefined);

  useEffect(() => {
    if (formKey) amountRef.current?.focus();
  }, [formKey]);

  const theme = THEME[type];
  const m = MODES[mode];
  const myGroups = groups.filter((g) => g.kind === type && (!HIDDEN_GROUPS.includes(g.name) || g.id === groupId));
  const group = myGroups.find((g) => g.id === groupId);
  const item = group?.items.find((i) => i.id === itemId);
  const account = accounts.find((a) => a.id === accountId);
  const toAccount = accounts.find((a) => a.id === toAccountId);
  const isTransfer = type === "TRANSFER";
  // Always ask who income/spending was for (the account owner is pre-selected; Family = shared spending).
  const showWho = !isTransfer && !!account;
  const splitting = type === "EXPENSE" && split && allowSplit;
  const splitTotal = rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const looksLikeCardBill = type === "EXPENSE" && /credit\s*card/i.test(item?.name ?? group?.name ?? "") && !/interest|fee/i.test(item?.name ?? "");

  const fromTypes = isTransfer ? m.from : type === "INCOME" ? ["CASH", "BANK"] : ["CASH", "BANK", "CREDIT"];
  const fromAccounts = accounts.filter((a) => fromTypes.includes(a.type) && mayUse(me, a.ownerId));
  const toAccounts = accounts.filter((a) => m.to.includes(a.type) && a.id !== accountId);

  const switchType = (t: TxType, md?: TransferMode) => {
    setType(t);
    if (md) setMode(md);
    setGroupId(null);
    setItemId(null);
    if (t === "TRANSFER") {
      setAccountId(null);
      setToAccountId(null);
    }
  };

  const addNewItem = () => {
    const name = newItem.trim();
    if (!name || !groupId) return;
    startAdding(async () => {
      const it = await quickAddItem(groupId, name);
      if (!it) return;
      setGroups((gs) => gs.map((g) => (g.id === groupId && !g.items.some((i) => i.id === it.id) ? { ...g, items: [...g.items, it] } : g)));
      setItemId(it.id);
      setNewItem("");
    });
  };

  const chip = (on: boolean) =>
    `rounded-xl border-2 px-3 py-2.5 text-sm font-medium transition active:scale-95 ${
      on ? theme.ring + " shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
    }`;

  let n = 0;
  const next = () => ++n;

  // Form steps, written once and placed in the two-column layout below.
  const fromStep = () => (
    <Step n={next()} title={isTransfer ? m.fromTitle : type === "INCOME" ? "Which account did it go into?" : "Paid from which account?"}>
      <AccountPicker members={members} accounts={fromAccounts} selected={accountId} onPick={(a) => { setAccountId(a.id); setMemberId(a.ownerId); }} chip={chip} currency={currency} />
      {me && !me.admin && <p className="mt-2 text-xs text-slate-500">Only your own accounts are shown here. Admin mode can use anyone&apos;s.</p>}
      {account?.type === "CREDIT" && type === "EXPENSE" && (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          💳 Card spending is counted as an expense now and added to what you owe on {account.name} (a loan until you pay it).
        </p>
      )}
    </Step>
  );

  const amountStep = () => (
    <Step n={next()} title={mode === "PAY" && isTransfer ? "How much did you pay in total?" : "How much?"}>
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
      {isTransfer && mode === "PAY" && toAccount?.type === "CREDIT" && (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Enter the full amount you paid. Card interest and fees are already in what the card owes. To see them in your spending, add them
          when they appear on the statement: Money out → Loans &amp; EMI › Credit card interest &amp; fees, paid with this card.
        </p>
      )}
      {isTransfer && ((mode === "PAY" && toAccount?.type === "LOAN") || mode === "RECEIVE") && (
        <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
          <span className="shrink-0">{mode === "PAY" ? "…of which interest" : "…of which interest paid to us"}</span>
          <input
            key={`int-${formKey}`}
            name="interest"
            type="number"
            min="0"
            step="0.01"
            placeholder="0 (optional)"
            className="w-full rounded-xl border-2 border-slate-200 px-3 py-2 outline-none focus:border-slate-400"
          />
        </label>
      )}
    </Step>
  );

  const whenStep = () => (
    <Step n={next()} title="When?">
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
  );

  const extraStep = () => (
    <div className="space-y-3">
      {!isTransfer && (
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">{type === "INCOME" ? "Received from" : "Paid to"}</span>
          <input
            key={`payee-${formKey}`}
            name="payee"
            list="familyman-payees"
            defaultValue={initial.payee ?? ""}
            autoComplete="off"
            placeholder={type === "INCOME" ? "Employer, tenant, customer… (optional)" : "Shop, person or company, e.g. Keells, CEB (optional)"}
            className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 outline-none focus:border-slate-400"
          />
          <datalist id="familyman-payees">
            {payees.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </label>
      )}
      <input
        key={`desc-${formKey}`}
        name="description"
        defaultValue={initial.description}
        placeholder={splitting ? "Shop / bill, e.g. Keells monthly shop" : type === "EXPENSE" ? "Note, e.g. Keells weekly shop (optional)" : "Note (optional)"}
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
  );

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="categoryId" value={itemId ?? groupId ?? ""} />
      <input type="hidden" name="accountId" value={accountId ?? ""} />
      <input type="hidden" name="toAccountId" value={toAccountId ?? ""} />
      <input type="hidden" name="memberId" value={memberId ?? ""} />
      <input type="hidden" name="date" value={date} />
      {splitting && (
        <input
          type="hidden"
          name="splits"
          value={JSON.stringify(rows.filter((r) => r.categoryId && Number(r.amount) > 0).map((r) => ({ categoryId: r.categoryId, amount: Number(r.amount) })))}
        />
      )}

      {/* Type */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1.5">
        {(["EXPENSE", "INCOME", "TRANSFER"] as TxType[]).map((t) => (
          <button
            type="button"
            key={t}
            onClick={() => switchType(t)}
            className={`rounded-xl py-3 text-sm font-semibold transition ${type === t ? `${THEME[t].btn} text-white shadow` : "text-slate-600"}`}
          >
            {THEME[t].label}
          </button>
        ))}
      </div>

      {isTransfer && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(MODES) as TransferMode[]).map((k) => (
            <button
              type="button"
              key={k}
              onClick={() => {
                setMode(k);
                setAccountId(null);
                setToAccountId(null);
              }}
              className={`${chip(mode === k)} text-center`}
            >
              {MODES[k].label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-x-8 gap-y-7 md:grid-cols-2">
      {/* Left column: how much, and what for */}
      <div className="min-w-0 space-y-7">
      {/* Amount */}
      {!splitting && amountStep()}

      {/* Category + item */}
      {!isTransfer && (
        <Step n={next()} title={type === "INCOME" ? "Where did it come from?" : "What was it for?"}>
          {group ? (
            // A category is chosen: show just that one, with a back button to choose again.
            <div className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={() => {
                  setGroupId(null);
                  setItemId(null);
                }}
                className="flex shrink-0 items-center gap-1 rounded-xl border-2 border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 hover:border-slate-300"
              >
                ‹ Back
              </button>
              <div className={`${chip(true)} flex flex-1 items-center gap-3 px-4 py-3`}>
                <span className="text-2xl leading-none">{group.icon || "🏷️"}</span>
                <span className="font-semibold">{group.name}</span>
                <span className="ml-auto text-xs font-normal opacity-70">tap Back to change</span>
              </div>
            </div>
          ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
            {myGroups.map((g) => (
              <button
                type="button"
                key={g.id}
                onClick={() => {
                  setGroupId(g.id);
                  setItemId(null);
                  if (splitting) setRows((rs) => rs.map((r) => ({ ...r, categoryId: null })));
                }}
                className={`${chip(groupId === g.id)} flex flex-col items-center gap-1 px-1 py-3 text-center text-xs`}
              >
                <span className="text-2xl leading-none">{g.icon || "🏷️"}</span>
                <span className="leading-tight">{g.name}</span>
              </button>
            ))}
          </div>
          )}
          {myGroups.length === 0 && (
            <p className="text-sm text-slate-500">
              No categories yet. <Link className="underline" href="/settings#categories">Add some</Link>.
            </p>
          )}

          {type === "EXPENSE" && allowSplit && (
            <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
              <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} className="h-5 w-5 accent-rose-600" />
              <span className="text-sm">
                <b>Split this bill into items</b>
                <span className="block text-xs text-slate-500">For a bulk shop with lots of goods: one bill, several items (e.g. rice, vegetables, dairy).</span>
              </span>
            </label>
          )}

          {group && !splitting && (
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
                <NewItemInput value={newItem} onChange={setNewItem} onAdd={addNewItem} adding={adding} />
              </div>
            </div>
          )}

          {looksLikeCardBill && (
            <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm">
              <b>Paying a credit card bill?</b> Use <b>Pay a loan or card</b> so the right card’s loan goes down and its limit is freed up. The shopping
              you did on the card is already counted as spending.
              <button
                type="button"
                onClick={() => switchType("TRANSFER", "PAY")}
                className="mt-2 block rounded-full bg-amber-600 px-4 py-2 font-semibold text-white"
              >
                Switch to Pay a loan or card
              </button>
            </div>
          )}

          {splitting && (
            <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Items on this bill</div>
              {rows.map((r, i) => (
                <div key={r.key} className="flex items-center gap-2">
                  <select
                    value={r.categoryId ?? ""}
                    onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, categoryId: Number(e.target.value) || null } : x)))}
                    className="min-w-0 flex-1 rounded-xl border-2 border-slate-200 bg-white px-2 py-2.5 text-sm outline-none"
                  >
                    <option value="">Choose item…</option>
                    {(group ? [group] : myGroups).map((g) => (
                      <optgroup key={g.id} label={`${g.icon} ${g.name}`}>
                        <option value={g.id}>{g.name} (general)</option>
                        {g.items.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={r.amount}
                    onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, amount: e.target.value } : x)))}
                    placeholder="Amount"
                    className="w-28 rounded-xl border-2 border-slate-200 bg-white px-2 py-2.5 text-right outline-none"
                  />
                  {rows.length > 1 && (
                    <button type="button" aria-label={`Remove row ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="px-1 text-rose-600">
                      ✕
                    </button>
                  )}
                </div>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRows([...rows, { key: Date.now(), categoryId: null, amount: "" }])}
                  className="rounded-full border-2 border-dashed border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600"
                >
                  + Add item row
                </button>
                {group && <NewItemInput value={newItem} onChange={setNewItem} onAdd={addNewItem} adding={adding} />}
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm">
                <span className="text-slate-600">Bill total</span>
                <b className="text-lg">{money(splitTotal, currency)}</b>
              </div>
            </div>
          )}
        </Step>
      )}

      {isTransfer && <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-800">{m.help}</p>}
      </div>

      {/* Right column: which account, who, when */}
      <div className="min-w-0 space-y-7">
      {fromStep()}

      {isTransfer && (
        <Step n={next()} title={m.toTitle}>
          <AccountPicker members={members} accounts={toAccounts} selected={toAccountId} onPick={(a) => setToAccountId(a.id)} chip={chip} currency={currency} />
          {/* Sending from a bank to an account at a different bank usually costs a transfer fee (LKR 25). */}
          {allowSplit && account?.type === "BANK" && toAccount && toAccount.bankName && account.bankName &&
            toAccount.bankName.trim().toLowerCase() !== account.bankName.trim().toLowerCase() && (
              <label className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                <input type="checkbox" name="bankFee" defaultChecked className="h-5 w-5 accent-amber-600" />
                <span className="flex-1">
                  <b>Deduct a bank transfer fee</b> from {account.name}
                  <span className="block text-xs">{account.bankName} → {toAccount.bankName}. Saved as a separate expense (Bank charges).</span>
                </span>
                <span className="flex items-center gap-1">
                  {currency}
                  <input
                    name="bankFeeAmount"
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={25}
                    className="w-20 rounded-lg border-2 border-amber-200 bg-white px-2 py-1.5 text-right outline-none focus:border-amber-400"
                  />
                </span>
              </label>
            )}
        </Step>
      )}

      {showWho && (
        <Step n={next()} title={type === "INCOME" ? "Who received it?" : "Who was it for?"}>
          <div className="flex flex-wrap gap-2">
            {members.map((x) => (
              <button type="button" key={x.id} onClick={() => setMemberId(x.id)} className={chip(memberId === x.id)}>
                {x.name === "Family" ? "👨‍👩‍👧 Family" : x.name === "Business" ? "🏢 Business" : x.name}
              </button>
            ))}
          </div>
          {type === "EXPENSE" && (
            <p className="mt-2 text-xs text-slate-500">Family for shared things like groceries and bills; Business for company or business costs.</p>
          )}
        </Step>
      )}

      {/* Date + note */}
      {whenStep()}

      {extraStep()}
      </div>
      </div>

      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">⚠ {state.error}</p>}
      {state?.ok && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ {state.ok}. Add another, or <Link className="underline" href="/">go to Home</Link>.
        </p>
      )}

      <div
        className={
          inDialog
            ? "sticky -bottom-5 z-10 -mx-5 -mb-5 flex gap-3 border-t border-slate-200 bg-white/95 px-5 py-3 backdrop-blur"
            : "sticky bottom-20 z-10 flex gap-3 md:bottom-4"
        }
      >
        {inDialog && (
          <button type="button" onClick={() => dialog?.close()} className="flex-1 rounded-2xl border border-slate-200 bg-white py-3.5 font-semibold text-slate-700">
            Cancel
          </button>
        )}
        {cancelHref && !inDialog && (
          <Link href={cancelHref} className="flex-1 rounded-2xl border border-slate-200 bg-white py-4 text-center font-semibold text-slate-700 shadow">
            Cancel
          </Link>
        )}
        <button disabled={pending} className={`flex-[2] rounded-2xl py-4 text-lg font-bold text-white shadow-lg transition disabled:opacity-60 ${theme.btn}`}>
          {pending ? "Saving…" : (submitLabel ?? (isTransfer ? m.verb : splitting ? `Save bill (${money(splitTotal, currency)})` : theme.verb))}
        </button>
      </div>
    </form>
  );
}

function NewItemInput({ value, onChange, onAdd, adding }: { value: string; onChange: (v: string) => void; onAdd: () => void; adding: boolean }) {
  return (
    <div className="flex items-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-white pl-3">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onAdd();
          }
        }}
        placeholder="+ New item"
        className="w-28 bg-transparent py-2 text-sm outline-none"
      />
      {value.trim() && (
        <button type="button" onClick={onAdd} disabled={adding} className="px-2 text-sm font-semibold text-[#1f4e78]">
          {adding ? "…" : "Add"}
        </button>
      )}
    </div>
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
      <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
        Nothing here yet. Add one on the <Link className="underline" href="/accounts">Accounts</Link> or <Link className="underline" href="/loans">Loans</Link> page.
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
              .map((a) => {
                const l4 = last4(a.number);
                const sub = [a.type === "LENT" ? a.counterparty : a.bankName, l4 && `•••• ${l4}`].filter(Boolean).join(" · ");
                const figure =
                  a.type === "CREDIT"
                    ? { text: `${money(Math.max(0, a.available), currency)} usable · owes ${money(a.owed, currency)}`, cls: "text-amber-700" }
                    : a.type === "LOAN"
                      ? { text: `owes ${money(a.owed, currency)}`, cls: "text-rose-700" }
                      : a.type === "LENT"
                        ? { text: `owes us ${money(a.balance, currency)}`, cls: "text-teal-700" }
                        : { text: money(a.balance, currency), cls: "text-slate-500" };
                return (
                  <button type="button" key={a.id} onClick={() => onPick(a)} className={`${chip(selected === a.id)} text-left`}>
                    <div>
                      {ACC_ICON[a.type] ?? "🏷️"} {a.name}
                    </div>
                    {sub && <div className="font-mono text-[11px] font-normal text-slate-500">{sub}</div>}
                    <div className={`text-[11px] font-normal ${figure.cls}`}>{figure.text}</div>
                  </button>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}
