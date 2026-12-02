import { db } from "./db";
import { monthRange } from "./format";

export async function getCurrency() {
  const s = await db.setting.findUnique({ where: { key: "currency" } });
  return s?.value ?? "LKR";
}

export async function getSetup() {
  const [members, categories, paymentMethods, currency] = await Promise.all([
    db.member.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.category.findMany({ orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { id: "asc" }] }),
    db.paymentMethod.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    getCurrency(),
  ]);
  return { members, categories, paymentMethods, currency };
}

export function txInRange(start: Date, end: Date) {
  return db.transaction.findMany({
    where: { date: { gte: start, lt: end } },
    include: { category: true, member: true, toMember: true, paymentMethod: true },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });
}

export type TxRow = Awaited<ReturnType<typeof txInRange>>[number];

export async function monthlySummary(key?: string) {
  const range = monthRange(key);
  const [txs, setup] = await Promise.all([txInRange(range.start, range.end), getSetup()]);

  const income = sum(txs.filter((t) => t.type === "INCOME"));
  const expense = sum(txs.filter((t) => t.type === "EXPENSE"));

  const people = setup.members.map((m) => {
    const mine = txs.filter((t) => t.memberId === m.id);
    const inc = sum(mine.filter((t) => t.type === "INCOME"));
    const exp = sum(mine.filter((t) => t.type === "EXPENSE"));
    return {
      member: m,
      income: inc,
      expense: exp,
      balance: inc - exp,
      gave: sum(mine.filter((t) => t.type === "TRANSFER")),
      got: sum(txs.filter((t) => t.type === "TRANSFER" && t.toMemberId === m.id)),
    };
  });

  const budgets = setup.categories
    .filter((c) => c.kind === "EXPENSE")
    .map((c) => {
      const actual = sum(txs.filter((t) => t.type === "EXPENSE" && t.categoryId === c.id));
      return { category: c, budget: c.budget, actual, remaining: c.budget - actual };
    });

  const incomeByCat = setup.categories
    .filter((c) => c.kind === "INCOME")
    .map((c) => ({ category: c, amount: sum(txs.filter((t) => t.type === "INCOME" && t.categoryId === c.id)) }))
    .filter((r) => r.amount > 0);

  const totalBudget = budgets.reduce((a, b) => a + b.budget, 0);

  return { range, txs, setup, income, expense, saved: income - expense, totalBudget, people, budgets, incomeByCat };
}

export async function yearOverview(year: number) {
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year + 1, 0, 1));
  const [txs, setup] = await Promise.all([txInRange(start, end), getSetup()]);
  const months = Array.from({ length: 12 }, (_, i) => i);
  const byMonth = (pred: (t: (typeof txs)[number]) => boolean) =>
    months.map((m) => sum(txs.filter((t) => t.date.getUTCMonth() === m && pred(t))));

  const income = byMonth((t) => t.type === "INCOME");
  const expense = byMonth((t) => t.type === "EXPENSE");
  const rows = setup.categories.map((c) => ({
    category: c,
    values: byMonth((t) => t.categoryId === c.id && t.type === c.kind),
  }));
  return { year, income, expense, rows, currency: setup.currency };
}

function sum(list: { amount: number }[]) {
  return Math.round(list.reduce((a, t) => a + t.amount, 0) * 100) / 100;
}
