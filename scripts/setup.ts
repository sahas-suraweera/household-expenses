// Usage: npm run db:setup  — creates people, a cash wallet each and the category tree if missing.
import { db } from "../src/lib/db";
import { ensureDefaults } from "../src/lib/defaults";

ensureDefaults()
  .then(async () => {
    console.log("Members:", (await db.member.findMany({ orderBy: { sortOrder: "asc" } })).map((m) => m.name).join(", "));
    console.log("Accounts:", await db.account.count(), " Categories:", await db.category.count());
  })
  .finally(() => db.$disconnect());
