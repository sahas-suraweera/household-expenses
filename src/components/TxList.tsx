import Link from "next/link";
import { deleteTransaction } from "@/app/actions";
import { dayLabel, money, type TxType } from "@/lib/format";
import type { TxRow } from "@/lib/data";
import { catIcon } from "@/lib/icons";
import DeleteButton from "./DeleteButton";
import { Empty, TYPE_STYLE } from "./ui";

export default function TxList({ txs, currency, editable = true }: { txs: TxRow[]; currency: string; editable?: boolean }) {
  if (!txs.length) return <Empty>Nothing recorded yet. Tap “Add” to record income or an expense.</Empty>;

  const days = new Map<string, TxRow[]>();
  for (const t of txs) {
    const k = t.date.toISOString().slice(0, 10);
    days.set(k, [...(days.get(k) ?? []), t]);
  }

  return (
    <div className="space-y-4">
      {[...days.entries()].map(([day, list]) => (
        <div key={day}>
          <div className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{dayLabel(list[0].date)}</div>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100">
            {list.map((t) => {
              const s = TYPE_STYLE[t.type as TxType];
              const title = t.type === "TRANSFER" ? `${t.member.name} → ${t.toMember?.name ?? "?"}` : t.category?.name ?? "—";
              return (
                <li key={t.id} className="flex items-center gap-3 bg-white px-3 py-3">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg ${s.bg}`}>
                    {catIcon(t.type === "TRANSFER" ? "transfer" : t.category?.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{title}</div>
                    <div className="truncate text-xs text-slate-500">
                      {t.type !== "TRANSFER" && <span className="font-medium text-slate-600">{t.member.name}</span>}
                      {t.description && <> · {t.description}</>}
                      {t.paymentMethod && <> · {t.paymentMethod.name}</>}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`whitespace-nowrap font-semibold ${s.text}`}>
                      {s.sign} {money(t.amount, currency)}
                    </div>
                    {editable && (
                      <div className="flex justify-end gap-1">
                        <Link href={`/transactions/${t.id}`} className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-50">
                          Edit
                        </Link>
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
