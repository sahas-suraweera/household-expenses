// One-off: copies everything from the old local SQLite file into the Postgres database in DATABASE_URL.
// Usage: npm run db:copy-local            (reads prisma/dev.db; refuses if Postgres already has entries)
import { DatabaseSync } from "node:sqlite";
import { db } from "../src/lib/db";

type Row = Record<string, unknown>;
const file = process.argv[2] ?? "prisma/dev.db";
const lite = new DatabaseSync(file, { readOnly: true });
const rows = (table: string) => lite.prepare(`SELECT * FROM "${table}"`).all() as Row[];
const date = (v: unknown) => (v === null || v === undefined ? null : new Date(typeof v === "number" ? v : String(v)));
const bool = (v: unknown) => v === 1 || v === true || v === "1";

async function main() {
  if ((await db.transaction.count()) > 0 || (await db.account.count()) > 0)
    throw new Error("The online database already has accounts or entries — not copying, to avoid duplicates.");

  // Clear anything a fresh deploy may have created, then copy with the same ids.
  await db.user.deleteMany();
  await db.category.deleteMany();
  await db.member.deleteMany();
  await db.setting.deleteMany();

  const members = rows("Member");
  await db.member.createMany({ data: members.map((r) => ({ id: Number(r.id), name: String(r.name), sortOrder: Number(r.sortOrder) })) });

  const accounts = rows("Account");
  await db.account.createMany({
    data: accounts.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      type: String(r.type),
      bankName: String(r.bankName ?? ""),
      number: String(r.number ?? ""),
      ownerId: r.ownerId === null ? null : Number(r.ownerId),
      opening: Number(r.opening),
      creditLimit: Number(r.creditLimit),
      principal: Number(r.principal ?? 0),
      installment: Number(r.installment ?? 0),
      counterparty: String(r.counterparty ?? ""),
      interestRate: Number(r.interestRate ?? 0),
      startDate: date(r.startDate),
      maturityDate: date(r.maturityDate),
      archived: bool(r.archived),
      sortOrder: Number(r.sortOrder),
    })),
  });

  // parents before items
  const cats = rows("Category").sort((a, b) => (a.parentId === null ? 0 : 1) - (b.parentId === null ? 0 : 1));
  for (const r of cats)
    await db.category.create({
      data: {
        id: Number(r.id),
        name: String(r.name),
        kind: String(r.kind),
        icon: String(r.icon ?? ""),
        budget: Number(r.budget),
        sortOrder: Number(r.sortOrder),
        parentId: r.parentId === null ? null : Number(r.parentId),
      },
    });

  const txs = rows("Transaction");
  await db.transaction.createMany({
    data: txs.map((r) => ({
      id: Number(r.id),
      date: date(r.date)!,
      type: String(r.type),
      amount: Number(r.amount),
      description: String(r.description ?? ""),
      notes: String(r.notes ?? ""),
      categoryId: r.categoryId === null ? null : Number(r.categoryId),
      memberId: Number(r.memberId),
      toMemberId: r.toMemberId === null ? null : Number(r.toMemberId),
      accountId: r.accountId === null ? null : Number(r.accountId),
      toAccountId: r.toAccountId === null ? null : Number(r.toAccountId),
      createdAt: date(r.createdAt) ?? new Date(),
    })),
  });

  const settings = rows("Setting");
  await db.setting.createMany({ data: settings.map((r) => ({ key: String(r.key), value: String(r.value) })) });

  // move the id counters past the copied rows
  for (const t of ["Member", "Account", "Category", "Transaction"])
    await db.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('"${t}"', 'id'), COALESCE((SELECT MAX(id) FROM "${t}"), 0) + 1, false)`);

  console.log(`✓ Copied ${members.length} people, ${accounts.length} accounts, ${cats.length} categories, ${txs.length} entries.`);
  console.log("Next: npm run user:password  (set a login for each person)");
}

main()
  .catch((e) => {
    console.error("✗", e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    lite.close();
    await db.$disconnect();
  });
