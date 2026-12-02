# FamilyMan

FamilyMan is a simple, phone-friendly household money app for Sahas, Manavi and Susil, built with Next.js and a SQLite database.

- **Home**: this month's money in, money out and savings, cash & bank vs credit card loans, each person with their money sources (accounts) and income sources, and spending by category against budget
- **Accounts**: under each person, add cash wallets, bank accounts (bank name, nickname, account number shown as •••• 1234, balance), credit cards (limit + available amount; used amount is the loan) and fixed deposits (amount, rate, start and maturity dates, expected interest)
- **Add**: step-by-step entry: money out, money in, or move money / pay a card; pick a category and item (e.g. Utilities › Electricity) and the account used
- **History**: every entry by month, filterable by person and type, with edit and delete
- **Reports**: month-by-month chart and a category/item table for the whole year
- **Settings**: people, categories with items and monthly budgets, income sources, import from Excel, download to Excel

### How credit cards work
Spending on a card is counted as an expense when it happens, and adds to what's owed on the card (the loan); the card's available limit goes down.
Paying the card from a bank account is a **Move / pay card** entry. It lowers the loan and the bank balance, and isn't counted as spending a second time.

## Run it

```bash
npm install
cp .env.example .env        # then edit EXCEL_PATH if your tracker is somewhere else
npx prisma migrate deploy   # creates prisma/dev.db
npm run db:setup            # people, a cash wallet each, and the default categories/items
npm run db:import           # optional: budgets and rows from the Excel tracker
npm run dev                 # open http://localhost:3000
```

To use it from phones on the same Wi-Fi, run `npm run build` then `npm start -- -H 0.0.0.0`, and open `http://<this-PC's-IP>:3000`.

## Data

- The database file `prisma/dev.db` holds the family's records. It is git-ignored: back it up (for example, copy it to Google Drive).
- `npm run db:import -- "path/to/Household Budget Tracker.xlsx"` imports that workbook's **Setup** tab (names, categories, budgets, currency) and its **Transactions** rows. Rows that are already in the database are skipped.
- Settings → **Download to Excel** exports a year's entries plus monthly totals.
- To move to an online database later (so everyone can use it from anywhere), change the Prisma `provider` to `postgresql` and point `DATABASE_URL` at Neon or Supabase.

There is no login, so don't expose it to the internet as it is.
