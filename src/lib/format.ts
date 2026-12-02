export const TYPES = ["EXPENSE", "INCOME", "TRANSFER"] as const;
export type TxType = (typeof TYPES)[number];

export const TYPE_LABEL: Record<TxType, string> = {
  INCOME: "Income",
  EXPENSE: "Expense",
  TRANSFER: "Transfer",
};

export function money(n: number, currency = "LKR") {
  return `${currency} ${n.toLocaleString("en-LK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

/** "2026-12" for a date (UTC). */
export function monthKey(d: Date) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Parses "2026-12" (falls back to the current month) into a [start, end) UTC range. */
export function monthRange(key?: string) {
  const now = new Date();
  const m = /^(\d{4})-(\d{2})$/.exec(key ?? "");
  const y = m ? Number(m[1]) : now.getFullYear();
  const mo = m ? Number(m[2]) : now.getMonth() + 1;
  const start = new Date(Date.UTC(y, mo - 1, 1));
  const end = new Date(Date.UTC(y, mo, 1));
  return { key: monthKey(start), start, end, year: y, month: mo };
}

export function shiftMonth(key: string, delta: number) {
  const { year, month } = monthRange(key);
  return monthKey(new Date(Date.UTC(year, month - 1 + delta, 1)));
}

export function monthLabel(key: string) {
  const { start } = monthRange(key);
  return start.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function dayLabel(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** "YYYY-MM-DD" -> Date at UTC midnight. */
export function parseDay(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function dayInput(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function todayInput() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

/** "1234567890" -> "•••• 7890" (only the last 4 digits are ever shown). */
export function maskNumber(n?: string | null) {
  const clean = (n ?? "").replace(/\s|-/g, "");
  if (!clean) return "";
  return `•••• ${clean.slice(-4)}`;
}

export function longDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
