import ExcelJS from "exceljs";
import { db } from "./db";
import { TYPE_LABEL, type TxType } from "./format";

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
  categories: number;
  paymentMethods: number;
  added: number;
  skipped: number;
  problems: string[];
};

/**
 * Reads the "Household Budget Tracker" workbook layout:
 *  Setup: currency B5, members A9:A38, income cats C9:C38, expense cats E9:E38 (+ budget F), payment methods H9:H38
 *  Transactions: from row 5 — Date, Type, Category, Description, Amount, Person, Payment method, Notes
 * Setup lists are merged in (existing rows kept, budgets updated). Transactions are appended; exact duplicates are skipped.
 */
export async function importWorkbook(buffer: ArrayBuffer): Promise<ImportResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const res: ImportResult = { members: 0, categories: 0, paymentMethods: 0, added: 0, skipped: 0, problems: [] };

  const setup = wb.getWorksheet("Setup");
  if (setup) {
    const currency = text(setup.getCell("B5").value);
    if (currency) await db.setting.upsert({ where: { key: "currency" }, create: { key: "currency", value: currency }, update: { value: currency } });
    for (let r = 9; r <= 38; r++) {
      const i = r - 9;
      const member = text(setup.getCell(`A${r}`).value);
      if (member) {
        await db.member.upsert({ where: { name: member }, create: { name: member, sortOrder: i }, update: {} });
        res.members++;
      }
      const inc = text(setup.getCell(`C${r}`).value);
      if (inc) {
        await db.category.upsert({
          where: { name_kind: { name: inc, kind: "INCOME" } },
          create: { name: inc, kind: "INCOME", sortOrder: i },
          update: {},
        });
        res.categories++;
      }
      const exp = text(setup.getCell(`E${r}`).value);
      if (exp) {
        const budget = Number(val(setup.getCell(`F${r}`).value)) || 0;
        await db.category.upsert({
          where: { name_kind: { name: exp, kind: "EXPENSE" } },
          create: { name: exp, kind: "EXPENSE", budget, sortOrder: i },
          update: { budget },
        });
        res.categories++;
      }
      const pay = text(setup.getCell(`H${r}`).value);
      if (pay) {
        await db.paymentMethod.upsert({ where: { name: pay }, create: { name: pay, sortOrder: i }, update: {} });
        res.paymentMethods++;
      }
    }
  }

  const ws = wb.getWorksheet("Transactions");
  if (ws) {
    const [members, categories, pays] = await Promise.all([
      db.member.findMany(),
      db.category.findMany(),
      db.paymentMethod.findMany(),
    ]);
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
      const person = text(row.getCell(6).value);
      const member = members.find((m) => m.name.toLowerCase() === person.toLowerCase());
      if (!member) {
        res.problems.push(`Row ${r}: unknown person "${person}" — skipped.`);
        continue;
      }
      const catName = text(row.getCell(3).value);
      const category =
        typeText === "TRANSFER"
          ? null
          : categories.find((c) => c.kind === typeText && c.name.toLowerCase() === catName.toLowerCase()) ?? null;
      if (typeText !== "TRANSFER" && !category) {
        res.problems.push(`Row ${r}: unknown ${TYPE_LABEL[typeText].toLowerCase()} category "${catName}" — skipped.`);
        continue;
      }
      const payName = text(row.getCell(7).value);
      const pay = pays.find((p) => p.name.toLowerCase() === payName.toLowerCase());
      const data = {
        date,
        type: typeText,
        amount,
        description: text(row.getCell(4).value),
        notes: text(row.getCell(8).value),
        categoryId: category?.id ?? null,
        memberId: member.id,
        paymentMethodId: pay?.id ?? null,
      };
      const dup = await db.transaction.findFirst({ where: data });
      if (dup) {
        res.skipped++;
        continue;
      }
      await db.transaction.create({ data });
      res.added++;
    }
  }
  return res;
}

/** Workbook with every transaction of the year (same columns as the tracker) plus a month-by-month summary. */
export async function exportWorkbook(year: number) {
  const txs = await db.transaction.findMany({
    where: { date: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } },
    include: { category: true, member: true, toMember: true, paymentMethod: true },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });
  const currency = (await db.setting.findUnique({ where: { key: "currency" } }))?.value ?? "LKR";

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Transactions", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Date", key: "date", width: 13, style: { numFmt: "dd-mmm-yyyy" } },
    { header: "Type", key: "type", width: 11 },
    { header: "Category", key: "category", width: 22 },
    { header: "Description", key: "description", width: 34 },
    { header: `Amount (${currency})`, key: "amount", width: 16, style: { numFmt: "#,##0.00" } },
    { header: "Person", key: "person", width: 12 },
    { header: "Payment method", key: "pay", width: 16 },
    { header: "Notes", key: "notes", width: 34 },
  ];
  for (const t of txs) {
    ws.addRow({
      date: t.date,
      type: TYPE_LABEL[t.type as TxType],
      category: t.type === "TRANSFER" ? `Transfer to ${t.toMember?.name ?? "?"}` : t.category?.name ?? "",
      description: t.description,
      amount: t.amount,
      person: t.member.name,
      pay: t.paymentMethod?.name ?? "",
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
      `SUMIFS(Transactions!$E:$E,Transactions!$B:$B,"${type}",Transactions!$A:$A,">="&${from},Transactions!$A:$A,"<"&${to})`;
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
