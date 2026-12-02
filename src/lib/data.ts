import type { Account, Category, Member, Prisma } from "@prisma/client";
import { db } from "./db";
import { monthRange } from "./format";

export const ACCOUNT_TYPES = {
  CASH: { label: "Cash", icon: "💵" },
  BANK: { label: "Bank account", icon: "🏦" },
  CREDIT: { label: "Credit card", icon: "💳" },
  FD: { label: "Fixed deposit", icon: "🏛️" },
  LOAN: { label: "Loan taken", icon: "🏦" },
  LENT: { label: "Loan given", icon: "🤝" },
} as const;
export type AccountType = keyof typeof ACCOUNT_TYPES;

/** Accounts that hold the family's own money (can pay for things / receive income). */
export const MONEY_TYPES = ["CASH", "BANK"];
/** Things we owe (credit cards and loans taken). */
export const DEBT_TYPES = ["CREDIT", "LOAN"];

/** "Sampath · Visa •••• 1234" — tells two similar accounts apart. */
export function accountLabel(a: { name: string; bankName: string; number: string; counterparty?: string }) {
  const last4 = a.number.replace(/\s|-/g, "").slice(-4);
  const bank = a.bankName && !a.name.toLowerCase().includes(a.bankName.toLowerCase()) ? `${a.bankName} · ` : "";
  return `${bank}${a.name}${last4 ? ` •••• ${last4}` : ""}`;
}

export type Group = Category & { items: Category[] };

export async function getCurrency() {
  const s = await db.setting.findUnique({ where: { key: "currency" } });
  return s?.value ?? "LKR";
}

export async function getSetup() {
  const [members, cats, accounts, currency] = await Promise.all([
    db.member.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.account.findMany({ where: { archived: false }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    getCurrency(),
  ]);
  const groups: Group[] = cats.filter((c) => !c.parentId).map((g) => ({ ...g, items: cats.filter((c) => c.parentId === g.id) }));
  return { members, groups, categories: cats, accounts, currency };
}

export type Setup = Awaited<ReturnType<typeof getSetup>>;

// ---------- accounts

export type AccountWithBalance = Account & {
  balance: number; // money in the account; negative = owed (credit cards)
  owed: number; // credit cards: how much is owed (the loan)
  available: number; // credit cards: limit - owed; otherwise = balance
};

export async function accountBalances(includeArchived = false): Promise<AccountWithBalance[]> {
  const [accounts, sums, inSums] = await Promise.all([
    db.account.findMany({ where: includeArchived ? {} : { archived: false }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.transaction.groupBy({ by: ["accountId", "type"], _sum: { amount: true } }),
    db.transaction.groupBy({ by: ["toAccountId"], where: { type: "TRANSFER" }, _sum: { amount: true } }),
  ]);
  return accounts.map((a) => {
    const s = (type: string) => sums.find((x) => x.accountId === a.id && x.type === type)?._sum.amount ?? 0;
    const transfersIn = inSums.find((x) => x.toAccountId === a.id)?._sum.amount ?? 0;
    const balance = round(a.opening + s("INCOME") - s("EXPENSE") - s("TRANSFER") + transfersIn);
    const owed = DEBT_TYPES.includes(a.type) ? Math.max(0, -balance) : 0;
    return { ...a, balance, owed, available: a.type === "CREDIT" ? round(a.creditLimit - owed) : balance };
  });
}

export function totals(accounts: AccountWithBalance[]) {
  const have = round(accounts.filter((a) => a.type === "CASH" || a.type === "BANK").reduce((x, a) => x + a.balance, 0));
  const fd = round(accounts.filter((a) => a.type === "FD").reduce((x, a) => x + a.balance, 0));
  const owed = round(accounts.reduce((x, a) => x + a.owed, 0));
  const cards = round(accounts.filter((a) => a.type === "CREDIT").reduce((x, a) => x + a.owed, 0));
  const lent = round(accounts.filter((a) => a.type === "LENT").reduce((x, a) => x + Math.max(0, a.balance), 0));
  return { have, fd, owed, cards, loans: round(owed - cards), lent, net: round(have + fd + lent - owed) };
}

/** Fixed deposit figures: simple interest for the term, and days until maturity. */
export function fdInfo(a: Pick<Account, "interestRate" | "startDate" | "maturityDate">, amount: number) {
  const DAY = 86400000;
  const termDays = a.startDate && a.maturityDate ? Math.max(0, Math.round((a.maturityDate.getTime() - a.startDate.getTime()) / DAY)) : 0;
  const interest = round((amount * (a.interestRate / 100) * termDays) / 365);
  const daysLeft = a.maturityDate ? Math.ceil((a.maturityDate.getTime() - Date.now()) / DAY) : null;
  const progress = termDays && a.startDate ? Math.min(100, Math.max(0, Math.round(((Date.now() - a.startDate.getTime()) / DAY / termDays) * 100))) : 0;
  return { termDays, interest, atMaturity: round(amount + interest), daysLeft, progress };
}

// ---------- transactions

const TX_INCLUDE = {
  category: { include: { parent: true } },
  member: true,
  toMember: true,
  account: true,
  toAccount: true,
} as const;

export function txWhere(where: Prisma.TransactionWhereInput) {
  return db.transaction.findMany({ where, include: TX_INCLUDE, orderBy: [{ date: "desc" }, { id: "desc" }] });
}

export function txInRange(start: Date, end: Date) {
  return txWhere({ date: { gte: start, lt: end } });
}

export type TxRow = Awaited<ReturnType<typeof txInRange>>[number];

export function groupIdOf(c: { id: number; parentId: number | null } | null) {
  return c ? (c.parentId ?? c.id) : null;
}

export function catLabel(t: TxRow) {
  if (!t.category) return "";
  return t.category.parent ? `${t.category.parent.name} › ${t.category.name}` : t.category.name;
}

export function catIconOf(t: TxRow) {
  return t.category?.parent?.icon || t.category?.icon || "🏷️";
}

// ---------- summaries

export async function monthlySummary(key?: string) {
  const range = monthRange(key);
  const [txs, setup, accounts] = await Promise.all([txInRange(range.start, range.end), getSetup(), accountBalances()]);

  const income = sum(txs.filter((t) => t.type === "INCOME"));
  const expense = sum(txs.filter((t) => t.type === "EXPENSE"));

  const people = setup.members.map((m: Member) => {
    const mine = txs.filter((t) => t.memberId === m.id);
    const incomeTx = mine.filter((t) => t.type === "INCOME");
    const sources = setup.groups
      .filter((g) => g.kind === "INCOME")
      .map((g) => ({ group: g, amount: sum(incomeTx.filter((t) => groupIdOf(t.category) === g.id)) }))
      .filter((s) => s.amount > 0);
    return {
      member: m,
      income: sum(incomeTx),
      expense: sum(mine.filter((t) => t.type === "EXPENSE")),
      sources,
      accounts: accounts.filter((a) => a.ownerId === m.id),
    };
  });

  const budgets = setup.groups
    .filter((g) => g.kind === "EXPENSE")
    .map((g) => {
      const inGroup = txs.filter((t) => t.type === "EXPENSE" && groupIdOf(t.category) === g.id);
      const actual = sum(inGroup);
      const items = g.items
        .map((it) => ({ item: it, actual: sum(inGroup.filter((t) => t.categoryId === it.id)) }))
        .filter((x) => x.actual > 0);
      const general = sum(inGroup.filter((t) => t.categoryId === g.id));
      return { group: g, budget: g.budget, actual, remaining: g.budget - actual, items, general };
    });

  const totalBudget = budgets.reduce((a, b) => a + b.budget, 0);
  return { range, txs, setup, accounts, income, expense, saved: income - expense, totalBudget, people, budgets };
}

export async function yearOverview(year: number) {
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year + 1, 0, 1));
  const [txs, setup] = await Promise.all([txInRange(start, end), getSetup()]);
  const byMonth = (pred: (t: TxRow) => boolean) =>
    Array.from({ length: 12 }, (_, m) => sum(txs.filter((t) => t.date.getUTCMonth() === m && pred(t))));

  const rows = setup.groups.map((g) => ({
    group: g,
    values: byMonth((t) => t.type === g.kind && groupIdOf(t.category) === g.id),
    items: g.items
      .map((it) => ({ item: it, values: byMonth((t) => t.type === g.kind && t.categoryId === it.id) }))
      .filter((x) => x.values.some((v) => v > 0)),
  }));
  return {
    year,
    income: byMonth((t) => t.type === "INCOME"),
    expense: byMonth((t) => t.type === "EXPENSE"),
    rows,
    currency: setup.currency,
  };
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}
function sum(list: { amount: number }[]) {
  return round(list.reduce((a, t) => a + t.amount, 0));
}
