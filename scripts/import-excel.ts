// Usage: npm run db:import -- "path/to/Household Budget Tracker.xlsx"
// (defaults to EXCEL_PATH in .env)
import { readFile } from "node:fs/promises";
import { importWorkbook } from "../src/lib/excel";
import { db } from "../src/lib/db";

async function main() {
  const path = process.argv[2] ?? process.env.EXCEL_PATH;
  if (!path) throw new Error("Pass the .xlsx path or set EXCEL_PATH in .env");
  const buf = await readFile(path);
  const res = await importWorkbook(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  console.log(`Imported from ${path}`);
  console.log(`  members: ${res.members}, categories: ${res.categories}, payment methods: ${res.paymentMethods}`);
  console.log(`  transactions added: ${res.added}, duplicates skipped: ${res.skipped}`);
  res.problems.forEach((p) => console.log("  ! " + p));
}

main().finally(() => db.$disconnect());
