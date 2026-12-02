# FamilyMan

FamilyMan is a simple, phone-friendly household money app for Sahas, Manavi and Susil, built with Next.js and a SQLite database.

- **Home**: this month's money in, money out and savings, cash & bank vs credit card loans, each person with their money sources (accounts) and income sources, and spending by category against budget
- **Accounts**: under each person, add cash wallets, bank accounts (bank name, nickname, account number shown as •••• 1234, balance), credit cards (limit + available amount; used amount is the loan) and fixed deposits (amount, rate, start and maturity dates, expected interest)
- **Loans**: credit cards, loans we took (bank loans, leasing, family) and loans we gave, with what's owed each way
- **Add**: step-by-step entry: money out (with **split bill** for a bulk shop), money in (for Sahas, Manavi, Susil or Other), and transfers: move money, pay a loan or card (loan interest recorded separately), give a loan, repayment received. Accounts show bank, nickname and last 4 digits so two cards can be told apart
- **History**: every entry by month, filterable by person and type, with edit and delete
- **Reports**: month-by-month chart and a category/item table for the whole year
- **Settings**: people, categories with items and monthly budgets, income sources, import from Excel, download to Excel

### How credit cards work
Spending on a card is counted as an expense when it happens, and adds to what's owed on the card (the loan); the card's available limit goes down.
Paying the card is a **Pay a loan or card** entry for the full amount. It lowers the loan and the bank balance, and isn't counted as spending a second time.
Card interest/fees are already in what the card owes; record them from the statement as Money out → Loans & EMI › Credit card interest & fees, paid with the card.
For a **loan installment**, enter the total and the interest part: the interest is counted as spending and the rest lowers the loan.

Only Sahas, Manavi and Susil hold accounts, cards and loans. "Other" can receive income but has no accounts.

## Run it

FamilyMan uses a Postgres database (Neon) and a password login. Every page needs a signed-in user.

```bash
npm install
cp .env.example .env        # fill in DATABASE_URL, DATABASE_URL_UNPOOLED and AUTH_SECRET
npx prisma migrate deploy   # creates the tables
npm run db:setup            # people, a cash wallet each, default categories
npm run user:password       # set a login for Sahas, Manavi or Susil (run once per person)
npm run dev                 # http://localhost:3000
```

### Deploy on Vercel
1. Vercel → project → **Storage** → create a **Neon** Postgres database and connect it to the project (this adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED`).
2. Vercel → project → **Settings → Environment Variables** → add `AUTH_SECRET` (32+ random characters).
3. Push to `main`. The build runs `prisma migrate deploy` and then `next build`.

### Moving from the old local SQLite file
`npm run db:copy-local` copies everything from `prisma/dev.db` into the database in `DATABASE_URL` (only into an empty database).

## Data

- The family's records live in the Neon Postgres database. The old `prisma/dev.db` SQLite file is kept locally as a backup (git-ignored).
- `npm run db:import -- "path/to/Household Budget Tracker.xlsx"` imports that workbook's **Setup** tab (names, categories, budgets, currency) and its **Transactions** rows. Rows that are already in the database are skipped.
- Settings → **Download to Excel** exports a year's entries plus monthly totals.

Logins: only Sahas, Manavi and Susil. Passwords are stored as scrypt hashes; sessions are signed cookies that last 30 days.
