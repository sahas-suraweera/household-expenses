import Link from "next/link";
import TxList from "@/components/TxList";
import { Card, CardTitle, Empty, MonthSwitcher } from "@/components/ui";
import { monthlySummary } from "@/lib/data";
import { money } from "@/lib/format";
import { catIcon } from "@/lib/icons";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const s = await monthlySummary(m);
  const cur = s.setup.currency;
  const rate = s.income > 0 ? Math.round((s.saved / s.income) * 100) : null;
  const budgetRows = s.budgets.filter((b) => b.budget > 0 || b.actual > 0);
  const spentOfBudget = s.totalBudget > 0 ? Math.min(100, Math.round((s.expense / s.totalBudget) * 100)) : null;
  const people = s.people.filter((p) => p.income || p.expense || p.gave || p.got || p.member.name !== "Family");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Family budget</p>
          <h1 className="text-2xl font-bold">Overview</h1>
        </div>
        <MonthSwitcher month={s.range.key} base="/" />
      </div>

      {/* Big numbers */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-emerald-100 bg-gradient-to-br from-emerald-50 to-white">
          <div className="text-sm font-medium text-emerald-700">Money in</div>
          <div className="mt-1 text-2xl font-bold text-emerald-800">{money(s.income, cur)}</div>
        </Card>
        <Card className="border-rose-100 bg-gradient-to-br from-rose-50 to-white">
          <div className="text-sm font-medium text-rose-700">Money out</div>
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
          <div className="text-sm font-medium text-sky-700">Saved</div>
          <div className={`mt-1 text-2xl font-bold ${s.saved < 0 ? "text-rose-700" : "text-sky-800"}`}>{money(s.saved, cur)}</div>
          {rate !== null && <div className="mt-1 text-xs text-sky-700">{rate}% of income kept</div>}
        </Card>
      </div>

      {s.txs.length === 0 && (
        <Card className="text-center">
          <div className="text-4xl">👋</div>
          <h2 className="mt-2 text-lg font-semibold">Nothing recorded for this month yet</h2>
          <p className="mt-1 text-sm text-slate-500">Add salaries, bills and shopping as they happen. The totals here fill in automatically.</p>
          <Link href="/add" className="mt-4 inline-block rounded-full bg-[#1f4e78] px-6 py-3 font-semibold text-white shadow">
            + Add first entry
          </Link>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* People */}
        <Card>
          <CardTitle>Each person this month</CardTitle>
          <div className="space-y-2">
            {people.map((p) => (
              <div key={p.member.id} className="rounded-xl bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-[#1f4e78] text-sm text-white">{p.member.name[0]}</span>
                    {p.member.name}
                  </div>
                  <Link href={`/transactions?m=${s.range.key}&who=${p.member.id}`} className="text-xs text-[#1f4e78] underline">
                    View
                  </Link>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">Earned</div>
                    <div className="font-medium text-emerald-700">{money(p.income, cur)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Paid</div>
                    <div className="font-medium text-rose-700">{money(p.expense, cur)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Transfers</div>
                    <div className="font-medium text-sky-700">
                      {p.gave ? `−${money(p.gave, cur)}` : ""} {p.got ? `+${money(p.got, cur)}` : ""}
                      {!p.gave && !p.got && "—"}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Budget */}
        <Card>
          <CardTitle action={<Link href="/settings#categories" className="text-xs text-[#1f4e78] underline">Set budgets</Link>}>
            Spending vs budget
          </CardTitle>
          {budgetRows.length === 0 ? (
            <Empty>
              No spending or budgets yet. <Link href="/settings#categories" className="underline">Set monthly budgets</Link> to see progress bars here.
            </Empty>
          ) : (
            <ul className="space-y-3">
              {budgetRows.map((b) => {
                const pct = b.budget > 0 ? Math.round((b.actual / b.budget) * 100) : null;
                const over = pct !== null && pct > 100;
                return (
                  <li key={b.category.id}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {catIcon(b.category.name)} {b.category.name}
                      </span>
                      <span className={over ? "font-semibold text-rose-700" : "text-slate-600"}>
                        {money(b.actual, cur)}
                        {b.budget > 0 && <span className="text-slate-400"> / {money(b.budget, cur)}</span>}
                      </span>
                    </div>
                    {pct !== null ? (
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
                    ) : (
                      <div className="mt-0.5 text-xs text-slate-400">No budget set</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {s.incomeByCat.length > 0 && (
        <Card>
          <CardTitle>Where the money came from</CardTitle>
          <div className="flex flex-wrap gap-2">
            {s.incomeByCat.map((r) => (
              <div key={r.category.id} className="rounded-xl bg-emerald-50 px-3 py-2 text-sm">
                {catIcon(r.category.name)} {r.category.name}: <b className="text-emerald-800">{money(r.amount, cur)}</b>
              </div>
            ))}
          </div>
        </Card>
      )}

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
