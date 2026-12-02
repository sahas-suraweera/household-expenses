import Link from "next/link";
import { monthLabel, shiftMonth } from "@/lib/format";

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>{children}</section>;
}

export function CardTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-base font-semibold text-slate-800">{children}</h2>
      {action}
    </div>
  );
}

export function MonthSwitcher({ month, base, extra = "" }: { month: string; base: string; extra?: string }) {
  const btn = "grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-lg hover:bg-slate-50";
  return (
    <div className="flex items-center gap-2">
      <Link className={btn} href={`${base}?m=${shiftMonth(month, -1)}${extra}`} aria-label="Previous month">
        ‹
      </Link>
      <div className="min-w-36 text-center text-lg font-semibold">{monthLabel(month)}</div>
      <Link className={btn} href={`${base}?m=${shiftMonth(month, 1)}${extra}`} aria-label="Next month">
        ›
      </Link>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">{children}</p>;
}

export const TYPE_STYLE = {
  INCOME: { text: "text-emerald-700", bg: "bg-emerald-50", sign: "+", dot: "bg-emerald-500" },
  EXPENSE: { text: "text-rose-700", bg: "bg-rose-50", sign: "−", dot: "bg-rose-500" },
  TRANSFER: { text: "text-sky-700", bg: "bg-sky-50", sign: "⇄", dot: "bg-sky-500" },
} as const;
