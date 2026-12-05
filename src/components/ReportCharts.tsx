"use client";

import { useState } from "react";
import type { CatLine, PersonReport } from "@/lib/data";
import { money } from "@/lib/format";

// Validated 8-hue categorical palette (fixed order, never cycled). Anything past 8 folds into "Other".
const PALETTE = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const OTHER = "#94a3b8";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type PersonMonths = { id: number; name: string; months: number[] };

/** Short money for axis ticks: 12.5k, 1.2M. */
function short(n: number) {
  if (n >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${+(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`;
  return String(Math.round(n));
}

/**
 * Charts on the Reports page:
 *  1. Donut: who spent (paid from their own accounts); tap a person to switch every chart to them.
 *  2. Bars: spending for each person (who it was for) in the period.
 *  3. Stacked columns: each person's spending month by month through the year.
 *  4. Donut: where the money went (by category) for the chosen person; tap a slice for its items.
 *  5. Bars: the biggest single items.
 */
export default function ReportCharts({
  everyone,
  people,
  byPerson,
  year,
  period,
  currency,
}: {
  everyone: PersonReport;
  people: PersonReport[];
  byPerson: PersonMonths[];
  year: number;
  period: string;
  currency: string;
}) {
  // Colour follows the person (fixed by family order), never their rank.
  const personColor = new Map(byPerson.map((p, i) => [p.id, PALETTE[i % PALETTE.length]]));
  const choices = [everyone, ...people.filter((p) => p.spentFor > 0)];
  const [who, setWho] = useState(0);
  const sel = choices.find((p) => p.id === who) ?? everyone;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-800">Charts · {period}</h2>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show charts for">
          {choices.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setWho(p.id)}
              aria-pressed={p.id === sel.id}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
                p.id === sel.id ? "border-[#1f4e78] bg-[#1f4e78] text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {p.id === 0 ? "🏠 Whole family" : p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard title="Who spent" hint="Paid from each person’s own cash, bank and card. Tap a person to see their charts">
          <PersonDonut people={people.filter((p) => (p.paidFrom ?? 0) > 0)} color={personColor} currency={currency} selected={sel.id} onPick={setWho} />
        </ChartCard>

        <ChartCard title="Spending for each person" hint="Who the money was spent for">
          <PersonBars people={people.filter((p) => p.spentFor > 0)} color={personColor} currency={currency} selected={sel.id} onPick={setWho} />
        </ChartCard>

        <ChartCard title={`Each person, month by month · ${year}`} hint="Hover or tap a month for the breakdown" wide>
          <MonthlyStack series={byPerson.filter((p) => p.months.some((v) => v > 0))} color={personColor} currency={currency} />
        </ChartCard>

        <ChartCard title={`Where the money went${sel.id ? ` · for ${sel.name}` : ""}`} hint="Tap a slice or a row to see its items">
          <Donut key={sel.id} cats={sel.spentForCats} total={sel.spentFor} currency={currency} />
        </ChartCard>

        <ChartCard title={`Biggest items${sel.id ? ` · for ${sel.name}` : ""}`} hint="The single items that cost the most">
          <TopItems cats={sel.spentForCats} currency={currency} />
        </ChartCard>
      </div>
    </section>
  );
}

function ChartCard({ title, hint, wide, children }: { title: string; hint?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${wide ? "lg:col-span-2" : ""}`}>
      <h3 className="font-semibold text-slate-800">{title}</h3>
      {hint && <p className="mb-3 text-xs text-slate-500">{hint}</p>}
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="grid h-40 place-items-center rounded-xl bg-slate-50 px-4 text-center text-sm text-slate-500">{children}</p>;
}

// ---------- 1. donut

function arc(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  // rounded so the server and the browser draw exactly the same path
  const p = (r: number, a: number) => `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`;
}

function Donut({ cats, total, currency }: { cats: CatLine[]; total: number; currency: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  if (!total || !cats.length) return <Empty>Nothing spent in this period.</Empty>;

  // Top 7 categories keep their own colour; the rest fold into "Other".
  const top = cats.slice(0, 7);
  const rest = cats.slice(7);
  const slices = [
    ...top.map((c, i) => ({ key: c.id, label: `${c.icon} ${c.name}`, total: c.total, color: PALETTE[i], cat: c as CatLine | null })),
    ...(rest.length ? [{ key: -1, label: `Other (${rest.length})`, total: rest.reduce((a, c) => a + c.total, 0), color: OTHER, cat: null }] : []),
  ];
  const gap = slices.length > 1 ? 0.012 : 0;
  let a = 0;
  const arcs = slices.map((s) => {
    const a0 = a;
    a += (s.total / total) * Math.PI * 2;
    return { ...s, a0: a0 + gap / 2, a1: Math.max(a0 + gap / 2 + 0.001, a - gap / 2) };
  });
  const focus = arcs.find((s) => s.key === (hover ?? open));
  const openCat = arcs.find((s) => s.key === open)?.cat;

  return (
    <div>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <svg viewBox="0 0 200 200" className="h-48 w-48 shrink-0" role="img" aria-label="Spending by category">
          {arcs.map((s) => (
            <path
              key={s.key}
              d={arc(100, 100, 60, s.key === (hover ?? open) ? 96 : 90, s.a0, s.a1)}
              fill={s.color}
              opacity={hover !== null && hover !== s.key ? 0.45 : 1}
              className="cursor-pointer transition-all"
              onMouseEnter={() => setHover(s.key)}
              onMouseLeave={() => setHover(null)}
              onClick={() => setOpen(open === s.key ? null : s.key)}
            >
              <title>{`${s.label}: ${money(s.total, currency)} (${Math.round((s.total / total) * 100)}%)`}</title>
            </path>
          ))}
          <text x="100" y="92" textAnchor="middle" className="fill-slate-500 text-[11px]">
            {focus ? focus.label.slice(0, 18) : "Total spent"}
          </text>
          <text x="100" y="112" textAnchor="middle" className="fill-slate-900 text-[15px] font-bold">
            {short(focus ? focus.total : total)}
          </text>
          {focus && (
            <text x="100" y="128" textAnchor="middle" className="fill-slate-500 text-[11px]">
              {Math.round((focus.total / total) * 100)}%
            </text>
          )}
        </svg>
        <ul className="w-full min-w-0 space-y-0.5 text-sm">
          {arcs.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                onMouseEnter={() => setHover(s.key)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setOpen(open === s.key ? null : s.key)}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-slate-50 ${open === s.key ? "bg-slate-100" : ""}`}
              >
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: s.color }} />
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                <span className="shrink-0 font-semibold">{money(s.total, currency)}</span>
                <span className="w-9 shrink-0 text-right text-xs text-slate-400">{Math.round((s.total / total) * 100)}%</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {open === -1 && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
          {rest.map((c) => (
            <div key={c.id} className="flex justify-between py-0.5">
              <span>{c.icon} {c.name}</span>
              <span className="font-medium">{money(c.total, currency)}</span>
            </div>
          ))}
        </div>
      )}
      {openCat && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{openCat.icon} {openCat.name}: items</div>
          <HBars rows={openCat.items.map((it) => ({ key: String(it.id), label: it.name, value: it.total, sub: `${it.count}×` }))} color={arcs.find((s) => s.key === open)!.color} currency={currency} />
        </div>
      )}
    </div>
  );
}

// ---------- who spent (donut by person)

function PersonDonut({
  people,
  color,
  currency,
  selected,
  onPick,
}: {
  people: PersonReport[];
  color: Map<number, string>;
  currency: string;
  selected: number;
  onPick: (id: number) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = people.reduce((a, p) => a + (p.paidFrom ?? 0), 0);
  if (!total) return <Empty>Nothing paid in this period.</Empty>;
  const gap = people.length > 1 ? 0.012 : 0;
  const sorted = [...people].sort((x, y) => (y.paidFrom ?? 0) - (x.paidFrom ?? 0));
  const turn = (v: number) => (v / total) * Math.PI * 2;
  const arcs = sorted.map((p, i) => {
    const v = p.paidFrom ?? 0;
    const start = turn(sorted.slice(0, i).reduce((sum, q) => sum + (q.paidFrom ?? 0), 0));
    const end = start + turn(v);
    return { id: p.id, name: p.name, v, color: color.get(p.id) ?? OTHER, a0: start + gap / 2, a1: Math.max(start + gap / 2 + 0.001, end - gap / 2) };
  });
  const focusId = hover ?? (selected || null);
  const focus = arcs.find((s) => s.id === focusId);
  const pick = (id: number) => onPick(id === selected ? 0 : id);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <svg viewBox="0 0 200 200" className="h-48 w-48 shrink-0" role="img" aria-label="Who spent">
        {arcs.map((s) => (
          <path
            key={s.id}
            d={arc(100, 100, 60, s.id === focusId ? 96 : 90, s.a0, s.a1)}
            fill={s.color}
            opacity={focusId !== null && focusId !== s.id ? 0.45 : 1}
            className="cursor-pointer transition-all"
            onMouseEnter={() => setHover(s.id)}
            onMouseLeave={() => setHover(null)}
            onClick={() => pick(s.id)}
          >
            <title>{`${s.name}: ${money(s.v, currency)} (${Math.round((s.v / total) * 100)}%)`}</title>
          </path>
        ))}
        <text x="100" y="92" textAnchor="middle" className="fill-slate-500 text-[11px]">
          {focus ? focus.name : "Total paid"}
        </text>
        <text x="100" y="112" textAnchor="middle" className="fill-slate-900 text-[15px] font-bold">
          {short(focus ? focus.v : total)}
        </text>
        {focus && (
          <text x="100" y="128" textAnchor="middle" className="fill-slate-500 text-[11px]">
            {Math.round((focus.v / total) * 100)}%
          </text>
        )}
      </svg>
      <ul className="w-full min-w-0 space-y-0.5 text-sm">
        {arcs.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onMouseEnter={() => setHover(s.id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => pick(s.id)}
              aria-pressed={s.id === selected}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-50 ${s.id === selected ? "bg-slate-100" : ""}`}
            >
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
              <span className="shrink-0 font-semibold">{money(s.v, currency)}</span>
              <span className="w-9 shrink-0 text-right text-xs text-slate-400">{Math.round((s.v / total) * 100)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- shared horizontal bars

type BarRow = { key: string; label: string; value: number; sub?: string; color?: string; onClick?: () => void; active?: boolean };

function HBars({ rows, color, currency }: { rows: BarRow[]; color: string; currency: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => {
        const Tag = r.onClick ? "button" : "div";
        return (
          <li key={r.key}>
            <Tag
              type={r.onClick ? "button" : undefined}
              onClick={r.onClick}
              title={`${r.label}: ${money(r.value, currency)}`}
              className={`block w-full rounded-lg px-1 py-0.5 text-left text-sm ${r.onClick ? "hover:bg-slate-50" : ""} ${r.active ? "bg-slate-100" : ""}`}
            >
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate font-medium">{r.label}</span>
                <span className="shrink-0 font-semibold">
                  {money(r.value, currency)}
                  {r.sub && <span className="ml-1 text-xs font-normal text-slate-400">{r.sub}</span>}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100">
                <div className="h-2.5 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? color }} />
              </div>
            </Tag>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- 2. per person

function PersonBars({
  people,
  color,
  currency,
  selected,
  onPick,
}: {
  people: PersonReport[];
  color: Map<number, string>;
  currency: string;
  selected: number;
  onPick: (id: number) => void;
}) {
  if (!people.length) return <Empty>Nothing spent in this period.</Empty>;
  const total = people.reduce((a, p) => a + p.spentFor, 0);
  const rows = [...people]
    .sort((a, b) => b.spentFor - a.spentFor)
    .map((p) => ({
      key: String(p.id),
      label: p.name === "Family" ? "👨‍👩‍👧 Family" : p.name === "Business" ? "🏢 Business" : p.name,
      value: p.spentFor,
      sub: `${Math.round((p.spentFor / total) * 100)}%`,
      color: color.get(p.id),
      active: p.id === selected,
      onClick: () => onPick(p.id === selected ? 0 : p.id),
    }));
  return (
    <>
      <HBars rows={rows} color={PALETTE[0]} currency={currency} />
      <p className="mt-3 text-xs text-slate-500">Tap a person to show their charts. Family is shared spending, like groceries and bills.</p>
    </>
  );
}

// ---------- 3. monthly stacked columns

function MonthlyStack({ series, color, currency }: { series: PersonMonths[]; color: Map<number, string>; currency: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!series.length) return <Empty>No spending this year yet.</Empty>;
  const totals = MONTHS.map((_, i) => series.reduce((a, s) => a + s.months[i], 0));
  const max = Math.max(1, ...totals);
  // round the axis top up to a tidy number
  const step = 10 ** Math.floor(Math.log10(max));
  const top = Math.ceil(max / step) * step;
  const W = 640, H = 220, L = 44, B = 22, T = 8;
  const cw = (W - L) / 12;
  const bw = Math.min(30, cw * 0.62);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);

  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {series.map((s) => (
          <span key={s.id} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm" style={{ background: color.get(s.id) }} />
            {s.name}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-56 w-full" role="img" aria-label="Spending per person each month" onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W} y1={y(top * f)} y2={y(top * f)} stroke="#e2e8f0" strokeDasharray={f ? "3 3" : undefined} />
            <text x={L - 6} y={y(top * f) + 4} textAnchor="end" className="fill-slate-400 text-[11px]">
              {short(top * f)}
            </text>
          </g>
        ))}
        {MONTHS.map((m, i) => {
          const x = L + i * cw + (cw - bw) / 2;
          let acc = 0;
          const segs = series
            .map((s) => ({ s, v: s.months[i] }))
            .filter((d) => d.v > 0)
            .map((d, k, arr) => {
              const y1 = y(acc);
              acc += d.v;
              const y0 = y(acc);
              const last = k === arr.length - 1;
              // 2px surface gap between stacked segments
              return <rect key={d.s.id} x={x} y={y0} width={bw} height={Math.max(0, y1 - y0 - (k ? 2 : 0))} rx={last ? 4 : 0} fill={color.get(d.s.id)} opacity={hover !== null && hover !== i ? 0.5 : 1} />;
            });
          return (
            <g key={m} onMouseEnter={() => setHover(i)} onClick={() => setHover(hover === i ? null : i)} className="cursor-pointer">
              <rect x={L + i * cw} y={0} width={cw} height={H} fill="transparent" />
              {segs}
              <text x={L + i * cw + cw / 2} y={H - 6} textAnchor="middle" className={`text-[11px] ${hover === i ? "fill-slate-900 font-semibold" : "fill-slate-500"}`}>
                {m}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && totals[hover] > 0 && (
        <div
          className="pointer-events-none absolute top-8 z-10 w-48 rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg"
          style={{ left: `clamp(0px, calc(${((L + hover * cw + cw / 2) / W) * 100}% - 6rem), calc(100% - 12rem))` }}
        >
          <div className="mb-1 font-semibold text-slate-800">{MONTHS[hover]}: {money(totals[hover], currency)}</div>
          {series
            .filter((s) => s.months[hover] > 0)
            .map((s) => (
              <div key={s.id} className="flex items-center gap-1.5 py-0.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color.get(s.id) }} />
                <span className="flex-1 text-slate-600">{s.name}</span>
                <span className="font-medium text-slate-900">{money(s.months[hover], currency)}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

// ---------- 5. biggest items

function TopItems({ cats, currency }: { cats: CatLine[]; currency: string }) {
  const items = cats
    .flatMap((c) => c.items.map((it) => ({ key: `${c.id}-${it.id}`, label: `${c.icon} ${it.name}`, value: it.total, sub: `${it.count}×` })))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);
  if (!items.length) return <Empty>Nothing spent in this period.</Empty>;
  return <HBars rows={items} color={PALETTE[2]} currency={currency} />;
}
