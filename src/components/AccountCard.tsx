import Link from "next/link";
import { ACCOUNT_TYPES, fdInfo, type AccountType, type AccountWithBalance } from "@/lib/data";
import { longDate, maskNumber, money } from "@/lib/format";

function Header({ a, badge }: { a: AccountWithBalance; badge: string }) {
  const t = ACCOUNT_TYPES[a.type as AccountType];
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="truncate font-semibold">
          {t.icon} {a.name}
        </div>
        {(a.bankName || a.number) && (
          <div className="truncate text-xs text-slate-500">
            {a.bankName}
            {a.bankName && a.number && " · "}
            <span className="font-mono tracking-wider">{maskNumber(a.number)}</span>
          </div>
        )}
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${badge}`}>{t.label}</span>
    </div>
  );
}

export default function AccountCard({ a, currency }: { a: AccountWithBalance; currency: string }) {
  if (a.type === "CREDIT") {
    const used = a.creditLimit > 0 ? Math.min(100, Math.round((a.owed / a.creditLimit) * 100)) : 0;
    return (
      <Link href={`/accounts/${a.id}`} className="block rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 transition hover:shadow">
        <Header a={a} badge="bg-amber-100 text-amber-800" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <div className="text-xs text-slate-500">Available</div>
            <div className="text-lg font-bold text-slate-800">{money(a.available, currency)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Used (loan)</div>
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
  if (a.type === "FD") {
    const f = fdInfo(a, a.balance);
    return (
      <Link href={`/accounts/${a.id}`} className="block rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-4 transition hover:shadow">
        <Header a={a} badge="bg-violet-100 text-violet-800" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <div className="text-xs text-slate-500">Deposit</div>
            <div className="text-lg font-bold">{money(a.balance, currency)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Interest {a.interestRate ? `@ ${a.interestRate}%` : ""}</div>
            <div className="text-lg font-bold text-emerald-700">+ {money(f.interest, currency)}</div>
          </div>
        </div>
        {a.maturityDate && (
          <>
            <div className="mt-2 h-2 rounded-full bg-violet-100">
              <div className="h-2 rounded-full bg-violet-500" style={{ width: `${f.progress}%` }} />
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Matures {longDate(a.maturityDate)}
              {f.daysLeft !== null && (f.daysLeft > 0 ? ` · ${f.daysLeft} days left` : " · matured")}
              {` · ${money(f.atMaturity, currency)} at maturity`}
            </div>
          </>
        )}
      </Link>
    );
  }
  return (
    <Link href={`/accounts/${a.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 transition hover:shadow">
      <Header a={a} badge="bg-slate-100 text-slate-600" />
      <div className="mt-3 text-xs text-slate-500">Balance</div>
      <div className={`text-lg font-bold ${a.balance < 0 ? "text-rose-700" : "text-slate-800"}`}>{money(a.balance, currency)}</div>
    </Link>
  );
}
