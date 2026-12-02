import { Fragment } from "react";
import Link from "next/link";
import { Card, CardTitle } from "@/components/ui";
import PeopleReport from "@/components/PeopleReport";
import ReportCharts from "@/components/ReportCharts";
import { peopleReport, yearOverview } from "@/lib/data";
import { money } from "@/lib/format";
import type { Group } from "@/lib/data";

export const dynamic = "force-dynamic";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default async function YearPage({ searchParams }: { searchParams: Promise<{ y?: string; m?: string }> }) {
  const { y, m } = await searchParams;
  const year = Number(y) || new Date().getFullYear();
  const month = Number(m) >= 1 && Number(m) <= 12 ? Number(m) : null;
  const start = new Date(Date.UTC(year, month ? month - 1 : 0, 1));
  const end = month ? new Date(Date.UTC(year, month, 1)) : new Date(Date.UTC(year + 1, 0, 1));
  const period = month ? `${MONTHS[month - 1]} ${year}` : `Whole of ${year}`;
  const [o, people] = await Promise.all([yearOverview(year), peopleReport(start, end)]);
  const max = Math.max(1, ...o.income, ...o.expense);
  const tot = (a: number[]) => a.reduce((x, v) => x + v, 0);
  const tIn = tot(o.income);
  const tOut = tot(o.expense);
  const btn = "grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-lg hover:bg-slate-50";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Reports</h1>
        <div className="flex items-center gap-2">
          <Link className={btn} href={`/year?y=${year - 1}${month ? `&m=${month}` : ""}`}>‹</Link>
          <div className="w-16 text-center text-lg font-semibold">{year}</div>
          <Link className={btn} href={`/year?y=${year + 1}${month ? `&m=${month}` : ""}`}>›</Link>
        </div>
      </div>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {[null, ...MONTHS.map((_, i) => i + 1)].map((mm) => (
          <Link
            key={mm ?? 0}
            href={`/year?y=${year}${mm ? `&m=${mm}` : ""}`}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium ${
              mm === month ? "border-[#1f4e78] bg-[#1f4e78] text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {mm ? MONTHS[mm - 1] : "Whole year"}
          </Link>
        ))}
      </div>

      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-800">Each person · {period}</h2>
          <span className="text-xs text-slate-500">Tap a card for categories → items, and who was paid</span>
        </div>
        <PeopleReport everyone={people.everyone} people={people.people} currency={people.currency} period={period} />
      </section>

      <ReportCharts everyone={people.everyone} people={people.people} byPerson={o.byPerson} year={year} period={period} currency={people.currency} />

      <h2 className="pt-2 text-base font-semibold text-slate-800">Year at a glance · {year}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><div className="text-sm text-emerald-700">Money in</div><div className="text-xl font-bold">{money(tIn, o.currency)}</div></Card>
        <Card><div className="text-sm text-rose-700">Money out</div><div className="text-xl font-bold">{money(tOut, o.currency)}</div></Card>
        <Card><div className="text-sm text-sky-700">Saved</div><div className={`text-xl font-bold ${tIn - tOut < 0 ? "text-rose-700" : ""}`}>{money(tIn - tOut, o.currency)}</div></Card>
      </div>

      <Card>
        <CardTitle>Month by month</CardTitle>
        <div className="mb-3 flex gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-emerald-500" /> Money in</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-rose-500" /> Money out</span>
        </div>
        <div className="flex h-48 items-end gap-1 sm:gap-2">
          {MONTHS.map((mn, i) => (
            <Link
              key={mn}
              href={`/?m=${year}-${String(i + 1).padStart(2, "0")}`}
              className="group flex h-full flex-1 flex-col items-center justify-end"
              title={`${mn}: in ${money(o.income[i], o.currency)}, out ${money(o.expense[i], o.currency)}`}
            >
              <div className="flex h-full w-full items-end justify-center gap-0.5">
                <div className="w-1/2 max-w-4 rounded-t bg-emerald-500 group-hover:opacity-80" style={{ height: `${(o.income[i] / max) * 100}%` }} />
                <div className="w-1/2 max-w-4 rounded-t bg-rose-500 group-hover:opacity-80" style={{ height: `${(o.expense[i] / max) * 100}%` }} />
              </div>
              <div className="mt-1 text-[10px] text-slate-500 sm:text-xs">{mn}</div>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">Tap a month to open it.</p>
      </Card>

      <Card className="overflow-hidden !p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="bg-[#1f4e78] text-white">
                <th className="sticky left-0 bg-[#1f4e78] px-3 py-2 text-left">Category</th>
                {MONTHS.map((m) => <th key={m} className="px-2 py-2 text-right font-medium">{m}</th>)}
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {(["INCOME", "EXPENSE"] as const).map((kind) => (
                <Section key={kind} kind={kind} rows={o.rows.filter((r) => r.group.kind === kind)} totals={kind === "INCOME" ? o.income : o.expense} />
              ))}
              <tr className="bg-sky-50 font-semibold">
                <td className="sticky left-0 bg-sky-50 px-3 py-2">Saved</td>
                {o.income.map((v, i) => (
                  <td key={i} className={`px-2 py-2 text-right ${v - o.expense[i] < 0 ? "text-rose-700" : ""}`}>{fmt(v - o.expense[i])}</td>
                ))}
                <td className="px-3 py-2 text-right">{fmt(tIn - tOut)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function fmt(n: number) {
  return n === 0 ? "–" : n.toLocaleString("en-LK", { maximumFractionDigits: 0 });
}

type Row = { group: Group; values: number[]; items: { item: { id: number; name: string }; values: number[] }[] };

function Section({ kind, rows, totals }: { kind: "INCOME" | "EXPENSE"; rows: Row[]; totals: number[] }) {
  const color = kind === "INCOME" ? "text-emerald-700" : "text-rose-700";
  const bg = kind === "INCOME" ? "bg-emerald-50" : "bg-rose-50";
  const total = (v: number[]) => v.reduce((a, b) => a + b, 0);
  return (
    <>
      <tr>
        <td colSpan={14} className={`px-3 pt-4 pb-1 text-xs font-bold uppercase tracking-wide ${color}`}>
          {kind === "INCOME" ? "Money in" : "Money out"}
        </td>
      </tr>
      {rows.map((r) => (
        <Fragment key={r.group.id}>
          <tr className="border-b border-slate-100">
            <td className="sticky left-0 bg-white px-3 py-1.5 font-medium whitespace-nowrap">
              {r.group.icon} {r.group.name}
            </td>
            {r.values.map((v, i) => (
              <td key={i} className="px-2 py-1.5 text-right text-slate-800">{fmt(v)}</td>
            ))}
            <td className="px-3 py-1.5 text-right font-semibold">{fmt(total(r.values))}</td>
          </tr>
          {r.items.map((it) => (
            <tr key={it.item.id} className="border-b border-slate-50 text-xs text-slate-500">
              <td className="sticky left-0 bg-white py-1 pr-3 pl-9 whitespace-nowrap">{it.item.name}</td>
              {it.values.map((v, i) => (
                <td key={i} className="px-2 py-1 text-right">{fmt(v)}</td>
              ))}
              <td className="px-3 py-1 text-right">{fmt(total(it.values))}</td>
            </tr>
          ))}
        </Fragment>
      ))}
      <tr className={`${bg} font-semibold`}>
        <td className={`sticky left-0 ${bg} px-3 py-2`}>Total</td>
        {totals.map((v, i) => (
          <td key={i} className="px-2 py-2 text-right">{fmt(v)}</td>
        ))}
        <td className="px-3 py-2 text-right">{fmt(total(totals))}</td>
      </tr>
    </>
  );
}
