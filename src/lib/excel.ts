import ExcelJS from "exceljs";
import { db } from "./db";
import { TYPE_LABEL, type TxType } from "./format";
import { canHold } from "./defaults";

type Cell = ExcelJS.CellValue;

/** Plain value of a cell: formula results, rich text and hyperlinks are unwrapped. */
function val(v: Cell): string | number | Date | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date || typeof v === "number" || typeof v === "string") return v;
  if (typeof v === "boolean") return String(v);
  if ("result" in v) return val(v.result as Cell);
  if ("richText" in v) return v.richText.map((r) => r.text).join("");
  if ("text" in v) return String(v.text);
  return null;
}
function text(v: Cell) {
  const x = val(v);
  if (x === null) return "";
  return x instanceof Date ? x.toISOString().slice(0, 10) : String(x).trim();
}

export type ImportResult = {
  members: number;
  budgets: number;
  added: number;
  skipped: number;
  problems: string[];
};

/**
 * Reads the "Household Budget Tracker" workbook layout:
 *  Setup: currency B5, members A9:A38, expense categories E9:E38 with monthly budget in F
 *  Transactions: from row 5 — Date, Type, Category, Description, Amount, Person, Payment method / account, Notes
 * Members are added if missing. Budgets are copied onto categories with the same name.
 * Categories are matched by name (group or item); unknown ones go to "Other". Exact duplicates are skipped.
 */
export async function importWorkbook(buffer: ArrayBuffer): Promise<ImportResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const res: ImportResult = { members: 0, budgets: 0, added: 0, skipped: 0, problems: [] };
  const norm = (s: string) => s.trim().toLowerCase();
  const memberName = (s: string) => s.trim();

  const setup = wb.getWorksheet("Setup");
  if (setup) {
    const currency = text(setup.getCell("B5").value);
    if (currency) await db.setting.upsert({ where: { key: "currency" }, create: { key: "currency", value: currency }, update: { value: currency } });
    const cats = await db.category.findMany({ where: { kind: "EXPENSE" } });
    for (let r = 9; r <= 38; r++) {
      const member = text(setup.getCell(`A${r}`).value);
      if (member) {
        const name = memberName(member);
        const m = await db.member.upsert({ where: { name }, create: { name, sortOrder: 50 }, update: {} });
        if (canHold(m) && !(await db.account.count({ where: { ownerId: m.id } })))
          await db.account.create({ data: { name: "Cash", type: "CASH", ownerId: m.id } });
        res.members++;
      }
      const exp = text(setup.getCell(`E${r}`).value);
      const budget = Number(val(setup.getCell(`F${r}`).value)) || 0;
      const cat = exp && cats.find((c) => norm(c.name) === norm(exp));
      if (cat && budget > 0) {
        await db.category.update({ where: { id: cat.id }, data: { budget } });
        res.budgets++;
      }
    }
  }

  const ws = wb.getWorksheet("Transactions");
  if (ws) {
    const [members, categories, accounts] = await Promise.all([db.member.findMany(), db.category.findMany(), db.account.findMany()]);
    const findCat = (kind: string, name: string) =>
      categories.find((c) => c.kind === kind && c.parentId && norm(c.name) === norm(name)) ??
      categories.find((c) => c.kind === kind && norm(c.name) === norm(name)) ??
      categories.find((c) => c.kind === kind && !c.parentId && norm(c.name) === (kind === "INCOME" ? "other income" : "other"));
    for (let r = 5; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const rawDate = val(row.getCell(1).value);
      const amount = Number(val(row.getCell(5).value));
      if (!rawDate && !amount) continue;
      const typeText = text(row.getCell(2).value).toUpperCase() as TxType;
      const date =
        rawDate instanceof Date
          ? new Date(Date.UTC(rawDate.getUTCFullYear(), rawDate.getUTCMonth(), rawDate.getUTCDate()))
          : typeof rawDate === "number"
            ? new Date(Math.round((rawDate - 25569) * 86400000))
            : null;
      if (!date || isNaN(date.getTime()) || !(typeText in TYPE_LABEL) || !(amount > 0)) {
        res.problems.push(`Row ${r}: needs a date, a type (Income/Expense/Transfer) and an amount — skipped.`);
        continue;
      }
      if (typeText === "TRANSFER") {
        res.problems.push(`Row ${r}: transfers can't be imported (no “to” account) — add it in the app.`);
        continue;
      }
      const person = memberName(text(row.getCell(6).value));
      const member = members.find((m) => norm(m.name) === norm(person));
      if (!member) {
        res.problems.push(`Row ${r}: unknown person "${person}" — skipped.`);
        continue;
      }
      const accName = text(row.getCell(7).value);
      const mine = accounts.filter((a) => a.ownerId === member.id && !a.archived);
      const account = mine.find((a) => norm(a.name) === norm(accName)) ?? mine.find((a) => a.type === "CASH") ?? mine[0];
      if (!account) {
        res.problems.push(`Row ${r}: ${member.name} has no account — skipped.`);
        continue;
      }
      const category = findCat(typeText, text(row.getCell(3).value));
      const data = {
        date,
        type: typeText,
        amount,
        description: text(row.getCell(4).value),
        notes: text(row.getCell(8).value),
        categoryId: category?.id ?? null,
        memberId: member.id,
        accountId: account.id,
      };
      if (await db.transaction.findFirst({ where: data })) {
        res.skipped++;
        continue;
      }
      await db.transaction.create({ data });
      res.added++;
    }
  }
  return res;
}

/** Workbook with every transaction of the year plus a month-by-month summary. */
export async function exportWorkbook(year: number) {
  const txs = await db.transaction.findMany({
    where: { date: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } },
    include: { category: { include: { parent: true } }, member: true, toMember: true, account: true, toAccount: true },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });
  const currency = (await db.setting.findUnique({ where: { key: "currency" } }))?.value ?? "LKR";

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Transactions", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Date", key: "date", width: 13, style: { numFmt: "dd-mmm-yyyy" } },
    { header: "Type", key: "type", width: 11 },
    { header: "Category", key: "group", width: 22 },
    { header: "Item", key: "item", width: 22 },
    { header: "Description", key: "description", width: 30 },
    { header: "Paid to / from", key: "payee", width: 22 },
    { header: `Amount (${currency})`, key: "amount", width: 16, style: { numFmt: "#,##0.00" } },
    { header: "Person", key: "person", width: 12 },
    { header: "Account", key: "account", width: 20 },
    { header: "To account", key: "to", width: 20 },
    { header: "Notes", key: "notes", width: 30 },
  ];
  for (const t of txs) {
    const c = t.category;
    ws.addRow({
      date: t.date,
      type: TYPE_LABEL[t.type as TxType],
      group: t.type === "TRANSFER" ? "Transfer" : (c?.parent?.name ?? c?.name ?? ""),
      item: c?.parent ? c.name : "",
      description: t.description,
      payee: t.payee,
      amount: t.amount,
      person: t.member.name,
      account: t.account?.name ?? "",
      to: t.toAccount ? `${t.toAccount.name} (${t.toMember?.name ?? ""})` : "",
      notes: t.notes,
    });
  }
  styleHeader(ws.getRow(1));

  const sum = wb.addWorksheet("Monthly totals");
  sum.columns = [
    { header: "Month", key: "m", width: 14 },
    { header: "Income", key: "i", width: 16, style: { numFmt: "#,##0.00" } },
    { header: "Expenses", key: "e", width: 16, style: { numFmt: "#,##0.00" } },
    { header: "Saved", key: "s", width: 16, style: { numFmt: "#,##0.00;[Red]-#,##0.00" } },
  ];
  for (let m = 0; m < 12; m++) {
    const r = m + 2;
    const from = `DATE(${year},${m + 1},1)`;
    const to = `DATE(${year},${m + 2},1)`;
    const f = (type: string) =>
      `SUMIFS(Transactions!$F:$F,Transactions!$B:$B,"${type}",Transactions!$A:$A,">="&${from},Transactions!$A:$A,"<"&${to})`;
    sum.addRow({
      m: new Date(Date.UTC(year, m, 1)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" }),
      i: { formula: f("Income") },
      e: { formula: f("Expense") },
      s: { formula: `B${r}-C${r}` },
    });
  }
  sum.addRow({ m: "Total", i: { formula: "SUM(B2:B13)" }, e: { formula: "SUM(C2:C13)" }, s: { formula: "SUM(D2:D13)" } }).font = { bold: true };
  styleHeader(sum.getRow(1));

  return wb.xlsx.writeBuffer();
}

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E78" } };
}
