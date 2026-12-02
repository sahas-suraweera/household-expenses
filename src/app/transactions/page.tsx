import Link from "next/link";
import TxList from "@/components/TxList";
import { Card, MonthSwitcher } from "@/components/ui";
import { getSetup, txInRange } from "@/lib/data";
import { money, monthRange } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ m?: string; who?: string; type?: string }> }) {
  const sp = await searchParams;
  const range = monthRange(sp.m);
  const [all, setup] = await Promise.all([txInRange(range.start, range.end), getSetup()]);
  const txs = all.filter((t) => (!sp.who || String(t.memberId) === sp.who) && (!sp.type || t.type === sp.type));

  const q = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { m: range.key, who: sp.who, type: sp.type, ...o };
    Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
    return `/transactions?${p}`;
  };
  const pill = (on: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#1f4e78] bg-[#1f4e78] text-white" : "border-slate-200 bg-white text-slate-600"}`;
  const total = (type: string) => txs.filter((t) => t.type === type).reduce((a, t) => a + t.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">History</h1>
        <MonthSwitcher month={range.key} base="/transactions" extra={`${sp.who ? `&who=${sp.who}` : ""}${sp.type ? `&type=${sp.type}` : ""}`} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Link className={pill(!sp.who)} href={q({ who: undefined })}>Everyone</Link>
        {setup.members.map((m) => (
          <Link key={m.id} className={pill(sp.who === String(m.id))} href={q({ who: String(m.id) })}>
            {m.name}
          </Link>
        ))}
        <span className="mx-1 w-px bg-slate-200" />
        <Link className={pill(!sp.type)} href={q({ type: undefined })}>All</Link>
        <Link className={pill(sp.type === "INCOME")} href={q({ type: "INCOME" })}>Income</Link>
        <Link className={pill(sp.type === "EXPENSE")} href={q({ type: "EXPENSE" })}>Expenses</Link>
        <Link className={pill(sp.type === "TRANSFER")} href={q({ type: "TRANSFER" })}>Transfers</Link>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="!p-3">
          <div className="text-xs text-slate-500">In</div>
          <div className="font-semibold text-emerald-700">{money(total("INCOME"), setup.currency)}</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xs text-slate-500">Out</div>
          <div className="font-semibold text-rose-700">{money(total("EXPENSE"), setup.currency)}</div>
        </Card>
      </div>

      <TxList txs={txs} currency={setup.currency} />

      <div className="text-center">
        <a href={`/api/export?year=${range.year}`} className="text-sm font-medium text-[#1f4e78] underline">
          Download {range.year} as Excel
        </a>
      </div>
    </div>
  );
}
