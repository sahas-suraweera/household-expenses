import Link from "next/link";
import TxList from "@/components/TxList";
import { Card, CardTitle, Empty, MonthSwitcher } from "@/components/ui";
import { ACCOUNT_TYPES, monthlySummary, totals, type AccountType } from "@/lib/data";
import { money } from "@/lib/format";
import { canHold } from "@/lib/defaults";
import { AddEntryButton, type EntryPreset } from "@/components/EntryDialog";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const s = await monthlySummary(m);
  const cur = s.setup.currency;
  const rate = s.income > 0 ? Math.round((s.saved / s.income) * 100) : null;
  const budgetRows = s.budgets.filter((b) => b.budget > 0 || b.actual > 0);
  const spentOfBudget = s.totalBudget > 0 ? Math.min(100, Math.round((s.expense / s.totalBudget) * 100)) : null;
  const t = totals(s.accounts);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{greet} 👋</p>
          <h1 className="text-2xl font-bold">Family overview</h1>
        </div>
        <MonthSwitcher month={s.range.key} base="/" />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-3 gap-2">
        <QuickAction preset={{ type: "EXPENSE" }} icon="🧾" label="Money out" cls="bg-rose-600" />
        <QuickAction preset={{ type: "INCOME" }} icon="💰" label="Money in" cls="bg-emerald-600" />
        <QuickAction preset={{ type: "TRANSFER" }} icon="⇄" label="Move / pay card" cls="bg-sky-600" />
      </div>

      {/* This month */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-emerald-100 bg-gradient-to-br from-emerald-50 to-white">
          <div className="text-sm font-medium text-emerald-700">Money in this month</div>
          <div className="mt-1 text-2xl font-bold text-emerald-800">{money(s.income, cur)}</div>
        </Card>
        <Card className="border-rose-100 bg-gradient-to-br from-rose-50 to-white">
          <div className="text-sm font-medium text-rose-700">Money out this month</div>
          <div className="mt-1 text-2xl font-bold text-rose-800">{money(s.expense, cur)}</div>
          {spentOfBudget !== null && (
            <div className="mt-2">
              <div className="h-2 rounded-full bg-rose-100">
                <div className="h-2 rounded-full bg-rose-500" style={{ width: `${spentOfBudget}%` }} />
              </div>
              <div className="mt-1 text-xs text-rose-700">
                {spentOfBudget}% of {money(s.totalBudget, cur)} budget
              </div>
            </div>
          )}
        </Card>
        <Card className="border-sky-100 bg-gradient-to-br from-sky-50 to-white">
          <div className="text-sm font-medium text-sky-700">Saved this month</div>
          <div className={`mt-1 text-2xl font-bold ${s.saved < 0 ? "text-rose-700" : "text-sky-800"}`}>{money(s.saved, cur)}</div>
          {rate !== null && <div className="mt-1 text-xs text-sky-700">{rate}% of income kept</div>}
        </Card>
      </div>

      {/* Money right now */}
      <Link href="/accounts" className="block">
        <Card className="flex flex-wrap items-center justify-between gap-3 transition hover:shadow-md">
          <div className="rounded-xl bg-emerald-50 px-3 py-2">
            <div className="text-xs font-medium text-emerald-700">Usable amount</div>
            <div className="text-xl font-bold text-emerald-800">{money(t.usable, cur)}</div>
            <div className="text-[11px] text-emerald-700">cash & bank + card limits left</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Cash & bank right now</div>
            <div className="text-xl font-bold">{money(t.have, cur)}</div>
          </div>
          {t.fd > 0 && (
            <div>
              <div className="text-xs text-slate-500">Fixed deposits</div>
              <div className="text-xl font-bold text-violet-700">{money(t.fd, cur)}</div>
            </div>
          )}
          <div>
            <div className="text-xs text-slate-500">Loans & cards owed</div>
            <div className={`text-xl font-bold ${t.owed > 0 ? "text-rose-700" : ""}`}>{money(t.owed, cur)}</div>
          </div>
          {t.lent > 0 && (
            <div>
              <div className="text-xs text-slate-500">Owed to us</div>
              <div className="text-xl font-bold text-teal-700">{money(t.lent, cur)}</div>
            </div>
          )}
          <div>
            <div className="text-xs text-slate-500">Net worth</div>
            <div className={`text-xl font-bold ${t.net < 0 ? "text-rose-700" : "text-sky-800"}`}>{money(t.net, cur)}</div>
          </div>
          <span className="text-sm font-medium text-[#1f4e78]">Accounts ›</span>
        </Card>
      </Link>

      {/* People with their sources */}
      <div>
        <h2 className="mb-2 text-base font-semibold text-slate-800">Each person</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {s.people.map((p) => (
            <Card key={p.member.id}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-lg font-semibold">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-[#1f4e78] text-sm text-white">{p.member.name[0]}</span>
                  {p.member.name}
                </div>
                <Link href={`/transactions?m=${s.range.key}&who=${p.member.id}`} className="text-xs text-[#1f4e78] underline">
                  Entries
                </Link>
              </div>
              <div className={`mt-3 grid gap-2 text-sm ${canHold(p.member) ? "grid-cols-3" : "grid-cols-2"}`}>
                {canHold(p.member) && (
                  <div className="rounded-xl bg-sky-50 px-3 py-2">
                    <div className="text-xs text-sky-700">Usable now</div>
                    <div className="font-semibold text-sky-900">{money(totals(p.accounts).usable, cur)}</div>
                  </div>
                )}
                <div className="rounded-xl bg-emerald-50 px-3 py-2">
                  <div className="text-xs text-emerald-700">Earned this month</div>
                  <div className="font-semibold text-emerald-800">{money(p.income, cur)}</div>
                </div>
                <div className="rounded-xl bg-rose-50 px-3 py-2">
                  <div className="text-xs text-rose-700">Spent this month</div>
                  <div className="font-semibold text-rose-800">{money(p.expense, cur)}</div>
                </div>
              </div>

              {p.sources.length > 0 && (
                <div className="mt-3">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Income sources</div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.sources.map((src) => (
                      <span key={src.group.id} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800">
                        {src.group.icon} {src.group.name}: <b>{money(src.amount, cur)}</b>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-3">
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Money sources</div>
                {!canHold(p.member) ? (
                  <p className="text-xs text-slate-400">
                    {p.member.name === "Family"
                      ? "Shared family spending, paid from Sahas’, Manavi’s or Susil’s accounts."
                      : p.member.name === "Business"
                        ? "Company or business spending, paid from Sahas’, Manavi’s or Susil’s accounts."
                        : "Money for others; held in the family’s accounts."}
                  </p>
                ) : p.accounts.length ? (
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {p.accounts.map((a) => (
                      <li key={a.id}>
                        <Link href={`/accounts/${a.id}`} className="flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50">
                          <span>
                            {ACCOUNT_TYPES[a.type as AccountType].icon} {a.name}
                          </span>
                          {a.type === "LOAN" ? (
                            <span className="text-xs text-rose-700">owes <b>{money(a.owed, cur)}</b></span>
                          ) : a.type === "LENT" ? (
                            <span className="text-xs text-teal-700">owed to us <b>{money(a.balance, cur)}</b></span>
                          ) : a.type === "CREDIT" ? (
                            <span className="text-right text-xs">
                              <span className="text-slate-500">usable</span> <b>{money(Math.max(0, a.available), cur)}</b>
                              {a.owed > 0 && <span className="block text-rose-700">owes {money(a.owed, cur)}</span>}
                            </span>
                          ) : (
                            <b className={a.balance < 0 ? "text-rose-700" : ""}>{money(a.balance, cur)}</b>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Link href="/accounts" className="text-sm text-[#1f4e78] underline">
                    Add a bank account or card
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Budget by category */}
      <Card>
        <CardTitle action={<Link href="/settings#categories" className="text-xs text-[#1f4e78] underline">Set budgets</Link>}>
          Spending by category
        </CardTitle>
        {budgetRows.length === 0 ? (
          <Empty>
            No spending yet this month. <Link href="/settings#categories" className="underline">Set monthly budgets</Link> to track them here.
          </Empty>
        ) : (
          <ul className="space-y-4">
            {budgetRows.map((b) => {
              const pct = b.budget > 0 ? Math.round((b.actual / b.budget) * 100) : null;
              const over = pct !== null && pct > 100;
              return (
                <li key={b.group.id}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold">
                      {b.group.icon} {b.group.name}
                    </span>
                    <span className={over ? "font-semibold text-rose-700" : "text-slate-700"}>
                      {money(b.actual, cur)}
                      {b.budget > 0 && <span className="text-slate-400"> / {money(b.budget, cur)}</span>}
                    </span>
                  </div>
                  {pct !== null && (
                    <>
                      <div className="mt-1 h-2.5 rounded-full bg-slate-100">
                        <div
                          className={`h-2.5 rounded-full ${over ? "bg-rose-500" : pct > 80 ? "bg-amber-400" : "bg-emerald-500"}`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      <div className={`mt-0.5 text-xs ${over ? "text-rose-700" : "text-slate-500"}`}>
                        {over ? `Over by ${money(-b.remaining, cur)}` : `${money(b.remaining, cur)} left`}
                      </div>
                    </>
                  )}
                  {(b.items.length > 0 || (b.general > 0 && b.items.length > 0)) && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {b.items.map((it) => (
                        <span key={it.item.id} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                          {it.item.name} {money(it.actual, cur)}
                        </span>
                      ))}
                      {b.general > 0 && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">General {money(b.general, cur)}</span>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {s.txs.length > 0 && (
        <Card>
          <CardTitle action={<Link href={`/transactions?m=${s.range.key}`} className="text-xs text-[#1f4e78] underline">See all</Link>}>
            Latest entries
          </CardTitle>
          <TxList txs={s.txs.slice(0, 6)} currency={cur} editable={false} />
        </Card>
      )}
    </div>
  );
}

function QuickAction({ preset, icon, label, cls }: { preset: EntryPreset; icon: string; label: string; cls: string }) {
  return (
    <AddEntryButton preset={preset} className={`flex flex-col items-center gap-1 rounded-2xl py-3 text-white shadow transition active:scale-95 ${cls}`}>
      <span className="text-2xl leading-none">{icon}</span>
      <span className="text-xs font-semibold sm:text-sm">{label}</span>
    </AddEntryButton>
  );
}
