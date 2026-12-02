-- Who was paid / who paid us, for each income or expense entry.
ALTER TABLE "Transaction" ADD COLUMN "payee" TEXT NOT NULL DEFAULT '';
CREATE INDEX "Transaction_payee_idx" ON "Transaction"("payee");

-- "Business" joins Family and Other as a who-was-it-for option (no accounts).
INSERT INTO "Member" ("name", "sortOrder") VALUES ('Business', 4) ON CONFLICT ("name") DO NOTHING;
UPDATE "Member" SET "sortOrder" = 5 WHERE "name" = 'Other';
