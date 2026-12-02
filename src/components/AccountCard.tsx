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
        {(a.bankName || a.number || a.counterparty) && (
          <div className="truncate text-xs text-slate-500">
            {a.counterparty && `Owed by ${a.counterparty}`}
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

export default function AccountCard({ a, currency, showOwner }: { a: AccountWithBalance & { owner?: { name: string } | null }; currency: string; showOwner?: boolean }) {
  const ownerTag = showOwner && a.owner ? <div className="mt-2 text-[11px] text-slate-500">👤 {a.owner.name}</div> : null;
  if (a.type === "LOAN" || a.type === "LENT") {
    const isLoan = a.type === "LOAN";
    const left = isLoan ? a.owed : Math.max(0, a.balance);
    const paid = a.principal > 0 ? Math.max(0, Math.min(100, Math.round(((a.principal - left) / a.principal) * 100))) : 0;
    const { daysLeft } = fdInfo(a, 0);
    return (
      <Link
        href={`/accounts/${a.id}`}
        className={`block rounded-2xl border p-4 transition hover:shadow ${isLoan ? "border-rose-200 bg-gradient-to-br from-rose-50 to-white" : "border-teal-200 bg-gradient-to-br from-teal-50 to-white"}`}
      >
        <Header a={a} badge={isLoan ? "bg-rose-100 text-rose-800" : "bg-teal-100 text-teal-800"} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <div className="text-xs text-slate-500">{isLoan ? "Still to pay" : "Still owed to us"}</div>
            <div className={`text-lg font-bold ${isLoan ? "text-rose-700" : "text-teal-700"}`}>{money(left, currency)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{isLoan && a.installment ? "Monthly installment" : isLoan ? "Loan amount" : "Amount given"}</div>
            <div className="text-lg font-bold text-slate-800">{money(isLoan && a.installment ? a.installment : a.principal, currency)}</div>
          </div>
        </div>
        {a.principal > 0 && (
          <>
            <div className="mt-2 h-2 rounded-full bg-white">
              <div className={`h-2 rounded-full ${isLoan ? "bg-rose-500" : "bg-teal-500"}`} style={{ width: `${paid}%` }} />
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {paid}% {isLoan ? "paid back" : "received back"} of {money(a.principal, currency)}
              {a.interestRate ? ` · ${a.interestRate}% interest` : ""}
              {a.maturityDate && ` · ${isLoan ? "ends" : "due"} ${longDate(a.maturityDate)}`}
              {daysLeft !== null && daysLeft < 0 && left > 0 && !isLoan && " · overdue"}
            </div>
          </>
        )}
        {ownerTag}
      </Link>
    );
  }
  if (a.type === "CREDIT") {
    const used = a.creditLimit > 0 ? Math.min(100, Math.round((a.owed / a.creditLimit) * 100)) : 0;
    return (
      <Link href={`/accounts/${a.id}`} className="block rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 transition hover:shadow">
        <Header a={a} badge="bg-amber-100 text-amber-800" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <div className="text-xs text-slate-500">Usable amount</div>
            <div className="text-lg font-bold text-emerald-700">{money(Math.max(0, a.available), currency)}</div>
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
        {ownerTag}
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
