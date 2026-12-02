import { deleteTransaction } from "@/app/actions";
import { ACCOUNT_TYPES, accountLabel, catIconOf, catLabel, type AccountType, type TxRow } from "@/lib/data";
import { dayInput, dayLabel, money, type TxType } from "@/lib/format";
import { getMe } from "@/lib/auth";
import { entryOwner, mayUse } from "@/lib/perm";
import { EditEntryButton, type EditEntry } from "./EntryDialog";
import DeleteButton from "./DeleteButton";
import { Empty, TYPE_STYLE } from "./ui";

export default async function TxList({
  txs,
  currency,
  editable = true,
  highlightAccount,
}: {
  txs: TxRow[];
  currency: string;
  editable?: boolean;
  highlightAccount?: number;
}) {
  const me = await getMe();
  if (!txs.length) return <Empty>Nothing recorded yet. Tap “Add” to record income or an expense.</Empty>;

  const days = new Map<string, TxRow[]>();
  for (const t of txs) {
    const k = t.date.toISOString().slice(0, 10);
    days.set(k, [...(days.get(k) ?? []), t]);
  }
  const accIcon = (type?: string) => (type ? ACCOUNT_TYPES[type as AccountType]?.icon : "");

  return (
    <div className="space-y-4">
      {[...days.entries()].map(([day, list]) => (
        <div key={day}>
          <div className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{dayLabel(list[0].date)}</div>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100">
            {list.map((t) => {
              const s = TYPE_STYLE[t.type as TxType];
              const isTransfer = t.type === "TRANSFER";
              // On an account page, a transfer into this account is shown as money in.
              const sign = isTransfer && highlightAccount ? (t.toAccountId === highlightAccount ? "+" : "−") : s.sign;
              const title = isTransfer
                ? `${t.account ? accountLabel(t.account) : "?"} → ${t.toAccount ? accountLabel(t.toAccount) : "?"}`
                : catLabel(t) || "—";
              return (
                <li key={t.id} className="flex items-center gap-3 bg-white px-3 py-3">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg ${s.bg}`}>{isTransfer ? "⇄" : catIconOf(t)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{title}</div>
                    <div className="truncate text-xs text-slate-500">
                      <span className="font-medium text-slate-600">
                        {isTransfer ? `${t.member.name} → ${t.toMember?.name ?? "?"}` : t.member.name}
                      </span>
                      {!isTransfer && t.account && (
                        <>
                          {" "}· {accIcon(t.account.type)} {accountLabel(t.account)}
                        </>
                      )}
                      {t.payee && <> · {t.type === "INCOME" ? "from" : "to"} <b className="font-medium text-slate-600">{t.payee}</b></>}
                      {t.description && <> · {t.description}</>}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`whitespace-nowrap font-semibold ${s.text}`}>
                      {sign} {money(t.amount, currency)}
                    </div>
                    {editable && !mayUse(me, entryOwner(t)) && (
                      <div className="text-right text-xs text-slate-400" title="Only the owner can change this. Unlock admin mode to change anything.">
                        🔒
                      </div>
                    )}
                    {editable && mayUse(me, entryOwner(t)) && (
                      <div className="flex justify-end gap-1">
                        <EditEntryButton tx={toEditEntry(t)} className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-50">
                          Edit
                        </EditEntryButton>
                        <DeleteButton onDelete={deleteTransaction.bind(null, t.id)} />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function toEditEntry(t: TxRow): EditEntry {
  return {
    id: t.id,
    type: t.type as TxType,
    date: dayInput(t.date),
    amount: String(t.amount),
    categoryId: t.categoryId,
    memberId: t.memberId,
    accountId: t.accountId,
    toAccountId: t.toAccountId,
    description: t.description,
    payee: t.payee,
    notes: t.notes,
  };
}
