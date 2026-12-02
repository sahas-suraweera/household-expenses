"use client";

import { useState } from "react";
import type { CatLine, PayeeLine, PersonReport } from "@/lib/data";
import { money } from "@/lib/format";
import { Dialog } from "./Dialog";

type Tab = "for" | "paid" | "payees" | "income";

const ICON: Record<string, string> = { Family: "👨‍👩‍👧", Business: "🏢", Other: "👥", "Whole family": "🏠" };

/** Cards for each person; tap one for its spending by category, then by item (or by who was paid). */
export default function PeopleReport({ everyone, people, currency, period }: { everyone: PersonReport; people: PersonReport[]; currency: string; period: string }) {
  const [open, setOpen] = useState<PersonReport | null>(null);
  const shown = people.filter((p) => p.holds || p.spentFor > 0 || p.income > 0);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[everyone, ...shown].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOpen(p)}
            className={`group rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              p.id === 0 ? "border-[#1f4e78]/30 bg-gradient-to-br from-sky-50 to-white" : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[#1f4e78] text-sm text-white">{ICON[p.name] ?? p.name[0]}</span>
              <span className="flex-1 text-lg font-semibold">{p.name}</span>
              <span className="text-sm font-medium text-[#1f4e78] opacity-70 group-hover:opacity-100">Details ›</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {p.usable !== null && <Stat label="Usable now" value={money(p.usable, currency)} cls="bg-sky-50 text-sky-900" />}
              {p.have !== null && <Stat label="Cash & bank" value={money(p.have, currency)} cls="bg-slate-50 text-slate-900" />}
              <Stat label="Money in" value={money(p.income, currency)} cls="bg-emerald-50 text-emerald-900" />
              <Stat label={p.id === 0 ? "Money out" : `Spent for ${p.name}`} value={money(p.spentFor, currency)} cls="bg-rose-50 text-rose-900" />
              {p.id !== 0 && p.paidFrom !== null && <Stat label="Paid from own accounts" value={money(p.paidFrom, currency)} cls="bg-amber-50 text-amber-900" />}
            </div>
            {p.spentForCats.length > 0 && (
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-100">
                {p.spentForCats.slice(0, 6).map((c, i) => (
                  <span key={c.id} className={BAR[i % BAR.length]} style={{ width: `${(c.total / p.spentFor) * 100}%` }} title={`${c.name}: ${money(c.total, currency)}`} />
                ))}
              </div>
            )}
          </button>
        ))}
      </div>
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? `${ICON[open.name] ?? ""} ${open.name}` : ""} subtitle={period} size="lg">
        {open && <PersonDetail p={open} currency={currency} />}
      </Dialog>
    </>
  );
}

const BAR = ["bg-rose-500", "bg-amber-500", "bg-sky-500", "bg-violet-500", "bg-emerald-500", "bg-slate-400"];

function Stat({ label, value, cls }: { label: string; value: string; cls: string }) {
  return (
    <div className={`rounded-xl px-3 py-2 ${cls}`}>
      <div className="text-[11px] opacity-75">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}

function PersonDetail({ p, currency }: { p: PersonReport; currency: string }) {
  const tabs: { k: Tab; label: string; show: boolean }[] = [
    { k: "for", label: p.id === 0 ? "Spending by category" : `Spent for ${p.name}`, show: true },
    { k: "paid", label: `Paid from ${p.name}'s accounts`, show: p.id !== 0 && p.holds },
    { k: "payees", label: "Paid to whom", show: true },
    { k: "income", label: "Money in", show: true },
  ];
  const [tab, setTab] = useState<Tab>("for");
  const [cat, setCat] = useState<CatLine | null>(null);
  const [payee, setPayee] = useState<PayeeLine | null>(null);

  const lines = tab === "for" ? p.spentForCats : tab === "paid" ? p.paidFromCats : tab === "income" ? p.incomeCats : [];
  const total = tab === "for" ? p.spentFor : tab === "paid" ? (p.paidFrom ?? 0) : tab === "income" ? p.income : p.spentFor;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        {p.usable !== null && <Stat label="Usable now" value={money(p.usable, currency)} cls="bg-sky-50 text-sky-900" />}
        {p.have !== null && <Stat label="Cash & bank" value={money(p.have, currency)} cls="bg-white text-slate-900" />}
        <Stat label="Money in" value={money(p.income, currency)} cls="bg-emerald-50 text-emerald-900" />
        <Stat label={p.id === 0 ? "Money out" : "Spent for them"} value={money(p.spentFor, currency)} cls="bg-rose-50 text-rose-900" />
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-2xl bg-slate-200/60 p-1">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => {
                setTab(t.k);
                setCat(null);
                setPayee(null);
              }}
              className={`shrink-0 rounded-xl px-3 py-2 text-sm font-semibold ${tab === t.k ? "bg-white text-[#1f4e78] shadow" : "text-slate-600"}`}
            >
              {t.label}
            </button>
          ))}
      </div>

      {tab === "payees" ? (
        payee ? (
          <Drill
            back={() => setPayee(null)}
            backLabel="All payees"
            title={payee.name}
            total={payee.total}
            currency={currency}
            rows={payee.cats.map((c, i) => ({ key: String(i), label: `${c.icon} ${c.name}`, total: c.total }))}
          />
        ) : (
          <Lines
            currency={currency}
            total={total}
            empty="Nothing spent in this period."
            rows={p.payees.map((x) => ({ key: x.name, label: x.name === "Not recorded" ? "❔ Not recorded" : `🧾 ${x.name}`, total: x.total, sub: `${x.count} ${x.count === 1 ? "entry" : "entries"}`, onClick: () => setPayee(x) }))}
          />
        )
      ) : cat ? (
        <Drill
          back={() => setCat(null)}
          backLabel="All categories"
          title={`${cat.icon} ${cat.name}`}
          total={cat.total}
          currency={currency}
          rows={cat.items.map((it) => ({ key: String(it.id), label: it.name, total: it.total, sub: `${it.count} ${it.count === 1 ? "entry" : "entries"}` }))}
        />
      ) : (
        <Lines
          currency={currency}
          total={total}
          empty={tab === "income" ? "No money in during this period." : "Nothing spent in this period."}
          rows={lines.map((c) => ({ key: String(c.id), label: `${c.icon} ${c.name}`, total: c.total, sub: `${c.items.length} ${c.items.length === 1 ? "item" : "items"} · tap for details`, onClick: () => setCat(c) }))}
        />
      )}
    </div>
  );
}

type Row = { key: string; label: string; total: number; sub?: string; onClick?: () => void };

function Lines({ rows, total, currency, empty }: { rows: Row[]; total: number; currency: string; empty: string }) {
  if (!rows.length) return <p className="rounded-xl bg-white p-4 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      <ul className="divide-y divide-slate-100">
        {rows.map((r, i) => {
          const pct = total > 0 ? Math.round((r.total / total) * 100) : 0;
          const Tag = r.onClick ? "button" : "div";
          return (
            <li key={r.key}>
              <Tag type={r.onClick ? "button" : undefined} onClick={r.onClick} className={`block w-full px-4 py-3 text-left ${r.onClick ? "hover:bg-slate-50" : ""}`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">{r.label}</span>
                  <span className="shrink-0 font-semibold">
                    {money(r.total, currency)} <span className="text-xs font-normal text-slate-400">{pct}%</span>
                    {r.onClick && <span className="ml-1 text-slate-400">›</span>}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                  <div className={`h-1.5 rounded-full ${BAR[i % BAR.length]}`} style={{ width: `${pct}%` }} />
                </div>
                {r.sub && <div className="mt-1 text-xs text-slate-500">{r.sub}</div>}
              </Tag>
            </li>
          );
        })}
      </ul>
      <div className="flex justify-between border-t border-slate-200 px-4 py-3 font-semibold">
        <span>Total</span>
        <span>{money(total, currency)}</span>
      </div>
    </div>
  );
}

function Drill({ back, backLabel, title, total, currency, rows }: { back: () => void; backLabel: string; title: string; total: number; currency: string; rows: Row[] }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={back} className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-[#1f4e78] shadow-sm">
          ‹ {backLabel}
        </button>
        <span className="text-right font-semibold">{title}</span>
      </div>
      <Lines rows={rows} total={total} currency={currency} empty="Nothing here." />
    </div>
  );
}
