-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Account" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "bankName" TEXT NOT NULL DEFAULT '',
    "number" TEXT NOT NULL DEFAULT '',
    "ownerId" INTEGER,
    "opening" REAL NOT NULL DEFAULT 0,
    "creditLimit" REAL NOT NULL DEFAULT 0,
    "principal" REAL NOT NULL DEFAULT 0,
    "installment" REAL NOT NULL DEFAULT 0,
    "counterparty" TEXT NOT NULL DEFAULT '',
    "interestRate" REAL NOT NULL DEFAULT 0,
    "startDate" DATETIME,
    "maturityDate" DATETIME,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "Account_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Member" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Account" ("archived", "bankName", "creditLimit", "id", "interestRate", "maturityDate", "name", "number", "opening", "ownerId", "sortOrder", "startDate", "type") SELECT "archived", "bankName", "creditLimit", "id", "interestRate", "maturityDate", "name", "number", "opening", "ownerId", "sortOrder", "startDate", "type" FROM "Account";
DROP TABLE "Account";
ALTER TABLE "new_Account" RENAME TO "Account";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
