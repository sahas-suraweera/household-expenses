import Link from "next/link";
import { ACCOUNT_TYPES, type AccountType, type AccountWithBalance } from "@/lib/data";
import { money } from "@/lib/format";

export default function AccountCard({ a, currency }: { a: AccountWithBalance; currency: string }) {
  const t = ACCOUNT_TYPES[a.type as AccountType];
  if (a.type === "CREDIT") {
    const used = a.creditLimit > 0 ? Math.min(100, Math.round((a.owed / a.creditLimit) * 100)) : 0;
    return (
      <Link href={`/accounts/${a.id}`} className="block rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 transition hover:shadow">
        <div className="flex items-center justify-between">
          <div className="font-semibold">
            {t.icon} {a.name}
          </div>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">{t.label}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <div className="text-xs text-slate-500">Available</div>
            <div className="text-lg font-bold text-slate-800">{money(a.available, currency)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Owed (loan)</div>
            <div className={`text-lg font-bold ${a.owed > 0 ? "text-rose-700" : "text-slate-800"}`}>{money(a.owed, currency)}</div>
          </div>
        </div>
        <div className="mt-2 h-2 rounded-full bg-amber-100">
          <div className={`h-2 rounded-full ${used > 80 ? "bg-rose-500" : "bg-amber-500"}`} style={{ width: `${used}%` }} />
        </div>
        <div className="mt-1 text-[11px] text-slate-500">
          {used}% of {money(a.creditLimit, currency)} limit used
        </div>
      </Link>
    );
  }
  return (
    <Link href={`/accounts/${a.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 transition hover:shadow">
      <div className="flex items-center justify-between">
        <div className="font-semibold">
          {t.icon} {a.name}
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{t.label}</span>
      </div>
      <div className="mt-3 text-xs text-slate-500">Balance</div>
      <div className={`text-lg font-bold ${a.balance < 0 ? "text-rose-700" : "text-slate-800"}`}>{money(a.balance, currency)}</div>
    </Link>
  );
}
